import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Brain,
  Sparkles,
  Trash2,
  Plus,
  Search,
  BookmarkCheck,
  User,
  Heart,
  Briefcase,
  Zap,
  MessageSquare,
  X,
  Check
} from "lucide-react";
import {
  UserMemory,
  MemoryCategory,
  getMemories,
  saveMemory,
  deleteMemory,
  clearAllMemories
} from "../services/memoryService";

interface MemoryBoardProps {
  onSelectFact?: (fact: string) => void;
  onClose?: () => void;
}

const categoryConfig: Record<MemoryCategory, { label: string; icon: React.ReactNode; color: string; bg: string; border: string }> = {
  personal: {
    label: "Personal",
    icon: <User size={11} />,
    color: "text-purple-300",
    bg: "bg-purple-500/10",
    border: "border-purple-500/30",
  },
  preference: {
    label: "Preference",
    icon: <Heart size={11} />,
    color: "text-cyan-200",
    bg: "bg-cyan-400/15",
    border: "border-cyan-300/35",
  },
  work: {
    label: "Work/Project",
    icon: <Briefcase size={11} />,
    color: "text-cyan-300",
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/30",
  },
  habit: {
    label: "Habit/Routine",
    icon: <Zap size={11} />,
    color: "text-emerald-300",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
  },
  fact: {
    label: "General Fact",
    icon: <BookmarkCheck size={11} />,
    color: "text-rose-300",
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
  },
};

