import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Check,
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Search,
  Settings as SettingsIcon,
  Trash2,
  X,
} from "lucide-react";
import {
  createThread,
  deleteThread,
  renameThread,
  togglePin,
  useGramAI,
  type Thread,
} from "@/lib/gramai-store";
import { getAssistant } from "@/lib/assistants";
import { cn } from "@/lib/utils";
import gramaiLogo from "@/assets/gramai-logo.png";

export function Sidebar({
  activeId,
  onNavigate,
}: {
  activeId: string | null;
  onNavigate?: () => void;
}) {
  const { threads } = useGramAI();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? threads.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.messages.some((m) => m.content.toLowerCase().includes(q)),
        )
      : threads;
    const sorted = [...matches].sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      pinned: sorted.filter((t) => t.pinned),
      rest: sorted.filter((t) => !t.pinned),
    };
  }, [threads, query]);

  function newChat() {
    const thread = createThread("general");
    onNavigate?.();
    void navigate({ to: "/c/$threadId", params: { threadId: thread.id } });
  }

  function remove(id: string) {
    deleteThread(id);
    if (id === activeId) void navigate({ to: "/" });
  }

  const renderRow = (thread: Thread) => {
    const assistant = getAssistant(thread.assistant);
    const Icon = assistant.icon;
    const isActive = thread.id === activeId;
    const isEditing = editingId === thread.id;

    return (
      <div
        key={thread.id}
        className={cn(
          "group relative flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60",
        )}
      >
        <Icon className="size-4 shrink-0 opacity-70" />
        {isEditing ? (
          <form
            className="flex flex-1 items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              renameThread(thread.id, draft);
              setEditingId(null);
            }}
          >
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-sidebar-border bg-background px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="submit"
              className="rounded-md p-1 hover:bg-sidebar-accent"
              aria-label="Save name"
            >
              <Check className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-md p-1 hover:bg-sidebar-accent"
              aria-label="Cancel rename"
            >
              <X className="size-3.5" />
            </button>
          </form>
        ) : (
          <>
            <Link
              to="/c/$threadId"
              params={{ threadId: thread.id }}
              onClick={onNavigate}
              className="min-w-0 flex-1 truncate text-left"
            >
              {thread.title}
            </Link>
            <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={() => togglePin(thread.id)}
                title={thread.pinned ? "Unpin" : "Pin conversation"}
                className="rounded-md p-1 hover:bg-background/70"
              >
                {thread.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(thread.id);
                  setDraft(thread.title);
                }}
                title="Rename"
                className="rounded-md p-1 hover:bg-background/70"
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => remove(thread.id)}
                title="Delete"
                className="rounded-md p-1 text-destructive hover:bg-background/70"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full w-full flex-col bg-sidebar">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <img src={gramaiLogo} alt="GramAI logo" className="size-9 rounded-lg" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-sidebar-foreground">GramAI</p>
          <p className="truncate text-[11px] text-muted-foreground">Offline assistant · Ollama</p>
        </div>
      </div>

      <div className="px-3">
        <button
          type="button"
          onClick={newChat}
          className="flex w-full items-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-transform hover:brightness-105 active:scale-[0.99]"
        >
          <MessageSquarePlus className="size-4" />
          New chat
        </button>
      </div>

      <div className="px-3 pt-3">
        <div className="flex items-center gap-2 rounded-xl border border-sidebar-border bg-background/60 px-2.5 py-2">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div className="mt-3 flex-1 space-y-4 overflow-y-auto px-2 pb-4">
        {filtered.pinned.length > 0 && (
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Pinned
            </p>
            {filtered.pinned.map(renderRow)}
          </div>
        )}
        <div className="space-y-1">
          {filtered.rest.length > 0 && (
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Recent
            </p>
          )}
          {filtered.rest.map(renderRow)}
        </div>
        {threads.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            No conversations yet. Start a new chat to begin.
          </p>
        )}
        {threads.length > 0 && filtered.pinned.length + filtered.rest.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            No conversation matches “{query}”.
          </p>
        )}
      </div>

      <div className="border-t border-sidebar-border p-2">
        <Link
          to="/settings"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent"
        >
          <SettingsIcon className="size-4" />
          Settings
        </Link>
        <Link
          to="/setup"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent"
        >
          <MoreHorizontal className="size-4" />
          Setup guide
        </Link>
      </div>
    </div>
  );
}
