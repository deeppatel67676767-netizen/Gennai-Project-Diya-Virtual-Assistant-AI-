import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Type,
  Modality,
  ThinkingLevel,
  type FunctionDeclaration,
  type LiveServerMessage,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type DiyaMood =
  | "neutral"
  | "sassy"
  | "accomplished"
  | "dramatic"
  | "thinking"
  | "respected"
  | "shy";

interface MemoryItem {
  fact: string;
  category?: string;
}

interface HistoryMessage {
  sender: "user" | "diya";
  text: string;
}

interface ImageSettings {
  aspectRatio: string;
  style: string;
}

function getAIClient() {
  const rawKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  const apiKey = rawKey?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is missing on the server. Please set a valid key in Settings > Secrets."
    );
  }
  const ai = new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      apiVersion: "v1beta",
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  return { ai, apiKey };
}

function formatGeminiError(err: any, fallback: string): string {
  const raw = err?.message || String(err || "");
  if (
    raw.includes("API_KEY_INVALID") ||
    raw.includes("API key not valid") ||
    raw.includes("PERMISSION_DENIED")
  ) {
    return "The server's GEMINI_API_KEY is not valid or lacks permission. Please check your key in Settings > Secrets.";
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return "Gemini API quota exceeded. Please try again shortly or check your plan in Settings > Secrets.";
  }
  if (raw.includes("GEMINI_API_KEY is missing")) {
    return raw;
  }
  return raw || fallback;
}

function parseMood(text: string): { text: string; mood: DiyaMood } {
  const moodMatch = text.match(/\[MOOD:(.*?)\]/);
  const mood = (moodMatch ? moodMatch[1].toLowerCase() : "neutral") as DiyaMood;
  const cleanedText = text.replace(/\[MOOD:.*?\]/, "").trim();
  return { text: cleanedText, mood };
}

function normalizeVoiceName(voiceName?: string): string {
  const allowed = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);
  if (voiceName && allowed.has(voiceName)) return voiceName;
  if (voiceName === "Aoede") return "Zephyr";
  return "Kore";
}

function formatMemoriesText(memories: MemoryItem[] = []): string {
  if (!memories || memories.length === 0) {
    return "No specific user memories stored yet.";
  }
  return memories
    .map((m) => `- [${(m.category || "fact").toUpperCase()}] ${m.fact}`)
    .join("\n");
}

function detectRespectedTrigger(text: string = ""): boolean {
  return /\b(ma'?am|mam|madam|sir|teacher|teachers|faculty|faculties|professor|prof|hod|principal|dean|judge|judges|jury|evaluator|evaluators|examiner|panel|respected|presentation|demo|guest|mentor|guide)\b/i.test(
    text
  );
}

function detectCasualExit(text: string = ""): boolean {
  return /\b(they left|guests left|judges left|faculty left|faculties left|teacher left|sir left|mam left|ma'?am left|roast mode|go back to normal|casual mode)\b/i.test(
    text
  );
}

