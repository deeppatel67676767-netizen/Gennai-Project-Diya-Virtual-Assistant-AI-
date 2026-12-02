import { parseMood, DiyaMood } from "./geminiService";
import { getMemories } from "./memoryService";

export class LiveSessionManager {
  private ws: WebSocket | null = null;
  private isReady: boolean = false;
  private isStopped: boolean = false;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;

  // Audio playback state
  private playbackContext: AudioContext | null = null;
  private nextPlayTime: number = 0;
  private isPlaying: boolean = false;
  public isMuted: boolean = false;

  // Transcript streaming buffer per turn
  private currentTurnBuffer: string = "";
  private currentTurnId: string | null = null;
  private userTurnBuffer: string = "";
  private userTurnId: string | null = null;

  public onStateChange: (
    state: "idle" | "listening" | "processing" | "speaking"
  ) => void = () => {};
  public onMessage: (
    sender: "user" | "diya",
    text: string,
    messageId?: string
  ) => void = () => {};
  public onMoodChange: (mood: DiyaMood) => void = () => {};
  public onCommand: (url: string) => void = () => {};
  public onTurnComplete: () => void = () => {};
  public onError: (message: string) => void = () => {};
  public onClose: () => void = () => {};

  private voiceName: string = "Kore";
  public respectedMode: boolean = true;

  setVoice(name: string) {
    this.voiceName = name;
  }

  async start() {
    this.isStopped = false;
    try {
      this.onStateChange("processing");

      // Initialize Audio Contexts
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass({ sampleRate: 16000 });
      this.playbackContext = new AudioContextClass({ sampleRate: 24000 });
      if (this.audioContext.state === "suspended") {
        await this.audioContext.resume();
      }
      if (this.playbackContext.state === "suspended") {
        await this.playbackContext.resume();
      }
      this.nextPlayTime = this.playbackContext.currentTime;

      // Get Microphone
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

      this.processor.onaudioprocess = (e) => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isReady) {
          return;
        }
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }

        const buffer = new ArrayBuffer(pcm16.length * 2);
        const view = new DataView(buffer);
        for (let i = 0; i < pcm16.length; i++) {
          view.setInt16(i * 2, pcm16[i], true);
        }

        let binary = "";
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Data = btoa(binary);

