/**
 * Where is GramAI running right now?
 *
 * A hosted page (Lovable preview or published site) cannot reach the visitor's
 * own http://127.0.0.1:11434 — the browser blocks mixed content / private
 * network requests. We detect that up front instead of hanging on a request
 * that can never succeed.
 */

export type RuntimeMode = "local" | "hosted";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"]);

export function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname) || hostname.endsWith(".local");
}

/** "local" while developing/running GramAI on your own machine, "hosted" otherwise. */
export function getRuntimeMode(): RuntimeMode {
  if (typeof window === "undefined") return "hosted";
  return isLocalHostname(window.location.hostname) ? "local" : "hosted";
}

export function isHostedPreview(): boolean {
  return getRuntimeMode() === "hosted";
}

/** Does this URL point at the visitor's own machine? */
export function targetsLocalMachine(url: string): boolean {
  try {
    return isLocalHostname(new URL(url).hostname);
  } catch {
    return false;
  }
}

export const HOSTED_LIMITATION_MESSAGE =
  "Local Ollama is available only when GramAI is running locally on your computer. Download/run the GramAI desktop/local application to use offline Ollama.";
