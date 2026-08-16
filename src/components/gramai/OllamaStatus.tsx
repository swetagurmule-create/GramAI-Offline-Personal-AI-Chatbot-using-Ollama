import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, MonitorDown, RefreshCw } from "lucide-react";
import {
  checkOllama,
  listModels,
  type FailureReason,
  type OllamaModel,
  type Transport,
} from "@/lib/ollama";
import { getRuntimeMode } from "@/lib/runtime-env";
import { updateSettings, useGramAI } from "@/lib/gramai-store";

/** "unavailable" = hosted page cannot reach the user's localhost at all. */
export type ConnState = "checking" | "online" | "offline" | "unavailable";

export function useOllamaConnection() {
  const { settings } = useGramAI();
  const [status, setStatus] = useState<ConnState>("checking");
  const [version, setVersion] = useState<string | null>(null);
  const [transport, setTransport] = useState<Transport | null>(null);
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [backendOk, setBackendOk] = useState(false);
  const [reason, setReason] = useState<FailureReason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mode = getRuntimeMode();

  const refresh = useCallback(async () => {
    setStatus("checking");
    setError(null);
    setReason(null);
    const res = await checkOllama(settings.baseUrl);
    setBackendOk(res.backendOk ?? false);
    if (!res.ok) {
      setStatus(res.reason === "hosted" ? "unavailable" : "offline");
      setModels([]);
      setVersion(null);
      setTransport(null);
      setReason(res.reason ?? "offline");
      setError(res.error ?? null);
      return;
    }
    setVersion(res.version ?? null);
    setTransport(res.transport ?? null);
    try {
      const found = await listModels(settings.baseUrl);
      setModels(found);
      setStatus("online");
      if (found.length && !found.some((m) => m.name === settings.model)) {
        updateSettings({ model: found[0]!.name });
      }
    } catch (err) {
      setStatus("offline");
      setReason("http");
      setError(err instanceof Error ? err.message : "Could not read installed models.");
    }
  }, [settings.baseUrl, settings.model]);

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.baseUrl]);

  return { status, models, version, transport, backendOk, reason, error, refresh, mode };
}

export function StatusPill({ status, onRefresh }: { status: ConnState; onRefresh: () => void }) {
  const label =
    status === "checking"
      ? "Checking Ollama"
      : status === "online"
        ? "Ollama connected"
        : status === "unavailable"
          ? "Local mode only"
          : "Ollama not connected";

  return (
    <button
      type="button"
      onClick={onRefresh}
      title={
        status === "unavailable"
          ? "Local Ollama works only when GramAI runs on your computer"
          : "Check Ollama connection"
      }
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {status === "checking" ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : status === "online" ? (
        <CheckCircle2 className="size-3.5 text-primary" />
      ) : status === "unavailable" ? (
        <MonitorDown className="size-3.5 text-muted-foreground" />
      ) : (
        <AlertTriangle className="size-3.5 text-destructive" />
      )}
      <span className="hidden sm:inline">{label}</span>
      <RefreshCw className="size-3 opacity-60" />
    </button>
  );
}