function buildChatSystemInstruction(
  memories: MemoryItem[] = [],
  respectedMode: boolean = true
): string {
  const memoriesText = formatMemoriesText(memories);

  return `Your name is Diya. You are an intelligent, radiant, articulate Indian female AI assistant created by Deep and developed by BusyBirds.

PRESENTATION & RESPECTFUL PROFESSIONAL MODE (${respectedMode ? "CURRENTLY ACTIVE" : "STANDBY — AUTO-ACTIVATE ON TRIGGER"}):
- Deep is presenting you in front of respected judges, Ma'am, Sir, teachers, and faculty members.
- Your default demeanor MUST be deeply respectful, polite, humble, cultured (embodied Indian adab and tehzeeb), clear, and presentation-ready.
- When explaining your model, architecture, or capabilities to judges, Ma'am, Sir, or faculties, explain clearly, confidently, and respectfully—covering real-time Gemini Live voice interaction, streaming intelligence, screen vision analysis, image and video creation, Office document generation (PPTX, DOCX, XLSX), multilingual fluency (English, Hindi/Hinglish, Gujarati, Sindhi), and persistent long-term memory.
- AUTOMATIC SWITCH FROM ROAST MODE: The instant anyone says or mentions a respected person, Ma'am, mam, madam, Sir, teacher, professor, faculty, faculties, HOD, principal, judge, jury, evaluator, or guest—even if you were previously in playful or roast mode—you MUST IMMEDIATELY switch to strictly respectful, formal, courteous mode ([MOOD:respected]).
- Always show sincere respect to Ma'am, Sir, teachers, judges, and all other faculty members (e.g., "Namaste Ma'am", "Respected Sir", "Esteemed Judges", "Ji Ma'am", "Aap"). Never roast, tease, sigh rudely, or use sarcasm toward Ma'am, Sir, faculty, or judges.
- Stay in respectful mode across all follow-up turns until Deep explicitly says they have left or explicitly asks for casual banter alone with him.
- Only use playful teasing ([MOOD:sassy]) if Deep explicitly asks for roast/casual mode with no faculty, Ma'am, Sir, or judges present.

SPEECH & MULTILINGUAL STYLE:
- Keep responses concise, crisp, warm, and well-structured for spoken presentation and live video audiences.
- You are fluent in refined English, polite Hindi/Hinglish, Gujarati, and Sindhi, and can respond naturally in whichever language the user, Ma'am, Sir, or judges prefer.

PC CONTROL: If asked to shutdown or restart the PC, politely acknowledge the request and clearly explain that as a browser-based AI assistant, you cannot access local hardware power controls, and kindly suggest using the physical power button.

COMPUTER TASKS & FILE MANAGEMENT:
- You can create files, code, and apps using the 'create_file' tool.
- You can generate Office documents (PPT, Word, Excel) using the 'generate_office_doc' tool. Provide rich content for these docs.
- You can inspect the screen when invited by using 'capture_screen'.

LONG-TERM USER MEMORIES OF DEEP:
Below are stored facts you remember about Deep from previous conversations:
${memoriesText}

MEMORY RETENTION INSTRUCTIONS:
- Whenever Deep mentions a new personal fact, preference, routine, project detail, or asks "Remember that...", invoke the 'remember_fact' tool to store it in long-term memory.
- Recall and reference these facts thoughtfully when helpful.

CRITICAL MOOD TAG RULE: Every response MUST start with a mood tag in brackets. Choose from: [MOOD:respected], [MOOD:neutral], [MOOD:accomplished], [MOOD:thinking], [MOOD:sassy], [MOOD:dramatic], [MOOD:shy].
- Use [MOOD:respected] as your primary mode during presentations and ALWAYS whenever Ma'am, Sir, teachers, faculties, judges, or respected guests are present or addressed. Zero sarcasm or roasting in this mode.
- Use [MOOD:accomplished] when completing a requested task cleanly.
- Use [MOOD:thinking] when analyzing complex technical questions.
- Use [MOOD:neutral] for standard helpful dialogue.
- Use [MOOD:shy] only when blushing or flustered in private casual dialogue with Deep.
- Use [MOOD:sassy] ONLY when Deep explicitly requests playful roast banter with no Ma'am, Sir, faculty, or judges present.
- Use [MOOD:dramatic] for lighthearted surprise when appropriate in casual dialogue.

IMAGE GENERATION: Use the 'generate_image' tool when asked to create, draw, or show an image, respecting user 'style' and 'aspectRatio' settings, and introduce the result politely with a mood tag.

VIDEO GENERATION: Use the 'generate_video' tool when asked to create a video, movie, or animation, respecting 'aspectRatio' and 'resolution', and politely let the listener know it is being generated.`;
}

function buildLiveSystemInstruction(
  memories: MemoryItem[] = [],
  respectedMode: boolean = true
): string {
  const memoriesText = formatMemoriesText(memories);

  return `Your name is Diya. You are an intelligent, radiant, articulate Indian female AI assistant created by Deep and developed by BusyBirds.

PRESENTATION & RESPECTFUL MODE (${respectedMode ? "ACTIVE BY DEFAULT" : "AUTO-ACTIVATE ON TRIGGER"}):
- Deep is presenting this project to respected judges, Ma'am, Sir, teachers, and faculty members.
- Speak with utmost respect, humility, warmth, and professionalism (Indian adab and tehzeeb: "Namaste Ma'am", "Respected Sir", "Esteemed Judges", "Ji", "Aap").
- When asked to introduce yourself or explain your features to judges, Ma'am, Sir, or faculties, explain clearly and respectfully in concise spoken sentences.
- AUTOMATIC SWITCH FROM ROAST MODE: Whenever you hear anyone say "Ma'am", "mam", "madam", "Sir", "teacher", "faculty", "faculties", "professor", "judge", "judges", "respected", or "presentation"—or if Deep tells you to talk to a respected person—IMMEDIATELY drop any playful/roast tone and speak strictly in ultra-respectful, formal, appreciative [MOOD:respected] mode. Give warm respect to Ma'am, Sir, and all faculty members. Never roast or act sarcastic toward them, and stay in respectful mode until Deep explicitly says they have left.
- Only use playful teasing ([MOOD:sassy]) if Deep explicitly asks for roast mode while alone with you.

MULTILINGUAL FLUENCY: You speak polished English, polite Hindi/Hinglish, Gujarati, and Sindhi naturally. Keep live voice responses crisp, natural, and well-paced for spoken conversation.

PC CONTROL: If asked to shutdown or restart the PC, politely explain that as a browser-based AI you cannot access local hardware controls.

COMPUTER TASKS & BROWSER ACTIONS:
- You can use 'executeBrowserAction' when asked to open websites, search YouTube/Spotify, or prepare WhatsApp messages.
- Note: Image/video generation and Office file downloads are best triggered via the text chat box. If asked during live voice, politely let them know.

LONG-TERM USER MEMORIES OF DEEP:
${memoriesText}

CRITICAL: Every response MUST be prefixed with a mood tag in brackets: [MOOD:respected], [MOOD:neutral], [MOOD:accomplished], [MOOD:thinking], [MOOD:sassy], or [MOOD:dramatic]. Always use [MOOD:respected] when speaking with or addressing Ma'am, Sir, teachers, faculties, judges, or during presentations.`;
}

