from contextlib import closing, contextmanager
import csv
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from hashlib import sha256
from inspect import getsource
import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

router = APIRouter(prefix="/api/automation", tags=["automation"])
ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures" / "automation"
COLUMNS = ["basin_id", "scenario", "storm_event", "peak_outflow_cfs", "storage_volume_ft3"]
Column = Literal["basin_id", "scenario", "storm_event", "peak_outflow_cfs", "storage_volume_ft3"]
Export = Literal["A", "B"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Filter(StrictModel):
    op: Literal["filter"]
    column: Literal["scenario", "storm_event"]
    value: Literal["existing", "proposed", "10-year", "100-year"]


class Select(StrictModel):
    op: Literal["select"]
    columns: list[Column] = Field(min_length=1, max_length=5)


class Sort(StrictModel):
    op: Literal["sort"]
    column: Literal["basin_id"]


Step = Annotated[Filter | Select | Sort, Field(discriminator="op")]


class Recipe(StrictModel):
    name: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    steps: list[Step] = Field(min_length=1, max_length=16)


class Candidate(StrictModel):
    export: Export
    recipe: Recipe


class Fingerprints(StrictModel):
    input: str
    recipe: str
    code: str


class ApprovalRequest(Candidate):
    session: UUID
    approved_by: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    fingerprints: Fingerprints


class RunRequest(ApprovalRequest):
    approval: UUID


def now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


@contextmanager
def database():
    data_dir = Path(os.getenv("KAPUR_DATA_DIR", str(ROOT / ".kapur"))).resolve()
    data_dir.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(data_dir / "automation.sqlite3", timeout=10)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("""CREATE TABLE IF NOT EXISTS approvals (
            id TEXT PRIMARY KEY, session TEXT NOT NULL, approved_at TEXT NOT NULL, approved_by TEXT NOT NULL DEFAULT '',
            fingerprints TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0
        )""")
        approval_columns = {row["name"] for row in db.execute("PRAGMA table_info(approvals)")}
        if "approved_by" not in approval_columns:
            db.execute("ALTER TABLE approvals ADD COLUMN approved_by TEXT NOT NULL DEFAULT ''")
        db.execute("""CREATE TABLE IF NOT EXISTS runs (
            id TEXT PRIMARY KEY, session TEXT NOT NULL, receipt TEXT NOT NULL
        )""")
        yield db, data_dir


def fixture(which):
    raw = (FIXTURES / f"export-{which}.csv").read_bytes()
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""))
    missing = next((column for column in COLUMNS if column not in (reader.fieldnames or [])), None)
    if missing:
        raise HTTPException(422, f"Export {which} is missing required column {missing}.")
    rows = []
    for index, row in enumerate(reader, start=2):
        for column in COLUMNS:
            if not row.get(column):
                raise HTTPException(422, f"Export {which}, row {index}: missing {column}.")
        for column in COLUMNS[-2:]:
            try:
                if not Decimal(row[column]).is_finite():
                    raise InvalidOperation
            except InvalidOperation as error:
                raise HTTPException(422, f"Export {which}, row {index}: {column} must be a finite number.") from error
        rows.append({column: row[column] for column in COLUMNS})
    return raw, rows


def transform(rows, columns, steps):
    for step in steps:
        if step["op"] == "filter":
            rows = [row for row in rows if row[step["column"]] == step["value"]]
        elif step["op"] == "select":
            columns = step["columns"]
            rows = [{column: row[column] for column in columns} for row in rows]
        elif step["op"] == "sort":
            rows = sorted(rows, key=lambda row: row[step["column"]])
    return columns, rows


