/**
 * Local-only persistence for GramAI (conversations, settings, knowledge base).
 * Everything lives in the browser via localStorage — nothing leaves the device.
 */
import { useSyncExternalStore } from "react";
import { DEFAULT_OLLAMA_URL } from "./ollama";

export type AssistantId = "general" | "agriculture" | "education" | "health" | "schemes";

export type Language = "en" | "hi" | "mr";
export type Theme = "light" | "dark";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model: string | null;
  error: string | null;
  createdAt: number;
}

export interface Thread {
  id: string;
  title: string;
  assistant: AssistantId;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface Settings {
  baseUrl: string;
  model: string;
  temperature: number;
  numCtx: number;
  language: Language;
  theme: Theme;
  voiceOutput: boolean;
  useKnowledgeBase: boolean;
}

export interface KnowledgeDoc {
  id: string;
  name: string;
  text: string;
  chars: number;
  addedAt: number;
}

interface State {
  threads: Thread[];
  settings: Settings;
  docs: KnowledgeDoc[];
}

const KEY = "gramai.state.v1";

export const DEFAULT_SETTINGS: Settings = {
  baseUrl: DEFAULT_OLLAMA_URL,
  model: "",
  temperature: 0.7,
  numCtx: 4096,
  language: "en",
  theme: "light",
  voiceOutput: false,
  useKnowledgeBase: true,
};

let state: State = { threads: [], settings: DEFAULT_SETTINGS, docs: [] };
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>;
      state = {
        threads: Array.isArray(parsed.threads) ? parsed.threads : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        docs: Array.isArray(parsed.docs) ? parsed.docs : [],
      };
    }
  } catch {
    state = { threads: [], settings: DEFAULT_SETTINGS, docs: [] };
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable — keep working in memory */
  }
}

function set(next: State) {
  state = next;
  persist();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): State {
  load();
  return state;
}

const serverSnapshot: State = { threads: [], settings: DEFAULT_SETTINGS, docs: [] };

export function useGramAI(): State {
  return useSyncExternalStore(subscribe, snapshot, () => serverSnapshot);
}

export function getState(): State {
  load();
  return state;
}

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/* ---------------- thread actions ---------------- */

export function createThread(assistant: AssistantId = "general"): Thread {
  load();
  const now = Date.now();
  const thread: Thread = {
    id: uid(),
    title: "New chat",
    assistant,
    pinned: false,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  set({ ...state, threads: [thread, ...state.threads] });
  return thread;
}

export function getThread(id: string): Thread | undefined {
  load();
  return state.threads.find((t) => t.id === id);
}

export function updateThread(id: string, patch: Partial<Omit<Thread, "id">>) {
  load();
  set({
    ...state,
    threads: state.threads.map((t) =>
      t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t,
    ),
  });
}

export function renameThread(id: string, title: string) {
  updateThread(id, { title: title.trim() || "Untitled chat" });
}

export function togglePin(id: string) {
  const t = getThread(id);
  if (t) updateThread(id, { pinned: !t.pinned });
}

export function deleteThread(id: string) {
  load();
  set({ ...state, threads: state.threads.filter((t) => t.id !== id) });
}

export function clearMessages(id: string) {
  updateThread(id, { messages: [] });
}

export function setMessages(id: string, messages: ChatMessage[]) {
  load();
  const thread = state.threads.find((t) => t.id === id);
  const title =
    thread && (thread.title === "New chat" || !thread.title) && messages[0]
      ? messages[0].content.slice(0, 48).replace(/\s+/g, " ").trim()
      : thread?.title;
  updateThread(id, title ? { messages, title } : { messages });
}

export function makeMessage(
  role: ChatMessage["role"],
  content: string,
  model: string | null = null,
): ChatMessage {
  return { id: uid(), role, content, model, error: null, createdAt: Date.now() };
}

/* ---------------- settings ---------------- */

export function updateSettings(patch: Partial<Settings>) {
  load();
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

/* ---------------- knowledge base ---------------- */

export function addDoc(name: string, text: string) {
  load();
  const doc: KnowledgeDoc = {
    id: uid(),
    name,
    text,
    chars: text.length,
    addedAt: Date.now(),
  };
  set({ ...state, docs: [doc, ...state.docs] });
}

export function deleteDoc(id: string) {
  load();
  set({ ...state, docs: state.docs.filter((d) => d.id !== id) });
}

export function clearAllChats() {
  load();
  set({ ...state, threads: [] });
}

/**
 * Local retrieval: split docs into chunks and score them by keyword overlap.
 * Runs entirely in the browser — no embeddings service, no network calls.
 */
export function retrieveContext(query: string, maxChunks = 4): string {
  load();
  if (!state.docs.length) return "";
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 3);
  if (!words.length) return "";

  const chunks: Array<{ source: string; text: string; score: number }> = [];
  for (const doc of state.docs) {
    const parts = doc.text.match(/[\s\S]{1,900}/g) ?? [];
    for (const part of parts) {
      const lower = part.toLowerCase();
      let score = 0;
      for (const w of words) if (lower.includes(w)) score += 1;
      if (score > 0) chunks.push({ source: doc.name, text: part, score });
    }
  }
  return chunks
    .sort((a, b) => b.score - a.score)
    .slice(0, maxChunks)
    .map((c) => `[Source: ${c.source}]\n${c.text.trim()}`)
    .join("\n\n---\n\n");
}

export function exportConversations(): string {
  load();
  return JSON.stringify({ exportedAt: new Date().toISOString(), threads: state.threads }, null, 2);
}