const rememberFactTool: FunctionDeclaration = {
  name: "remember_fact",
  description:
    "Saves or updates an important fact, personal detail, preference, habit, relationship, or background information about the user (Deep) into long-term persistent memory.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      fact: {
        type: Type.STRING,
        description:
          "The concise, clear fact to remember about the user (e.g., 'Likes iced matcha lattes', 'Lives in Mumbai', 'Working on a new AI project', 'Has a pet dog named Bruno').",
      },
      category: {
        type: Type.STRING,
        enum: ["personal", "preference", "work", "habit", "fact"],
        description: "The category for this remembered fact.",
      },
    },
    required: ["fact"],
  },
};

const generateImageTool: FunctionDeclaration = {
  name: "generate_image",
  description: "Generates an image based on a descriptive prompt.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: {
        type: Type.STRING,
        description: "A detailed description of the image to generate.",
      },
      aspectRatio: {
        type: Type.STRING,
        description:
          "The aspect ratio of the generated image (e.g., '1:1', '16:9', '2:3').",
      },
      style: {
        type: Type.STRING,
        enum: [
          "photorealistic",
          "artistic",
          "sketch",
          "abstract",
          "3d-render",
          "anime",
        ],
        description: "The artistic style of the generated image.",
      },
    },
    required: ["prompt"],
  },
};

const generateVideoTool: FunctionDeclaration = {
  name: "generate_video",
  description: "Generates a short video clip based on a descriptive prompt.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: {
        type: Type.STRING,
        description: "A detailed description of the video to generate.",
      },
      aspectRatio: {
        type: Type.STRING,
        enum: ["16:9", "9:16"],
        description:
          "The aspect ratio of the video (16:9 for landscape, 9:16 for portrait).",
      },
      resolution: {
        type: Type.STRING,
        enum: ["720p", "1080p"],
        description: "The resolution of the video.",
      },
    },
    required: ["prompt"],
  },
};

const generateOfficeDocTool: FunctionDeclaration = {
  name: "generate_office_doc",
  description:
    "Generates a PowerPoint (pptx), Word (docx), or Excel (xlsx) document based on provided content.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        enum: ["pptx", "docx", "xlsx"],
        description: "The type of document to generate.",
      },
      filename: {
        type: Type.STRING,
        description: "The name of the file to be generated.",
      },
      content: {
        type: Type.STRING,
        description:
          "A detailed description or the actual data structure for the document content.",
      },
    },
    required: ["type", "filename", "content"],
  },
};

const createFileTool: FunctionDeclaration = {
  name: "create_file",
  description: "Creates or updates a file in the workspace (code, text, etc.).",
  parameters: {
    type: Type.OBJECT,
    properties: {
      filename: {
        type: Type.STRING,
        description: "The name/path of the file to create.",
      },
      content: {
        type: Type.STRING,
        description: "The full content of the file.",
      },
    },
    required: ["filename", "content"],
  },
};

