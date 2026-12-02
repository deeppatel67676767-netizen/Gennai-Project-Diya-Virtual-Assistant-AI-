import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Mic,
  MicOff,
  Loader2,
  Volume2,
  VolumeX,
  Keyboard,
  Send,
  Trash2,
  Settings,
  ListTodo,
  Plus,
  MessageSquare,
  Download,
  Wifi,
  WifiOff,
  Eye,
  Radio,
  Brain,
  X,
  Menu,
  ChevronDown,
  Home,
  LayoutGrid,
  History,
  Globe,
  Search,
  CalendarPlus,
  Code2,
  Sparkles,
  Activity,
  ArrowRight,
  ShieldCheck,
  Image as ImageIcon,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  getDiyaAudio,
  resetDiyaSession,
  DiyaMood,
  getDiyaStream,
  extractAndSaveMemoriesFromHistory,
} from "./services/geminiService";
import { processCommand } from "./services/commandService";
import { LiveSessionManager } from "./services/liveService";
import Visualizer, {
  VISUALIZER_THEMES,
  VisualizerThemeId,
} from "./components/Visualizer";
import { AnimeStyle } from "./components/AnimeDiyaAvatar";
import PermissionModal from "./components/PermissionModal";
import TaskBoard, { Task, Priority } from "./components/TaskBoard";
import MemoryBoard from "./components/MemoryBoard";
import { getMemories } from "./services/memoryService";
import SettingsModal from "./components/SettingsModal";
import Heartbeat from "./components/Heartbeat";
import { VirtualKeyboard } from "./components/VirtualKeyboard";
import { playPCM } from "./utils/audioUtils";
import { speakOffline } from "./utils/languageUtils";
import { motion, AnimatePresence } from "motion/react";
import cosmicBackdrop from "./assets/images/cosmic_glass_backdrop_1795763291180.jpg";

type AppState = "idle" | "listening" | "processing" | "speaking";
type ActiveTab = "home" | "chat" | "tools" | "tasks" | "history" | "memory";

interface ChatMessage {
  id: string;
  sender: "user" | "diya";
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  isStreaming?: boolean;
  timestamp?: number;
}

const moodStyles: Record<
  DiyaMood,
  { glow: string; text: string; label: string }
> = {
  neutral: {
    glow: "rgba(99, 102, 241, 0.32)",
    text: "text-indigo-200",
    label: "Balanced",
  },
  sassy: {
    glow: "rgba(232, 121, 249, 0.34)",
    text: "text-fuchsia-200",
    label: "Playful",
  },
  accomplished: {
    glow: "rgba(45, 212, 191, 0.32)",
    text: "text-teal-200",
    label: "Accomplished",
  },
  dramatic: {
    glow: "rgba(244, 114, 182, 0.36)",
    text: "text-pink-200",
    label: "Dramatic",
  },
  thinking: {
    glow: "rgba(168, 85, 247, 0.36)",
    text: "text-violet-200",
    label: "Thinking",
  },
  respected: {
    glow: "rgba(56, 189, 248, 0.34)",
    text: "text-cyan-100",
    label: "Respected / Presentation",
  },
  shy: {
    glow: "rgba(244, 114, 182, 0.32)",
    text: "text-rose-200",
    label: "Shy",
  },
};

const VOICES = [
  { name: "Kore", label: "Balanced", color: "bg-cyan-400" },
  { name: "Puck", label: "Energetic", color: "bg-indigo-400" },
  { name: "Charon", label: "Deep", color: "bg-violet-500" },
  { name: "Aoede", label: "Smooth", color: "bg-fuchsia-400" },
  { name: "Fenrir", label: "Rugged", color: "bg-slate-400" },
];

function isRespectedPrompt(text: string): boolean {
  return /\b(ma'?am|mam|madam|sir|teacher|teachers|faculty|faculties|professor|prof|hod|principal|dean|judge|judges|jury|evaluator|evaluators|examiner|panel|respected|vip|presentation|demo|guest|mentor|guide)\b/i.test(
    text
  );
}

function isCasualExitPrompt(text: string): boolean {
  return /\b(they left|guests left|judges left|faculty left|faculties left|teacher left|sir left|mam left|ma'?am left|roast mode|go back to normal|casual mode)\b/i.test(
    text
  );
}

