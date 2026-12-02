export type MemoryCategory = "personal" | "preference" | "work" | "habit" | "fact";

export interface UserMemory {
  id: string;
  fact: string;
  category: MemoryCategory;
  timestamp: number;
  source: "conversation" | "manual" | "system";
}

const STORAGE_KEY = "diya_user_memories";

const INITIAL_DEFAULT_MEMORIES: UserMemory[] = [
  {
    id: "mem-init-1",
    fact: "User's name is Deep (creator and developer of Diya).",
    category: "personal",
    timestamp: Date.now() - 86400000 * 3,
    source: "system",
  },
  {
    id: "mem-init-2",
    fact: "Enjoys sharp, playful roasts and witty banter with Diya.",
    category: "preference",
    timestamp: Date.now() - 86400000 * 2,
    source: "system",
  },
  {
    id: "mem-init-3",
    fact: "Prefers responses in a natural blend of English, Hinglish, Gujarati, and Sindhi.",
    category: "preference",
    timestamp: Date.now() - 86400000,
    source: "system",
  },
  {
    id: "mem-init-4",
    fact: "Likes short, punchy verbal explanations without unnecessary fluff.",
    category: "habit",
    timestamp: Date.now() - 3600000 * 4,
    source: "system",
  },
];

export function getMemories(): UserMemory[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DEFAULT_MEMORIES));
      return INITIAL_DEFAULT_MEMORIES;
    }
    return JSON.parse(saved);
  } catch (error) {
    console.error("Failed to load memories:", error);
    return INITIAL_DEFAULT_MEMORIES;
  }
}

function normalizeFactText(fact: string): string {
  return fact
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
}

export function saveMemory(
  fact: string,
  category: MemoryCategory = "fact",
  source: UserMemory["source"] = "conversation"
): UserMemory {
  const current = getMemories();

  // Prevent duplicate facts (case-insensitive & ignoring trailing punctuation)
  const trimmed = fact.trim();
  const normalized = normalizeFactText(trimmed);
  const existing = current.find(
    (m) => normalizeFactText(m.fact) === normalized
  );
  if (existing) {
    return existing;
  }

  const newMemory: UserMemory = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fact: trimmed,
    category,
    timestamp: Date.now(),
    source,
  };

  const updated = [newMemory, ...current];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("diya_memories_updated", { detail: updated }));
  } catch (err) {
    console.error("Failed to save memory:", err);
  }

  return newMemory;
}

export function saveMemoriesBatch(
  items: { fact: string; category?: MemoryCategory }[],
  source: UserMemory["source"] = "conversation"
): UserMemory[] {
  if (!items || items.length === 0) return [];

  const current = getMemories();
  const seen = new Set(current.map((m) => normalizeFactText(m.fact)));
  const added: UserMemory[] = [];
  const baseTime = Date.now();

  for (let i = 0; i < items.length; i++) {
    const rawFact = (items[i]?.fact || "").trim();
    if (!rawFact || rawFact.length < 4) continue;

    const normalized = normalizeFactText(rawFact);
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    const validCategories: MemoryCategory[] = [
      "personal",
      "preference",
      "work",
      "habit",
      "fact",
    ];
    const cat = validCategories.includes(items[i].category as MemoryCategory)
      ? (items[i].category as MemoryCategory)
      : "fact";

    added.push({
      id: `mem-${baseTime}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      fact: rawFact,
      category: cat,
      timestamp: baseTime + i,
      source,
    });
  }

  if (added.length === 0) return [];

  const updated = [...added, ...current];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("diya_memories_updated", { detail: updated }));
  } catch (err) {
    console.error("Failed to batch save memories:", err);
    return [];
  }

  return added;
}

export function deleteMemory(id: string): void {
  const current = getMemories();
  const updated = current.filter((m) => m.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("diya_memories_updated", { detail: updated }));
  } catch (err) {
    console.error("Failed to delete memory:", err);
  }
}

export function clearAllMemories(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent("diya_memories_updated", { detail: [] }));
  } catch (err) {
    console.error("Failed to clear memories:", err);
  }
}

export function formatMemoriesForPrompt(): string {
  const memories = getMemories();
  if (!memories.length) return "No specific user memories stored yet.";
  
  return memories
    .map((m) => `- [${m.category.toUpperCase()}] ${m.fact}`)
    .join("\n");
}