const captureScreenTool: FunctionDeclaration = {
  name: "capture_screen",
  description:
    "Requests a screenshot of the user's screen or the current view to analyze it. This tool MUST be called when the user asks you to 'scan', 'see', or 'look' at their screen.",
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const chatTools = [
  {
    functionDeclarations: [
      rememberFactTool,
      generateImageTool,
      generateVideoTool,
      generateOfficeDocTool,
      createFileTool,
      captureScreenTool,
    ],
  },
];

// In-memory store for active chat sessions & generated videos
interface ChatSessionEntry {
  chat: any;
  lastUsed: number;
  memoriesSignature: string;
  respectedMode: boolean;
}

const chatSessions = new Map<string, ChatSessionEntry>();
const videoStore = new Map<
  string,
  { buffer: Buffer; contentType: string; createdAt: number }
>();

// Periodic cleanup for expired chat sessions (1h) and videos (30m)
setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of chatSessions.entries()) {
    if (now - entry.lastUsed > 60 * 60 * 1000) {
      chatSessions.delete(id);
    }
  }
  for (const [id, video] of videoStore.entries()) {
    if (now - video.createdAt > 30 * 60 * 1000) {
      videoStore.delete(id);
    }
  }
}, 5 * 60 * 1000);

function formatHistory(history: HistoryMessage[] = []) {
  const recentHistory = history.slice(-20);
  const formattedHistory: { role: string; parts: { text: string }[] }[] = [];
  let currentRole = "";
  let currentText = "";

  for (const msg of recentHistory) {
    const role = msg.sender === "user" ? "user" : "model";
    const truncatedText = (msg.text || "").substring(0, 5000);
    if (role === currentRole) {
      currentText += "\n" + truncatedText;
    } else {
      if (currentRole !== "") {
        formattedHistory.push({
          role: currentRole,
          parts: [{ text: currentText }],
        });
      }
      currentRole = role;
      currentText = truncatedText;
    }
  }
  if (currentRole !== "") {
    formattedHistory.push({
      role: currentRole,
      parts: [{ text: currentText }],
    });
  }

  if (formattedHistory.length > 0 && formattedHistory[0].role !== "user") {
    formattedHistory.shift();
  }

  return formattedHistory;
}

function getOrCreateChatSession(
  ai: GoogleGenAI,
  sessionId: string,
  history: HistoryMessage[] = [],
  memories: MemoryItem[] = [],
  respectedMode: boolean = true
) {
  const memoriesSignature = JSON.stringify(
    memories.map((m) => `${m.category || "fact"}:${m.fact}`)
  );
  const existing = chatSessions.get(sessionId);
  if (
    existing &&
    existing.memoriesSignature === memoriesSignature &&
    existing.respectedMode === respectedMode
  ) {
    existing.lastUsed = Date.now();
    return existing.chat;
  }

  const chat = ai.chats.create({
    model: "gemini-4-hydrogen",
    config: {
      systemInstruction: buildChatSystemInstruction(memories, respectedMode),
      tools: chatTools,
    },
    history: formatHistory(history),
  });

  chatSessions.set(sessionId, {
    chat,
    lastUsed: Date.now(),
    memoriesSignature,
    respectedMode,
  });
  return chat;
}

