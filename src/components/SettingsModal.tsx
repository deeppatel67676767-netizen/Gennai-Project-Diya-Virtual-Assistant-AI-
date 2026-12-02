import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Volume2,
  VolumeX,
  Trash2,
  Mic,
  Sparkles,
  History,
  Bell,
  BellOff,
  Loader2,
  Circle,
  CheckCircle2,
  Square,
  RotateCcw,
  Heart,
  User,
  Radio,
  Eye,
  Palette,
  RefreshCw,
} from "lucide-react";
import { getDiyaAudio, DiyaMood } from "../services/geminiService";
import { playPCM } from "../utils/audioUtils";
import { AnimeStyle } from "./AnimeDiyaAvatar";
import { VISUALIZER_THEMES, VisualizerThemeId } from "./Visualizer";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedVoice: string;
  setSelectedVoice: (voice: string) => void;
  isMuted: boolean;
  setIsMuted: (muted: boolean) => void;
  soundCues: boolean;
  setSoundCues: (enabled: boolean) => void;
  onClearHistory: () => void;
  voices: { name: string; label: string; color: string }[];
  currentMood: DiyaMood;
  setCurrentMood: (mood: DiyaMood) => void;
  avatarMode?: "anime" | "hud";
  setAvatarMode?: (mode: "anime" | "hud") => void;
  animeStyle?: AnimeStyle;
  setAnimeStyle?: (style: AnimeStyle) => void;
  visualizerTheme?: VisualizerThemeId;
  setVisualizerTheme?: (theme: VisualizerThemeId) => void;
}

const TRAINING_PHRASES = [
  "Namaste Diya! I'm excited to train your voice.",
  "The weather in Mumbai is delightful today.",
  "Could you help me plan my day, please?",
  "You are a very witty and sharp assistant.",
];

