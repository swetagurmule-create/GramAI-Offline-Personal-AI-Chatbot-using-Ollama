/**
 * GramAI — local inference service layer.
 *
 * Every request goes to a server on the user's own machine: either Ollama
 * directly (http://127.0.0.1:11434) or the GramAI local FastAPI backend
 * (http://127.0.0.1:8000), which proxies to Ollama. No cloud AI API is used
 * anywhere in this app, and no answer is ever synthesised locally.
 */

import { HOSTED_LIMITATION_MESSAGE, isHostedPreview, targetsLocalMachine } from "./runtime-env";

export type ChatRole = "system" | "user" | "assistant";

export interface OllamaChatMessage {
  role: ChatRole;
  content: string;
}

export interface OllamaModel {
  name: string;
  size?: number | undefined;
  family?: string | undefined;
  parameterSize?: string | undefined;
  modifiedAt?: string | undefined;
}

/** Which server is answering: Ollama itself, or the GramAI local backend. */
export type Transport = "ollama" | "gramai-backend";

export type FailureReason =
  "hosted" | "offline" | "timeout" | "http" | "model-not-found" | "unknown";

export class OllamaError extends Error {
  kind: FailureReason;
  constructor(kind: FailureReason, message: string) {
    super(message);
    this.kind = kind;
    this.name = "OllamaError";
  }
}

export const OLLAMA_OFFLINE_MESSAGE =
  "Local Ollama unavailable — could not reach the server. Start Ollama (or the GramAI local backend) on this computer and try again.";

export const OLLAMA_TIMEOUT_MESSAGE =
  "Local Ollama unavailable — the server did not respond within 5 seconds.";

export const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";
export const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000";
export const HEALTH_TIMEOUT_MS = 5000;

function clean(baseUrl: string) {
  return (baseUrl || DEFAULT_OLLAMA_URL).trim().replace(/\/+$/, "");
}

/** Hosted pages can never reach the visitor's localhost — fail fast and honestly. */
function hostedBlock(baseUrl: string): OllamaError | null {
  if (isHostedPreview() && targetsLocalMachine(baseUrl)) {
    return new OllamaError("hosted", HOSTED_LIMITATION_MESSAGE);
  }
  return null;
}

/**
 * fetch with a hard deadline: the promise always settles, even if the browser
 * silently stalls a blocked private-network request (the cause of the old
 * infinite "Checking your Ollama server…" state).
 */
async function fetchWithDeadline(
  url: string,
  init: RequestInit,
  ms: number,
  external?: AbortSignal | undefined,
): Promise<Response> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  external?.addEventListener("abort", onAbort);
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await new Promise<Response>((resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new OllamaError("timeout", OLLAMA_TIMEOUT_MESSAGE));
      }, ms);
      fetch(url, { ...init, signal: controller.signal }).then(resolve, (err) => {
        if (external?.aborted) reject(err);
        else reject(new OllamaError("offline", OLLAMA_OFFLINE_MESSAGE));
      });
    });
  } finally {
    if (timer) clearTimeout(timer);
    external?.removeEventListener("abort", onAbort);
  }
}

const transportCache = new Map<string, Transport>();

export interface HealthResult {
  ok: boolean;
  version?: string | undefined;
  transport?: Transport | undefined;
  server: string;
  /** True when the GramAI FastAPI backend itself answered (GET /health or /ollama/status). */
  backendOk?: boolean | undefined;
  reason?: FailureReason | undefined;
  error?: string | undefined;
}

/**
 * Real health check. Tries the GramAI local backend contract first
 * (GET /ollama/status), then Ollama's own GET /api/version.
 */