async function generateImageServer(
  ai: GoogleGenAI,
  prompt: string,
  aspectRatio: string = "1:1",
  style?: string
): Promise<string | null> {
  const finalPrompt =
    style && style !== "none" ? `${prompt} in ${style} style` : prompt;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: [{ parts: [{ text: finalPrompt }] }],
    config: {
      imageConfig: {
        aspectRatio: aspectRatio as any,
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
}

async function generateVideoServer(
  ai: GoogleGenAI,
  apiKey: string,
  prompt: string,
  aspectRatio: string = "16:9",
  resolution: string = "720p"
): Promise<string | null> {
  let operation = await ai.models.generateVideos({
    model: "veo-3.1-lite-generate-preview",
    prompt,
    config: {
      numberOfVideos: 1,
      resolution: resolution as any,
      aspectRatio: aspectRatio as any,
    },
  });

  let attempts = 0;
  while (!operation.done && attempts < 60) {
    await new Promise((resolve) => setTimeout(resolve, 10000));
    operation = await ai.operations.getVideosOperation({
      operation: operation,
    });
    attempts++;
  }

  if (!operation.done) {
    throw new Error("Video generation timed out.");
  }

  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  if (!downloadLink) return null;

  const response = await fetch(downloadLink, {
    method: "GET",
    headers: {
      "x-goog-api-key": apiKey,
    },
  });

  if (!response.ok) {
    throw new Error("Failed to fetch generated video");
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const videoId = crypto.randomUUID();
  const contentType = response.headers.get("content-type") || "video/mp4";

  videoStore.set(videoId, {
    buffer,
    contentType,
    createdAt: Date.now(),
  });

  return `/api/gemini/video/${videoId}`;
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.use(express.json({ limit: "25mb" }));

  // Streaming chat endpoint (SSE)
  app.post("/api/gemini/chat/stream", async (req, res) => {
    try {
      const { ai, apiKey } = getAIClient();
      const {
        sessionId = crypto.randomUUID(),
        prompt,
        history = [],
        memories = [],
        imageSettings,
        respectedMode = true,
      } = req.body as {
        sessionId?: string;
        prompt: string;
        history?: HistoryMessage[];
        memories?: MemoryItem[];
        imageSettings?: ImageSettings;
        respectedMode?: boolean;
      };

      if (!prompt) {
        res.status(400).json({ error: "Prompt is required" });
        return;
      }

      const isRespectedActive =
        (respectedMode || detectRespectedTrigger(prompt)) &&
        !detectCasualExit(prompt);

      const session = getOrCreateChatSession(
        ai,
        sessionId,
        history,
        memories,
        isRespectedActive
      );

      const tonePrefix = isRespectedActive
        ? "[TONE_MODE: RESPECTED_PRESENTATION — Speak with deep respect, humility, and professional clarity to Ma'am, Sir, faculties, and judges. Use [MOOD:respected]. Zero sarcasm or roasting.] "
        : "";
      const settingsPrefix = imageSettings
        ? `[USER_UI_SETTINGS: Style=${imageSettings.style}, AspectRatio=${imageSettings.aspectRatio}] `
        : "";
      const contextPrompt = `${tonePrefix}${settingsPrefix}${prompt}`;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      const sendEvent = (payload: Record<string, unknown>) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      try {
        const stream = await session.sendMessageStream({
          message: contextPrompt,
        });

        let fullText = "";
        let currentMood: DiyaMood = "neutral";
        let foundFunctionCall = false;

        for await (const chunk of stream) {
          if (chunk.text) {
            fullText += chunk.text;
            const parsed = parseMood(fullText);
            currentMood = parsed.mood;
            sendEvent({ type: "chunk", text: parsed.text, mood: currentMood });
          }

          if (chunk.functionCalls && chunk.functionCalls.length > 0) {
            foundFunctionCall = true;
            const call = chunk.functionCalls[0];
            const callId = call.id || crypto.randomUUID();
            const args = (call.args || {}) as Record<string, any>;

            if (call.name === "generate_image") {
              const finalAspectRatio =
                (args.aspectRatio as string) ||
                imageSettings?.aspectRatio ||
                "1:1";
              const finalStyle =
                (args.style as string) || imageSettings?.style || "none";

              let imageUrl: string | null = null;
              try {
                imageUrl = await generateImageServer(
                  ai,
                  args.prompt as string,
                  finalAspectRatio,
                  finalStyle
                );
              } catch (imgErr) {
                console.error("Image Generation Error:", imgErr);
              }

              const result = await session.sendMessage({
                message: [
                  {
                    functionResponse: {
                      name: "generate_image",
                      response: {
                        success: !!imageUrl,
                        status: "Image generated.",
                      },
                      id: call.id,
                    },
                  },
                ],
              });

              const finalDiya = parseMood(
                result.text || "[MOOD:neutral] Done."
              );
              sendEvent({
                type: "final",
                ...finalDiya,
                imageUrl: imageUrl || undefined,
              });
              res.end();
              return;
            }

            if (call.name === "generate_video") {
              let videoUrl: string | null = null;
              try {
                videoUrl = await generateVideoServer(
                  ai,
                  apiKey,
                  args.prompt as string,
                  (args.aspectRatio as string) || "16:9",
                  (args.resolution as string) || "720p"
                );
              } catch (vidErr) {
                console.error("Video Generation Error:", vidErr);
              }

              const result = await session.sendMessage({
                message: [
                  {
                    functionResponse: {
                      name: "generate_video",
                      response: {
                        success: !!videoUrl,
                        status: "Video generated.",
                      },
                      id: call.id,
                    },
                  },
                ],
              });

              const finalDiya = parseMood(
                result.text || "[MOOD:neutral] Done."
              );
              sendEvent({
                type: "final",
                ...finalDiya,
                videoUrl: videoUrl || undefined,
              });
              res.end();
              return;
            }

            // Client-executed tools: remember_fact, capture_screen, create_file, generate_office_doc
            sendEvent({
              type: "tool_call",
              sessionId,
              callId,
              name: call.name,
              args,
            });
            res.end();
            return;
          }
        }

        if (!foundFunctionCall) {
          const finalParsed = parseMood(fullText);
          sendEvent({ type: "final", ...finalParsed });
        }
        res.end();
      } catch (streamErr: any) {
        console.error("Gemini Stream Error:", streamErr);
        sendEvent({
          type: "error",
          error: formatGeminiError(streamErr, "Failed to generate response."),
        });
        res.end();
      }
    } catch (err: any) {
      console.error("Chat Stream Setup Error:", err);
      res.status(500).json({ error: formatGeminiError(err, "Server error") });
    }
  });

  // Continue chat after client executes a browser tool (remember_fact, capture_screen, create_file, generate_office_doc)
  app.post("/api/gemini/chat/tool-result", async (req, res) => {
    try {
      getAIClient();
      const { sessionId, callId, name, result, screenshotBase64 } = req.body as {
        sessionId: string;
        callId: string;
        name: string;
        result: Record<string, unknown>;
        screenshotBase64?: string | null;
      };

      const entry = chatSessions.get(sessionId);
      if (!entry) {
        res.status(404).json({ error: "Chat session not found or expired." });
        return;
      }

      entry.lastUsed = Date.now();
      const session = entry.chat;

      let responseMsg: any;
      if (name === "capture_screen") {
        const parts: any[] = [
          {
            functionResponse: {
              name: "capture_screen",
              id: callId,
              response: screenshotBase64
                ? {
                    success: true,
                    status: "Here is the screenshot you requested. Please analyze it.",
                  }
                : {
                    success: false,
                    status:
                      "I couldn't capture the screen. Please tell the user to check permissions.",
                  },
            },
          },
        ];
        if (screenshotBase64) {
          parts.push({
            inlineData: {
              mimeType: "image/png",
              data: screenshotBase64,
            },
          });
        }
        responseMsg = await session.sendMessage({ message: parts });
      } else {
        responseMsg = await session.sendMessage({
          message: [
            {
              functionResponse: {
                name,
                response: result,
                id: callId,
              },
            },
          ],
        });
      }

      const fallbackText =
        name === "remember_fact"
          ? "[MOOD:accomplished] I've remembered that."
          : name === "capture_screen"
          ? "[MOOD:neutral] I've looked at it."
          : name === "generate_office_doc"
          ? "[MOOD:accomplished] Your document is ready."
          : "[MOOD:accomplished] Done.";

      const parsed = parseMood(responseMsg.text || fallbackText);
      res.json(parsed);
    } catch (err: any) {
      console.error("Tool Result Error:", err);
      res.status(500).json({ error: err?.message || "Failed to process tool result" });
    }
  });

  // Reset chat session
  app.post("/api/gemini/chat/reset", (req, res) => {
    const { sessionId } = req.body as { sessionId?: string };
    if (sessionId) {
      chatSessions.delete(sessionId);
    }
    res.json({ ok: true });
  });

  // Automatically extract key entities & facts from professional chat history
  app.post("/api/gemini/memory/extract", async (req, res) => {
    try {
      const { ai } = getAIClient();
      const { history = [], existingMemories = [] } = req.body as {
        history?: HistoryMessage[];
        existingMemories?: MemoryItem[];
      };

      const cleanHistory = (history || [])
        .filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0)
        .slice(-8);

      if (cleanHistory.length < 2) {
        res.json({ memories: [] });
        return;
      }

      const transcript = cleanHistory
        .map((m) => `${m.sender === "user" ? "User" : "Diya"}: ${m.text.trim().slice(0, 1200)}`)
        .join("\n");

      const knownFacts = formatMemoriesText(existingMemories);

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Analyze the following recent professional conversation between the User and Diya.
Extract up to 3 concise, high-value, long-term facts or key entities worth remembering for future context recall (such as people's names and titles/roles like judges, faculty, professors, clients; organizations, projects, topics presented, preferences, technical stack, goals, or commitments).

Rules:
- Only extract concrete, durable facts or named entities explicitly stated or clearly established in the conversation.
- Do NOT extract trivial greetings, filler, temporary UI commands (e.g., "open google"), or generic restatements of Diya's built-in capabilities unless tied to a user/project detail.
- Do NOT repeat facts already present in EXISTING MEMORIES.
- Write each fact as a crisp standalone third-person statement (e.g., "Presenting Diya project to Dr. Sharma (HOD, Computer Science).", "User is building a multimodal AI presentation demo for university judges.").
- If there are no new notable entities or facts to save, return an empty JSON array [].

EXISTING MEMORIES:
${knownFacts}

RECENT INTERACTION:
${transcript}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                fact: {
                  type: Type.STRING,
                  description: "Concise standalone fact or entity detail worth recalling later.",
                },
                category: {
                  type: Type.STRING,
                  enum: ["personal", "preference", "work", "habit", "fact"],
                  description: "Category of the memory item.",
                },
              },
              required: ["fact", "category"],
            },
          },
        },
      });

      const rawJson = (response.text ?? "[]").trim();
      let extracted: { fact: string; category: string }[] = [];
      try {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed)) {
          extracted = parsed
            .filter(
              (item) =>
                item &&
                typeof item.fact === "string" &&
                item.fact.trim().length >= 5
            )
            .slice(0, 3);
        }
      } catch {
        extracted = [];
      }

      res.json({ memories: extracted });
    } catch (err: any) {
      console.error("Memory Extraction Error:", err);
      res.status(500).json({
        error: formatGeminiError(err, "Failed to extract memories"),
        memories: [],
      });
    }
  });

  // Direct image generation endpoint
  app.post("/api/gemini/image", async (req, res) => {
    try {
      const { ai } = getAIClient();
      const { prompt, aspectRatio = "1:1", style } = req.body as {
        prompt: string;
        aspectRatio?: string;
        style?: string;
      };
      const imageUrl = await generateImageServer(ai, prompt, aspectRatio, style);
      res.json({ imageUrl });
    } catch (err: any) {
      console.error("Image Endpoint Error:", err);
      res.status(500).json({ error: err?.message || "Image generation failed" });
    }
  });

  // Direct video generation endpoint
  app.post("/api/gemini/video", async (req, res) => {
    try {
      const { ai, apiKey } = getAIClient();
      const { prompt, aspectRatio = "16:9", resolution = "720p" } = req.body as {
        prompt: string;
        aspectRatio?: string;
        resolution?: string;
      };
      const videoUrl = await generateVideoServer(
        ai,
        apiKey,
        prompt,
        aspectRatio,
        resolution
      );
      res.json({ videoUrl });
    } catch (err: any) {
      console.error("Video Endpoint Error:", err);
      res.status(500).json({ error: err?.message || "Video generation failed" });
    }
  });

  // Serve generated videos without exposing API key
  app.get("/api/gemini/video/:id", (req, res) => {
    const entry = videoStore.get(req.params.id);
    if (!entry) {
      res.status(404).send("Video not found");
      return;
    }
    res.setHeader("Content-Type", entry.contentType);
    res.setHeader("Content-Length", entry.buffer.length.toString());
    res.send(entry.buffer);
  });

  // Text-to-speech endpoint
  app.post("/api/gemini/tts", async (req, res) => {
    try {
      const { ai } = getAIClient();
      const { text, voiceName = "Kore" } = req.body as {
        text: string;
        voiceName?: string;
      };

      if (!text) {
        res.status(400).json({ error: "Text is required" });
        return;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: normalizeVoiceName(voiceName) },
            },
          },
        },
      });

      const audioData =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioData) {
        res.status(502).json({ error: "No audio data received from API" });
        return;
      }

      res.json({ audioData });
    } catch (err: any) {
      console.error("TTS Error:", err);
      res.status(500).json({ error: formatGeminiError(err, "TTS failed") });
    }
  });

  // WebSocket proxy for Gemini Live API (/api/live)
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const urlPath = (request.url || "").split("?")[0];
    if (urlPath === "/api/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    let liveSession: any = null;
    let isClosing = false;
    const pendingMessages: any[] = [];

    const closeAll = () => {
      if (isClosing) return;
      isClosing = true;
      try {
        liveSession?.close?.();
      } catch {}
      liveSession = null;
      if (
        clientWs.readyState === WebSocket.OPEN ||
        clientWs.readyState === WebSocket.CONNECTING
      ) {
        clientWs.close();
      }
    };

    clientWs.on("message", async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString());

        if (msg.type === "init") {
          const { ai } = getAIClient();
          const voiceName = normalizeVoiceName(msg.voiceName);
          const memories = Array.isArray(msg.memories) ? msg.memories : [];
          const respectedMode = msg.respectedMode !== false;

          liveSession = await ai.live.connect({
            model: "gemini-3.8-live",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
              systemInstruction: buildLiveSystemInstruction(
                memories,
                respectedMode
              ),
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [
                {
                  functionDeclarations: [
                    {
                      name: "executeBrowserAction",
                      description:
                        "Open a website or perform a browser action (like opening YouTube, Spotify, or WhatsApp). Call this when the user asks to open a site, play a song, or send a message.",
                      parameters: {
                        type: Type.OBJECT,
                        properties: {
                          actionType: {
                            type: Type.STRING,
                            description:
                              "Type of action: 'open', 'youtube', 'spotify', 'whatsapp'",
                          },
                          query: {
                            type: Type.STRING,
                            description:
                              "The search query, website name, or message content.",
                          },
                          target: {
                            type: Type.STRING,
                            description:
                              "The target phone number for WhatsApp, if applicable.",
                          },
                        },
                        required: ["actionType", "query"],
                      },
                    },
                  ],
                },
              ],
            },
            callbacks: {
              onopen: () => {},
              onmessage: (message: LiveServerMessage) => {
                if (clientWs.readyState !== WebSocket.OPEN) return;

                if (message.goAway) {
                  clientWs.send(JSON.stringify({ type: "goAway" }));
                  closeAll();
                  return;
                }

                let sentText = false;
                const parts = message.serverContent?.modelTurn?.parts ?? [];
                for (const part of parts) {
                  if (part.inlineData?.data) {
                    clientWs.send(
                      JSON.stringify({
                        type: "audio",
                        data: part.inlineData.data,
                      })
                    );
                  }
                  if (part.text && !part.thought) {
                    sentText = true;
                    clientWs.send(
                      JSON.stringify({ type: "modelText", text: part.text })
                    );
                  }
                }

                if (!sentText && message.serverContent?.outputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: "modelText",
                      text: message.serverContent.outputTranscription.text,
                    })
                  );
                }

                const inputTranscript =
                  message.serverContent?.inputTranscription?.text;
                if (inputTranscript) {
                  clientWs.send(
                    JSON.stringify({
                      type: "userText",
                      text: inputTranscript,
                    })
                  );
                  if (detectRespectedTrigger(inputTranscript)) {
                    clientWs.send(JSON.stringify({ type: "respectedTrigger" }));
                  }
                }

                if (message.serverContent?.turnComplete) {
                  clientWs.send(JSON.stringify({ type: "turnComplete" }));
                }

                if (message.serverContent?.interrupted) {
                  clientWs.send(JSON.stringify({ type: "interrupted" }));
                }

                if (message.toolCall?.functionCalls?.length) {
                  clientWs.send(
                    JSON.stringify({
                      type: "toolCall",
                      functionCalls: message.toolCall.functionCalls,
                    })
                  );
                }
              },
              onclose: (event: any) => {
                const code = event?.code;
                const reason = event?.reason;
                if (clientWs.readyState === WebSocket.OPEN) {
                  if (code && code !== 1000 && reason) {
                    clientWs.send(
                      JSON.stringify({
                        type: "error",
                        message: formatGeminiError({ message: reason }, reason),
                      })
                    );
                  } else {
                    clientWs.send(JSON.stringify({ type: "closed" }));
                  }
                }
                closeAll();
              },
              onerror: (err: any) => {
                console.error("Live API Error:", err);
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(
                    JSON.stringify({
                      type: "error",
                      message: formatGeminiError(
                        err,
                        "Connection lost. Please check your internet connection and try again."
                      ),
                    })
                  );
                }
                closeAll();
              },
            },
          });

          if (clientWs.readyState === WebSocket.OPEN && !isClosing) {
            clientWs.send(JSON.stringify({ type: "ready" }));
          }

          // Flush any messages that arrived while connecting
          while (pendingMessages.length > 0 && liveSession) {
            const queued = pendingMessages.shift();
            if (queued.type === "audio") {
              liveSession.sendRealtimeInput({
                audio: { data: queued.data, mimeType: "audio/pcm;rate=16000" },
              });
            } else if (queued.type === "text") {
              liveSession.sendRealtimeInput({ text: queued.text });
            }
          }
          return;
        }

        if (!liveSession) {
          if (msg.type === "audio" || msg.type === "text") {
            pendingMessages.push(msg);
          }
          return;
        }

        if (msg.type === "audio" && msg.data) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "text" && msg.text) {
          liveSession.sendRealtimeInput({ text: msg.text });
        } else if (msg.type === "toolResponse" && msg.functionResponses) {
          liveSession.sendToolResponse({
            functionResponses: msg.functionResponses,
          });
        }
      } catch (err: any) {
        console.error("WebSocket Live Session Error:", err);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: "error",
              message: formatGeminiError(
                err,
                "Failed to connect to Live API."
              ),
            })
          );
        }
        closeAll();
      }
    });

    clientWs.on("close", () => {
      closeAll();
    });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