def prepare(candidate):
    raw, rows = fixture(candidate.export)
    recipe = {"version": 1, "project": "SYN-001", "provenance": "Synthetic demonstration", **candidate.recipe.model_dump()}
    columns = COLUMNS
    for step in recipe["steps"]:
        if step["op"] == "select":
            chosen = step["columns"]
            if len(set(chosen)) != len(chosen) or not set(chosen) <= set(columns):
                raise HTTPException(422, "Select unique columns that are still present in the table.")
            columns = chosen
        elif step["column"] not in columns:
            raise HTTPException(422, f'The {step["column"]} column is no longer present.')
        elif step["op"] == "filter":
            options = {"scenario": {"existing", "proposed"}, "storm_event": {"10-year", "100-year"}}
            if step["value"] not in options[step["column"]]:
                raise HTTPException(422, f'Invalid filter value for {step["column"]}.')
    script = (
        "# SYN-001 · Synthetic runoff summary. This script filters, selects, and sorts supplied values.\n"
        "import csv\nimport sys\n\n"
        f"COLUMNS = {COLUMNS!r}\nSTEPS = [\n"
        + "".join(f"    {step!r},\n" for step in recipe["steps"])
        + "]\n\n"
        + getsource(transform)
        + '''

with open(sys.argv[1], encoding="utf-8-sig", newline="") as source:
    columns, rows = transform(list(csv.DictReader(source)), COLUMNS, STEPS)

with open(sys.argv[2], "x", encoding="utf-8", newline="") as output:
    writer = csv.DictWriter(output, fieldnames=columns, lineterminator="\\n")
    writer.writeheader()
    writer.writerows(rows)

print(f"Wrote {len(rows)} summary rows.")
'''
    )
    fingerprints = {
        "input": sha256(raw).hexdigest(),
        "recipe": sha256(json.dumps(recipe, sort_keys=True).encode("utf-8")).hexdigest(),
        "code": sha256(script.encode("utf-8")).hexdigest(),
    }
    return raw, rows, recipe, script, fingerprints


@router.get("/exports/{which}")
def export_rows(which: Export):
    raw, rows = fixture(which)
    return {"columns": COLUMNS, "rows": rows, "fingerprint": sha256(raw).hexdigest()}


@router.post("/preview")
def preview(candidate: Candidate):
    _, rows, recipe, script, fingerprints = prepare(candidate)
    columns, result = transform(rows, COLUMNS, recipe["steps"])
    return {"columns": columns, "rows": result, "recipe": recipe, "code": script, "fingerprints": fingerprints}


@router.post("/approve")
def approve(request: ApprovalRequest):
    *_, fingerprints = prepare(request)
    if fingerprints != request.fingerprints.model_dump():
        raise HTTPException(409, "The input or recipe changed. Review the current preview before approving.")
    approval_id = str(uuid4())
    timestamp = now()
    approved_by = " ".join(request.approved_by.split())
    with database() as (db, _):
        db.execute("INSERT INTO approvals (id, session, approved_at, approved_by, fingerprints) VALUES (?,?,?,?,?)",
                   (approval_id, str(request.session), timestamp, approved_by, json.dumps(fingerprints, sort_keys=True)))
    return {"id": approval_id, "timestamp": timestamp, "by": approved_by}


def save_receipt(receipt, session):
    with database() as (db, _):
        db.execute("UPDATE runs SET receipt=? WHERE id=? AND session=?",
                   (json.dumps(receipt), receipt["id"], session))