export default function SettingsModal({
  isOpen,
  onClose,
  selectedVoice,
  setSelectedVoice,
  isMuted,
  setIsMuted,
  soundCues,
  setSoundCues,
  onClearHistory,
  voices,
  currentMood,
  setCurrentMood,
  avatarMode = "anime",
  setAvatarMode,
  animeStyle = "dynamic",
  setAnimeStyle,
  visualizerTheme = "auto",
  setVisualizerTheme,
}: SettingsModalProps) {
  const [isPreviewing, setIsPreviewing] = useState<string | null>(null);
  const [trainingProgress, setTrainingProgress] = useState<
    Record<number, boolean>
  >(() => {
    const saved = localStorage.getItem("diya_voice_training");
    return saved ? JSON.parse(saved) : {};
  });

  const [isRecording, setIsRecording] = useState<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [isTrainingComplete, setIsTrainingComplete] = useState(false);

  useEffect(() => {
    localStorage.setItem(
      "diya_voice_training",
      JSON.stringify(trainingProgress)
    );
    const completedCount = Object.values(trainingProgress).filter(
      Boolean
    ).length;
    setIsTrainingComplete(completedCount === TRAINING_PHRASES.length);
  }, [trainingProgress]);

  const handleVoiceSelect = async (voiceName: string) => {
    setSelectedVoice(voiceName);

    try {
      setIsPreviewing(voiceName);
      const samplePhrases: Record<string, string> = {
        Kore: "Namaste! I am Diya. This is my balanced and radiant voice.",
        Puck: "Hey! I'm Diya. Full of energy and ready to help!",
        Charon: "Hello. This is Diya. A deep and steady aura for our focus.",
        Aoede: "Hello. I am Diya. A smooth and calm voice for your thoughts.",
        Fenrir: "Diya here. Rugged and ready for any mission.",
      };

      const phrase = samplePhrases[voiceName] || "This is how I sound.";
      const audioBase64 = await getDiyaAudio(phrase, voiceName);

      if (audioBase64) {
        await playPCM(audioBase64);
      }
    } catch (error) {
      console.error("Failed to play voice sample:", error);
    } finally {
      setIsPreviewing(null);
    }
  };

  const startRecording = async (index: number) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.start();
      setIsRecording(index);

      mediaRecorder.ondataavailable = () => {};

      mediaRecorder.onstop = () => {
        setTrainingProgress((prev) => ({ ...prev, [index]: true }));
        setIsRecording(null);
        stream.getTracks().forEach((track) => track.stop());
      };
    } catch (err) {
      console.error("Recording error:", err);
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const resetTraining = () => {
    setTrainingProgress({});
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-xl"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md glass-panel rounded-[2.25rem] shadow-[0_25px_70px_rgba(12,16,58,0.7)] overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="p-8 overflow-y-auto scrollbar-hide">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-cyan-400/20 text-cyan-200 border border-cyan-300/30">
                    <Sparkles size={20} />
                  </div>
                  <h2 className="text-xl font-semibold text-white">
                    Diya Settings
                  </h2>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-full hover:bg-white/15 text-white/60 hover:text-white transition-colors"
                  title="Close Settings"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-8">
                {setAvatarMode && (
                  <section>
                    <label className="text-[10px] uppercase tracking-[0.2em] text-white/50 font-bold mb-4 block">
                      Diya's Visual Avatar
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setAvatarMode("anime")}
                        className={`p-3.5 rounded-2xl border transition-all text-left flex flex-col gap-1.5 ${
                          avatarMode === "anime"
                            ? "bg-indigo-500/30 border-cyan-300/60 text-white shadow-[0_0_18px_rgba(56,189,248,0.28)]"
                            : "bg-white/10 border-white/15 text-white/60 hover:bg-white/15"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Eye size={16} className="text-cyan-300" />
                            <span className="text-xs font-medium text-cyan-100">
                              Anime Girl
                            </span>
                          </div>
                          {avatarMode === "anime" && (
                            <CheckCircle2 size={14} className="text-cyan-300" />
                          )}
                        </div>
                        <p className="text-[10px] text-white/55 leading-tight">
                          Blinking eyes, blushing reactions & lip-sync speaking
                        </p>
                      </button>

                      <button
                        onClick={() => setAvatarMode("hud")}
                        className={`p-3.5 rounded-2xl border transition-all text-left flex flex-col gap-1.5 ${
                          avatarMode === "hud"
                            ? "bg-indigo-500/30 border-cyan-300/60 text-white shadow-[0_0_18px_rgba(56,189,248,0.28)]"
                            : "bg-white/10 border-white/15 text-white/60 hover:bg-white/15"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Radio size={16} className="text-cyan-300" />
                            <span className="text-xs font-medium text-cyan-100">
                              Cyber HUD
                            </span>
                          </div>
                          {avatarMode === "hud" && (
                            <CheckCircle2 size={14} className="text-cyan-300" />
                          )}
                        </div>
                        <p className="text-[10px] text-white/55 leading-tight">
                          Luminous cosmic orb & orbital rings
                        </p>
                      </button>
                    </div>
                  </section>
                )}

                {avatarMode === "anime" && setAnimeStyle && (
                  <section>
                    <label className="text-[10px] uppercase tracking-[0.2em] text-white/50 font-bold mb-4 block">
                      Character Aesthetic Style
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        {
                          id: "dynamic",
                          label: "Auto-Morph Dynamic",
                          sub: "Adapts to shy blush, witty smirks & joy",
                          color: "from-cyan-400/25 to-violet-500/25",
                          icon: <Sparkles size={14} className="text-cyan-300" />,
                        },
                        {
                          id: "pink_sakura",
                          label: "Sakura Twin-Tails",
                          sub: "Silky pink twintails with ribbons",
                          color: "from-pink-500/20 to-rose-500/20",
                          icon: <Heart size={14} className="text-pink-400" />,
                        },
                        {
                          id: "violet_starlight",
                          label: "Starlight Violet",
                          sub: "Elegant lavender eyes & chic collar",
                          color: "from-violet-500/20 to-indigo-500/20",
                          icon: <Eye size={14} className="text-violet-400" />,
                        },
                        {
                          id: "vector_live",
                          label: "Vector Live2D",
                          sub: "Interactive minimal animated canvas",
                          color: "from-cyan-500/20 to-blue-500/20",
                          icon: <Radio size={14} className="text-cyan-400" />,
                        },
                      ].map((style) => (
                        <button
                          key={style.id}
                          onClick={() => setAnimeStyle(style.id as AnimeStyle)}
                          className={`p-3 rounded-2xl border transition-all text-left flex flex-col gap-1 ${
                            animeStyle === style.id
                              ? "bg-gradient-to-br " +
                                style.color +
                                " border-cyan-300/60 text-white shadow-[0_0_15px_rgba(56,189,248,0.25)]"
                              : "bg-white/10 border-transparent text-white/60 hover:bg-white/15"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {style.icon}
                              <span className="text-xs font-medium text-white/95">
                                {style.label}
                              </span>
                            </div>
                            {animeStyle === style.id && (
                              <CheckCircle2 size={12} className="text-cyan-300" />
                            )}
                          </div>
                          <p className="text-[9px] text-white/55 leading-tight">
                            {style.sub}
                          </p>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {setVisualizerTheme && (
                  <section>
                    <div className="flex items-center justify-between mb-4">
                      <label className="text-[10px] uppercase tracking-[0.2em] text-white/50 font-bold flex items-center gap-1.5">
                        <Palette size={12} className="text-cyan-300" />
                        <span>Visualizer Color Theme</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const order: VisualizerThemeId[] = [
                            "auto",
                            "neon_pink",
                            "electric_blue",
                            "golden_hour",
                          ];
                          const nextIndex =
                            (order.indexOf(visualizerTheme) + 1) % order.length;
                          setVisualizerTheme(order[nextIndex]);
                        }}
                        title="Cycle visualizer color theme"
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-medium text-white/90 transition-all"
                      >
                        <RefreshCw size={11} className="text-cyan-300" />
                        <span>Switch Theme</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {(Object.keys(VISUALIZER_THEMES) as VisualizerThemeId[]).map(
                        (themeId) => {
                          const item = VISUALIZER_THEMES[themeId];
                          const isSelected = visualizerTheme === themeId;
                          return (
                            <button
                              key={themeId}
                              type="button"
                              onClick={() => setVisualizerTheme(themeId)}
                              className={`p-3 rounded-2xl border transition-all text-left flex flex-col gap-1.5 ${
                                isSelected
                                  ? "bg-white/15 text-white"
                                  : "bg-white/10 border-white/10 text-white/65 hover:bg-white/15"
                              }`}
                              style={
                                isSelected
                                  ? {
                                      borderColor: `${item.accentHex}99`,
                                      boxShadow: `0 0 18px ${item.ambientGlow}`,
                                    }
                                  : undefined
                              }
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/40"
                                    style={{
                                      background: item.swatch,
                                      boxShadow: `0 0 10px ${item.ambientGlow}`,
                                    }}
                                  />
                                  <span className="text-xs font-medium text-white truncate">
                                    {item.label}
                                  </span>
                                </div>
                                {isSelected && (
                                  <CheckCircle2
                                    size={13}
                                    style={{ color: item.accentHex }}
                                    className="shrink-0"
                                  />
                                )}
                              </div>
                              <p className="text-[9px] text-white/55 leading-tight">
                                {item.subtitle}
                              </p>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </section>
                )}

                <section>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/50 font-bold mb-4 block">
                    Voice Aura
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {voices.map((v) => (
                      <button
                        key={v.name}
                        onClick={() => handleVoiceSelect(v.name)}
                        disabled={isPreviewing === v.name}
                        title={`Select and preview ${v.label} voice`}
                        className={`
                          flex items-center gap-3 p-3 rounded-2xl border transition-all text-left relative overflow-hidden
                          ${
                            selectedVoice === v.name
                              ? "bg-indigo-500/25 border-cyan-300/60 text-white"
                              : "bg-white/10 border-transparent text-white/60 hover:bg-white/15"
                          }
                          ${isPreviewing === v.name ? "opacity-80" : ""}
                        `}
                      >
                        <div
                          className={`w-3 h-3 rounded-full shrink-0 ${
                            v.color
                          } ${
                            selectedVoice === v.name
                              ? "animate-pulse shadow-[0_0_8px_currentColor]"
                              : ""
                          }`}
                        />
                        <span className="text-sm flex-1">
                          {v.label}
                        </span>
                        {isPreviewing === v.name && (
                          <Loader2
                            size={14}
                            className="animate-spin text-cyan-300"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/50 font-bold mb-4 block">
                    Diya's Aura & Mood Expressions
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        id: "respected",
                        label: "Respected / Presentation",
                        icon: <User size={14} />,
                        color: "text-cyan-200",
                      },
                      {
                        id: "neutral",
                        label: "Balanced",
                        icon: <Circle size={14} />,
                        color: "text-indigo-200",
                      },
                      {
                        id: "shy",
                        label: "Shy / Blushing (oowww)",
                        icon: <Heart size={14} />,
                        color: "text-pink-300",
                      },
                      {
                        id: "sassy",
                        label: "Playful Roast",
                        icon: <Sparkles size={14} />,
                        color: "text-rose-300",
                      },
                      {
                        id: "accomplished",
                        label: "Starry / Joy",
                        icon: <Sparkles size={14} />,
                        color: "text-emerald-300",
                      },
                      {
                        id: "thinking",
                        label: "Intellectual",
                        icon: <History size={14} />,
                        color: "text-violet-300",
                      },
                      {
                        id: "dramatic",
                        label: "Drama Queen",
                        icon: <Bell size={14} />,
                        color: "text-red-400",
                      },
                    ].map((mood) => (
                      <button
                        key={mood.id}
                        onClick={() => setCurrentMood(mood.id as DiyaMood)}
                        className={`
                          flex items-center gap-3 p-3 rounded-2xl border transition-all text-left
                          ${
                            currentMood === mood.id
                              ? "bg-white/10 border-white/20 text-white"
                              : "bg-white/5 border-transparent text-white/40 hover:bg-white/10"
                          }
                        `}
                      >
                        <div className={mood.color}>{mood.icon}</div>
                        <span className="text-xs font-serif italic">
                          {mood.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="p-5 bg-white/5 rounded-[2rem] border border-white/5">
                  <div className="flex items-center justify-between mb-4">
                    <label className="text-[10px] uppercase tracking-[0.2em] text-white/40 font-bold">
                      Personalization Training
                    </label>
                    {isTrainingComplete && (
                      <button
                        onClick={resetTraining}
                        className="text-[10px] text-cyan-200/80 hover:text-cyan-200 flex items-center gap-1 transition-colors"
                      >
                        <RotateCcw size={10} />
                        Reset
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-white/60 mb-4">
                    Train Diya's neural network to recognize your specific voice
                    cadence and timbre.
                  </p>

                  <div className="space-y-3">
                    {TRAINING_PHRASES.map((phrase, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-white/10 rounded-xl border border-white/15 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {trainingProgress[idx] ? (
                            <CheckCircle2
                              size={16}
                              className="text-emerald-300 shrink-0"
                            />
                          ) : (
                            <div className="w-4 h-4 rounded-full border border-white/30 shrink-0 flex items-center justify-center text-[8px] font-mono text-white/60">
                              {idx + 1}
                            </div>
                          )}
                          <p
                            className={`text-xs truncate ${
                              trainingProgress[idx]
                                ? "text-white/45 line-through"
                                : "text-white/90"
                            }`}
                          >
                            "{phrase}"
                          </p>
                        </div>

                        <button
                          onClick={() =>
                            isRecording === idx
                              ? stopRecording()
                              : startRecording(idx)
                          }
                          className={`p-2 rounded-lg transition-all shrink-0 ${
                            isRecording === idx
                              ? "bg-rose-500 text-white animate-pulse"
                              : trainingProgress[idx]
                              ? "bg-white/10 text-white/35 hover:bg-white/20 hover:text-white"
                              : "bg-cyan-400/20 text-cyan-200 hover:bg-cyan-400/30"
                          }`}
                        >
                          {isRecording === idx ? (
                            <Square size={12} fill="currentColor" />
                          ) : (
                            <Mic size={12} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>

                  {isTrainingComplete && (
                    <div className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-2 text-emerald-400 text-xs">
                      <CheckCircle2 size={16} />
                      <span>Neural voice sync complete!</span>
                    </div>
                  )}
                </section>

                <section>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-bold mb-4 block">
                    Preferences
                  </label>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 hover:border-white/10 transition-all">
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${
                            isMuted
                              ? "text-red-400 bg-red-400/10"
                              : "text-emerald-400 bg-emerald-400/10"
                          }`}
                        >
                          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                        </div>
                        <div>
                          <p className="text-sm text-white/80 font-medium">
                            Global Mute
                          </p>
                          <p className="text-[10px] text-white/30">
                            Silent treatment for Diya
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setIsMuted(!isMuted)}
                        title={isMuted ? "Unmute Diya" : "Mute Diya"}
                        className={`w-10 h-6 rounded-full transition-colors relative ${
                          isMuted ? "bg-red-500/40" : "bg-emerald-500/40"
                        }`}
                      >
                        <motion.div
                          animate={{ x: isMuted ? 18 : 2 }}
                          className="absolute top-1 left-0 w-4 h-4 rounded-full bg-white shadow-sm"
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 hover:border-white/10 transition-all">
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${
                            soundCues
                              ? "text-cyan-200 bg-cyan-400/20"
                              : "text-white/40 bg-white/10"
                          }`}
                        >
                          {soundCues ? <Bell size={18} /> : <BellOff size={18} />}
                        </div>
                        <div>
                          <p className="text-sm text-white/90 font-medium">
                            Sound Cues
                          </p>
                          <p className="text-[10px] text-white/50">
                            Entry and state sounds
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setSoundCues(!soundCues)}
                        title={
                          soundCues
                            ? "Disable sound cues"
                            : "Enable sound cues"
                        }
                        className={`w-10 h-6 rounded-full transition-colors relative ${
                          soundCues ? "bg-cyan-400/50" : "bg-white/15"
                        }`}
                      >
                        <motion.div
                          animate={{ x: soundCues ? 18 : 2 }}
                          className="absolute top-1 left-0 w-4 h-4 rounded-full bg-white shadow-sm"
                        />
                      </button>
                    </div>
                  </div>
                </section>

                <section>
                  <label className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-bold mb-4 block">
                    Maintenance
                  </label>
                  <button
                    onClick={onClearHistory}
                    title="Permanently erase all chat memory"
                    className="w-full flex items-center justify-between p-4 bg-white/5 border border-red-500/10 hover:border-red-500/30 hover:bg-red-500/5 rounded-2xl transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg text-red-400/60 group-hover:text-red-400 transition-colors">
                        <Trash2 size={18} />
                      </div>
                      <div className="text-left">
                        <p className="text-sm text-red-200/80 group-hover:text-red-100 font-medium transition-colors">
                          Clear Chat Memory
                        </p>
                        <p className="text-[10px] text-red-500/30">
                          Forget everything, Deep
                        </p>
                      </div>
                    </div>
                  </button>
                </section>
              </div>
            </div>

            <div className="p-6 bg-white/5 border-t border-white/10 text-center shrink-0">
              <div className="space-y-1">
                <p className="text-[10px] text-white/30 font-mono tracking-widest uppercase">
                  Assisted by Deep
                </p>
                <p className="text-[9px] text-white/20 font-mono tracking-widest uppercase">
                  Developed by BusyBirds
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
