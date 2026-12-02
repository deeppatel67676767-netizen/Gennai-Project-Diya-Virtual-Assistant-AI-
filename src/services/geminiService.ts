import {
  saveMemory,
  saveMemoriesBatch,
  getMemories,
  MemoryCategory,
  UserMemory,
} from "./memoryService";

export type DiyaMood =
  | "neutral"
  | "sassy"
  | "accomplished"
  | "dramatic"
  | "thinking"
  | "respected"
  | "shy";

export interface DiyaResponse {
  text: string;
  mood: DiyaMood;
  imageUrl?: string;
  videoUrl?: string;
}

export interface ImageSettings {
  aspectRatio: string;
  style: string;
}

let currentSessionId = createSessionId();

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function resetDiyaSession() {
  const oldSessionId = currentSessionId;
  currentSessionId = createSessionId();
  fetch("/api/gemini/chat/reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: oldSessionId }),
  }).catch(() => {});
}

export function parseMood(text: string): DiyaResponse {
  const moodMatch = text.match(/\[MOOD:(.*?)\]/);
  const mood = (moodMatch ? moodMatch[1].toLowerCase() : "neutral") as DiyaMood;
  const cleanedText = text.replace(/\[MOOD:.*?\]/, "").trim();
  return { text: cleanedText, mood };
}

export async function generateVideo(
  prompt: string,
  aspectRatio: string = "16:9",
  resolution: string = "720p"
): Promise<string | null> {
  try {
    const response = await fetch("/api/gemini/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, aspectRatio, resolution }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Failed to generate video");
    }
    const data = await response.json();
    return data.videoUrl || null;
  } catch (error) {
    console.error("Video Generation Error:", error);
    return null;
  }
}

export async function generateImage(
  prompt: string,
  aspectRatio: string = "1:1",
  style?: string
): Promise<string | null> {
  try {
    const response = await fetch("/api/gemini/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, aspectRatio, style }),
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Failed to generate image");
    }
    const data = await response.json();
    return data.imageUrl || null;
  } catch (error) {
    console.error("Image Generation Error:", error);
    return null;
  }
}

async function executeClientTool(
  name: string,
  args: Record<string, any>
): Promise<{ result: Record<string, unknown>; screenshotBase64?: string | null }> {
  if (name === "remember_fact") {
    const { fact, category } = args as { fact: string; category?: MemoryCategory };
    saveMemory(fact, category || "fact", "conversation");
    return {
      result: {
        success: true,
        status: `Fact saved to long-term memory: "${fact}"`,
      },
    };
  }

  if (name === "capture_screen") {
    let screenshot: string | null = null;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = stream.getVideoTracks()[0];
      const imageCapture = new (window as any).ImageCapture(track);
      const bitmap = await imageCapture.grabFrame();
      track.stop();
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(bitmap, 0, 0);
      screenshot = canvas.toDataURL("image/png").split(",")[1];
    } catch (e) {
      console.error("Screen capture failed:", e);
    }
    return {
      result: { success: !!screenshot },
      screenshotBase64: screenshot,
    };
  }

  if (name === "create_file") {
    const { filename, content } = args as { filename: string; content: string };
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    return {
      result: {
        success: true,
        status: `File ${filename} created and downloaded.`,
      },
    };
  }

  if (name === "generate_office_doc") {
    const { type, filename, content } = args as {
      type: string;
      filename: string;
      content: string;
    };
    const { generateDOCX, generatePPTX, generateXLSX } = await import(
      "./docService"
    );

    if (type === "pptx") await generatePPTX(filename, content);
    else if (type === "docx") await generateDOCX(filename, content);
    else if (type === "xlsx") await generateXLSX(filename, content);

    return {
      result: {
        success: true,
        status: `${type.toUpperCase()} document ${filename} generated.`,
      },
    };
  }

  return {
    result: { success: false, status: `Unsupported tool: ${name}` },
  };
}

export async function* getDiyaStream(
  prompt: string,
  history: { sender: "user" | "diya"; text: string }[] = [],
  imageSettings?: ImageSettings,
  respectedMode: boolean = true
): AsyncGenerator<DiyaResponse & { isFinal?: boolean }> {
  const memories = getMemories().map((m) => ({
    fact: m.fact,
    category: m.category,
  }));

  const response = await fetch("/api/gemini/chat/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: currentSessionId,
      prompt,
      history,
      memories,
      imageSettings,
      respectedMode,
    }),
  });

  if (!response.ok || !response.body) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `Server error (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const dataLine = part
        .split("\n")
        .find((line) => line.startsWith("data: "));
      if (!dataLine) continue;

      const event = JSON.parse(dataLine.slice(6));

      if (event.type === "error") {
        throw new Error(event.error || "Gemini API error");
      }

      if (event.type === "chunk") {
        yield {
          text: event.text || "",
          mood: (event.mood || "neutral") as DiyaMood,
        };
      } else if (event.type === "final") {
        yield {
          text: event.text || "",
          mood: (event.mood || "neutral") as DiyaMood,
          imageUrl: event.imageUrl,
          videoUrl: event.videoUrl,
          isFinal: true,
        };
        return;
      } else if (event.type === "tool_call") {
        const { result, screenshotBase64 } = await executeClientTool(
          event.name,
          event.args || {}
        );

        const toolRes = await fetch("/api/gemini/chat/tool-result", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: event.sessionId || currentSessionId,
            callId: event.callId,
            name: event.name,
            result,
            screenshotBase64,
          }),
        });

        if (!toolRes.ok) {
          const errData = await toolRes.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to send tool response");
        }

        const finalDiya = (await toolRes.json()) as DiyaResponse;
        yield { ...finalDiya, isFinal: true };
        return;
      }
    }
  }
}

export async function getDiyaResponse(
  prompt: string,
  history: { sender: "user" | "diya"; text: string }[] = [],
  imageSettings?: ImageSettings
): Promise<DiyaResponse> {
  let latest: DiyaResponse = {
    text: "Ugh, fine. I have nothing to say.",
    mood: "dramatic",
  };
  for await (const chunk of getDiyaStream(prompt, history, imageSettings)) {
    latest = {
      text: chunk.text,
      mood: chunk.mood,
      imageUrl: chunk.imageUrl ?? latest.imageUrl,
      videoUrl: chunk.videoUrl ?? latest.videoUrl,
    };
  }
  return latest;
}

export async function getDiyaAudio(
  text: string,
  voiceName: string = "Kore"
): Promise<string | null> {
  const response = await fetch("/api/gemini/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voiceName }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `TTS error (${response.status})`);
  }

  const data = await response.json();
  if (!data.audioData) {
    throw new Error("No audio data received from API");
  }
  return data.audioData;
}

export async function extractAndSaveMemoriesFromHistory(
  history: { sender: "user" | "diya"; text: string }[]
): Promise<UserMemory[]> {
  try {
    const cleanHistory = history
      .filter((m) => m.text && m.text.trim().length > 0)
      .slice(-8);
    if (cleanHistory.length < 2) return [];

    const existingMemories = getMemories().map((m) => ({
      fact: m.fact,
      category: m.category,
    }));

    const response = await fetch("/api/gemini/memory/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        history: cleanHistory,
        existingMemories,
      }),
    });

    if (!response.ok) return [];
    const data = await response.json();
    if (!Array.isArray(data.memories) || data.memories.length === 0) {
      return [];
    }

    return saveMemoriesBatch(data.memories, "conversation");
  } catch (err) {
    console.warn("Auto memory extraction skipped:", err);
    return [];
  }
}