        this.ws.send(JSON.stringify({ type: "audio", data: base64Data }));
      };

      this.source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);

      // Connect to server WebSocket proxy for Live API
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      this.ws = ws;
      this.isReady = false;

      await new Promise<void>((resolve, reject) => {
        let settled = false;

        ws.onopen = () => {
          const memories = getMemories().map((m) => ({
            fact: m.fact,
            category: m.category,
          }));
          ws.send(
            JSON.stringify({
              type: "init",
              voiceName: this.voiceName,
              memories,
              respectedMode: this.respectedMode,
            })
          );
        };

        ws.onmessage = (event) => {
          let msg: any;
          try {
            msg = JSON.parse(event.data);
          } catch {
            return;
          }

          if (msg.type === "ready") {
            this.isReady = true;
            this.onStateChange("listening");
            if (!settled) {
              settled = true;
              resolve();
            }
            return;
          }

          if (msg.type === "goAway") {
            console.log(
              "Live API: Received GoAway signal. Closing connection gracefully."
            );
            this.stop();
            return;
          }

          if (msg.type === "audio" && msg.data) {
            this.onStateChange("speaking");
            this.playAudioChunk(msg.data);
            return;
          }

          if (msg.type === "interrupted") {
            this.stopPlayback();
            this.currentTurnBuffer = "";
            this.currentTurnId = null;
            this.onStateChange("listening");
            return;
          }

          if (msg.type === "respectedTrigger") {
            this.onMoodChange("respected");
            return;
          }

          if (msg.type === "userText" && msg.text) {
            if (!this.userTurnId) {
              this.userTurnId = `${Date.now()}-user`;
            }
            this.userTurnBuffer += msg.text;
            const trimmedUser = this.userTurnBuffer.trim();
            if (trimmedUser) {
              this.onMessage("user", trimmedUser, this.userTurnId);
            }
            return;
          }

          if (msg.type === "modelText" && msg.text) {
            if (!this.currentTurnId) {
              this.currentTurnId = `${Date.now()}-diya`;
            }
            this.currentTurnBuffer += msg.text;
            const { text, mood } = parseMood(this.currentTurnBuffer);
            this.onMoodChange(mood);
            if (text) {
              this.onMessage("diya", text, this.currentTurnId);
            }
            return;
          }

          if (msg.type === "turnComplete") {
            this.currentTurnBuffer = "";
            this.currentTurnId = null;
            this.userTurnBuffer = "";
            this.userTurnId = null;
            this.onTurnComplete();
            if (!this.isPlaying) {
              this.onStateChange("listening");
            }
            return;
          }

          if (msg.type === "toolCall" && Array.isArray(msg.functionCalls)) {
            for (const call of msg.functionCalls) {
              if (call.name === "executeBrowserAction") {
                const args = call.args as any;
                let url = "";
                if (args.actionType === "youtube") {
                  url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
                    args.query
                  )}`;
                } else if (args.actionType === "spotify") {
                  url = `https://open.spotify.com/search/${encodeURIComponent(
                    args.query
                  )}`;
                } else if (args.actionType === "whatsapp") {
                  url = `https://web.whatsapp.com/send?phone=${
                    args.target || ""
                  }&text=${encodeURIComponent(args.query)}`;
                } else {
                  let website = String(args.query || "").replace(/\s+/g, "");
                  if (!website.includes(".")) website += ".com";
                  url = `https://www.${website}`;
                }

                this.onCommand(url);

                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                  this.ws.send(
                    JSON.stringify({
                      type: "toolResponse",
                      functionResponses: [
                        {
                          name: call.name,
                          id: call.id,
                          response: {
                            result: "Action executed successfully in the browser.",
                          },
                        },
                      ],
                    })
                  );
                }
              }
            }
            return;
          }

          if (msg.type === "closed") {
            this.stop();
            return;
          }

          if (msg.type === "error") {
            const errMsg =
              msg.message ||
              "Connection lost. Please check your internet connection and try again.";
            if (!settled) {
              settled = true;
              reject(new Error(errMsg));
            } else {
              this.onError(errMsg);
            }
            this.stop();
          }
        };

        ws.onerror = () => {
          const errMsg = "Connection lost. Please check your internet connection and try again.";
          if (!settled) {
            settled = true;
            reject(new Error(errMsg));
          } else {
            this.onError(errMsg);
          }
          this.stop();
        };

        ws.onclose = () => {
          if (!settled) {
            settled = true;
            reject(new Error("Live WebSocket closed before ready."));
          }
          this.stop();
        };
      });
    } catch (error) {
      console.error("Failed to start Live Session:", error);
      this.stop();
      throw error;
    }
  }

  private playAudioChunk(base64Data: string) {
    if (!this.playbackContext || this.isMuted) return;

    try {
      const binaryString = atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const buffer = new Int16Array(bytes.buffer);
      const audioBuffer = this.playbackContext.createBuffer(
        1,
        buffer.length,
        24000
      );
      const channelData = audioBuffer.getChannelData(0);
      for (let i = 0; i < buffer.length; i++) {
        channelData[i] = buffer[i] / 32768.0;
      }

      const source = this.playbackContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.playbackContext.destination);

      const currentTime = this.playbackContext.currentTime;
      if (this.nextPlayTime < currentTime) {
        this.nextPlayTime = currentTime;
      }

      source.start(this.nextPlayTime);
      this.nextPlayTime += audioBuffer.duration;
      this.isPlaying = true;

      source.onended = () => {
        if (
          this.playbackContext &&
          this.playbackContext.currentTime >= this.nextPlayTime - 0.1
        ) {
          this.isPlaying = false;
          this.onStateChange("listening");
        }
      };
    } catch (e) {
      console.error("Error playing chunk", e);
    }
  }

  private stopPlayback(recreate: boolean = true) {
    if (this.playbackContext) {
      this.playbackContext.close().catch(() => {});
      this.playbackContext = null;
    }
    this.isPlaying = false;
    if (recreate) {
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext;
      this.playbackContext = new AudioContextClass({ sampleRate: 24000 });
      this.nextPlayTime = this.playbackContext.currentTime;
    }
  }

  stop() {
    if (this.isStopped) return;
    this.isStopped = true;
    this.isReady = false;
    this.currentTurnBuffer = "";
    this.currentTurnId = null;
    this.userTurnBuffer = "";
    this.userTurnId = null;

    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.stopPlayback(false);

    if (this.ws) {
      const wsToClose = this.ws;
      this.ws = null;
      if (
        wsToClose.readyState === WebSocket.OPEN ||
        wsToClose.readyState === WebSocket.CONNECTING
      ) {
        wsToClose.close();
      }
    }

    this.onStateChange("idle");
    this.onClose();
  }

  sendText(text: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.isReady) {
      this.onStateChange("processing");
      this.ws.send(JSON.stringify({ type: "text", text }));
    }
  }
}
