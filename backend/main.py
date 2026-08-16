"""
GramAI local backend — FastAPI proxy between the GramAI frontend and Ollama.

Run this on the SAME computer where Ollama is installed:

    pip install -r requirements.txt
    uvicorn main:app --host 127.0.0.1 --port 8000

Endpoints:
    GET  /ollama/status  -> real Ollama health check
    GET  /ollama/models  -> installed models from Ollama
    POST /ollama/chat    -> streaming chat completion from Ollama (NDJSON)

No cloud AI provider is used and no answer is ever faked: every response comes
from the local Ollama server.
"""

from __future__ import annotations

import json
import os
from typing import Any

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
TIMEOUT = 5.0

app = FastAPI(title="GramAI local backend", version="1.0.0")

# The local GramAI frontend (Vite) runs on a different port, so allow local origins.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    model: str
    messages: list[ChatMessage]
    temperature: float | None = 0.7
    num_ctx: int | None = None
    stream: bool = True


@app.get("/ollama/status")
async def ollama_status() -> JSONResponse:
    """Actually contact Ollama; never assume it is up."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            res = await client.get(f"{OLLAMA_URL}/api/version")
        if res.status_code != 200:
            return JSONResponse(
                {"connected": False, "server": OLLAMA_URL,
                 "error": f"Ollama replied with HTTP {res.status_code}"},
                status_code=503,
            )
        return JSONResponse(
            {"connected": True, "server": OLLAMA_URL, "version": res.json().get("version")}
        )
    except httpx.TimeoutException:
        return JSONResponse(
            {"connected": False, "server": OLLAMA_URL,
             "error": "Ollama did not respond within 5 seconds."},
            status_code=504,
        )
    except httpx.HTTPError as exc:
        return JSONResponse(
            {"connected": False, "server": OLLAMA_URL,
             "error": f"Could not reach Ollama at {OLLAMA_URL}: {exc}"},
            status_code=503,
        )


@app.get("/ollama/models")
async def ollama_models() -> JSONResponse:
    """Return the models really installed in the local Ollama."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT * 2) as client:
            res = await client.get(f"{OLLAMA_URL}/api/tags")
        res.raise_for_status()
    except httpx.HTTPError as exc:
        return JSONResponse(
            {"models": [], "error": f"Could not read installed models: {exc}"},
            status_code=503,
        )

    payload: dict[str, Any] = res.json()
    models = [
        {
            "name": m.get("name"),
            "size": m.get("size"),
            "modified_at": m.get("modified_at"),
            "family": (m.get("details") or {}).get("family"),
            "parameter_size": (m.get("details") or {}).get("parameter_size"),
        }
        for m in payload.get("models", [])
    ]
    return JSONResponse({"models": models})


@app.post("/ollama/chat")
async def ollama_chat(body: ChatRequest) -> StreamingResponse:
    """Stream a real completion from Ollama, line by line (NDJSON)."""
    options: dict[str, Any] = {"temperature": body.temperature}
    if body.num_ctx:
        options["num_ctx"] = body.num_ctx

    request_payload = {
        "model": body.model,
        "messages": [m.model_dump() for m in body.messages],
        "stream": True,
        "options": options,
    }

    async def upstream():
        try:
            async with httpx.AsyncClient(timeout=None) as client:
                async with client.stream(
                    "POST", f"{OLLAMA_URL}/api/chat", json=request_payload
                ) as res:
                    if res.status_code != 200:
                        detail = (await res.aread()).decode("utf-8", "ignore")
                        yield json.dumps({"error": detail or f"Ollama HTTP {res.status_code}"}) + "\n"
                        return
                    async for line in res.aiter_lines():
                        if line.strip():
                            yield line + "\n"
        except httpx.HTTPError as exc:
            yield json.dumps({"error": f"Could not reach Ollama at {OLLAMA_URL}: {exc}"}) + "\n"

    return StreamingResponse(upstream(), media_type="application/x-ndjson")


@app.get("/health")
async def health() -> JSONResponse:
    """Backend liveness — proves the GramAI FastAPI backend itself is running."""
    return JSONResponse({"status": "ok", "service": "gramai-backend", "ollama_url": OLLAMA_URL})