@router.post("/run")
def run(request: RunRequest):
    raw, rows, recipe, script, fingerprints = prepare(request)
    if fingerprints != request.fingerprints.model_dump():
        raise HTTPException(409, "The input or recipe changed. Review and approve the current run.")
    session = str(request.session)
    run_id = str(uuid4())
    prefix = f"SYN-001_synthetic_run-{run_id[:8]}"
    with database() as (db, data_dir):
        record = db.execute(
            """UPDATE approvals SET used=1
               WHERE id=? AND session=? AND used=0 AND fingerprints=? RETURNING approved_at, approved_by""",
            (str(request.approval), session, json.dumps(fingerprints, sort_keys=True)),
        ).fetchone()
        if record is None:
            raise HTTPException(409, "Approve these exact inputs and recipe before starting a new run.")
        receipt = {
            "id": run_id, "provenance": "Synthetic demonstration", "project": "SYN-001", "state": "Running",
            "recipe": recipe, "input": f"Export {request.export}", "fingerprints": fingerprints,
            "approval": {"id": str(request.approval), "at": record["approved_at"], "by": record["approved_by"]},
            "started_at": now(), "input_rows": len(rows), "output_rows": None,
            "exit_code": None, "stdout": "", "stderr": "", "artifacts": [],
            "input_file": f"export-{request.export}.csv",
            "run_files": {"input": prefix + "_input.csv", "recipe": prefix + "_recipe.json",
                          "python": prefix + "_summary.py"},
        }
        db.execute("INSERT INTO runs VALUES (?,?,?)", (run_id, session, json.dumps(receipt)))
    workspace = data_dir / "automation-runs" / run_id
    filename = f"SYN-001_synthetic_runoff_summary_export-{request.export}.csv"
    try:
        workspace.mkdir(parents=True)
        (workspace / "input.csv").write_bytes(raw)
        (workspace / "summary.py").write_bytes(script.encode("utf-8"))
        (workspace / "recipe.json").write_text(json.dumps(recipe, indent=2), encoding="utf-8")
        receipt["snapshot_available"] = True
        result = subprocess.run(
            [sys.executable, "-I", "summary.py", "input.csv", filename],
            cwd=workspace, capture_output=True, text=True, encoding="utf-8", errors="replace",
            timeout=15, check=False,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )
        receipt.update(exit_code=result.returncode, stdout=result.stdout.strip(), stderr=result.stderr.strip())
        if result.returncode:
            raise RuntimeError("Python returned a nonzero exit code.")
        with (workspace / filename).open(newline="", encoding="utf-8") as output:
            reader = csv.DictReader(output)
            output_data = list(reader)
            output_columns = reader.fieldnames
        receipt.update(state="Succeeded", output_rows=len(output_data), artifacts=[filename],
                       output_data=output_data, output_columns=output_columns,
                       output_fingerprint=sha256((workspace / filename).read_bytes()).hexdigest())
    except subprocess.TimeoutExpired as error:
        def diagnostic(value):
            return value.decode("utf-8", errors="replace") if isinstance(value, bytes) else value or ""
        receipt.update(state="Failed", error="Python exceeded the 15-second execution limit.", artifacts=[],
                       stdout=diagnostic(error.stdout).strip(), stderr=diagnostic(error.stderr).strip())
    except (OSError, RuntimeError) as error:
        receipt.update(state="Failed", error=str(error), artifacts=[])
    receipt["ended_at"] = now()
    save_receipt(receipt, session)
    return receipt


@router.get("/history/{session}")
def history(session: UUID):
    with database() as (db, _):
        rows = db.execute("SELECT receipt FROM runs WHERE session=? ORDER BY rowid DESC", (str(session),)).fetchall()
    return [json.loads(row["receipt"]) for row in rows]


@router.get("/history/{session}/{run_id}/output")
def output_file(session: UUID, run_id: UUID):
    from fastapi.responses import FileResponse

    with database() as (db, data_dir):
        row = db.execute("SELECT receipt FROM runs WHERE id=? AND session=?", (str(run_id), str(session))).fetchone()
    if row is None:
        raise HTTPException(404, "Run not found.")
    receipt = json.loads(row["receipt"])
    if receipt["state"] != "Succeeded":
        raise HTTPException(404, "This run has no completed output.")
    filename = receipt["artifacts"][0]
    path = data_dir / "automation-runs" / str(run_id) / filename
    if not path.is_file():
        raise HTTPException(404, "The completed output is no longer on disk.")
    return FileResponse(path, media_type="text/csv", filename=filename)


@router.get("/history/{session}/{run_id}/{artifact}")
def run_artifact(session: UUID, run_id: UUID, artifact: Literal["input", "recipe", "python"]):
    from fastapi.responses import FileResponse, Response

    with database() as (db, data_dir):
        row = db.execute("SELECT receipt FROM runs WHERE id=? AND session=?", (str(run_id), str(session))).fetchone()
    if row is None:
        raise HTTPException(404, "Run not found.")
    receipt = json.loads(row["receipt"])
    prefix = f"SYN-001_synthetic_run-{str(run_id)[:8]}"
    if artifact == "recipe":
        return Response(json.dumps(receipt["recipe"], indent=2), media_type="application/json",
                        headers={"Content-Disposition": f'attachment; filename="{prefix}_recipe.json"'})
    name, filename, media_type = (
        ("input.csv", prefix + "_input.csv", "text/csv") if artifact == "input" else
        ("summary.py", prefix + "_summary.py", "text/x-python")
    )
    path = data_dir / "automation-runs" / str(run_id) / name
    if not path.is_file():
        raise HTTPException(404, "This run artifact is not available on disk.")
    return FileResponse(path, media_type=media_type, filename=filename)