export default function MemoryBoard({ onSelectFact }: MemoryBoardProps) {
  const [memories, setMemories] = useState<UserMemory[]>(() => getMemories());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<MemoryCategory | "all">("all");
  const [isAdding, setIsAdding] = useState(false);
  const [newFact, setNewFact] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("personal");
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail) {
        setMemories(e.detail);
      } else {
        setMemories(getMemories());
      }
    };

    window.addEventListener("diya_memories_updated", handleUpdate);
    return () => window.removeEventListener("diya_memories_updated", handleUpdate);
  }, []);

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFact.trim()) return;

    const added = saveMemory(newFact.trim(), newCategory, "manual");
    setNewFact("");
    setIsAdding(false);
    setRecentlyAddedId(added.id);
    setTimeout(() => setRecentlyAddedId(null), 3000);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteMemory(id);
  };

  const filteredMemories = memories.filter((m) => {
    const matchesCat = selectedCategory === "all" || m.category === selectedCategory;
    const matchesSearch = searchQuery === "" || m.fact.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const formatTimeAgo = (timestamp: number) => {
    const diffSec = Math.floor((Date.now() - timestamp) / 1000);
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  };

  return (
    <div className="flex flex-col gap-3 w-full pointer-events-auto select-none">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 shrink-0 rounded-lg bg-cyan-400/15 border border-cyan-300/35 flex items-center justify-center text-cyan-200">
            <Brain size={14} className="animate-pulse" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[11px] uppercase tracking-[0.2em] text-white/90 font-bold flex items-center gap-1.5 whitespace-nowrap">
              <span>Diya's Memory</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-indigo-400/25 text-cyan-200 font-mono tabular-nums">
                {memories.length}
              </span>
            </h3>
            <p className="text-[9px] text-white/50 tracking-wide truncate">
              Facts remembered from past chats
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[10px] font-medium whitespace-nowrap shrink-0 transition-all"
        >
          {isAdding ? <X size={12} /> : <Plus size={12} />}
          <span>{isAdding ? "Cancel" : "Teach Fact"}</span>
        </button>
      </div>

      {/* Add Memory Form */}
      <AnimatePresence>
        {isAdding && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleAddMemory}
            className="p-3 rounded-2xl bg-white/10 backdrop-blur-xl border border-cyan-300/35 flex flex-col gap-2 overflow-hidden"
          >
            <span className="text-[10px] font-mono text-cyan-200 uppercase tracking-wider flex items-center gap-1">
              <Sparkles size={10} /> Teach Diya a new fact
            </span>
            <input
              type="text"
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              placeholder="e.g. Likes hot Masala Chai with ginger..."
              className="w-full bg-indigo-950/45 border border-white/20 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-cyan-300/60"
              autoFocus
            />
            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <div className="flex gap-1 flex-wrap">
                {(["personal", "preference", "work", "habit"] as MemoryCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewCategory(cat)}
                    className={`text-[9px] px-2 py-0.5 rounded-lg border transition-all ${
                      newCategory === cat
                        ? "bg-violet-500/30 border-cyan-300/50 text-white font-bold"
                        : "bg-white/10 border-transparent text-white/60 hover:text-white"
                    }`}
                  >
                    {categoryConfig[cat].label.split("/")[0]}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={!newFact.trim()}
                className="px-3 py-1 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-400 text-white text-[10px] font-bold disabled:opacity-30 transition-all flex items-center gap-1 shadow-[0_0_12px_rgba(56,189,248,0.4)] whitespace-nowrap"
              >
                <Check size={11} />
                Save Memory
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filter / Search Row */}
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search memories..."
            className="w-full bg-white/5 border border-white/5 rounded-xl pl-7 pr-2.5 py-1 text-[10px] text-white placeholder:text-white/20 focus:outline-none focus:border-white/20"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 custom-scrollbar">
        <button
          onClick={() => setSelectedCategory("all")}
          className={`text-[9px] px-2 py-0.5 rounded-lg border whitespace-nowrap shrink-0 transition-all ${
            selectedCategory === "all"
              ? "bg-white/20 border-white/30 text-white font-semibold"
              : "bg-white/5 border-transparent text-white/40 hover:bg-white/10"
          }`}
        >
          All ({memories.length})
        </button>
        {(Object.keys(categoryConfig) as MemoryCategory[]).map((cat) => {
          const count = memories.filter((m) => m.category === cat).length;
          if (count === 0 && selectedCategory !== cat) return null;
          const cfg = categoryConfig[cat];
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`text-[9px] px-2 py-0.5 rounded-lg border whitespace-nowrap shrink-0 transition-all flex items-center gap-1 ${
                selectedCategory === cat
                  ? `${cfg.bg} ${cfg.border} ${cfg.color} font-semibold shadow-[0_0_10px_rgba(56,189,248,0.2)]`
                  : "bg-white/10 border-transparent text-white/60 hover:bg-white/15"
              }`}
            >
              {cfg.icon}
              <span>{cfg.label.split("/")[0]}</span>
              <span className="opacity-60 text-[8px]">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Memory List */}
      <div className="flex flex-col gap-2">
        <AnimatePresence mode="popLayout">
          {filteredMemories.length > 0 ? (
            filteredMemories.map((mem) => {
              const cfg = categoryConfig[mem.category] || categoryConfig.fact;
              const isRecent = mem.id === recentlyAddedId;

              return (
                <motion.div
                  key={mem.id}
                  layout
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  onClick={() => onSelectFact?.(mem.fact)}
                  className={`group relative p-3 rounded-2xl border backdrop-blur-md transition-all duration-300 flex flex-col gap-1.5 ${
                    isRecent
                      ? "bg-cyan-400/20 border-cyan-300 shadow-[0_0_20px_rgba(56,189,248,0.35)]"
                      : `${cfg.bg} ${cfg.border} hover:bg-white/15 hover:border-white/30`
                  } cursor-pointer`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`text-[9px] px-2 py-0.5 rounded-full border ${cfg.border} ${cfg.color} font-mono uppercase tracking-wider flex items-center gap-1 whitespace-nowrap`}>
                        {cfg.icon}
                        {cfg.label}
                      </span>
                      <span className="text-[8px] text-white/45 font-mono whitespace-nowrap">
                        {formatTimeAgo(mem.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {mem.source === "conversation" && (
                        <span className="text-[8px] text-cyan-200/80 font-mono flex items-center gap-0.5 bg-cyan-400/15 px-1.5 py-0.2 rounded-md" title="Learned automatically from dialogue">
                          <MessageSquare size={8} /> Auto
                        </span>
                      )}
                      <button
                        onClick={(e) => handleDelete(mem.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-white/35 hover:text-rose-300 hover:bg-rose-500/20 rounded-lg transition-all"
                        title="Forget this fact"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-white/95 leading-snug">
                    "{mem.fact}"
                  </p>

                  <div className="flex items-center justify-between text-[8px] text-white/40 pt-0.5">
                    <span className="group-hover:text-cyan-200 transition-colors">
                      Click to discuss with Diya
                    </span>
                  </div>
                </motion.div>
              );
            })
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-6 rounded-2xl bg-white/5 border border-dashed border-white/10 text-center flex flex-col items-center gap-2"
            >
              <Brain size={24} className="text-white/20" />
              <p className="text-xs text-white/50 font-serif">
                {searchQuery ? "No matching memories found" : "Diya hasn't memorized new facts yet"}
              </p>
              <p className="text-[9px] text-white/30 max-w-[200px]">
                Tell Diya "Remember that I love photography" or use the button above to teach her facts!
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {memories.length > 0 && (
        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <span className="text-[9px] text-white/20 font-mono">
            Persistent across sessions
          </span>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  clearAllMemories();
                  setMemories(getMemories());
                  setConfirmReset(false);
                }}
                className="text-[8px] text-rose-400 font-mono uppercase tracking-wider font-bold"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="text-[8px] text-white/40 hover:text-white font-mono uppercase tracking-wider"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="text-[8px] text-rose-400/40 hover:text-rose-400 font-mono uppercase tracking-wider transition-colors"
            >
              Clear All
            </button>
          )}
        </div>
      )}
    </div>
  );
}