export async function checkOllama(baseUrl: string): Promise<HealthResult> {
  const server = clean(baseUrl);
  const blocked = hostedBlock(server);
  if (blocked) {
    return { ok: false, server, reason: "hosted", error: blocked.message };
  }

  let lastReason: FailureReason = "offline";
  let lastError = OLLAMA_OFFLINE_MESSAGE;
  let backendOk = false;

  const attempts: Array<{ transport: Transport; path: string }> = [
    { transport: "gramai-backend", path: "/ollama/status" },
    { transport: "ollama", path: "/api/version" },
  ];

  for (const attempt of attempts) {
    try {
      const res = await fetchWithDeadline(
        `${server}${attempt.path}`,
        { method: "GET" },
        HEALTH_TIMEOUT_MS,
      );
      if (!res.ok) {
        lastReason = "http";
        lastError = `Local server replied with HTTP ${res.status}.`;
        if (attempt.transport === "gramai-backend" && res.status < 500) backendOk = true;
        continue;
      }
      const data = (await res.json().catch(() => ({}))) as {
        version?: string;
        connected?: boolean;
        error?: string;
      };
      if (attempt.transport === "gramai-backend") backendOk = true;
      if (attempt.transport === "gramai-backend" && data.connected === false) {
        return {
          ok: false,
          server,
          transport: "gramai-backend",
          backendOk: true,
          reason: "offline",
          error: data.error ?? OLLAMA_OFFLINE_MESSAGE,
        };
      }
      transportCache.set(server, attempt.transport);
      return {
        ok: true,
        server,
        transport: attempt.transport,
        backendOk: attempt.transport === "gramai-backend",
        version: data.version,
      };
    } catch (err) {
      const kind = err instanceof OllamaError ? err.kind : "offline";
      lastReason = kind;
      lastError = err instanceof Error ? err.message : OLLAMA_OFFLINE_MESSAGE;
      if (kind === "timeout") break;
    }
  }

  return { ok: false, server, backendOk, reason: lastReason, error: lastError };
}

function transportFor(server: string): Transport {
  return transportCache.get(server) ?? "ollama";
}

/** List models actually installed on the local machine. */
export async function listModels(baseUrl: string): Promise<OllamaModel[]> {
  const server = clean(baseUrl);
  const blocked = hostedBlock(server);
  if (blocked) throw blocked;

  const transport = transportFor(server);
  const path = transport === "gramai-backend" ? "/ollama/models" : "/api/tags";
  const res = await fetchWithDeadline(`${server}${path}`, { method: "GET" }, HEALTH_TIMEOUT_MS * 2);
  if (!res.ok)
    throw new OllamaError("http", `Could not read installed models (HTTP ${res.status}).`);

  const data = (await res.json()) as {
    error?: string;
    models?: Array<{
      name: string;
      size?: number;
      modified_at?: string;
      parameter_size?: string;
      family?: string;
      details?: { family?: string; parameter_size?: string };
    }>;
  };
  if (data.error) throw new OllamaError("unknown", data.error);
  return (data.models ?? []).map((m) => ({
    name: m.name,
    size: m.size,
    modifiedAt: m.modified_at,
    family: m.details?.family ?? m.family,
    parameterSize: m.details?.parameter_size ?? m.parameter_size,
  }));
}

export interface StreamChatOptions {
  baseUrl: string;
  model: string;
  messages: OllamaChatMessage[];
  temperature?: number;
  numCtx?: number;
  signal?: AbortSignal | undefined;
  onToken: (token: string) => void;
}

/** Stream a real chat completion token-by-token from the local model. */
export async function streamChat({
  baseUrl,
  model,
  messages,
  temperature = 0.7,
  numCtx,
  signal,
  onToken,
}: StreamChatOptions): Promise<string> {
  const server = clean(baseUrl);
  const blocked = hostedBlock(server);
  if (blocked) throw blocked;

  if (!model)
    throw new OllamaError(
      "model-not-found",
      "No local model selected. Open Settings to pick an installed model.",
    );

  const transport = transportFor(server);
  const url = transport === "gramai-backend" ? `${server}/ollama/chat` : `${server}/api/chat`;
  const body =
    transport === "gramai-backend"
      ? { model, messages, stream: true, temperature, ...(numCtx ? { num_ctx: numCtx } : {}) }
      : {
          model,
          messages,
          stream: true,
          options: { temperature, ...(numCtx ? { num_ctx: numCtx } : {}) },
        };

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: signal ?? null,
      body: JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new OllamaError("offline", OLLAMA_OFFLINE_MESSAGE);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 404 || /not found|try pulling/i.test(text)) {
      throw new OllamaError(
        "model-not-found",
        `Model "${model}" is not installed. Run: ollama pull ${model}`,
      );
    }
    throw new OllamaError(
      "http",
      text?.slice(0, 300) || `Local server error (HTTP ${res.status}).`,
    );
  }
  if (!res.body) throw new OllamaError("unknown", "The local server returned an empty stream.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let parsed: { message?: { content?: string }; error?: string; done?: boolean };
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        continue;
      }
      if (parsed.error) throw new OllamaError("unknown", parsed.error);
      const token = parsed.message?.content;
      if (token) {
        full += token;
        onToken(token);
      }
    }
  }
  return full;
}

export function describeError(err: unknown): string {
  if (err instanceof OllamaError) return err.message;
  if (err instanceof Error) {
    if (err.name === "AbortError") return "Generation stopped.";
    return err.message;
  }
  return "Something went wrong while talking to your local model.";
}
