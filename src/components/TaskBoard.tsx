import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, Circle, AlertCircle, Clock } from "lucide-react";

export type Priority = "High" | "Medium" | "Low";

export interface Task {
  id: string;
  text: string;
  completed: boolean;
  priority: Priority;
  createdAt: number;
}

interface TaskBoardProps {
  tasks: Task[];
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdatePriority: (id: string, priority: Priority) => void;
}

const priorityColors: Record<Priority, { text: string; border: string; bg: string; glow: string }> = {
  High: {
    text: "text-rose-400",
    border: "border-rose-500/30",
    bg: "bg-rose-500/10",
    glow: "shadow-[0_0_15px_rgba(244,63,94,0.2)]"
  },
  Medium: {
    text: "text-cyan-200",
    border: "border-cyan-300/35",
    bg: "bg-cyan-400/15",
    glow: "shadow-[0_0_15px_rgba(56,189,248,0.2)]"
  },
  Low: {
    text: "text-emerald-400",
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    glow: "shadow-[0_0_15px_rgba(16,185,129,0.2)]"
  }
};

export default function TaskBoard({ tasks, onToggleTask, onDeleteTask, onUpdatePriority }: TaskBoardProps) {
  return (
    <div className="flex flex-col gap-3 w-full pr-1 pointer-events-auto">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-[10px] uppercase tracking-[0.3em] text-white/30 font-bold flex items-center gap-2">
          <Clock size={12} />
          Priority Matrix
        </h3>
        <span className="text-[10px] text-white/20 font-mono">{tasks.length} active</span>
      </div>

      <AnimatePresence mode="popLayout">
        {[...tasks]
          .sort((a, b) => {
            const priorityMap = { High: 0, Medium: 1, Low: 2 };
            return priorityMap[a.priority] - priorityMap[b.priority];
          })
          .map((task) => (
            <motion.div
              key={task.id}
              layout
              initial={{ opacity: 0, x: -20, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.95 }}
              className={`
                group relative flex flex-col gap-2 p-3 rounded-2xl border transition-all duration-300
                ${priorityColors[task.priority].border} ${priorityColors[task.priority].bg} ${priorityColors[task.priority].glow}
                ${task.completed ? "opacity-50 grayscale-[0.5]" : "opacity-100"}
                hover:bg-white/5
              `}
            >
              <div className="flex items-center gap-3">
                <button
                  onClick={() => onToggleTask(task.id)}
                  className={`shrink-0 transition-colors ${task.completed ? "text-cyan-300" : "text-white/35 hover:text-white/70"}`}
                  title={task.completed ? "Mark as Incomplete" : "Mark as Complete"}
                >
                  {task.completed ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                </button>

                <span className={`text-sm flex-1 leading-snug ${task.completed ? "line-through text-white/45" : "text-white/95"}`}>
                  {task.text}
                </span>

                <div className="flex flex-col gap-1 items-end opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => onDeleteTask(task.id)}
                    className="text-[10px] text-red-400/60 hover:text-red-400 uppercase tracking-tighter"
                    title="Delete Mission"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-1">
                <div className={`text-[9px] px-2 py-0.5 rounded-full border ${priorityColors[task.priority].border} ${priorityColors[task.priority].text} font-mono uppercase tracking-widest`}>
                  {task.priority}
                </div>

                <div className="flex gap-1">
                  {(["High", "Medium", "Low"] as Priority[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => onUpdatePriority(task.id, p)}
                      className={`
                        w-2 h-2 rounded-full transition-all
                        ${task.priority === p ? "bg-white scale-125 shadow-[0_0_8px_rgba(255,255,255,0.5)]" : "bg-white/10 hover:bg-white/30"}
                      `}
                      title={`Set ${p} Priority`}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          ))}
      </AnimatePresence>

      {tasks.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-10 text-center opacity-25"
        >
          <AlertCircle size={28} className="mb-2 stroke-1" />
          <p className="text-xs font-serif italic tracking-wider">No active missions for today, Deep.</p>
        </motion.div>
      )}
    </div>
  );
}
