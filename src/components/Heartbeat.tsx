import React, { useState, useEffect, useRef } from "react";
import { motion, animate } from "motion/react";

interface HeartbeatProps {
  state: "idle" | "listening" | "processing" | "speaking";
  color?: string;
}

export default function Heartbeat({ state, color = "rgba(56, 189, 248, 0.85)" }: HeartbeatProps) {
  const [bpm, setBpm] = useState(72);

  const bpmRef = useRef(bpm);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    let baseBpm = 72;
    switch (state) {
      case "speaking": baseBpm = 118; break;
      case "listening": baseBpm = 88; break;
      case "processing": baseBpm = 105; break;
      default: baseBpm = 72; break;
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

  const path = "M 0 20 L 10 20 L 15 10 L 20 30 L 25 0 L 30 40 L 35 20 L 50 20";
  const speed = 60 / bpm;

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-baseline gap-1 leading-none">
        <span className="text-[11px] font-mono font-semibold text-cyan-200 tabular-nums">
          {bpm}
        </span>
        <span className="text-[7px] font-mono text-white/45 uppercase tracking-tighter">BPM</span>
      </div>
      <svg width="40" height="20" viewBox="0 0 50 40" className="overflow-visible">
        <motion.path
          key={state}
          d={path}
          fill="transparent"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{
            stroke: color,
            pathLength: [0, 1, 0],
            opacity: [0.2, 1, 0.2],
            filter: `drop-shadow(0 0 5px ${color})`
          }}
          transition={{
            stroke: { duration: 1 },
            filter: { duration: 1 },
            pathLength: { duration: speed, repeat: Infinity, ease: "linear" },
            opacity: { duration: speed, repeat: Infinity, ease: "linear" }
          }}
        />
        <motion.path
          animate={{ stroke: color }}
          transition={{ duration: 1 }}
          d="M 0 20 L 50 20"
          fill="transparent"
          strokeWidth="1"
          strokeDasharray="2 2"
          className="opacity-10"
        />
      </svg>
    </div>
  );
}
