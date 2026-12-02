import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sparkles, Heart } from "lucide-react";
import { DiyaMood } from "../services/geminiService";

import portraitDefault from "../assets/images/anime_diya_portrait_1788098973517.jpg";
import portraitShy from "../assets/images/anime_diya_shy_1788098992321.jpg";
import portraitSassy from "../assets/images/anime_diya_sassy_1788099016024.jpg";
import portraitPink from "../assets/images/anime_diya_pink_1788099034923.jpg";

export type AppState = "idle" | "listening" | "processing" | "speaking";
export type AnimeStyle = "dynamic" | "pink_sakura" | "violet_starlight" | "vector_live";

interface AnimeDiyaAvatarProps {
  state: AppState;
  mood: DiyaMood;
  bpm?: number;
  lastMessageText?: string;
  isBlushingManual?: boolean;
  onBlushClick?: () => void;
  interactive?: boolean;
  animeStyle?: AnimeStyle;
}

export default function AnimeDiyaAvatar({
  state,
  mood,
  lastMessageText = "",
  isBlushingManual = false,
  onBlushClick,
  interactive = true,
  animeStyle = "dynamic",
}: AnimeDiyaAvatarProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0, tiltX: 0, tiltY: 0 });
  const [internalBlush, setInternalBlush] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const avatarRef = useRef<HTMLDivElement>(null);

  const isShyText = useMemo(() => {
    if (!lastMessageText) return false;
    const lower = lastMessageText.toLowerCase();
    return (
      lower.includes("ooww") ||
      lower.includes("owww") ||
      lower.includes("awww") ||
      lower.includes("aww") ||
      lower.includes("blush") ||
      lower.includes("shy") ||
      lower.includes("sharma") ||
      lower.includes("pyaar") ||
      lower.includes("cute") ||
      lower.includes("sweet") ||
      lower.includes("chup") ||
      lower.includes("fluster") ||
      lower.includes("hehe") ||
      lower.includes("love") ||
      lower.includes("meri jaan") ||
      lower.includes("sunder") ||
      lower.includes("pretty") ||
      lower.includes("beautiful") ||
      lower.includes("hot") ||
      lower.includes("gorgeous")
    );
  }, [lastMessageText]);

  const isBlushing =
    mood !== "respected" &&
    (isBlushingManual || internalBlush || isShyText || mood === "shy");

  useEffect(() => {
    let blinkTimeout: any;
    let blinkDurationTimeout: any;

    const scheduleNextBlink = () => {
      const delay = Math.random() * 2600 + 2600;
      blinkTimeout = setTimeout(() => {
        setIsBlinking(true);

        blinkDurationTimeout = setTimeout(() => {
          setIsBlinking(false);

          if (Math.random() < 0.3) {
            setTimeout(() => {
              setIsBlinking(true);
              setTimeout(() => setIsBlinking(false), 120);
            }, 180);
          }

          scheduleNextBlink();
        }, 140);
      }, delay);
    };

    scheduleNextBlink();

    return () => {
      clearTimeout(blinkTimeout);
      clearTimeout(blinkDurationTimeout);
    };
  }, []);

  useEffect(() => {
    if (!interactive) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!avatarRef.current) return;
      const rect = avatarRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = (e.clientX - centerX) / (window.innerWidth / 2);
      const deltaY = (e.clientY - centerY) / (window.innerHeight / 2);

      setMousePos({
        x: Math.max(-1, Math.min(1, deltaX)),
        y: Math.max(-1, Math.min(1, deltaY)),
        tiltX: -Math.max(-1, Math.min(1, deltaY)) * 8,
        tiltY: Math.max(-1, Math.min(1, deltaX)) * 10,
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [interactive]);

  const triggerBlush = (e: React.MouseEvent) => {
    if (avatarRef.current) {
      const rect = avatarRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setRipples((prev) => [...prev.slice(-3), { id: Date.now(), x, y }]);
    }

    setInternalBlush(true);
    if (onBlushClick) onBlushClick();
    setTimeout(() => setInternalBlush(false), 4500);
  };

  const currentPortrait = useMemo(() => {
    if (animeStyle === "pink_sakura") {
      return isBlushing ? portraitShy : portraitPink;
    }
    if (animeStyle === "violet_starlight") {
      return isBlushing ? portraitShy : portraitDefault;
    }
    if (isBlushing) return portraitShy;
    if (mood === "sassy") return portraitSassy;
    if (mood === "accomplished") return portraitPink;
    return portraitDefault;
  }, [animeStyle, isBlushing, mood]);

  const moodTheme = useMemo(() => {
    switch (mood) {
      case "shy":
        return {
          glow: "#f43f5e",
          aura: "rgba(244, 63, 94, 0.5)",
          ring: "border-rose-400/60",
          textBadge: "bg-rose-500/20 border-rose-400/40 text-rose-200",
          status: "oowww... (shy & blushing) ✨",
        };
      case "sassy":
        return {
          glow: "#fb7185",
          aura: "rgba(251, 113, 133, 0.5)",
          ring: "border-pink-400/60",
          textBadge: "bg-pink-500/20 border-pink-400/40 text-pink-200",
          status: "playful & witty 😉",
        };
      case "accomplished":
        return {
          glow: "#10b981",
          aura: "rgba(16, 185, 129, 0.5)",
          ring: "border-emerald-400/60",
          textBadge: "bg-emerald-500/20 border-emerald-400/40 text-emerald-200",
          status: "shining bright! ★",
        };
      case "dramatic":
        return {
          glow: "#c084fc",
          aura: "rgba(192, 132, 252, 0.55)",
          ring: "border-purple-300/60",
          textBadge: "bg-purple-500/25 border-purple-300/45 text-purple-100",
          status: "dramatic mode 🔥",
        };
      case "thinking":
        return {
          glow: "#a855f7",
          aura: "rgba(168, 85, 247, 0.5)",
          ring: "border-purple-400/60",
          textBadge: "bg-purple-500/20 border-purple-400/40 text-purple-200",
          status: "contemplating... 💭",
        };
      case "respected":
        return {
          glow: "#38bdf8",
          aura: "rgba(56, 189, 248, 0.55)",
          ring: "border-cyan-300/70",
          textBadge: "bg-indigo-500/30 border-cyan-300/45 text-cyan-50",
          status: "presentation & respectful mode ✨",
        };
      default:
        return {
          glow: "#818cf8",
          aura: "rgba(129, 140, 248, 0.5)",
          ring: "border-indigo-300/60",
          textBadge: "bg-indigo-500/25 border-indigo-300/45 text-indigo-100",
          status: "ready to assist ✨",
        };
    }
  }, [mood]);

  return (
    <div
      ref={avatarRef}
      id="anime-diya-container"
      className="relative w-full h-full max-w-[560px] max-h-[560px] flex items-center justify-center pointer-events-auto select-none perspective-[1200px]"
    >
      <div
        className="absolute inset-0 rounded-full filter blur-3xl opacity-50 pointer-events-none transition-all duration-1000"
        style={{
          background: `radial-gradient(circle, ${moodTheme.aura} 0%, rgba(0,0,0,0) 70%)`,
        }}
      />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 55, repeat: Infinity, ease: "linear" }}
        className={`absolute w-[88%] h-[88%] rounded-full border border-dashed ${moodTheme.ring} opacity-40 pointer-events-none`}
        style={{
          boxShadow: `0 0 45px ${moodTheme.aura}`,
        }}
      />

      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.div
            key={`petal-${i}`}
            initial={{
              x: i * 70 - 140,
              y: 200,
              opacity: 0,
              rotate: 0,
              scale: 0.8,
            }}
            animate={{
              y: [-50, -220],
              x: [i * 70 - 140, i * 70 - 140 + (i % 2 === 0 ? 30 : -30)],
              opacity: [0, 0.8, 0],
              rotate: [0, 180 + i * 45],
              scale: [0.8, 1.1, 0.7],
            }}
            transition={{
              duration: 5 + i * 1.2,
              repeat: Infinity,
              delay: i * 1.5,
              ease: "easeInOut",
            }}
            className="absolute left-1/2 bottom-1/4 w-3.5 h-3.5 rounded-tr-full rounded-bl-full bg-gradient-to-br from-pink-300 to-rose-400 opacity-60 filter blur-[0.3px]"
          />
        ))}
      </div>

      <AnimatePresence>
        {isBlushing && (
          <>
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.4 }}
              animate={{ opacity: 1, y: -65, scale: 1.15, x: -45 }}
              exit={{ opacity: 0, y: -90, scale: 0.5 }}
              transition={{ duration: 2.4, repeat: Infinity }}
              className="absolute top-1/4 left-1/4 text-rose-400 pointer-events-none z-30 drop-shadow-[0_0_15px_rgba(244,63,94,0.9)]"
            >
              <Heart size={26} fill="#f43f5e" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.4 }}
              animate={{ opacity: 1, y: -75, scale: 1.25, x: 45 }}
              exit={{ opacity: 0, y: -100, scale: 0.5 }}
              transition={{ duration: 2.8, delay: 0.3, repeat: Infinity }}
              className="absolute top-1/4 right-1/4 text-pink-400 pointer-events-none z-30 drop-shadow-[0_0_15px_rgba(236,72,153,0.9)]"
            >
              <Sparkles size={24} className="text-pink-300 fill-pink-300" />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <motion.div
        animate={{
          rotateX: mousePos.tiltX,
          rotateY: mousePos.tiltY,
          y: state === "speaking" ? [0, -6, 2, -4, 0] : [0, -4, 0],
          scale: state === "speaking" ? [1, 1.02, 1] : 1,
        }}
        transition={{
          y: {
            duration: state === "speaking" ? 1.2 : 4,
            repeat: Infinity,
            ease: "easeInOut",
          },
          scale: { duration: 1.2, repeat: Infinity, ease: "easeInOut" },
          rotateX: { duration: 0.2, ease: "easeOut" },
          rotateY: { duration: 0.2, ease: "easeOut" },
        }}
        onClick={triggerBlush}
        className="relative w-[290px] h-[340px] md:w-[350px] md:h-[400px] flex items-center justify-center cursor-pointer group"
        title="Diya: Click to interact!"
      >
        {animeStyle !== "vector_live" ? (
          <div className="relative w-full h-full rounded-[2.8rem] p-1.5 overflow-hidden bg-gradient-to-b from-white/20 via-white/5 to-transparent backdrop-blur-md shadow-[0_20px_60px_rgba(0,0,0,0.8)] border border-white/20 transition-transform duration-300 group-hover:scale-[1.02]">
            <div
              className="absolute inset-0 rounded-[2.6rem] pointer-events-none opacity-40 mix-blend-overlay z-20"
              style={{
                boxShadow: `inset 0 0 35px ${moodTheme.glow}`,
              }}
            />

            <motion.img
              key={currentPortrait}
              src={currentPortrait}
              alt="Diya - AI Companion"
              referrerPolicy="no-referrer"
              initial={{ opacity: 0.8, scale: 1.02 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="w-full h-full object-cover object-top rounded-[2.6rem] shadow-inner select-none filter contrast-[1.04] brightness-[1.02]"
            />

            {state === "speaking" && (
              <div className="absolute inset-0 rounded-[2.6rem] bg-gradient-to-t from-cyan-400/25 via-transparent to-transparent pointer-events-none z-20 animate-pulse" />
            )}

            <div
              className={`absolute inset-0 rounded-[2.6rem] bg-gradient-to-t from-rose-500/30 via-pink-500/10 to-transparent pointer-events-none z-20 transition-opacity duration-500 ${
                isBlushing ? "opacity-100" : "opacity-0"
              }`}
            />

            {isBlushing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="absolute top-[48%] inset-x-8 flex justify-between pointer-events-none z-30 px-6"
              >
                <div className="flex gap-1 -rotate-12 bg-rose-500/30 px-2 py-0.5 rounded-full backdrop-blur-xs border border-rose-400/40 shadow-[0_0_10px_rgba(244,63,94,0.6)]">
                  <span className="text-rose-200 font-bold text-xs">///</span>
                </div>
                <div className="flex gap-1 rotate-12 bg-rose-500/30 px-2 py-0.5 rounded-full backdrop-blur-xs border border-rose-400/40 shadow-[0_0_10px_rgba(244,63,94,0.6)]">
                  <span className="text-rose-200 font-bold text-xs">///</span>
                </div>
              </motion.div>
            )}

            {isBlinking && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.9 }}
                exit={{ opacity: 0 }}
                className="absolute top-[34%] inset-x-12 h-6 flex justify-between items-center pointer-events-none z-30 px-6"
              >
                <div className="w-10 h-1.5 bg-[#251528] rounded-full shadow-md" />
                <div className="w-10 h-1.5 bg-[#251528] rounded-full shadow-md" />
              </motion.div>
            )}

            {state === "speaking" && (
              <div className="absolute bottom-4 inset-x-0 flex justify-center items-center gap-1.5 pointer-events-none z-30">
                {[0, 1, 2, 3, 4, 5].map((bar) => (
                  <motion.div
                    key={`voice-bar-${bar}`}
                    animate={{
                      height: [6, 18 + (bar % 3) * 6, 6],
                    }}
                    transition={{
                      duration: 0.4 + (bar % 3) * 0.15,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="w-1.5 bg-gradient-to-t from-violet-400 to-cyan-300 rounded-full shadow-[0_0_8px_rgba(56,189,248,0.85)]"
                  />
                ))}
              </div>
            )}

            <div className="absolute top-0 inset-x-0 h-28 bg-gradient-to-b from-white/25 via-white/5 to-transparent pointer-events-none rounded-t-[2.6rem] z-20" />
          </div>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            <div className="w-full h-full rounded-[2.5rem] bg-white/10 backdrop-blur-xl border border-white/25 p-4 flex flex-col items-center justify-center">
              <Sparkles size={48} className="text-cyan-300 animate-pulse mb-3" />
              <p className="text-sm font-serif text-white/90">Interactive Vector Diya</p>
            </div>
          </div>
        )}

        {ripples.map((ripple) => (
          <motion.div
            key={ripple.id}
            initial={{ scale: 0.2, opacity: 0.9 }}
            animate={{ scale: 2.5, opacity: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            style={{ left: ripple.x - 20, top: ripple.y - 20 }}
            className="absolute w-10 h-10 rounded-full border-2 border-rose-400 pointer-events-none z-40 shadow-[0_0_20px_rgba(244,63,94,0.8)]"
          />
        ))}

        <motion.div
          animate={{
            y: isBlushing ? [-2, 2, -2] : [0, -3, 0],
          }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className={`absolute -bottom-3 px-4 py-1.5 rounded-full border backdrop-blur-md z-30 shadow-lg flex items-center gap-1.5 text-xs font-serif italic ${moodTheme.textBadge}`}
        >
          <Sparkles size={12} className="shrink-0" />
          <span>{isBlushing ? "oowww... blushing! ✨" : moodTheme.status}</span>
        </motion.div>
      </motion.div>
    </div>
  );
}
