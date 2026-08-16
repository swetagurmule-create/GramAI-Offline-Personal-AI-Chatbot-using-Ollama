import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppShell } from "@/components/gramai/AppShell";
import { applyTheme, useGramAI } from "@/lib/gramai-store";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "GramAI Setup — Install Ollama and a local model" },
      {
        name: "description",
        content:
          "Step-by-step setup for GramAI: install Ollama, download a local model like Llama, Mistral or Gemma, and allow the app to reach your local server.",
      },
      { property: "og:title", content: "GramAI Setup — Install Ollama and a local model" },
      {
        property: "og:description",
        content: "Install Ollama, pull a model, and run GramAI fully offline.",
      },
    ],
  }),
  component: SetupPage,
});

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl bg-secondary px-3 py-2 text-xs text-secondary-foreground">
      <code>{children}</code>
    </pre>
  );
}

function SetupPage() {
  const { settings } = useGramAI();
  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme]);

  return (
    <AppShell activeId={null} header={<h1 className="text-sm font-semibold">Setup guide</h1>}>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 text-sm">
          <section className="space-y-2 rounded-2xl border border-border bg-secondary/60 p-4">
            <h2 className="text-lg font-semibold">Hosted preview vs. local GramAI</h2>
            <p className="text-muted-foreground">
              Local Ollama is available only when GramAI is running locally on your computer. The
              hosted preview in your browser cannot open connections to <code>127.0.0.1</code> on
              your machine, so offline answers need the local GramAI application: local frontend →
              local FastAPI backend → <code>http://127.0.0.1:11434</code> → Ollama → your model.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">1. Install Ollama</h2>
            <p className="text-muted-foreground">
              Download Ollama for Windows, macOS or Linux from ollama.com and install it. On Linux
              you can run:
            </p>
            <Code>curl -fsSL https://ollama.com/install.sh | sh</Code>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">2. Download a local model</h2>
            <p className="text-muted-foreground">
              Pick one model to start with. Smaller models run on low-end machines.
            </p>
            <Code>{`ollama pull llama3.2:3b     # light and fast\nollama pull mistral         # balanced\nollama pull gemma2:2b       # very light`}</Code>
            <p className="text-muted-foreground">
              Check what is installed with <code>ollama list</code>. GramAI detects installed models
              automatically.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">3. Verify Ollama</h2>
            <Code>{`curl http://localhost:11434    # prints: Ollama is running`}</Code>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">4. Start the local GramAI backend</h2>
            <p className="text-muted-foreground">
              The FastAPI backend talks to <code>http://127.0.0.1:11434</code> and exposes{" "}
              <code>/ollama/status</code>, <code>/ollama/models</code> and <code>/ollama/chat</code>{" "}
              (streaming).
            </p>
            <Code>{`cd local-backend\npip install -r requirements.txt\nuvicorn main:app --host 127.0.0.1 --port 8000`}</Code>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">5. Or connect straight to Ollama</h2>
            <p className="text-muted-foreground">
              If you prefer no backend, start Ollama with the local app origin allowed:
            </p>
            <Code>{`# macOS / Linux\nOLLAMA_ORIGINS="*" ollama serve\n\n# Windows PowerShell\n$env:OLLAMA_ORIGINS="*"; ollama serve`}</Code>
            <p className="text-muted-foreground">
              Then open Settings and press “Check connection”. Use{" "}
              <code>http://127.0.0.1:8000</code> for the backend or{" "}
              <code>http://127.0.0.1:11434</code> for direct Ollama.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">6. Run the GramAI frontend from VS Code</h2>
            <Code>{`npm install\nnpm run dev`}</Code>
            <p className="text-muted-foreground">
              Open the printed local URL. Once Ollama and a model are installed, GramAI keeps
              working without internet — conversations, settings and documents stay on your device.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Troubleshooting</h2>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>
                “Ollama is not running” — start Ollama, and make sure it was started with
                <code> OLLAMA_ORIGINS</code> set as shown above.
              </li>
              <li>
                “No models installed” — run <code>ollama pull llama3.2:3b</code>, then Refresh
                models.
              </li>
              <li>Model not found — the model name changed; refresh models and reselect one.</li>
              <li>Slow replies — choose a smaller model or lower the context size in Settings.</li>
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
