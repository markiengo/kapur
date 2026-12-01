import hashlib
import json
import os
import sqlite3
from collections import defaultdict
from contextlib import contextmanager
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/changes")
ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "fixtures" / "changes"
PACKETS = {"baseline": "report", "partially_corrected": "corrected"}
KEY_FIELDS = ("project", "scenario", "basin", "event", "metric")


class CompareRequest(BaseModel):
    packet: Literal["baseline", "partially_corrected"]
    session: str = Field(default_factory=lambda: uuid4().hex, min_length=1, max_length=80)
    previousRunId: str | None = None


class Decision(BaseModel):
    state: Literal["follow-up", "dismissed"]
    reason: str = Field(default="", max_length=500)


def fact_key(row):
    return tuple(row[field] for field in KEY_FIELDS)


def finding_key(finding):
    row = finding["report"]
    return json.dumps([row["anchor"], *fact_key(row), row["unit"], row["value"]], ensure_ascii=False)


def index(rows):
    result = defaultdict(list)
    for row in rows:
        result[fact_key(row)].append(row)
    return result


def compare_numbers(rows):
    if len({row["unit"] for row in rows}) > 1:
        return None, "Source and report units are incompatible."
    try:
        values = [Decimal(row["value"]) for row in rows]
        if not all(value.is_finite() for value in values):
            raise InvalidOperation
    except (InvalidOperation, ValueError, TypeError):
        return None, "A source or report row contains an invalid numeric value."
    return values, None


def compare_inputs(documents):
    baseline = index(documents["baseline"]["rows"])
    revised = index(documents["revised"]["rows"])
    changed = []
    for key, before in baseline.items():
        after = revised.get(key, [])
        if len(before) != 1 or len(after) != 1:
            continue
        values, _ = compare_numbers([before[0], after[0]])
        if values and values[0] != values[1]:
            changed.append({"before": before[0], "after": after[0]})

    references = []
    for row in documents["report"]["rows"]:
        before = baseline.get(fact_key(row), [])
        after = revised.get(fact_key(row), [])
        kind = "unchecked"
        if len(before) > 1 or len(after) > 1:
            reason = "More than one source row has this fact key."
        elif not before or not after:
            reason = "This fact is missing from one or both calculation result sets."
        else:
            values, reason = compare_numbers([before[0], after[0], row])
            if values is not None:
                old, new, actual = values
                if actual == new:
                    kind = "current"
                    reason = "The report matches the revised calculation value."
                else:
                    kind = "stale" if actual == old else "different"
                    reason = ("The report still cites the baseline value." if kind == "stale"
                              else "The report value matches neither calculation revision.")
        references.append({"id": row["anchor"], "kind": kind, "reason": reason,
                         "report": row, "before": before[0] if len(before) == 1 else None,
                         "after": after[0] if len(after) == 1 else None})
    findings = [{**reference, "state": "unreviewed"} for reference in references
                if reference["kind"] != "current"]
    return {"changed": changed, "findings": findings, "references": references}


def read_packet(packet):
    if packet not in PACKETS:
        raise HTTPException(404, "Example packet not found.")
    sources = {"baseline": "baseline", "revised": "revised", "report": PACKETS[packet]}
    documents = {}
    for role, name in sources.items():
        try:
            source = (FIXTURES / (name + ".json")).read_bytes()
            document = json.loads(source)
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
            raise HTTPException(503, f"The prepared {role} document is unavailable. Retry loading the example.") from error
        documents[role] = {**document, "sha256": hashlib.sha256(source).hexdigest()}
    return documents


@contextmanager
def database():
    directory = Path(os.getenv("KAPUR_DATA_DIR", str(ROOT / ".kapur")))
    directory.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(directory / "changes.sqlite3")
    try:
        with connection:
            connection.execute("CREATE TABLE IF NOT EXISTS changes_runs (run_id TEXT PRIMARY KEY, record TEXT NOT NULL)")
            connection.execute("CREATE TABLE IF NOT EXISTS changes_decisions (session TEXT NOT NULL, finding_key TEXT NOT NULL, history TEXT NOT NULL, PRIMARY KEY (session, finding_key))")
            yield connection
    finally:
        connection.close()


def fetch_run(connection, run_id):
    row = connection.execute("SELECT record FROM changes_runs WHERE run_id = ?", (run_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Comparison run not found.")
    run = json.loads(row[0])
    if run.get("packet") == "corrected":
        run["packet"] = "partially_corrected"
    if "references" not in run:
        run["references"] = compare_inputs(run["documents"])["references"]
    return run


def timestamp():
    return datetime.now(timezone.utc).isoformat()


@router.get("/inputs/{packet}")
def inputs(packet: str):
    return read_packet(packet)


@router.post("/runs")
def create_run(request: CompareRequest):
    documents = read_packet(request.packet)
    run = {"id": uuid4().hex, "packet": request.packet, "session": request.session, "synthetic": True,
           "createdAt": timestamp(), "documents": documents, "history": [],
           **compare_inputs(documents)}
    with database() as connection:
        connection.execute("BEGIN IMMEDIATE")
        if request.previousRunId:
            previous = fetch_run(connection, request.previousRunId)
            if previous.get("session", request.session) != request.session:
                raise HTTPException(400, "The previous comparison belongs to another review session.")
            for finding in previous["findings"]:
                history = [entry for entry in previous["history"] if entry["findingId"] == finding["id"]]
                if history:
                    connection.execute("INSERT OR IGNORE INTO changes_decisions VALUES (?, ?, ?)",
                                       (request.session, finding_key(finding), json.dumps(history)))
        decisions = {key: json.loads(history) for key, history in connection.execute(
            "SELECT finding_key, history FROM changes_decisions WHERE session = ?", (request.session,))}
        for finding in run["findings"]:
            history = decisions.get(finding_key(finding), [])
            if history:
                finding["state"] = history[-1]["to"]
                run["history"].extend(history)
        run["history"].sort(key=lambda entry: entry["timestamp"])
        connection.execute("INSERT INTO changes_runs VALUES (?, ?)", (run["id"], json.dumps(run)))
    return run


@router.get("/runs/{run_id}")
def read_run(run_id: str):
    with database() as connection:
        return fetch_run(connection, run_id)


@router.post("/runs/{run_id}/findings/{finding_id}/decision")
def decide(run_id: str, finding_id: str, decision: Decision):
    reason = decision.reason.strip()
    if decision.state == "dismissed" and not reason:
        raise HTTPException(422, "Enter a reason before dismissing a finding.")
    with database() as connection:
        connection.execute("BEGIN IMMEDIATE")
        run = fetch_run(connection, run_id)
        finding = next((item for item in run["findings"] if item["id"] == finding_id), None)
        if finding is None:
            raise HTTPException(404, "Finding not found in this comparison.")
        run["history"].append({"runId": run_id, "findingId": finding_id,
                               "from": finding["state"], "to": decision.state,
                               "timestamp": timestamp(), "reason": reason,
                               "inputFingerprints": {role: doc["sha256"] for role, doc in run["documents"].items()}})
        finding["state"] = decision.state
        connection.execute("UPDATE changes_runs SET record = ? WHERE run_id = ?", (json.dumps(run), run_id))
        history = [entry for entry in run["history"] if entry["findingId"] == finding_id]
        connection.execute("INSERT OR REPLACE INTO changes_decisions VALUES (?, ?, ?)",
                           (run.get("session", run_id), finding_key(finding), json.dumps(history)))
    return run
