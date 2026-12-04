"""Vercel entrypoint for the existing FastAPI routes."""

import os
from urllib.parse import parse_qsl, urlencode

from fastapi import Request

os.environ.setdefault("KAPUR_DATA_DIR", "/tmp/kapur")

from api.main import app  # noqa: E402


@app.middleware("http")
async def restore_rewritten_path(request: Request, call_next):
    """Route the Vercel catch-all function to the original /api endpoint."""
    if request.scope["path"] == "/api/index":
        parameters = parse_qsl(request.scope["query_string"].decode(), keep_blank_values=True)
        path = next((value for key, value in parameters if key == "path"), "")
        request.scope["path"] = "/api/" + path
        request.scope["raw_path"] = request.scope["path"].encode()
        request.scope["query_string"] = urlencode(
            [(key, value) for key, value in parameters if key != "path"]
        ).encode()
    return await call_next(request)
