import os
from hashlib import sha256
from pathlib import Path

from fastapi import FastAPI

from api.automation import router as automation_router
from api.changes import router as changes_router
from api.knowledge import router as knowledge_router

app = FastAPI(title="Kapur Engineering Workbench", version="0.1.0")
app.include_router(changes_router)
app.include_router(knowledge_router)
app.include_router(automation_router)

ROOT = Path(__file__).resolve().parents[1]

@app.get("/api/health")
def health():
    fixtures = {
        path.relative_to(ROOT).as_posix(): sha256(path.read_bytes()).hexdigest()
        for path in sorted((ROOT / "fixtures").glob("*/*"))
        if path.is_file()
    }
    return {
        "status": "ok",
        "app": "kapur",
        "version": app.version,
        "instance": os.getenv("KAPUR_INSTANCE", "manual"),
        "dataDir": str(Path(os.getenv("KAPUR_DATA_DIR", ROOT / ".kapur")).resolve()),
        "fixtures": fixtures,
    }
