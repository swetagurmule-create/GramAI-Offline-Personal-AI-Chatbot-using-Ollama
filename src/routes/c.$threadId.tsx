import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppShell } from "@/components/gramai/AppShell";
import { ChatView } from "@/components/gramai/ChatView";
import { StatusPill, useOllamaConnection } from "@/components/gramai/OllamaStatus";
import { ASSISTANTS } from "@/lib/assistants";
import {
  applyTheme,
  updateSettings,
  updateThread,
  useGramAI,
  type AssistantId,
} from "@/lib/gramai-store";

export const Route = createFileRoute("/c/$threadId")({
  head: () => ({
    meta: [
      { title: "GramAI Chat — Offline AI assistant for rural communities" },
      {
        name: "description",
        content:
          "Chat with GramAI, an offline AI assistant powered by local Ollama models for farming, education, health awareness and government schemes.",
      },
      { property: "og:title", content: "GramAI Chat — Offline AI assistant" },
      {
        property: "og:description",
        content: "Multi-turn offline conversations powered by local Ollama models.",
      },
    ],
  }),
  component: ChatRoute,
});

function ChatRoute() {
  const { threadId } = Route.useParams();
  const { threads, settings } = useGramAI();
  const navigate = useNavigate();
  const conn = useOllamaConnection();
  const thread = threads.find((t) => t.id === threadId);

  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    if (threads.length > 0 && !thread) void navigate({ to: "/" });
  }, [thread, threads.length, navigate]);

  return (
    <AppShell
      activeId={threadId}
      header={
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <select
              value={settings.model}
              onChange={(e) => updateSettings({ model: e.target.value })}
              className="max-w-[11rem] truncate rounded-lg border border-border bg-card px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring/40"
              aria-label="Local Ollama model"
            >
              {conn.models.length === 0 && <option value="">No models installed</option>}
              {conn.models.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                  {m.parameterSize ? ` · ${m.parameterSize}` : ""}
                </option>
              ))}
            </select>
            {thread && (
              <select
                value={thread.assistant}
                onChange={(e) =>
                  updateThread(thread.id, { assistant: e.target.value as AssistantId })
                }
                className="hidden max-w-[12rem] truncate rounded-lg border border-border bg-card px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring/40 sm:block"
                aria-label="Assistant category"
              >
                {ASSISTANTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex items-center gap-2">
            <StatusPill status={conn.status} onRefresh={() => void conn.refresh()} />
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === "dark" ? "light" : "dark" })
              }
              className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs hover:bg-accent"
            >
              {settings.theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
        </div>
      }
    >
      {thread ? (
        <ChatView
          thread={thread}
          ollamaOnline={conn.status === "online" || conn.status === "checking"}
          notice={conn.error ?? undefined}
        />
      ) : (
        <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">
          <div>
            <p>This conversation no longer exists.</p>
            <Link to="/" className="mt-2 inline-block text-primary underline">
              Start a new chat
            </Link>
          </div>
        </div>
      )}
    </AppShell>
  );
}
