import React, { useState, useEffect, useRef } from "react";
import { motion, animate, AnimatePresence } from "motion/react";
import { DiyaMood } from "../services/geminiService";
import AnimeDiyaAvatar, { AnimeStyle } from "./AnimeDiyaAvatar";

export type VisualizerState = "idle" | "listening" | "processing" | "speaking";

export type VisualizerThemeId =
  | "auto"
  | "neon_pink"
  | "electric_blue"
  | "golden_hour";

export interface VisualizerThemePalette {
  id: VisualizerThemeId;
  label: string;
  subtitle: string;
  swatch: string;
  primary: string;
  secondary: string;
  accentHex: string;
  secondaryHex: string;
  wordmarkGradient: string;
  orbBackground: string;
  orbShadow: string;
  conicSheen: string;
  ringShadow1: string;
  ringShadow2: string;
  sparkleHex: string;
  pedestalOuterBg: string;
  pedestalInnerBg: string;
  ambientGlow: string;
}

export const VISUALIZER_THEMES: Record<VisualizerThemeId, VisualizerThemePalette> = {
  auto: {
    id: "auto",
    label: "Cosmic Mood",
    subtitle: "Adapts dynamically to Diya's mood",
    swatch: "linear-gradient(135deg, #38bdf8 0%, #818cf8 50%, #c084fc 100%)",
    primary: "rgba(56, 189, 248, 0.92)",
    secondary: "rgba(139, 92, 246, 0.95)",
    accentHex: "#67e8f9",
    secondaryHex: "#c4b5fd",
    wordmarkGradient: "linear-gradient(to bottom, #ffffff, #cffafe, #67e8f9)",
    orbBackground:
      "radial-gradient(circle at 30% 26%, rgba(56,189,248,0.44) 0%, rgba(79,70,229,0.58) 32%, rgba(28,22,74,0.94) 70%, rgba(6,8,24,0.99) 100%)",
    orbShadow:
      "0 0 58px rgba(56,189,248,0.48), 0 0 110px rgba(109,40,217,0.45), inset 0 0 38px rgba(56,189,248,0.42)",
    conicSheen:
      "conic-gradient(from 0deg, rgba(56,189,248,0.35), rgba(168,85,247,0.05), rgba(103,232,249,0.45), rgba(168,85,247,0.05))",
    ringShadow1: "0 0 28px rgba(56,189,248,0.7), inset 0 0 22px rgba(167,139,250,0.45)",
    ringShadow2: "0 0 26px rgba(168,85,247,0.7), inset 0 0 18px rgba(56,189,248,0.45)",
    sparkleHex: "#a5f3fc",
    pedestalOuterBg: "rgba(56, 189, 248, 0.12)",
    pedestalInnerBg: "rgba(167, 139, 250, 0.18)",
    ambientGlow: "rgba(56, 189, 248, 0.34)",
  },
  neon_pink: {
    id: "neon_pink",
    label: "Neon Pink",
    subtitle: "Hot magenta & cyber rose pulse",
    swatch: "linear-gradient(135deg, #ff2e93 0%, #e879f9 55%, #a855f7 100%)",
    primary: "rgba(244, 63, 165, 0.95)",
    secondary: "rgba(217, 70, 239, 0.95)",
    accentHex: "#f472b6",
    secondaryHex: "#f0abfc",
    wordmarkGradient: "linear-gradient(to bottom, #ffffff, #fce7f3, #f472b6)",
    orbBackground:
      "radial-gradient(circle at 30% 26%, rgba(244,63,165,0.48) 0%, rgba(192,38,211,0.58) 32%, rgba(59,13,66,0.94) 70%, rgba(16,4,22,0.99) 100%)",
    orbShadow:
      "0 0 60px rgba(244,63,165,0.55), 0 0 115px rgba(217,70,239,0.48), inset 0 0 38px rgba(244,114,182,0.45)",
    conicSheen:
      "conic-gradient(from 0deg, rgba(244,63,165,0.42), rgba(217,70,239,0.06), rgba(251,113,133,0.48), rgba(217,70,239,0.06))",
    ringShadow1: "0 0 28px rgba(244,63,165,0.75), inset 0 0 22px rgba(240,171,252,0.45)",
    ringShadow2: "0 0 26px rgba(217,70,239,0.75), inset 0 0 18px rgba(244,114,182,0.45)",
    sparkleHex: "#f9a8d4",
    pedestalOuterBg: "rgba(244, 63, 165, 0.14)",
    pedestalInnerBg: "rgba(232, 121, 249, 0.2)",
    ambientGlow: "rgba(244, 63, 165, 0.36)",
  },
  electric_blue: {
    id: "electric_blue",
    label: "Electric Blue",
    subtitle: "High-voltage cobalt & ice cyan",
    swatch: "linear-gradient(135deg, #00d4ff 0%, #2563eb 55%, #1d4ed8 100%)",
    primary: "rgba(0, 212, 255, 0.95)",
    secondary: "rgba(59, 130, 246, 0.95)",
    accentHex: "#38bdf8",
    secondaryHex: "#93c5fd",
    wordmarkGradient: "linear-gradient(to bottom, #ffffff, #e0f2fe, #38bdf8)",
    orbBackground:
      "radial-gradient(circle at 30% 26%, rgba(0,212,255,0.5) 0%, rgba(37,99,235,0.62) 32%, rgba(12,28,84,0.95) 70%, rgba(3,8,28,0.99) 100%)",
    orbShadow:
      "0 0 60px rgba(0,212,255,0.52), 0 0 115px rgba(37,99,235,0.5), inset 0 0 38px rgba(56,189,248,0.48)",
    conicSheen:
      "conic-gradient(from 0deg, rgba(0,212,255,0.45), rgba(37,99,235,0.06), rgba(125,211,252,0.48), rgba(37,99,235,0.06))",
    ringShadow1: "0 0 28px rgba(0,212,255,0.75), inset 0 0 22px rgba(147,197,253,0.45)",
    ringShadow2: "0 0 26px rgba(59,130,246,0.75), inset 0 0 18px rgba(56,189,248,0.45)",
    sparkleHex: "#7dd3fc",
    pedestalOuterBg: "rgba(0, 212, 255, 0.14)",
    pedestalInnerBg: "rgba(59, 130, 246, 0.2)",
    ambientGlow: "rgba(14, 165, 233, 0.36)",
  },
  golden_hour: {
    id: "golden_hour",
    label: "Golden Hour",
    subtitle: "Warm solar amber & sunset coral",
    swatch: "linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #ea580c 100%)",
    primary: "rgba(251, 191, 36, 0.95)",
    secondary: "rgba(249, 115, 22, 0.95)",
    accentHex: "#fcd34d",
    secondaryHex: "#fdba74",
    wordmarkGradient: "linear-gradient(to bottom, #ffffff, #fef3c7, #fbbf24)",
    orbBackground:
      "radial-gradient(circle at 30% 26%, rgba(253,224,71,0.45) 0%, rgba(234,88,12,0.58) 32%, rgba(67,25,10,0.94) 70%, rgba(20,8,4,0.99) 100%)",
    orbShadow:
      "0 0 60px rgba(251,191,36,0.52), 0 0 115px rgba(234,88,12,0.48), inset 0 0 38px rgba(252,211,77,0.45)",
    conicSheen:
      "conic-gradient(from 0deg, rgba(251,191,36,0.44), rgba(234,88,12,0.06), rgba(253,186,116,0.48), rgba(234,88,12,0.06))",
    ringShadow1: "0 0 28px rgba(251,191,36,0.75), inset 0 0 22px rgba(253,186,116,0.45)",
    ringShadow2: "0 0 26px rgba(249,115,22,0.75), inset 0 0 18px rgba(252,211,77,0.45)",
    sparkleHex: "#fde68a",
    pedestalOuterBg: "rgba(251, 191, 36, 0.14)",
    pedestalInnerBg: "rgba(249, 115, 22, 0.2)",
    ambientGlow: "rgba(245, 158, 11, 0.34)",
  },
};

