import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Copy,
  Eraser,
  Mic,
  MicOff,
  Pencil,
  RefreshCw,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import {
  clearMessages,
  makeMessage,
  retrieveContext,
  setMessages,
  updateThread,
  useGramAI,
  type ChatMessage,
  type Thread,
} from "@/lib/gramai-store";
import { ASSISTANTS, buildSystemPrompt, getAssistant, LANGUAGES } from "@/lib/assistants";
import { describeError, streamChat, type OllamaChatMessage } from "@/lib/ollama";
import { Markdown } from "./Markdown";
import { speak, stopSpeaking, useSpeechToText } from "./useVoice";
import { cn } from "@/lib/utils";

export function ChatView({
  thread,
  ollamaOnline,
  notice,
}: {
  thread: Thread;
  ollamaOnline: boolean;
  notice?: string | undefined;
}) {
  const { settings } = useGramAI();
  const assistant = getAssistant(thread.assistant);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const speechLang = useMemo(
    () => LANGUAGES.find((l) => l.id === settings.language)?.speech ?? "en-IN",
    [settings.language],
  );
  const stt = useSpeechToText(speechLang, (text) => setInput(text));

  useEffect(() => {
    textareaRef.current?.focus();
  }, [thread.id]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.messages.length, draftText]);

  const run = useCallback(
    async (history: ChatMessage[]) => {
      const lastUser = [...history].reverse().find((m) => m.role === "user");
      if (!lastUser) return;

      const controller = new AbortController();
      abortRef.current = controller;
      setStreaming(true);
      setDraftText("");

      const context = settings.useKnowledgeBase ? retrieveContext(lastUser.content) : "";
      const payload: OllamaChatMessage[] = [
        {
          role: "system",
          content: buildSystemPrompt(thread.assistant, settings.language, context),
        },
        ...history.map((m) => ({ role: m.role, content: m.content }) as OllamaChatMessage),
      ];

      let acc = "";
      try {
        const full = await streamChat({
          baseUrl: settings.baseUrl,
          model: settings.model,
          messages: payload,
          temperature: settings.temperature,
          numCtx: settings.numCtx,
          signal: controller.signal,
          onToken: (t) => {
            acc += t;
            setDraftText(acc);
          },
        });
        const answer = makeMessage("assistant", full.trim(), settings.model);
        setMessages(thread.id, [...history, answer]);
        if (settings.voiceOutput) speak(full, speechLang);
      } catch (err) {
        const aborted = err instanceof Error && err.name === "AbortError";
        if (aborted && acc.trim()) {
          setMessages(thread.id, [
            ...history,
            makeMessage("assistant", acc.trim(), settings.model),
          ]);
        } else if (!aborted) {
          const message = describeError(err);
          const failed = makeMessage("assistant", "", settings.model);
          failed.error = message;
          setMessages(thread.id, [...history, failed]);
          toast.error(message);
        }
      } finally {
        setDraftText("");
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [settings, thread.assistant, thread.id, speechLang],
  );

  function send(text: string) {
    const value = text.trim();
    if (!value) {
      toast.error("Please type a question first.");
      return;
    }
    if (streaming) return;
    if (!settings.model) {
      toast.error("No local model selected. Open Settings and refresh your Ollama models.");
      return;
    }
    const history = [...thread.messages, makeMessage("user", value)];
    setMessages(thread.id, history);
    setInput("");
    void run(history);
  }

  function stop() {
    abortRef.current?.abort();
    stopSpeaking();
  }

  function regenerate() {
    if (streaming) return;
    const msgs = [...thread.messages];
    while (msgs.length && msgs[msgs.length - 1]!.role === "assistant") msgs.pop();
    if (!msgs.length) return;
    setMessages(thread.id, msgs);
    void run(msgs);
  }

  function saveEdit(id: string) {
    const index = thread.messages.findIndex((m) => m.id === id);
    if (index < 0) return;
    const value = editValue.trim();
    if (!value) return;
    const history = thread.messages.slice(0, index).concat({
      ...thread.messages[index]!,
      content: value,
    });
    setEditingId(null);
    setMessages(thread.id, history);
    void run(history);
  }

  async function copy(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  const isEmpty = thread.messages.length === 0;

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto scroll-smooth">
        <div className="mx-auto w-full max-w-3xl px-4 py-6">
          {isEmpty ? (
            <EmptyState
              assistantId={thread.assistant}
              onPickAssistant={(id) => updateThread(thread.id, { assistant: id })}
              onSuggestion={(s) => send(s)}
            />
          ) : (
            <div className="space-y-6">
              {assistant.disclaimer && (
                <p className="rounded-xl border border-accent bg-accent/40 px-3 py-2 text-xs text-accent-foreground">
                  {assistant.disclaimer}
                </p>
              )}
              {thread.messages.map((message) =>
                message.role === "user" ? (
                  <div key={message.id} className="flex flex-col items-end gap-1">
                    {editingId === message.id ? (
                      <div className="w-full rounded-2xl border border-border bg-card p-2">
                        <textarea
                          autoFocus
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          rows={3}
                          className="w-full resize-none bg-transparent p-2 text-sm outline-none"
                        />
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(message.id)}
                            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                          >
                            Save & resend
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm whitespace-pre-wrap text-primary-foreground">
                          {message.content}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(message.id);
                            setEditValue(message.content);
                          }}
                          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-3" /> Edit
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div key={message.id} className="space-y-2">
                    {message.error ? (
                      <div className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
                        <p className="font-medium text-destructive">Response failed</p>
                        <p className="mt-1 text-muted-foreground">{message.error}</p>
                        <button
                          type="button"
                          onClick={regenerate}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
                        >
                          <RefreshCw className="size-3.5" /> Retry
                        </button>
                      </div>
                    ) : (
                      <>
                        <Markdown>{message.content}</Markdown>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <IconButton label="Copy response" onClick={() => void copy(message)}>
                            {copiedId === message.id ? (
                              <Check className="size-3.5 text-primary" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                          </IconButton>
                          <IconButton label="Regenerate response" onClick={regenerate}>
                            <RefreshCw className="size-3.5" />
                          </IconButton>
                          <IconButton
                            label="Read aloud"
                            onClick={() => speak(message.content, speechLang)}
                          >
                            <Volume2 className="size-3.5" />
                          </IconButton>
                          <IconButton label="Stop reading" onClick={stopSpeaking}>
                            <VolumeX className="size-3.5" />
                          </IconButton>
                          {message.model && (
                            <span className="ml-1 text-[11px]">{message.model}</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ),
              )}

              {streaming && (
                <div className="space-y-2">
                  {draftText ? (
                    <Markdown>{draftText}</Markdown>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Generating<span className="gramai-caret">▍</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-border bg-background/80 px-4 py-3 backdrop-blur">
        <div className="mx-auto w-full max-w-3xl">
          {!ollamaOnline && (
            <p className="mb-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {notice ??
                "Local Ollama unavailable. Start Ollama (or the GramAI local backend) on this computer and try again."}
            </p>
          )}
          <div className="rounded-2xl border border-border bg-card p-2 shadow-sm focus-within:ring-2 focus-within:ring-ring/40">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={2}
              placeholder={`Ask ${assistant.label}…  (Enter to send, Shift+Enter for a new line)`}
              className="max-h-48 w-full resize-y bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-center justify-between gap-2 px-1 pt-1">
              <div className="flex items-center gap-1">
                {stt.supported && (
                  <IconButton
                    label={stt.listening ? "Stop recording" : "Speak your question"}
                    onClick={() => (stt.listening ? stt.stop() : stt.start())}
                  >
                    {stt.listening ? (
                      <MicOff className="size-4 text-destructive" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                  </IconButton>
                )}
                <IconButton
                  label="Clear this conversation"
                  onClick={() => {
                    clearMessages(thread.id);
                    stopSpeaking();
                  }}
                >
                  <Eraser className="size-4" />
                </IconButton>
                <span className="hidden text-[11px] text-muted-foreground sm:inline">
                  {settings.model ? settings.model : "No model selected"} · runs locally
                </span>
              </div>
              {streaming ? (
                <button
                  type="button"
                  onClick={stop}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-accent"
                >
                  <Square className="size-3.5" /> Stop generating
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => send(input)}
                  disabled={!input.trim()}
                  className="inline-flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
                  aria-label="Send message"
                >
                  <ArrowUp className="size-4" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            GramAI answers with a local model on your computer. Verify important agriculture, health
            and scheme details with a qualified person.
          </p>
        </div>
      </div>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {children}
    </button>
  );
}

function EmptyState({
  assistantId,
  onPickAssistant,
  onSuggestion,
}: {
  assistantId: Thread["assistant"];
  onPickAssistant: (id: Thread["assistant"]) => void;
  onSuggestion: (text: string) => void;
}) {
  const active = getAssistant(assistantId);
  return (
    <div className="py-6">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        How can GramAI help you today?
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Choose an assistant. Everything runs offline on your own computer.
      </p>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {ASSISTANTS.map((a) => {
          const Icon = a.icon;
          const selected = a.id === assistantId;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onPickAssistant(a.id)}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-3 text-left transition-colors",
                selected
                  ? "border-primary bg-primary/5"
                  : "border-border bg-card hover:bg-accent/40",
              )}
            >
              <span className="mt-0.5 rounded-xl bg-secondary p-2 text-secondary-foreground">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{a.label}</span>
                <span className="block text-xs text-muted-foreground">{a.tagline}</span>
              </span>
            </button>
          );
        })}
      </div>

      {active.disclaimer && (
        <p className="mt-4 rounded-xl border border-accent bg-accent/40 px-3 py-2 text-xs text-accent-foreground">
          {active.disclaimer}
        </p>
      )}

      <div className="mt-5 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Try asking
        </p>
        {active.suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSuggestion(s)}
            className="block w-full rounded-xl border border-border bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-accent/40"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
