import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MonitorDown,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/gramai/AppShell";
import { useOllamaConnection } from "@/components/gramai/OllamaStatus";
import { LANGUAGES } from "@/lib/assistants";
import { DEFAULT_BACKEND_URL, DEFAULT_OLLAMA_URL } from "@/lib/ollama";
import { HOSTED_LIMITATION_MESSAGE } from "@/lib/runtime-env";
import {
  addDoc,
  applyTheme,
  clearAllChats,
  deleteDoc,
  exportConversations,
  updateSettings,
  useGramAI,
  type Language,
  type Theme,
} from "@/lib/gramai-store";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "GramAI Settings — Local model, language and privacy" },
      {
        name: "description",
        content:
          "Configure your Ollama server URL, default local model, temperature, context size, language, theme, voice and offline knowledge base documents.",
      },
      { property: "og:title", content: "GramAI Settings — Local model and privacy" },
      {
        property: "og:description",
        content: "Manage your local Ollama connection, models, language and offline data.",
      },
    ],
  }),
  component: SettingsPage,
});

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/40";

function SettingsPage() {
  const { settings, docs, threads } = useGramAI();
  const conn = useOllamaConnection();
  const [url, setUrl] = useState(settings.baseUrl);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const hosted = conn.mode === "hosted";

  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      const isText = /\.(txt|md|csv|json)$/i.test(file.name);
      if (!isText) {
        toast.error(
          `${file.name}: only .txt, .md, .csv and .json files can be read fully offline.`,
        );
        continue;
      }
      if (file.size > 2_000_000) {
        toast.error(`${file.name} is larger than 2 MB.`);
        continue;
      }
      const text = await file.text();
      addDoc(file.name, text);
      toast.success(`${file.name} added to your local knowledge base.`);
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function exportJson() {
    const blob = new Blob([exportConversations()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gramai-conversations-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <AppShell activeId={null} header={<h1 className="text-sm font-semibold">Settings</h1>}>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
          {hosted && (
            <section className="rounded-2xl border border-border bg-secondary/60 p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <MonitorDown className="size-4" /> You are viewing the hosted preview
              </h2>
              <p className="mt-2 text-xs text-muted-foreground">{HOSTED_LIMITATION_MESSAGE}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                This hosted page cannot open a connection to <code>127.0.0.1</code> on your laptop —
                browsers block that for security. Run GramAI locally (steps below) and offline
                Ollama answers work end to end.
              </p>
            </section>
          )}

          <Section
            title="Local Ollama"
            description="GramAI talks only to this server on your own computer. No conversation ever leaves your device."
          >
            <label className="block text-xs font-medium text-muted-foreground">Server URL</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className={inputClass}
                placeholder={DEFAULT_OLLAMA_URL}
              />
              <button
                type="button"
                onClick={() => {
                  const next = url.trim() || DEFAULT_OLLAMA_URL;
                  updateSettings({ baseUrl: next });
                  if (next === settings.baseUrl) void conn.refresh();
                  toast.info("Checking your local Ollama server…");
                }}
                className="rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
              >
                Check connection
              </button>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {[DEFAULT_OLLAMA_URL, DEFAULT_BACKEND_URL].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setUrl(preset);
                    updateSettings({ baseUrl: preset });
                  }}
                  className="rounded-lg border border-border px-2 py-1 hover:bg-accent"
                >
                  {preset === DEFAULT_OLLAMA_URL
                    ? `Ollama · ${preset}`
                    : `GramAI backend · ${preset}`}
                </button>
              ))}
            </div>
            <div className="space-y-1 rounded-xl border border-border bg-background px-3 py-2 text-xs">
              <p className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Status:</span>
                {conn.status === "checking" ? (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" /> Checking… (up to 5 seconds)
                  </span>
                ) : conn.status === "online" ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                    <CheckCircle2 className="size-3.5" /> Connected
                    {conn.version ? ` · Ollama v${conn.version}` : ""}
                    {conn.transport === "gramai-backend" ? " · via GramAI local backend" : ""}
                  </span>
                ) : conn.status === "unavailable" ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                    <MonitorDown className="size-3.5" /> Not Connected — local mode only
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                    <AlertTriangle className="size-3.5" /> Not Connected
                    {conn.reason === "timeout" ? " — timed out" : ""}
                  </span>
                )}
              </p>
              <p className="text-muted-foreground">
                Server: <code>{settings.baseUrl}</code>
              </p>
              <p className="flex items-center gap-1.5">
                <span className="text-muted-foreground">GramAI backend:</span>
                {conn.backendOk ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                    <CheckCircle2 className="size-3.5" /> Backend Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <AlertTriangle className="size-3.5" /> Not detected on{" "}
                    <code>{DEFAULT_BACKEND_URL}</code>
                  </span>
                )}
              </p>
              <p className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Ollama:</span>
                {conn.status === "online" ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                    <CheckCircle2 className="size-3.5" /> Ollama Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <AlertTriangle className="size-3.5" /> Not connected
                  </span>
                )}
              </p>
              <p className="text-muted-foreground">
                Selected model: <code>{settings.model || "none selected"}</code>
                {conn.models.length > 0 ? ` · ${conn.models.length} detected` : ""}
              </p>
              {conn.status !== "online" && conn.status !== "checking" && conn.error && (
                <p
                  className={
                    conn.status === "unavailable" ? "text-muted-foreground" : "text-destructive"
                  }
                >
                  {conn.error}
                </p>
              )}
            </div>
          </Section>

          <Section
            title="Models"
            description="Only models actually detected on your Ollama installation are listed."
          >
            <button
              type="button"
              onClick={() => void conn.refresh()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <RefreshCw className="size-3.5" /> Refresh models
            </button>
            {conn.status === "checking" ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Looking for installed models…
              </p>
            ) : conn.models.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {conn.status === "online"
                  ? "No models installed yet. Run "
                  : "No models detected because the local server is not connected. Run GramAI locally, then "}
                <code>ollama pull llama3.2:3b</code> and refresh.
              </p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {conn.models.map((m) => (
                  <li
                    key={m.name}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{m.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        Installed
                        {m.parameterSize ? ` · ${m.parameterSize}` : ""}
                        {m.size ? ` · ${(m.size / 1e9).toFixed(1)} GB` : ""}
                      </span>
                    </span>
                    {settings.model === m.name ? (
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary">
                        Selected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateSettings({ model: m.name })}
                        className="rounded-lg border border-border px-2 py-1 text-[11px] hover:bg-accent"
                      >
                        Use
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Generation" description="Applies to every new answer.">
            <label className="block text-xs font-medium text-muted-foreground">
              Temperature: {settings.temperature.toFixed(2)}
            </label>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.05}
              value={settings.temperature}
              onChange={(e) => updateSettings({ temperature: Number(e.target.value) })}
              className="w-full accent-[var(--color-primary)]"
            />
            <label className="block text-xs font-medium text-muted-foreground">
              Context size (num_ctx)
            </label>
            <input
              type="number"
              min={512}
              max={32768}
              step={512}
              value={settings.numCtx}
              onChange={(e) => updateSettings({ numCtx: Number(e.target.value) || 4096 })}
              className={inputClass}
            />
          </Section>

          <Section title="Language, theme & voice">
            <label className="block text-xs font-medium text-muted-foreground">
              Reply language
            </label>
            <select
              value={settings.language}
              onChange={(e) => updateSettings({ language: e.target.value as Language })}
              className={inputClass}
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} · {l.native}
                </option>
              ))}
            </select>
            <label className="block text-xs font-medium text-muted-foreground">Theme</label>
            <select
              value={settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as Theme })}
              className={inputClass}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.voiceOutput}
                onChange={(e) => updateSettings({ voiceOutput: e.target.checked })}
              />
              Read answers aloud automatically
            </label>
          </Section>

          <Section
            title="Local knowledge base"
            description="Upload plain-text notes or scheme documents. GramAI searches them on your device and passes only the matching parts to your local model."
          >
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.useKnowledgeBase}
                onChange={(e) => updateSettings({ useKnowledgeBase: e.target.checked })}
              />
              Use my documents as context
            </label>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".txt,.md,.csv,.json"
              onChange={(e) => void handleFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <Upload className="size-3.5" /> Upload documents
            </button>
            {docs.length === 0 ? (
              <p className="text-xs text-muted-foreground">No documents added yet.</p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {docs.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0">
                        <span className="block truncate">{d.name}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {d.chars.toLocaleString()} characters
                        </span>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteDoc(d.id)}
                      className="rounded-lg p-1.5 text-destructive hover:bg-accent"
                      aria-label={`Remove ${d.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[11px] text-muted-foreground">
              PDF and DOCX files are not read in the browser. Save them as .txt first so nothing
              needs to be sent anywhere for conversion.
            </p>
          </Section>

          <Section
            title="Local data"
            description={`${threads.length} conversation${threads.length === 1 ? "" : "s"} stored in this browser only.`}
          >
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium hover:bg-accent"
              >
                <Download className="size-3.5" /> Export conversations
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Delete all conversations from this browser?")) {
                    clearAllChats();
                    toast.success("Local chat history cleared.");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/40 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-3.5" /> Clear local chat history
              </button>
            </div>
          </Section>

          <Section
            title="Run locally / offline setup"
            description="Offline Ollama answers require GramAI running on the same computer as Ollama. The hosted preview cannot reach your localhost."
          >
            <ol className="list-decimal space-y-2 pl-5 text-xs text-muted-foreground">
              <li>
                Install Ollama from <code>ollama.com</code>.
              </li>
              <li>
                Install a model: <code>ollama pull llama3.2:3b</code>
              </li>
              <li>
                Verify Ollama: <code>curl http://localhost:11434</code> → “Ollama is running”
              </li>
              <li>
                Start the local GramAI backend:
                <pre className="mt-1 overflow-x-auto rounded-lg bg-secondary px-2 py-1.5 text-[11px] text-secondary-foreground">
                  <code>{`cd backend\npip install -r requirements.txt\nuvicorn main:app --host 127.0.0.1 --port 8000`}</code>
                </pre>
                On Windows you can simply double-click <code>start-gramai.bat</code> to start the
                backend and the frontend together.
              </li>
              <li>
                Start the local frontend:
                <pre className="mt-1 overflow-x-auto rounded-lg bg-secondary px-2 py-1.5 text-[11px] text-secondary-foreground">
                  <code>{`npm install\nnpm run dev`}</code>
                </pre>
              </li>
              <li>
                Open the printed <code>http://localhost:…</code> URL and set the server URL above to{" "}
                <code>{DEFAULT_BACKEND_URL}</code> (through the backend) or{" "}
                <code>{DEFAULT_OLLAMA_URL}</code> (direct, started with{" "}
                <code>OLLAMA_ORIGINS=&quot;*&quot;</code>).
              </li>
            </ol>
          </Section>
        </div>
      </div>
    </AppShell>
  );
}