export default function App() {
  const [appState, setAppState] = useState<AppState>("idle");
  const [respectedMode, setRespectedMode] = useState<boolean>(true);
  const [currentMood, setCurrentMood] = useState<DiyaMood>("respected");
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [error, setError] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState(
    () => localStorage.getItem("diya_voice") || "Kore"
  );
  const [showSettings, setShowSettings] = useState(false);
  const [soundCues, setSoundCues] = useState(
    () => localStorage.getItem("diya_sound_cues") === "true"
  );
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [memoryCount, setMemoryCount] = useState<number>(
    () => getMemories().length
  );
  const [avatarMode, setAvatarMode] = useState<"anime" | "hud">(() => {
    const saved = localStorage.getItem("diya_visual_mode_v2");
    return saved === "anime" ? "anime" : "hud";
  });
  const [animeStyle, setAnimeStyle] = useState<AnimeStyle>(() => {
    const saved = localStorage.getItem("diya_anime_style");
    return (saved as AnimeStyle) || "dynamic";
  });
  const [visualizerTheme, setVisualizerTheme] = useState<VisualizerThemeId>(() => {
    const saved = localStorage.getItem("diya_visualizer_theme");
    if (
      saved === "neon_pink" ||
      saved === "electric_blue" ||
      saved === "golden_hour" ||
      saved === "auto"
    ) {
      return saved;
    }
    return "auto";
  });
  const activeThemePalette =
    visualizerTheme !== "auto" ? VISUALIZER_THEMES[visualizerTheme] : null;
  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem("diya_tasks");
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    const handleMemoriesUpdated = (e: any) => {
      if (e.detail) {
        setMemoryCount(e.detail.length);
      } else {
        setMemoryCount(getMemories().length);
      }
    };
    window.addEventListener("diya_memories_updated", handleMemoriesUpdated);
    return () =>
      window.removeEventListener("diya_memories_updated", handleMemoriesUpdated);
  }, []);

  useEffect(() => {
    localStorage.setItem("diya_visual_mode_v2", avatarMode);
  }, [avatarMode]);

  useEffect(() => {
    localStorage.setItem("diya_anime_style", animeStyle);
  }, [animeStyle]);

  useEffect(() => {
    localStorage.setItem("diya_visualizer_theme", visualizerTheme);
  }, [visualizerTheme]);

  useEffect(() => {
    localStorage.setItem("diya_tasks", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("diya_voice", selectedVoice);
  }, [selectedVoice]);

  useEffect(() => {
    localStorage.setItem("diya_sound_cues", String(soundCues));
  }, [soundCues]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem("diya_chat_history");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse chat history", e);
      }
    }
    return [];
  });
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
    localStorage.setItem("diya_chat_history", JSON.stringify(messages));
  }, [messages]);

  const [recentLearnedCount, setRecentLearnedCount] = useState(0);
  const learnedTimerRef = useRef<number | null>(null);
  const isExtractingRef = useRef(false);
  const respectedModeRef = useRef(respectedMode);

  useEffect(() => {
    respectedModeRef.current = respectedMode;
  }, [respectedMode]);

  const runAutoMemoryExtraction = useCallback(
    async (
      historySnapshot: { sender: "user" | "diya"; text: string }[],
      isProfessional: boolean
    ) => {
      if (!isProfessional || isExtractingRef.current) return;
      isExtractingRef.current = true;
      try {
        const added = await extractAndSaveMemoriesFromHistory(historySnapshot);
        if (added.length > 0) {
          setRecentLearnedCount(added.length);
          if (learnedTimerRef.current) {
            window.clearTimeout(learnedTimerRef.current);
          }
          learnedTimerRef.current = window.setTimeout(() => {
            setRecentLearnedCount(0);
          }, 4500);
        }
      } finally {
        isExtractingRef.current = false;
      }
    },
    []
  );

  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    if (liveSessionRef.current) {
      liveSessionRef.current.isMuted = isMuted;
    }
  }, [isMuted]);

  const [showKeyboardTools, setShowKeyboardTools] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [imageSettings, setImageSettings] = useState({
    aspectRatio: "1:1",
    style: "none",
  });
  const [showCustomRatio, setShowCustomRatio] = useState(false);
  const [customRatio, setCustomRatio] = useState("");
  const [inputLanguage, setInputLanguage] = useState<"en" | "gu" | "sd">("en");
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const liveSessionRef = useRef<LiveSessionManager | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, appState, activeTab]);

  const handleTextCommand = useCallback(
    async (finalTranscript: string) => {
      if (!finalTranscript.trim()) {
        setAppState("idle");
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          sender: "user",
          text: finalTranscript,
          timestamp: Date.now(),
        },
      ]);

      let activeRespected = respectedMode;
      if (isRespectedPrompt(finalTranscript)) {
        activeRespected = true;
        setRespectedMode(true);
        setCurrentMood("respected");
      } else if (isCasualExitPrompt(finalTranscript)) {
        activeRespected = false;
        setRespectedMode(false);
        setCurrentMood("neutral");
      }

      if (isSessionActive && liveSessionRef.current) {
        liveSessionRef.current.respectedMode = activeRespected;
        liveSessionRef.current.sendText(finalTranscript);
        return;
      }

      setAppState("processing");
      if (!activeRespected) {
        setCurrentMood("thinking");
      }

      const commandResult = processCommand(finalTranscript);

      if (commandResult.isBrowserAction) {
        const responseText = commandResult.action;
        setCurrentMood(activeRespected ? "respected" : "accomplished");
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString() + "-z",
            sender: "diya",
            text: responseText,
            timestamp: Date.now(),
          },
        ]);

        if (!isMuted) {
          try {
            setAppState("speaking");
            const audioBase64 = await getDiyaAudio(responseText, selectedVoice);
            if (audioBase64) {
              await playPCM(audioBase64);
            }
          } catch (ttsErr) {
            console.error("TTS Playback Error:", ttsErr);
          }
        }

        setAppState("idle");

        setTimeout(() => {
          if (commandResult.url) {
            window.open(commandResult.url, "_blank");
          }
        }, 1200);
      } else {
        const diyaId = Date.now().toString() + "-z";
        try {
          setAppState("processing");
          if (!activeRespected) {
            setCurrentMood("thinking");
          }

          setMessages((prev) => [
            ...prev,
            {
              id: diyaId,
              sender: "diya",
              text: "",
              isStreaming: true,
              timestamp: Date.now(),
            },
          ]);

          let finalDiyaResponse: any = null;
          const stream = getDiyaStream(
            finalTranscript,
            messagesRef.current.slice(0, -1),
            imageSettings,
            activeRespected
          );

          for await (const chunk of stream) {
            finalDiyaResponse = chunk;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === diyaId
                  ? {
                      ...m,
                      text: chunk.text,
                      imageUrl: chunk.imageUrl || m.imageUrl,
                      videoUrl: chunk.videoUrl || m.videoUrl,
                    }
                  : m
              )
            );

            if (activeRespected) {
              setCurrentMood("respected");
            } else if (chunk.mood) {
              setCurrentMood(chunk.mood);
            }
          }

          setMessages((prev) =>
            prev.map((m) =>
              m.id === diyaId ? { ...m, isStreaming: false } : m
            )
          );

          if (finalDiyaResponse?.text) {
            const isProfessionalTurn =
              activeRespected || finalDiyaResponse.mood === "respected";
            const prior = messagesRef.current.filter((m) => m.id !== diyaId);
            const hasLatestUser =
              prior.length > 0 &&
              prior[prior.length - 1].sender === "user" &&
              prior[prior.length - 1].text === finalTranscript;
            const historySnapshot = [
              ...prior,
              ...(hasLatestUser
                ? []
                : [{ sender: "user" as const, text: finalTranscript }]),
              { sender: "diya" as const, text: finalDiyaResponse.text },
            ];
            void runAutoMemoryExtraction(historySnapshot, isProfessionalTurn);
          }

          if (finalDiyaResponse && !isMuted) {
            setAppState("speaking");
            const audioBase64 = await getDiyaAudio(
              finalDiyaResponse.text,
              selectedVoice
            );
            if (audioBase64) {
              await playPCM(audioBase64);
            }
          }
        } catch (err: any) {
          console.error("Command Error:", err);
          setError(
            err?.message ||
              "I encountered a brief connection issue. Please try asking again."
          );
          setCurrentMood("dramatic");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === diyaId
                ? {
                    ...m,
                    text: "Apologies, something went wrong while responding.",
                    isStreaming: false,
                  }
                : m
            )
          );
        }
        setAppState("idle");
      }
    },
    [
      isMuted,
      isSessionActive,
      imageSettings,
      respectedMode,
      selectedVoice,
      runAutoMemoryExtraction,
    ]
  );

  useEffect(() => {
    return () => {
      if (liveSessionRef.current) {
        liveSessionRef.current.stop();
      }
    };
  }, []);

  const toggleListening = async () => {
    if (isSessionActive) {
      setIsSessionActive(false);
      setCurrentMood(respectedMode ? "respected" : "neutral");
      if (liveSessionRef.current) {
        liveSessionRef.current.stop();
        liveSessionRef.current = null;
      }
      setAppState("idle");
      resetDiyaSession();
    } else {
      try {
        setIsSessionActive(true);
        setCurrentMood(respectedMode ? "respected" : "neutral");
        resetDiyaSession();

        const session = new LiveSessionManager();
        session.isMuted = isMuted;
        session.respectedMode = respectedMode;
        session.setVoice(selectedVoice);
        liveSessionRef.current = session;

        session.onStateChange = (state) => {
          setAppState(state);
        };

        session.onMessage = (sender, text, messageId) => {
          setMessages((prev) => {
            if (messageId) {
              const existingIdx = prev.findIndex((m) => m.id === messageId);
              if (existingIdx !== -1) {
                const updated = [...prev];
                updated[existingIdx] = { ...updated[existingIdx], text };
                return updated;
              }
              return [
                ...prev,
                { id: messageId, sender, text, timestamp: Date.now() },
              ];
            }
            return [
              ...prev,
              {
                id: Date.now().toString() + "-" + sender,
                sender,
                text,
                timestamp: Date.now(),
              },
            ];
          });
        };

        session.onMoodChange = (mood) => {
          if (mood === "respected") {
            setRespectedMode(true);
            setCurrentMood("respected");
          } else if (respectedMode) {
            setCurrentMood("respected");
          } else {
            setCurrentMood(mood);
          }
        };

        session.onError = (msg) => {
          setError(msg);
          setCurrentMood("dramatic");
        };

        session.onClose = () => {
          setIsSessionActive(false);
          setAppState("idle");
          liveSessionRef.current = null;
        };

        session.onTurnComplete = () => {
          window.setTimeout(() => {
            void runAutoMemoryExtraction(
              messagesRef.current,
              respectedModeRef.current
            );
          }, 150);
        };

        session.onCommand = (url) => {
          setTimeout(() => {
            window.open(url, "_blank");
          }, 1000);
        };

        await session.start();
        setError(null);
      } catch (e) {
        console.error("Failed to start session", e);
        if (
          e instanceof Error &&
          (e.name === "NotAllowedError" ||
            e.message.toLowerCase().includes("permission") ||
            e.message.toLowerCase().includes("microphone"))
        ) {
          setShowPermissionModal(true);
        } else {
          setError(
            e instanceof Error && e.message
              ? e.message
              : "Unable to connect to the live stream. Please check your internet connection and try again."
          );
        }
        setIsSessionActive(false);
        setAppState("idle");
        setCurrentMood("dramatic");
      }
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;

    if (
      textInput.toLowerCase().startsWith("task:") ||
      textInput.toLowerCase().startsWith("t:")
    ) {
      const taskText = textInput.split(":").slice(1).join(":").trim();
      if (taskText) {
        setTasks((prev) => [
          {
            id: Date.now().toString(),
            text: taskText,
            completed: false,
            priority: "Medium",
            createdAt: Date.now(),
          },
          ...prev,
        ]);
        setActiveTab("tasks");
        setTextInput("");
        return;
      }
    }

    handleTextCommand(textInput);
    setTextInput("");
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleUpdatePriority = (id: string, priority: Priority) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, priority } : t))
    );
  };

  const latestDiyaMessage = [...messages]
    .reverse()
    .find((m) => m.sender === "diya" && m.text.trim().length > 0);

  const memoryPercent = Math.min(
    100,
    Math.max(12, Math.round((memoryCount / 25) * 100))
  );

  const quickActions = [
    {
      label: "Open Browser",
      icon: <Globe size={18} className="text-cyan-200" />,
      action: () => handleTextCommand("open google"),
    },
    {
      label: "Open Apps",
      icon: <LayoutGrid size={18} className="text-indigo-200" />,
      action: () => handleTextCommand("open youtube"),
    },
    {
      label: "Search Anything",
      icon: <Search size={18} className="text-cyan-200" />,
      action: () => {
        setTextInput("Search ");
        inputRef.current?.focus();
      },
    },
    {
      label: "Create Task",
      icon: <CalendarPlus size={18} className="text-violet-200" />,
      action: () => {
        setTextInput("task: ");
        inputRef.current?.focus();
      },
    },
    {
      label: "Draw Art",
      icon: <ImageIcon size={18} className="text-pink-200" />,
      action: () => {
        setShowKeyboardTools(true);
        setTextInput("Draw a futuristic glowing neural garden");
        inputRef.current?.focus();
      },
    },
    {
      label: "Present Model",
      icon: <Code2 size={18} className="text-cyan-200" />,
      action: () =>
        handleTextCommand(
          "Respected Ma'am and judges are watching. Please introduce yourself and explain your multimodal architecture professionally."
        ),
    },
  ];

  const activityItems =
    messages.length > 0
      ? [...messages]
          .slice(-3)
          .reverse()
          .map((m) => ({
            id: m.id,
            title:
              m.text.length > 42 ? `${m.text.slice(0, 42).trim()}...` : m.text,
            sub: m.sender === "diya" ? "Diya Response" : "Deep Request",
            type: m.sender,
          }))
      : [
          {
            id: "act-1",
            title: "Presentation Mode Ready",
            sub: "Respectful tone active",
            type: "diya" as const,
          },
          {
            id: "act-2",
            title: `${memoryCount} Persistent Memories`,
            sub: "Loaded for context",
            type: "memory" as const,
          },
          {
            id: "act-3",
            title:
              tasks.length > 0
                ? `Next: ${tasks[0].text.slice(0, 28)}`
                : "No pending reminders",
            sub: tasks.length > 0 ? `${tasks[0].priority} Priority` : "All clear",
            type: "task" as const,
          },
        ];

  const promptSuggestions = [
    { label: "Explain to judges", prompt: "Explain this AI model to judges" },
    { label: "Plan my day", prompt: "Plan my day" },
    { label: "AI news", prompt: "Search latest AI news" },
    { label: "Glass city art", prompt: "Draw a cosmic glass city" },
    { label: "Save fact", prompt: "Remember I love clean UI" },
  ];

  return (
    <div className="h-[100dvh] w-screen bg-[#050714] text-white flex overflow-hidden relative select-none">
      {showPermissionModal && (
        <PermissionModal onClose={() => setShowPermissionModal(false)} />
      )}

      {/* Dark Cosmic Glass Backdrop + Flowing Water-Wave Ribbons */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <motion.img
          src={cosmicBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          animate={{
            scale: [1.06, 1.1, 1.06],
            x: [0, -14, 0],
            y: [0, 8, 0],
          }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="w-full h-full object-cover opacity-35 brightness-50 contrast-125 saturate-150"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 52% 45%, rgba(30, 41, 110, 0.35) 0%, rgba(7, 10, 28, 0.82) 55%, rgba(3, 5, 16, 0.96) 100%)",
          }}
        />
        <motion.div
          animate={{
            opacity: appState === "speaking" ? [0.35, 0.55, 0.35] : [0.18, 0.32, 0.18],
          }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 52% 45%, ${
              activeThemePalette
                ? activeThemePalette.ambientGlow
                : moodStyles[currentMood].glow
            } 0%, transparent 55%)`,
          }}
        />

        {/* Continuous Flowing Water-Wave Light Lines Across & Beside UI */}
        <div className="absolute inset-0 overflow-hidden opacity-75">
          <motion.svg
            viewBox="0 0 2400 720"
            preserveAspectRatio="none"
            animate={{ x: ["0%", "-50%"] }}
            transition={{
              duration: appState === "speaking" ? 7 : 14,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute inset-0 w-[200%] h-full"
          >
            <defs>
              <linearGradient id="bgWaterWaveCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={activeThemePalette ? activeThemePalette.primary : "rgba(56,189,248,0)"} stopOpacity={activeThemePalette ? 0 : undefined} />
                <stop offset="20%" stopColor={activeThemePalette ? activeThemePalette.accentHex : "rgba(103,232,249,0.55)"} stopOpacity={activeThemePalette ? 0.58 : undefined} />
                <stop offset="50%" stopColor={activeThemePalette ? activeThemePalette.secondaryHex : "rgba(167,139,250,0.65)"} stopOpacity={activeThemePalette ? 0.65 : undefined} />
                <stop offset="80%" stopColor={activeThemePalette ? activeThemePalette.accentHex : "rgba(56,189,248,0.55)"} stopOpacity={activeThemePalette ? 0.58 : undefined} />
                <stop offset="100%" stopColor={activeThemePalette ? activeThemePalette.primary : "rgba(56,189,248,0)"} stopOpacity={activeThemePalette ? 0 : undefined} />
              </linearGradient>
              <linearGradient id="bgWaterWaveSoft" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={activeThemePalette ? activeThemePalette.secondary : "rgba(192,132,252,0)"} stopOpacity={activeThemePalette ? 0 : undefined} />
                <stop offset="30%" stopColor={activeThemePalette ? activeThemePalette.secondaryHex : "rgba(192,132,252,0.45)"} stopOpacity={activeThemePalette ? 0.48 : undefined} />
                <stop offset="70%" stopColor={activeThemePalette ? activeThemePalette.accentHex : "rgba(125,211,252,0.5)"} stopOpacity={activeThemePalette ? 0.52 : undefined} />
                <stop offset="100%" stopColor={activeThemePalette ? activeThemePalette.secondary : "rgba(192,132,252,0)"} stopOpacity={activeThemePalette ? 0 : undefined} />
              </linearGradient>
            </defs>
            <path
              d="M0,330 C150,250 300,410 450,330 C600,250 750,410 900,330 C1050,250 1200,410 1350,330 C1500,250 1650,410 1800,330 C1950,250 2100,410 2250,330 C2325,290 2375,310 2400,330"
              fill="none"
              stroke="url(#bgWaterWaveCyan)"
              strokeWidth="2.4"
            />
            <path
              d="M0,380 C180,455 320,305 500,380 C680,455 820,305 1000,380 C1180,455 1320,305 1500,380 C1680,455 1820,305 2000,380 C2180,455 2320,305 2400,380"
              fill="none"
              stroke="url(#bgWaterWaveSoft)"
              strokeWidth="1.8"
            />
          </motion.svg>

          <motion.svg
            viewBox="0 0 2400 720"
            preserveAspectRatio="none"
            animate={{ x: ["-50%", "0%"] }}
            transition={{
              duration: appState === "speaking" ? 9 : 19,
              repeat: Infinity,
              ease: "linear",
            }}
            className="absolute inset-0 w-[200%] h-full"
          >
            <path
              d="M0,450 C200,375 400,525 600,450 C800,375 1000,525 1200,450 C1400,375 1600,525 1800,450 C2000,375 2200,525 2400,450"
              fill="none"
              stroke={activeThemePalette ? activeThemePalette.accentHex : "rgba(165,243,252,0.34)"}
              strokeOpacity={activeThemePalette ? "0.34" : undefined}
              strokeWidth="1.5"
            />
          </motion.svg>
        </div>
      </div>

      {/* Main Responsive Shell */}
      <div className="relative z-10 flex w-full h-full p-3 md:p-5 gap-4 md:gap-5 overflow-hidden">
        {/* Left Frosted Glass Sidebar (Collapsible via 3-line Menu button) */}
        <AnimatePresence initial={false}>
          {showSidebar && (
            <motion.aside
              key="left-sidebar"
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.2 }}
              className="fixed md:relative inset-y-3 left-3 md:inset-auto w-[228px] lg:w-[240px] h-[calc(100%-1.5rem)] md:h-full shrink-0 glass-panel rounded-[28px] p-4 flex flex-col justify-between gap-3 overflow-hidden z-40"
            >
              <div className="flex flex-col gap-3 min-h-0 flex-1">
                {/* Brand Identity + 3-Line Hide Menu Toggle */}
                <div className="flex items-start justify-between gap-2 px-1 pt-1 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-400 via-indigo-400 to-violet-500 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.65)] border border-white/40 shrink-0">
                      <Sparkles size={20} className="text-white" />
                    </div>
                    <div className="min-w-0">
                      <h1 className="text-xl font-bold tracking-tight text-white leading-none">
                        Diya
                      </h1>
                      <p className="text-[11px] text-white/70 mt-1 truncate">
                        Your AI Agent
                      </p>
                      <p className="text-[10px] font-medium text-emerald-300 mt-0.5 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                        <span>{isOnline ? "Online" : "Offline"}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowSidebar(false)}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/80 hover:text-white transition-all shrink-0"
                    title="Hide menu"
                  >
                    <Menu size={16} />
                  </button>
                </div>

                {/* Scrollable Sidebar Navigation */}
                <nav className="flex flex-col gap-1 overflow-y-auto scrollbar-hide min-h-0 flex-1 pr-0.5">
                  {[
                    { id: "home" as const, label: "Home", icon: <Home size={16} /> },
                    {
                      id: "chat" as const,
                      label: "Chat",
                      icon: <MessageSquare size={16} />,
                      badge: messages.length > 0 ? messages.length : undefined,
                    },
                    {
                      id: "tools" as const,
                      label: "Tools",
                      icon: <LayoutGrid size={16} />,
                    },
                    {
                      id: "tasks" as const,
                      label: "Tasks",
                      icon: <ListTodo size={16} />,
                      badge: tasks.length > 0 ? tasks.length : undefined,
                    },
                    {
                      id: "history" as const,
                      label: "History",
                      icon: <History size={16} />,
                    },
                    {
                      id: "memory" as const,
                      label: "Memory",
                      icon: <Brain size={16} />,
                      badge: memoryCount,
                    },
                  ].map((item) => {
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-gradient-to-r from-indigo-500/80 to-violet-500/70 text-white border border-white/40 shadow-[0_6px_22px_rgba(99,102,241,0.45)]"
                            : "text-white/75 hover:text-white hover:bg-white/10 border border-transparent"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        {item.badge !== undefined && (
                          <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-white/15 text-white/90">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <button
                    onClick={() => setShowSettings(true)}
                    className="w-full flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-medium text-white/75 hover:text-white hover:bg-white/10 border border-transparent transition-all whitespace-nowrap shrink-0"
                  >
                    <span className="flex items-center gap-2.5">
                      <Settings size={16} />
                      <span>Settings</span>
                    </span>
                  </button>

                  {/* Presentation Mode Button directly under Settings */}
                  <button
                    onClick={() => {
                      const next = !respectedMode;
                      setRespectedMode(next);
                      setCurrentMood(next ? "respected" : "neutral");
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                      respectedMode
                        ? "bg-cyan-400/20 text-cyan-100 border border-cyan-300/40 shadow-[0_4px_16px_rgba(56,189,248,0.22)]"
                        : "text-white/75 hover:text-white hover:bg-white/10 border border-transparent"
                    }`}
                    title="Toggle Respectful Presentation Mode"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck
                        size={16}
                        className={respectedMode ? "text-cyan-300" : ""}
                      />
                      <span>Presentation</span>
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-white/15 text-white/90">
                      {respectedMode ? "On" : "Off"}
                    </span>
                  </button>
                </nav>
              </div>

              {/* System Status Card */}
              <div className="glass-tile rounded-2xl p-2.5 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Activity size={15} className="text-cyan-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-white/65 leading-none">
                      System Status
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-300 mt-1 truncate">
                      {isOnline ? "All Systems OK" : "Offline"}
                    </p>
                  </div>
                </div>
                <Heartbeat
                  state={appState}
                  color="rgba(103, 232, 249, 0.9)"
                />
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Right Main Workspace Column */}
        <div className="flex-1 min-w-0 h-full flex flex-col justify-between gap-3 overflow-hidden relative">
          {/* Top Bar (Symmetric 3-Column Grid Keeps Center Capsule Parallel to Speech Bubble & Orb) */}
          <header className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 shrink-0 z-30">
            {/* Left Slot: 3-Line Show Menu Button when hidden */}
            <div className="justify-self-start flex items-center gap-2 min-w-[44px]">
              {!showSidebar && (
                <button
                  onClick={() => setShowSidebar(true)}
                  className="glass-panel flex items-center gap-2 px-3 py-2 rounded-full text-xs font-medium text-white hover:bg-white/20 transition-all"
                  title="Show menu"
                >
                  <Menu size={16} className="text-cyan-200" />
                  <span className="hidden sm:inline">Diya</span>
                </button>
              )}
            </div>

            {/* Top Center Signature Capsule (Strictly Dead-Center & Parallel) */}
            <div className="justify-self-center glass-panel rounded-full px-4 md:px-6 py-2 flex items-center gap-3 shadow-[0_10px_30px_rgba(12,16,58,0.45)]">
              <div className="flex items-center gap-0.5 h-4">
                {[4, 8, 13, 9, 12, 6].map((h, idx) => (
                  <motion.span
                    key={idx}
                    animate={{
                      height:
                        appState === "idle"
                          ? [h * 0.45, h, h * 0.45]
                          : [4, h + 5, 4],
                    }}
                    transition={{
                      duration: 1.4,
                      repeat: Infinity,
                      delay: idx * 0.14,
                      ease: "easeInOut",
                    }}
                    className="w-[2.5px] rounded-full bg-gradient-to-t from-indigo-400 to-cyan-300"
                  />
                ))}
              </div>
              <span className="text-xs md:text-sm font-medium text-white/95 whitespace-nowrap">
                Always here. Always with you.
              </span>
              <span className="text-violet-300 text-xs">💜</span>
            </div>

            {/* Top-Right Menu Tab (Houses Cyber HUD, Memory, Tasks, Chat, Sound, Keyboard, Settings) */}
            <div className="relative justify-self-end" ref={menuRef}>
              <button
                onClick={() => setShowMenu((prev) => !prev)}
                className={`glass-panel flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  showMenu
                    ? "bg-white/25 border-cyan-300/60 text-white shadow-[0_0_24px_rgba(56,189,248,0.35)]"
                    : "text-white/90 hover:bg-white/20"
                }`}
                title="Open Menu"
              >
                <Menu size={15} className="text-cyan-200" />
                <span>Menu</span>
                <ChevronDown
                  size={14}
                  className={`text-white/70 transition-transform duration-200 ${
                    showMenu ? "rotate-180 text-cyan-200" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {showMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-full mt-2 w-64 rounded-3xl bg-[#080c20]/95 backdrop-blur-2xl border border-indigo-300/20 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-2.5 z-50 flex flex-col gap-1"
                  >
                    {/* Cyber HUD / Anime Diya Moved Strictly Under Menu */}
                    <button
                      onClick={() => {
                        setAvatarMode(avatarMode === "hud" ? "anime" : "hud");
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium text-white/90 hover:bg-white/15 transition-all"
                    >
                      <span className="flex items-center gap-2.5">
                        {avatarMode === "hud" ? (
                          <Radio size={15} className="text-cyan-300" />
                        ) : (
                          <Eye size={15} className="text-violet-300" />
                        )}
                        <span>
                          {avatarMode === "hud" ? "Cyber HUD" : "Anime Diya"}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200">
                        {avatarMode === "hud" ? "Orb Active" : "Anime Active"}
                      </span>
                    </button>

                    <div className="my-0.5 border-t border-white/10" />

                    <button
                      onClick={() => {
                        setActiveTab("home");
                        setShowMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium transition-all ${
                        activeTab === "home"
                          ? "bg-indigo-500/35 text-white border border-white/25"
                          : "text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Home size={15} className="text-cyan-200" />
                        <span>Home</span>
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab(activeTab === "memory" ? "home" : "memory");
                        setShowMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium transition-all ${
                        activeTab === "memory"
                          ? "bg-indigo-500/35 text-white border border-white/25"
                          : "text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Brain size={15} className="text-cyan-200" />
                        <span>Memory</span>
                      </span>
                      <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-white/15 text-cyan-100">
                        {memoryCount}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab(activeTab === "tasks" ? "home" : "tasks");
                        setShowMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium transition-all ${
                        activeTab === "tasks"
                          ? "bg-indigo-500/35 text-white border border-white/25"
                          : "text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <ListTodo size={15} className="text-violet-200" />
                        <span>Tasks & Missions</span>
                      </span>
                      <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-white/15 text-white/85">
                        {tasks.length}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setActiveTab(activeTab === "chat" ? "home" : "chat");
                        setShowMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium transition-all ${
                        activeTab === "chat"
                          ? "bg-indigo-500/35 text-white border border-white/25"
                          : "text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <MessageSquare size={15} className="text-cyan-200" />
                        <span>Chat</span>
                      </span>
                      <span className="text-[10px] font-mono text-white/55">
                        {activeTab === "chat" ? "Open" : "View"}
                      </span>
                    </button>

                    <button
                      onClick={() => setIsMuted(!isMuted)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium text-white/80 hover:bg-white/10 transition-all"
                    >
                      <span className="flex items-center gap-2.5">
                        {isMuted ? (
                          <VolumeX size={15} className="text-rose-300" />
                        ) : (
                          <Volume2 size={15} className="text-cyan-200" />
                        )}
                        <span>Sound</span>
                      </span>
                      <span className="text-[10px] font-mono text-white/60">
                        {isMuted ? "Muted" : "On"}
                      </span>
                    </button>

                    <button
                      onClick={() => {
                        setShowKeyboardTools((prev) => !prev);
                        inputRef.current?.focus();
                        setShowMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium transition-all ${
                        showKeyboardTools
                          ? "bg-indigo-500/35 text-white border border-white/25"
                          : "text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Keyboard size={15} className="text-cyan-200" />
                        <span>Keyboard & Art Tools</span>
                      </span>
                      <span className="text-[10px] font-mono text-white/60">
                        {showKeyboardTools ? "Open" : "Off"}
                      </span>
                    </button>

                    <div className="my-0.5 border-t border-white/10" />

                    <button
                      onClick={() => {
                        setShowSettings(true);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-medium text-white/85 hover:bg-white/10 transition-all"
                    >
                      <span className="flex items-center gap-2.5">
                        <Settings size={15} className="text-cyan-200" />
                        <span>Settings</span>
                      </span>
                    </button>

                    <div className="flex items-center justify-between px-3 py-1.5 text-[10px] font-mono text-white/60">
                      <span className="flex items-center gap-2">
                        {isOnline ? (
                          <Wifi size={12} className="text-emerald-300" />
                        ) : (
                          <WifiOff size={12} className="text-rose-300" />
                        )}
                        <span>Network</span>
                      </span>
                      <span
                        className={isOnline ? "text-emerald-300" : "text-rose-300"}
                      >
                        {isOnline ? "Online" : "Offline"}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </header>

          {/* Error Toast */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mx-auto max-w-md glass-panel rounded-2xl px-4 py-2.5 border-rose-300/40 flex items-center gap-3 z-40"
              >
                <span className="text-xs text-rose-100 flex-1">{error}</span>
                <button
                  onClick={() => setError(null)}
                  className="text-[10px] uppercase tracking-wider text-white/80 hover:text-white font-semibold"
                >
                  Dismiss
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Center Main Stage */}
          <main className="flex-1 min-h-0 flex items-center justify-center relative overflow-hidden">
            {activeTab === "home" ? (
              <div className="w-full h-full grid grid-cols-1 lg:grid-cols-12 items-center gap-4 px-1 md:px-2 overflow-hidden">
                {/* Left Glass Card: Quick Actions (Compact Width & Height) */}
                <div className="hidden lg:flex lg:col-span-3 flex-col justify-center max-h-full [perspective:1000px]">
                  <div className="glass-panel w-full max-w-[236px] rounded-[22px] p-3 flex flex-col gap-2.5 transition-transform duration-500 hover:[transform:rotateY(5deg)_rotateX(2deg)_translateY(-3px)]">
                    <div className="flex items-center justify-between px-0.5">
                      <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <span>Quick Actions</span>
                        <span>⚡</span>
                      </h2>
                      <button
                        onClick={() => setActiveTab("tools")}
                        className="text-[10px] text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
                      >
                        <span>See all</span>
                        <ArrowRight size={10} />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {quickActions.map((act) => (
                        <button
                          key={act.label}
                          onClick={act.action}
                          className="glass-tile rounded-xl p-2 flex flex-col items-center justify-center gap-1 text-center hover:bg-white/15 hover:border-cyan-300/35 transition-all active:scale-95"
                        >
                          {act.icon}
                          <span className="text-[9px] leading-tight text-slate-200 font-medium">
                            {act.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Centerpiece: Floating Speech Bubble + Cosmic Glowing Orb / Anime Diya */}
                <div className="col-span-1 lg:col-span-6 h-full min-h-0 flex flex-col items-center justify-center relative">
                  {/* Greeting / Live Response Bubble (Dark Glass Mode) */}
                  <motion.div
                    key={latestDiyaMessage?.id || "greeting"}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => latestDiyaMessage && setActiveTab("chat")}
                    className={`relative z-20 mb-2 max-w-[320px] md:max-w-[380px] px-5 py-3 rounded-3xl bg-[#0a0f28]/90 text-white border border-cyan-300/25 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl text-center transition-all ${
                      latestDiyaMessage ? "cursor-pointer hover:border-cyan-300/45" : ""
                    }`}
                  >
                    {latestDiyaMessage ? (
                      <p className="text-xs md:text-sm font-medium leading-snug line-clamp-3 text-slate-100">
                        {latestDiyaMessage.text}
                      </p>
                    ) : (
                      <div className="text-xs md:text-sm leading-snug">
                        <p className="font-semibold text-white">
                          Hello <span className="font-bold text-cyan-300">Deep!</span> 👋
                        </p>
                        <p className="text-slate-300 font-medium">
                          What would you like to do today?
                        </p>
                      </div>
                    )}
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-[#0a0f28]/90 border-r border-b border-cyan-300/25 rotate-45 rounded-[2px]" />
                  </motion.div>

                  {/* Visualizer Stage (Click Orb to Start/End Conversation) */}
                  <div className="w-full flex-1 min-h-0 flex items-center justify-center">
                    <Visualizer
                      state={appState}
                      mood={currentMood}
                      colorTheme={visualizerTheme}
                      lastMessageText={latestDiyaMessage?.text || ""}
                      avatarMode={avatarMode}
                      animeStyle={animeStyle}
                      onAvatarClick={() => toggleListening()}
                    />
                  </div>
                </div>

                {/* Right Glass Column: Compact Diya's Activity & Memory (Never Clips) */}
                <div className="hidden lg:flex lg:col-span-3 flex-col gap-2.5 justify-center items-end max-h-full [perspective:1000px]">
                  {/* Diya's Activity Card */}
                  <div className="glass-panel w-full max-w-[248px] rounded-[22px] p-3 flex flex-col gap-2 transition-transform duration-500 hover:[transform:rotateY(-5deg)_rotateX(2deg)_translateY(-3px)]">
                    <div className="flex items-center justify-between px-0.5">
                      <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Activity size={13} className="text-cyan-300" />
                        <span>Diya's Activity</span>
                      </h2>
                      <span className="text-[10px] font-medium text-emerald-300 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>{isSessionActive ? "Live" : "Ready"}</span>
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {activityItems.slice(0, 2).map((act) => (
                        <button
                          key={act.id}
                          onClick={() =>
                            setActiveTab(
                              act.type === "memory"
                                ? "memory"
                                : act.type === "task"
                                ? "tasks"
                                : "chat"
                            )
                          }
                          className="glass-tile rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-white/15 hover:border-cyan-300/35 transition-all"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {act.type === "task" ? (
                              <Clock
                                size={13}
                                className="text-violet-200 shrink-0"
                              />
                            ) : (
                              <CheckCircle2
                                size={13}
                                className="text-emerald-300 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium text-white truncate leading-tight">
                                {act.title}
                              </p>
                              <p className="text-[9px] text-slate-400 truncate leading-tight mt-0.5">
                                {act.sub}
                              </p>
                            </div>
                          </div>
                          <Sparkles
                            size={11}
                            className="text-cyan-200/70 shrink-0"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Memory Summary Card */}
                  <div className="glass-panel w-full max-w-[248px] rounded-[22px] p-3 flex flex-col gap-2 transition-transform duration-500 hover:[transform:rotateY(-5deg)_rotateX(-2deg)_translateY(-3px)]">
                    <div className="flex items-center justify-between px-0.5">
                      <h2 className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Brain size={13} className="text-cyan-300" />
                        <span>Memory</span>
                        {recentLearnedCount > 0 && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-300/35">
                            +{recentLearnedCount} saved
                          </span>
                        )}
                      </h2>
                      <button
                        onClick={() => setActiveTab("memory")}
                        className="text-[10px] text-slate-300 hover:text-white flex items-center gap-1 transition-colors"
                      >
                        <span>View All</span>
                        <ArrowRight size={10} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2.5">
                      {/* Compact Circular Progress Ring */}
                      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                        <svg
                          viewBox="0 0 64 64"
                          className="w-full h-full -rotate-90"
                        >
                          <circle
                            cx="32"
                            cy="32"
                            r="25"
                            fill="none"
                            stroke="rgba(255,255,255,0.12)"
                            strokeWidth="6"
                          />
                          <circle
                            cx="32"
                            cy="32"
                            r="25"
                            fill="none"
                            stroke="url(#memoryRingGrad)"
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={`${(memoryPercent / 100) * 157.08} 157.08`}
                          />
                          <defs>
                            <linearGradient
                              id="memoryRingGrad"
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="100%"
                            >
                              <stop offset="0%" stopColor="#38bdf8" />
                              <stop offset="100%" stopColor="#a855f7" />
                            </linearGradient>
                          </defs>
                        </svg>
                        <span className="absolute text-[10px] font-bold text-white tabular-nums">
                          {memoryPercent}%
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold text-white leading-tight">
                          Memory Used
                        </p>
                        <p className="text-[10px] text-slate-300 tabular-nums mt-0.5 leading-tight">
                          {memoryCount} facts · Active
                        </p>
                      </div>

                      {/* Compact Mini Frequency Bars */}
                      <div className="flex items-end gap-0.5 h-7 shrink-0">
                        {[10, 16, 13, 21, 15, 24, 18].map((h, i) => (
                          <div
                            key={i}
                            style={{ height: `${h}px` }}
                            className="w-1 rounded-full bg-gradient-to-t from-indigo-400 to-cyan-300 opacity-85"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Expanded Focused Workspace Panel for Chat / History / Tools / Tasks / Memory */
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                className="glass-panel rounded-[28px] p-4 md:p-6 w-full max-w-4xl h-full min-h-0 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-3 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <Sparkles size={18} className="text-cyan-300" />
                    <h2 className="text-base md:text-lg font-semibold text-white capitalize">
                      {activeTab === "tasks"
                        ? "Tasks & Missions"
                        : activeTab === "tools"
                        ? "Quick Actions & Studio Tools"
                        : activeTab}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {(activeTab === "chat" || activeTab === "history") &&
                      messages.length > 0 && (
                        <button
                          onClick={() => {
                            setMessages([]);
                            resetDiyaSession();
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-rose-500/25 border border-white/20 text-xs text-white/85 transition-all"
                        >
                          <Trash2 size={13} />
                          <span>Clear</span>
                        </button>
                      )}
                    <button
                      onClick={() => setActiveTab("home")}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-medium text-white transition-all"
                    >
                      <Home size={13} />
                      <span>Back to Home</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
                  {(activeTab === "chat" || activeTab === "history") && (
                    <div className="flex flex-col gap-3">
                      {messages.length === 0 ? (
                        <div className="py-16 text-center flex flex-col items-center gap-2 text-white/65">
                          <MessageSquare size={28} className="text-cyan-300/75" />
                          <p className="text-sm font-medium">
                            No messages yet — type below or tap Start Conversation.
                          </p>
                        </div>
                      ) : (
                        messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`p-3.5 rounded-2xl max-w-[85%] border backdrop-blur-md ${
                              msg.sender === "user"
                                ? "ml-auto bg-indigo-500/35 border-white/25 text-white"
                                : "mr-auto bg-white/15 border-white/25 text-white"
                            }`}
                          >
                            <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-200/80 mb-1">
                              {msg.sender === "user" ? "Deep" : "Diya"}
                            </div>
                            <p className="text-sm leading-relaxed">
                              {msg.text}
                              {msg.isStreaming && (
                                <motion.span
                                  animate={{ opacity: [0, 1, 0] }}
                                  transition={{ duration: 0.8, repeat: Infinity }}
                                  className="inline-block w-1.5 h-4 ml-1 bg-cyan-300 align-middle"
                                />
                              )}
                            </p>
                            {msg.imageUrl && (
                              <div className="mt-3 rounded-xl overflow-hidden border border-white/20 relative group/img">
                                <img
                                  src={msg.imageUrl}
                                  alt="Generated by Diya"
                                  className="w-full max-w-sm h-auto object-cover"
                                  referrerPolicy="no-referrer"
                                />
                                <button
                                  onClick={() => {
                                    const link = document.createElement("a");
                                    link.href = msg.imageUrl!;
                                    link.download = `diya_art_${Date.now()}.png`;
                                    link.click();
                                  }}
                                  className="absolute bottom-3 right-3 p-2 rounded-full bg-indigo-950/75 text-white opacity-0 group-hover/img:opacity-100 transition-all hover:bg-cyan-500"
                                  title="Download Image"
                                >
                                  <Download size={15} />
                                </button>
                              </div>
                            )}
                            {msg.videoUrl && (
                              <div className="mt-3 rounded-xl overflow-hidden border border-white/20 relative">
                                <video
                                  src={msg.videoUrl}
                                  controls
                                  className="w-full max-w-sm h-auto object-cover"
                                />
                              </div>
                            )}
                          </div>
                        ))
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  )}

                  {activeTab === "memory" && (
                    <MemoryBoard
                      onSelectFact={(fact) => {
                        setTextInput(`What do you remember about "${fact}"?`);
                        setActiveTab("chat");
                        inputRef.current?.focus();
                      }}
                    />
                  )}

                  {activeTab === "tasks" && (
                    <TaskBoard
                      tasks={tasks}
                      onToggleTask={handleToggleTask}
                      onDeleteTask={handleDeleteTask}
                      onUpdatePriority={handleUpdatePriority}
                    />
                  )}

                  {activeTab === "tools" && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {quickActions.map((act) => (
                        <button
                          key={act.label}
                          onClick={() => {
                            act.action();
                            if (act.label === "Present Model") {
                              setActiveTab("chat");
                            }
                          }}
                          className="glass-tile rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center hover:bg-white/20 hover:border-white/40 transition-all"
                        >
                          {act.icon}
                          <span className="text-xs font-medium text-white">
                            {act.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </main>

          {/* Bottom Controls Area */}
          <footer className="w-full flex flex-col gap-2.5 shrink-0 z-30">
            {/* Optional Keyboard & Image Tools Popover when toggled via Menu */}
            <AnimatePresence>
              {showKeyboardTools && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="mx-auto flex flex-wrap items-center justify-center gap-2 glass-panel rounded-2xl px-4 py-2"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-white/65 font-mono">
                      Ratio
                    </span>
                    {showCustomRatio ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={customRatio}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomRatio(val);
                            setImageSettings((prev) => ({
                              ...prev,
                              aspectRatio: val,
                            }));
                          }}
                          placeholder="2:3"
                          className="text-[10px] w-12 bg-white/15 rounded px-1.5 py-0.5 text-white outline-none"
                        />
                        <button
                          onClick={() => {
                            setShowCustomRatio(false);
                            setImageSettings((prev) => ({
                              ...prev,
                              aspectRatio: "1:1",
                            }));
                          }}
                          className="text-white/70 hover:text-white"
                        >
                          <Plus className="rotate-45" size={11} />
                        </button>
                      </div>
                    ) : (
                      <select
                        value={imageSettings.aspectRatio}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "custom") setShowCustomRatio(true);
                          else
                            setImageSettings((prev) => ({
                              ...prev,
                              aspectRatio: val,
                            }));
                        }}
                        className="text-[11px] bg-white/15 rounded-lg px-2 py-0.5 text-white outline-none cursor-pointer"
                      >
                        {["1:1", "4:3", "3:4", "16:9", "9:16"].map((r) => (
                          <option key={r} value={r} className="bg-indigo-950">
                            {r}
                          </option>
                        ))}
                        <option value="custom" className="bg-indigo-950">
                          Custom...
                        </option>
                      </select>
                    )}
                  </div>

                  <div className="w-[1px] h-4 bg-white/20" />

                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-white/65 font-mono">
                      Style
                    </span>
                    <select
                      value={imageSettings.style}
                      onChange={(e) =>
                        setImageSettings((prev) => ({
                          ...prev,
                          style: e.target.value,
                        }))
                      }
                      className="text-[11px] bg-white/15 rounded-lg px-2 py-0.5 text-white outline-none cursor-pointer"
                    >
                      <option value="none" className="bg-indigo-950">
                        Default
                      </option>
                      <option value="photorealistic" className="bg-indigo-950">
                        Realistic
                      </option>
                      <option value="artistic" className="bg-indigo-950">
                        Artistic
                      </option>
                      <option value="sketch" className="bg-indigo-950">
                        Sketch
                      </option>
                      <option value="abstract" className="bg-indigo-950">
                        Abstract
                      </option>
                      <option value="3d-render" className="bg-indigo-950">
                        3D
                      </option>
                      <option value="anime" className="bg-indigo-950">
                        Anime
                      </option>
                    </select>
                  </div>

                  <div className="w-[1px] h-4 bg-white/20" />

                  <div className="flex bg-white/10 rounded-full p-0.5">
                    {(["en", "gu", "sd"] as const).map((lang) => (
                      <button
                        key={lang}
                        onClick={() => {
                          setInputLanguage(lang);
                          setShowKeyboard(lang !== "en");
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase transition-all ${
                          inputLanguage === lang
                            ? "bg-indigo-500 text-white"
                            : "text-white/65 hover:text-white"
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => speakOffline(textInput, inputLanguage)}
                    disabled={!textInput.trim()}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-35 transition-all"
                    title="Offline Pronunciation"
                  >
                    <Volume2 size={13} />
                  </button>

                  <button
                    onClick={() => {
                      setShowKeyboardTools(false);
                      setShowKeyboard(false);
                    }}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/75 hover:text-white"
                    title="Close Tools"
                  >
                    <X size={13} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {showKeyboard && inputLanguage !== "en" && (
                <VirtualKeyboard
                  language={inputLanguage as "gu" | "sd"}
                  onKeyClick={(key) => setTextInput((prev) => prev + key)}
                  onDelete={() => setTextInput((prev) => prev.slice(0, -1))}
                  onClose={() => setShowKeyboard(false)}
                />
              )}
            </AnimatePresence>

            {/* Center Dark Glass Voice + Message Bar (Centered & Parallel with Prompt Chips) */}
            <div className="mx-auto w-full max-w-[540px] flex items-center justify-center gap-2.5 px-2">
              <form
                onSubmit={handleTextSubmit}
                className="flex-1 min-w-0 glass-panel rounded-full px-2.5 py-1.5 flex items-center gap-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)]"
              >
                <button
                  type="submit"
                  disabled={!textInput.trim()}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-40 transition-all shrink-0"
                  title="Send message"
                >
                  <Send size={14} />
                </button>
                <input
                  ref={inputRef}
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 min-w-0 bg-transparent border-none outline-none text-xs md:text-sm text-white placeholder:text-slate-400"
                />
                {/* Cyan Soundwave Bars Flowing Like Water Waves */}
                <div className="hidden sm:flex items-center gap-0.5 h-4 px-1 shrink-0">
                  {[5, 10, 15, 9, 13, 6].map((h, i) => (
                    <motion.span
                      key={i}
                      animate={{
                        height:
                          appState === "idle"
                            ? [h * 0.45, h * 0.9, h * 0.45]
                            : [4, h + 4, 4],
                      }}
                      transition={{
                        duration: 1.35,
                        repeat: Infinity,
                        delay: i * 0.14,
                        ease: "easeInOut",
                      }}
                      className="w-[2px] rounded-full bg-cyan-300/85"
                    />
                  ))}
                </div>
              </form>

              {/* Center Glowing Mic CTA ("Start Conversation" / "End Conversation") */}
              <button
                type="button"
                onClick={toggleListening}
                className={`group relative flex items-center gap-2 px-4 py-2.5 rounded-full font-semibold text-xs tracking-wide transition-all duration-300 shrink-0 border whitespace-nowrap ${
                  isSessionActive
                    ? "bg-gradient-to-r from-rose-600 to-violet-700 border-rose-300/40 text-white shadow-[0_0_28px_rgba(244,63,94,0.55)]"
                    : "bg-gradient-to-r from-indigo-600 via-violet-700 to-cyan-600 border-cyan-300/35 text-white shadow-[0_0_28px_rgba(56,189,248,0.35)] hover:scale-105"
                }`}
              >
                {isSessionActive ? (
                  <>
                    <MicOff size={15} />
                    <span>End Conversation</span>
                  </>
                ) : (
                  <>
                    <Mic size={15} className="group-hover:animate-pulse" />
                    <span>Start Conversation</span>
                  </>
                )}
              </button>
            </div>

            {/* Bottom Row: Symmetric 3-Column Layout Keeping Try Asking Dead-Center & Parallel */}
            <div className="w-full grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-3 pt-0.5 px-1">
              {/* Bottom-Left Aura Indicator */}
              <div className="justify-self-center lg:justify-self-start flex items-center gap-2 px-1">
                <AnimatePresence mode="wait">
                  {appState === "processing" ? (
                    <motion.div
                      key="processing"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      className="flex items-center gap-2 text-xs md:text-sm text-cyan-200 font-medium"
                    >
                      <Loader2 size={14} className="animate-spin text-cyan-300" />
                      <span>
                        {messages[messages.length - 1]?.text
                          .toLowerCase()
                          .match(/draw|paint|create|show|image|art|sketch/)
                          ? "Painting your vision..."
                          : "Illuminating..."}
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={currentMood}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      className={`flex items-center gap-2 text-xs md:text-sm font-medium ${moodStyles[currentMood].text}`}
                    >
                      <span className="w-2 h-2 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
                      <span>Aura: {moodStyles[currentMood].label}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Center-Aligned Try Asking Prompt Strip (Parallel to Type a message bar) */}
              <div className="justify-self-center w-full max-w-[540px] flex items-center justify-center gap-1.5 overflow-x-auto scrollbar-hide py-0.5 px-2">
                <span className="text-[10px] font-medium text-amber-200/90 whitespace-nowrap shrink-0 flex items-center gap-1 mr-0.5">
                  <Sparkles size={11} />
                  <span>Try asking...</span>
                </span>
                {promptSuggestions.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleTextCommand(item.prompt)}
                    className="glass-tile px-2.5 py-1 rounded-full text-[10px] text-slate-200 hover:text-white hover:border-cyan-300/35 hover:bg-white/10 transition-all whitespace-nowrap shrink-0"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Bottom-Right Dream Big Glass Card */}
              <div className="hidden lg:flex justify-self-end glass-panel rounded-2xl px-3.5 py-1.5 items-center gap-2 shrink-0">
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-white leading-tight">
                    Dream Big... Diya is here to help ✨
                  </p>
                  <p className="text-[8px] font-mono uppercase tracking-[0.18em] text-white/55 mt-0.5 leading-tight">
                    Assisted by Deep · Developed by BusyBirds
                  </p>
                </div>
              </div>
            </div>
          </footer>
        </div>
      </div>

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        selectedVoice={selectedVoice}
        setSelectedVoice={setSelectedVoice}
        isMuted={isMuted}
        setIsMuted={setIsMuted}
        soundCues={soundCues}
        setSoundCues={setSoundCues}
        onClearHistory={() => {
          setMessages([]);
          resetDiyaSession();
          setCurrentMood(respectedMode ? "respected" : "neutral");
          setShowSettings(false);
        }}
        voices={VOICES}
        currentMood={currentMood}
        setCurrentMood={(mood) => {
          setCurrentMood(mood);
          setRespectedMode(mood === "respected");
        }}
        avatarMode={avatarMode}
        setAvatarMode={setAvatarMode}
        animeStyle={animeStyle}
        setAnimeStyle={setAnimeStyle}
        visualizerTheme={visualizerTheme}
        setVisualizerTheme={setVisualizerTheme}
      />
    </div>
  );
}
