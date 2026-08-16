import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { applyTheme, createThread, getState } from "@/lib/gramai-store";
import gramaiLogo from "@/assets/gramai-logo.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GramAI — Offline AI assistant for rural communities" },
      {
        name: "description",
        content:
          "GramAI is a private, offline AI assistant powered by local Ollama models, helping with farming, education, health awareness and government schemes.",
      },
      { property: "og:title", content: "GramAI — Offline AI assistant for rural communities" },
      {
        property: "og:description",
        content: "Private AI that runs on your own computer with local Ollama models.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();

  useEffect(() => {
    const state = getState();
    applyTheme(state.settings.theme);
    const existing = [...state.threads].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const thread = existing ?? createThread("general");
    void navigate({ to: "/c/$threadId", params: { threadId: thread.id }, replace: true });
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="text-center">
        <img
          src={gramaiLogo}
          alt="GramAI logo"
          width={512}
          height={512}
          className="mx-auto size-16 rounded-2xl"
        />
        <h1 className="mt-4 text-xl font-semibold text-foreground">GramAI</h1>
        <p className="mt-1 text-sm text-muted-foreground">Opening your offline assistant…</p>
      </div>
    </div>
  );
}