interface VisualizerProps {
  state: VisualizerState;
  mood?: DiyaMood;
  colorTheme?: VisualizerThemeId;
  lastMessageText?: string;
  avatarMode?: "anime" | "hud" | "hybrid";
  animeStyle?: AnimeStyle;
  onAvatarClick?: () => void;
}

export default function Visualizer({
  state,
  mood = "respected",
  colorTheme = "auto",
  lastMessageText = "",
  avatarMode = "hud",
  animeStyle = "dynamic",
  onAvatarClick,
}: VisualizerProps) {
  const [bpm, setBpm] = useState(72);
  const bpmRef = useRef(bpm);
  const [manualBlush, setManualBlush] = useState(false);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    let baseBpm = 72;
    switch (state) {
      case "speaking":
        baseBpm = 118;
        break;
      case "listening":
        baseBpm = 88;
        break;
      case "processing":
        baseBpm = 105;
        break;
      default:
        baseBpm = 72;
        break;
    }

    const applyJitter = () => {
      const jitter = Math.floor(Math.random() * 9) - 4;
      const targetWithJitter = baseBpm + jitter;

      animate(bpmRef.current, targetWithJitter, {
        duration: 0.6,
        ease: "linear",
        onUpdate: (latest) => setBpm(Math.round(latest)),
      });
    };

    applyJitter();
    const interval = setInterval(applyJitter, 800);

    return () => clearInterval(interval);
  }, [state]);

  const activePalette =
    colorTheme !== "auto" ? VISUALIZER_THEMES[colorTheme] : null;

  const getTheme = () => {
    if (activePalette) {
      return {
        color: activePalette.primary,
        secondary: activePalette.secondary,
        glow: "",
        border: "",
      };
    }

    if (state === "speaking") {
      return {
        color: "rgba(56, 189, 248, 0.95)",
        secondary: "rgba(168, 85, 247, 0.95)",
        glow: "shadow-cyan-400/70",
        border: "border-cyan-300/60",
      };
    }

    const moodThemes: Record<
      DiyaMood,
      { color: string; secondary: string; glow: string; border: string }
    > = {
      neutral: {
        color: "rgba(99, 102, 241, 0.9)",
        secondary: "rgba(56, 189, 248, 0.9)",
        glow: "shadow-indigo-400/60",
        border: "border-indigo-300/50",
      },
      sassy: {
        color: "rgba(232, 121, 249, 0.95)",
        secondary: "rgba(56, 189, 248, 0.85)",
        glow: "shadow-fuchsia-400/65",
        border: "border-fuchsia-300/60",
      },
      accomplished: {
        color: "rgba(45, 212, 191, 0.95)",
        secondary: "rgba(96, 165, 250, 0.9)",
        glow: "shadow-teal-400/65",
        border: "border-teal-300/60",
      },
      dramatic: {
        color: "rgba(244, 114, 182, 0.95)",
        secondary: "rgba(139, 92, 246, 0.9)",
        glow: "shadow-pink-400/65",
        border: "border-pink-300/60",
      },
      thinking: {
        color: "rgba(168, 85, 247, 0.95)",
        secondary: "rgba(56, 189, 248, 0.9)",
        glow: "shadow-violet-400/70",
        border: "border-violet-300/60",
      },
      respected: {
        color: "rgba(56, 189, 248, 0.92)",
        secondary: "rgba(139, 92, 246, 0.95)",
        glow: "shadow-cyan-400/70",
        border: "border-cyan-200/60",
      },
      shy: {
        color: "rgba(244, 114, 182, 0.92)",
        secondary: "rgba(192, 132, 252, 0.9)",
        glow: "shadow-pink-300/70",
        border: "border-pink-200/60",
      },
    };

    return moodThemes[mood] || moodThemes.respected;
  };

  const theme = getTheme();
  const palette = activePalette || VISUALIZER_THEMES.auto;

  const [pulseKey, setPulseKey] = useState(0);
  useEffect(() => {
    setPulseKey((prev) => prev + 1);
  }, [mood]);

  const handleInteraction = () => {
    setManualBlush(true);
    if (onAvatarClick) onAvatarClick();
    setTimeout(() => setManualBlush(false), 3500);
  };

  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 14).toFixed(2)),
      ry: Number((nx * 16).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const orbScale =
    state === "speaking"
      ? [1, 1.07, 0.99, 1.05, 1]
      : state === "listening"
      ? [1, 1.04, 1]
      : state === "processing"
      ? [1, 1.08, 1]
      : [1, 1.025, 1];

  const ringDuration1 = state === "processing" ? 3.8 : state === "speaking" ? 6.5 : 14;
  const ringDuration2 = state === "processing" ? 3.2 : state === "speaking" ? 5.5 : 11;

  return (
    <div
      id="main-visualizer-stage"
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full h-full flex flex-col items-center justify-center overflow-visible select-none"
      style={{ perspective: "1100px" }}
    >
      {/* Subtle Mood Wave Pulse */}
      <AnimatePresence>
        <motion.div
          key={`wave-${pulseKey}`}
          initial={{
            scale: 0.75,
            opacity: 0.75,
            border: `2px solid ${theme.color}`,
          }}
          animate={{ scale: 2.5, opacity: 0 }}
          transition={{ duration: 1.4, ease: "easeOut" }}
          className="absolute w-52 h-52 rounded-full z-0 pointer-events-none"
        />
      </AnimatePresence>

      {/* Deep Cosmic Violet-Cyan Ambient Halo */}
      <motion.div
        animate={{
          scale: [1, 1.12, 1],
          opacity: state === "idle" ? [0.45, 0.65, 0.45] : [0.65, 0.9, 0.65],
        }}
        transition={{
          duration: state === "speaking" ? 1.1 : 3.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute w-[340px] h-[340px] md:w-[440px] md:h-[440px] rounded-full blur-[72px] pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${theme.color} 0%, ${theme.secondary} 45%, rgba(16,19,58,0) 75%)`,
        }}
      />

      {avatarMode !== "hud" ? (
        <div className="relative z-10 w-full h-full flex items-center justify-center pointer-events-auto">
          <AnimeDiyaAvatar
            state={state}
            mood={mood}
            bpm={bpm}
            lastMessageText={lastMessageText}
            isBlushingManual={manualBlush}
            onBlushClick={handleInteraction}
            interactive={true}
            animeStyle={animeStyle}
          />
        </div>
      ) : (
        /* Interactive 3D Stage Container */
        <motion.div
          animate={{
            rotateX: tilt.rx,
            rotateY: tilt.ry,
            y: [0, -7, 0],
          }}
          transition={{
            rotateX: { type: "spring", stiffness: 120, damping: 18 },
            rotateY: { type: "spring", stiffness: 120, damping: 18 },
            y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" },
          }}
          style={{ transformStyle: "preserve-3d" }}
          className="relative flex flex-col items-center justify-center z-10"
        >
          {/* Flowing Liquid Water-Wave Light Lines Beside the Orb */}
          <div className="absolute -inset-x-28 md:-inset-x-44 inset-y-4 overflow-hidden pointer-events-none opacity-80 [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_80%)]">
            <motion.svg
              viewBox="0 0 1200 260"
              preserveAspectRatio="none"
              animate={{ x: ["0%", "-50%"] }}
              transition={{
                duration: state === "speaking" ? 4.2 : 8.5,
                repeat: Infinity,
                ease: "linear",
              }}
              className="absolute inset-0 w-[200%] h-full"
            >
              <defs>
                <linearGradient id="orbWaterWave1" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={palette.primary} stopOpacity="0" />
                  <stop offset="25%" stopColor={palette.primary} stopOpacity="0.85" />
                  <stop offset="50%" stopColor={palette.secondary} stopOpacity="0.9" />
                  <stop offset="75%" stopColor={palette.primary} stopOpacity="0.85" />
                  <stop offset="100%" stopColor={palette.primary} stopOpacity="0" />
                </linearGradient>
                <linearGradient id="orbWaterWave2" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={palette.secondary} stopOpacity="0" />
                  <stop offset="30%" stopColor={palette.accentHex} stopOpacity="0.75" />
                  <stop offset="60%" stopColor={palette.secondaryHex} stopOpacity="0.85" />
                  <stop offset="100%" stopColor={palette.secondary} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0,128 C100,78 200,178 300,128 C400,78 500,178 600,128 C700,78 800,178 900,128 C1000,78 1100,178 1200,128"
                fill="none"
                stroke="url(#orbWaterWave1)"
                strokeWidth="2.4"
              />
              <path
                d="M0,148 C150,192 150,104 300,148 C450,192 450,104 600,148 C750,192 750,104 900,148 C1050,192 1050,104 1200,148"
                fill="none"
                stroke="url(#orbWaterWave2)"
                strokeWidth="1.8"
                opacity="0.85"
              />
            </motion.svg>

            <motion.svg
              viewBox="0 0 1200 260"
              preserveAspectRatio="none"
              animate={{ x: ["-50%", "0%"] }}
              transition={{
                duration: state === "speaking" ? 5.5 : 11,
                repeat: Infinity,
                ease: "linear",
              }}
              className="absolute inset-0 w-[200%] h-full"
            >
              <path
                d="M0,112 C120,164 180,62 300,112 C420,164 480,62 600,112 C720,164 780,62 900,112 C1020,164 1080,62 1200,112"
                fill="none"
                stroke={palette.accentHex}
                strokeOpacity="0.52"
                strokeWidth="1.5"
              />
            </motion.svg>
          </div>

          {/* 3D Tilted Orbital Luminous Light Rings */}
          <div
            className="relative flex items-center justify-center w-[290px] h-[290px] md:w-[360px] md:h-[360px]"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Outer 3D Tilted Ring 1 (Outer wrapper keeps true 3D tilt; inner motion spins around Z) */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{
                transform: "rotateX(70deg) rotateY(-24deg)",
                transformStyle: "preserve-3d",
              }}
            >
              <motion.div
                animate={{ rotate: [0, 360] }}
                transition={{
                  duration: ringDuration1,
                  repeat: Infinity,
                  ease: "linear",
                }}
                style={{
                  borderColor: `${palette.accentHex}b3`,
                  boxShadow: palette.ringShadow1,
                }}
                className="relative w-[310px] h-[310px] md:w-[386px] md:h-[386px] rounded-full border-2"
              >
                <span
                  style={{
                    backgroundColor: palette.accentHex,
                    boxShadow: `0 0 16px ${palette.accentHex}`,
                  }}
                  className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full"
                />
                <span
                  style={{
                    backgroundColor: palette.secondaryHex,
                    boxShadow: `0 0 14px ${palette.secondaryHex}`,
                  }}
                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full"
                />
              </motion.div>
            </div>

            {/* Outer 3D Tilted Ring 2 */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{
                transform: "rotateX(68deg) rotateY(24deg)",
                transformStyle: "preserve-3d",
              }}
            >
              <motion.div
                animate={{ rotate: [360, 0] }}
                transition={{
                  duration: ringDuration2,
                  repeat: Infinity,
                  ease: "linear",
                }}
                style={{
                  borderColor: `${palette.secondaryHex}b3`,
                  boxShadow: palette.ringShadow2,
                }}
                className="relative w-[290px] h-[290px] md:w-[362px] md:h-[362px] rounded-full border-2"
              >
                <span className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_16px_#ffffff]" />
              </motion.div>
            </div>

            {/* Third Equatorial 3D Wave Ring */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{
                transform: "rotateX(78deg) rotateY(4deg)",
                transformStyle: "preserve-3d",
              }}
            >
              <motion.div
                animate={{
                  rotate: [0, 360],
                  scale: state === "speaking" ? [1, 1.07, 1] : [1, 1.03, 1],
                }}
                transition={{
                  rotate: { duration: 18, repeat: Infinity, ease: "linear" },
                  scale: { duration: 2.6, repeat: Infinity, ease: "easeInOut" },
                }}
                style={{
                  borderColor: `${palette.accentHex}73`,
                  boxShadow: `0 0 20px ${palette.ambientGlow}`,
                }}
                className="w-[330px] h-[330px] md:w-[410px] md:h-[410px] rounded-full border border-dashed"
              />
            </div>

            {/* Inner Sweeping Ring */}
            <motion.div
              animate={{
                rotate: [0, 360],
              }}
              transition={{
                duration: state === "idle" ? 20 : 7,
                repeat: Infinity,
                ease: "linear",
              }}
              style={{
                transform: "translateZ(10px)",
                borderTopColor: palette.accentHex,
                borderBottomColor: palette.secondaryHex,
              }}
              className="absolute w-[236px] h-[236px] md:w-[278px] md:h-[278px] rounded-full border border-white/25 pointer-events-none"
            />

            {/* Floating 3D Sparkling Particle Dots */}
            {[
              { top: "10%", left: "14%", delay: 0 },
              { top: "18%", right: "10%", delay: 0.7 },
              { bottom: "18%", left: "8%", delay: 1.3 },
              { bottom: "14%", right: "14%", delay: 1.9 },
            ].map((dot, idx) => (
              <motion.span
                key={idx}
                animate={{
                  opacity: [0.3, 1, 0.3],
                  scale: [0.85, 1.45, 0.85],
                  y: [0, -6, 0],
                }}
                transition={{
                  duration: 2.4 + idx * 0.4,
                  repeat: Infinity,
                  delay: dot.delay,
                  ease: "easeInOut",
                }}
                style={{
                  ...dot,
                  transform: "translateZ(26px)",
                  backgroundColor: palette.sparkleHex,
                }}
                className="absolute w-1.5 h-1.5 rounded-full shadow-[0_0_12px_rgba(255,255,255,0.95)] pointer-events-none"
              />
            ))}

            {/* Luminous Dark-Cosmic 3D Plasma Sphere Core */}
            <motion.button
              type="button"
              onClick={handleInteraction}
              animate={{ scale: orbScale }}
              whileHover={{ scale: 1.05 }}
              transition={{
                duration: state === "speaking" ? 0.65 : state === "processing" ? 0.9 : 3.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              title="Click Diya to start or end conversation"
              className="relative w-[176px] h-[176px] md:w-[210px] md:h-[210px] rounded-full pointer-events-auto cursor-pointer flex items-center justify-center overflow-hidden border active:scale-95"
              style={{
                transform: "translateZ(24px)",
                transformStyle: "preserve-3d",
                borderColor: `${palette.accentHex}59`,
                background: palette.orbBackground,
                boxShadow: palette.orbShadow,
              }}
            >
              {/* Glossy Glass Specular Highlight */}
              <div
                style={{ backgroundColor: `${palette.accentHex}2e` }}
                className="absolute -top-6 -left-6 w-36 h-24 rounded-full blur-md rotate-[-25deg] pointer-events-none"
              />
              {/* Rotating Inner Liquid Plasma Sheen */}
              <motion.div
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
                className="absolute inset-1 rounded-full opacity-55 pointer-events-none"
                style={{
                  background: palette.conicSheen,
                }}
              />
              {/* Accent Lower Rim Reflection */}
              <div
                style={{ borderColor: `${palette.accentHex}4d` }}
                className="absolute inset-2 rounded-full border pointer-events-none"
              />

              {/* Center Luminous DIYA Wordmark */}
              <motion.div
                animate={{
                  scale: state === "speaking" ? [1, 1.12, 0.97, 1.08, 1] : [1, 1.05, 1],
                  opacity: state === "processing" ? [0.75, 1, 0.75] : 1,
                }}
                transition={{
                  scale: {
                    duration: state === "speaking" ? 0.6 : 2.6,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                  opacity: {
                    duration: 1.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                }}
                style={{ transform: "translateZ(18px)" }}
                className="relative z-10 flex flex-col items-center justify-center select-none pointer-events-none"
              >
                <span
                  style={{
                    backgroundImage: palette.wordmarkGradient,
                    filter: `drop-shadow(0 0 20px ${palette.accentHex})`,
                  }}
                  className="font-serif font-extrabold tracking-[0.22em] pl-[0.22em] text-2xl md:text-3xl bg-clip-text text-transparent"
                >
                  DIYA
                </span>
                <span
                  style={{
                    background: `linear-gradient(to right, transparent, ${palette.accentHex}, transparent)`,
                  }}
                  className="mt-1 h-[2px] w-10 rounded-full opacity-80"
                />
              </motion.div>
            </motion.button>
          </div>

          {/* 3D Concentric Water-Ripple Neon Pedestal Beneath Orb */}
          <div className="relative -mt-6 flex items-center justify-center pointer-events-none">
            <motion.div
              animate={{ scale: [1, 1.06, 1], opacity: [0.55, 0.9, 0.55] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              style={{
                borderColor: `${palette.accentHex}99`,
                backgroundColor: palette.pedestalOuterBg,
                boxShadow: `0 0 32px ${palette.ambientGlow}`,
              }}
              className="w-[245px] md:w-[310px] h-10 rounded-[100%] border"
            />
            <motion.div
              animate={{ scale: [1, 1.08, 1], opacity: [0.65, 1, 0.65] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
              style={{
                borderColor: `${palette.secondaryHex}bf`,
                backgroundColor: palette.pedestalInnerBg,
                boxShadow: `0 0 24px ${palette.secondary}`,
              }}
              className="absolute w-[184px] md:w-[232px] h-7 rounded-[100%] border"
            />
            <div className="absolute w-[112px] md:w-[144px] h-4 rounded-[100%] bg-white/45 blur-[6px]" />
          </div>
        </motion.div>
      )}
    </div>
  );
}
