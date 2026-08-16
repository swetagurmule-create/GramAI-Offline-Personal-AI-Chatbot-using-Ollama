# GramAI local backend (FastAPI -> Ollama)

Runs on the same computer as Ollama and exposes http://127.0.0.1:8000.

```bash
ollama pull llama3.2:3b
curl http://localhost:11434            # "Ollama is running"

cd backend
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

Windows: double-click `start-backend.bat` in the project root.

Endpoints: `GET /health`, `GET /ollama/status`, `GET /ollama/models`,
`POST /ollama/chat` (streaming NDJSON). Set `OLLAMA_URL` to target another Ollama host.

In the GramAI frontend Settings, set the server URL to `http://127.0.0.1:8000`.
