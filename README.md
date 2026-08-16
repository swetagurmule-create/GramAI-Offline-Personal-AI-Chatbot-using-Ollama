# GramAI — Intelligent Offline AI Assistant for Rural Communities

GramAI is a fully offline AI chatbot. Answers come from a **local LLM running on your own
computer** through [Ollama](https://ollama.com). No cloud AI provider (OpenAI, Gemini,
Claude, …) is used anywhere, and no conversation ever leaves your device.

End-to-end flow:

```
GramAI frontend (browser, localhost)
  -> http://127.0.0.1:8000   GramAI FastAPI backend
  -> http://127.0.0.1:11434  Ollama
  -> llama3.2:3b (or any installed model)
  -> real streamed AI response
```

## Project layout

```
.
├─ src/                 GramAI frontend (React + TanStack Start + Tailwind)
├─ backend/             GramAI local backend (Python FastAPI -> Ollama)
│   ├─ main.py
│   └─ requirements.txt
├─ start-gramai.bat     Windows: start backend + frontend together
├─ start-backend.bat    Windows: backend only
├─ start-frontend.bat   Windows: frontend only
├─ start-gramai.sh      macOS/Linux equivalent
├─ .env.example
├─ package.json
└─ README.md
```

## Windows setup guide (beginner friendly)

**Step 1 — Install Ollama.** Download and install from https://ollama.com (Windows
installer). Also install [Node.js LTS](https://nodejs.org) and
[Python 3.10+](https://python.org) (tick "Add Python to PATH").

**Step 2 — Install the model:**
```powershell
ollama pull llama3.2:3b
```
Any model works (`gemma3:4b`, `qwen2.5:3b`, …). GramAI never assumes a model is
installed — it always asks Ollama which models exist.

**Step 3 — Verify Ollama:**
```powershell
curl http://localhost:11434
```
Expected output: `Ollama is running`

**Step 4 — Open the extracted GramAI project folder.**

**Step 5 — Double-click `start-gramai.bat`.** It starts Ollama, installs Python +
Node dependencies on first run, launches the FastAPI backend on
http://127.0.0.1:8000 and then the frontend. (You can also start the parts
separately with `start-backend.bat` and `start-frontend.bat`; on macOS/Linux use
`./start-gramai.sh`.)

**Step 6 — Open the local frontend URL printed in the terminal**, for example
http://localhost:8080 (older Vite setups print http://localhost:5173 — always use
the URL your terminal shows).

**Step 7 — Open Settings.**

**Step 8 — Set the backend URL to `http://127.0.0.1:8000`.**

**Step 9 — Click "Check connection".**

**Step 10 — Click "Refresh models".**

**Step 11 — Select the detected Ollama model** with the **Use** button.

**Step 12 — Start a new chat** and confirm the answer streams from your local
Ollama model.

After Step 10 you should see:

- **Backend Connected**
- **Ollama Connected**
- the list of **detected models**
- the **selected model**

Backend sanity check: open http://127.0.0.1:8000/health → `{"status":"ok",...}`

Direct mode (without the backend) also works: set the server URL to
`http://127.0.0.1:11434` and start Ollama with `OLLAMA_ORIGINS=* ollama serve`.

## Backend API

| Method | Endpoint         | Purpose                                              |
| ------ | ---------------- | ---------------------------------------------------- |
| GET    | `/health`        | Backend liveness (proves FastAPI is running)          |
| GET    | `/ollama/status` | Really contacts Ollama `/api/version`                 |
| GET    | `/ollama/models` | Real installed models from Ollama `/api/tags`          |
| POST   | `/ollama/chat`   | Streams a real completion from Ollama `/api/chat` (NDJSON) |

Configure with `.env` (copy from `.env.example`); `OLLAMA_URL` points the backend at a
different Ollama host if needed.

## Automatic checks

On load and on every **Check connection**, GramAI checks backend availability, Ollama
availability and installed models, with a hard 5-second timeout. Failures always show a
clear message (offline / timed out / model not installed / hosted-preview limitation) —
never fake data and never an endless spinner.

## Features

Chat history sidebar with search, pin, rename, delete · markdown + syntax highlighting ·
streaming answers · dynamic local model selector · Agriculture, Education, Healthcare and
Government-Scheme assistants · English / Hindi / Marathi · voice input & output (Web Speech
API) · local knowledge base (RAG over text files, processed in the browser) · dark/light
mode · responsive design · everything stored in your browser only.

## Offline & hosting notes

After Ollama, the model, `npm install` and `pip install` are done, GramAI works with **no
internet at all** and does not depend on Lovable hosting.

**The Lovable hosted Preview cannot access the Ollama server running on your own
computer.** Browsers block a hosted https page from calling `http://127.0.0.1`, so the
hosted preview always shows a clear "local mode only" notice instead of a fake
"Connected" status. Offline Ollama functionality must be tested with the GramAI
application running locally on your laptop (Steps 4–12 above).
