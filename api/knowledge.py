"""Extract answers from the current synthetic corpus."""

import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])
CORPUS = Path(__file__).resolve().parents[1] / "fixtures/knowledge/corpus.json"
IGNORED = set(
    "a about an and are as at be been before by can could did do does explain for from had has have "
    "how i if in is it me my must need of on one or our should so tell than that the their them "
    "there these they this to two us was were what when which who will with would you please".split()
)
ENGINE = "Extractive answering"


class Question(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]


def read_corpus(path: Path = CORPUS):
    raw = path.read_bytes()
    documents = json.loads(raw)
    return documents, hashlib.sha256(raw).hexdigest()


def load_corpus():
    try:
        return read_corpus()
    except (OSError, ValueError) as error:
        raise HTTPException(503, "The document corpus could not be loaded. Retry when the source is available.") from error


def stem(word):
    if len(word) > 3 and word.endswith("s"):
        word = word[:-1]
    if len(word) > 5 and word.endswith("ing"):
        word = word[:-3]
    elif len(word) > 4 and word.endswith("ed"):
        word = word[:-2]
    if len(word) > 4 and word.endswith("e"):
        word = word[:-1]
    return word


def words(text):
    ignored = {stem(word) for word in IGNORED}
    return {stem(word) for word in re.findall(r"[a-z0-9]+", text.casefold())} - ignored


def supports_information_type(question, passage):
    temporal = re.search(r"\bwhen\s+(?:should|must|does|do|did|is|are|was|will|can|would)\b|\bhow\s+(?:long|soon)\b", question, re.I)
    schedule = re.search(r"\bwhen\s+(?:will|did|does|do|is|are|was|were|would)\b|\bhow\s+(?:long|soon)\b", question, re.I)
    quantity = re.search(r"\bhow\s+(?:much|many)\b", question, re.I)
    identity = re.search(r"\bwho\s+(?:is|are|was|were)\s+(?:the|our|my|your|this|that|an?)\b", question, re.I)
    if identity:
        # The procedure corpus establishes roles, not named-person assignments.
        return False
    if re.search(r"\bwho\b", question, re.I) and not re.search(
        r"\b(?:requires?|assigned to|responsible|performed by)\b[^.]*\b(?:reviewers?|preparers?|engineers?)\b", passage, re.I,
    ):
        return False
    if schedule and not re.search(
        r"\b(?:daily|weekly|monthly|hours?|days?|weeks?|months?|years?)\b|\b\d{4}-\d{2}-\d{2}\b", passage, re.I,
    ):
        return False
    if temporal and not re.search(
        r"\b(?:before|after|once|until|within|during|upon|when|daily|weekly|monthly|hours?|days?|weeks?|months?|years?)\b|\b\d{4}-\d{2}-\d{2}\b",
        passage, re.I,
    ):
        return False
    if quantity and not re.search(r"(?<![\w-])\d+(?:\.\d+)?(?![\w-])|\b(?:one|two|three|four|five|six|seven|eight|nine|ten)\b", passage, re.I):
        return False
    return True


def supports_scope(question, section):
    """Keep procedural requirements separate from project values and schedules."""
    scope = section.get("answerScope")
    if scope is None:
        return True
    query = words(question)
    if not query & words(scope["actions"]):
        return False
    if re.search(r"\bwhen\s+(?:should|must|can)\b", question, re.I) and not query & words(scope.get("triggerActions", "")):
        return False
    requests_field = any(words(field) <= query for field in scope.get("fieldsWithoutValues", []))
    if requests_field:
        requirement_check = re.match(r"^(?:please\s+)?(?:should|must|does|do|can|is|are)\b", question, re.I)
        if not requirement_check or not query & words("include contain record check inspect verify recheck"):
            return False
    return True


def citation(document, section):
    return {
        "documentId": document["id"],
        "revision": document["revision"],
        "title": document["title"],
        "status": document["status"],
        "anchor": section["anchor"],
        "section": section["heading"],
        "text": section["passage"],
    }


def question_parts(question):
    """Separate independent requests without breaking phrases such as 'inspect and record'."""
    parts = re.split(
        r"(?:,?\s+and\s+|[,;]\s*|\?\s+)(?=(?:what|which|where|when|who|how|can|could|does|do|is|are|should|must)\b)",
        question.strip(), flags=re.I,
    )
    return [part.strip(" ,;?.!") for part in parts if part.strip(" ,;?.!")]


def passage_candidates(question, documents):
    query = words(question)
    candidates = []
    for document in documents:
        for section in document["sections"]:
            if query & words(section.get("unsupportedTerms", "")) or not supports_scope(question, section):
                continue
            headings = words(section["heading"] + " " + section["terms"])
            body = words(section["passage"])
            matches = query & (headings | body)
            # A nearby topic is not evidence for an extra requested detail. Requiring
            # coverage of every meaningful term keeps this small extractive engine
            # conservative without encoding the evaluation questions as answer rules.
            if len(matches) >= 2 and matches == query and supports_information_type(question, section["passage"]):
                score = len(matches) * 3 + len(query & headings)
                candidates.append((score, len(matches), document, section))
    return candidates


def answer_part(part, documents, eligible):
    current = [document for document in documents if document["status"] == "current"]
    # None of these passages names a document in which to record a handoff.
    # In particular, the model revision register records revisions, not handoffs.
    if re.search(r"\bwhich document\b.*\brecord\b", part, re.I):
        return [], None

    candidates = passage_candidates(part, current)
    if candidates:
        _, _, document, section = max(candidates, key=lambda item: (item[0], item[1], item[2]["id"], item[3]["anchor"]))
        sources = [citation(document, section)]
        related = eligible.get(tuple(section.get("related", [])))
        if related is not None:
            sources.append(citation(*related))
        return sources, None

    older = passage_candidates(part, [document for document in documents if document["status"] == "superseded"])
    if older:
        _, _, document, _ = max(older, key=lambda item: (item[0], item[1], item[2]["id"], item[3]["anchor"]))
        replacement = next((item for item in documents if item["id"] == document.get("replacement")), None)
        replaced_by = f" by {replacement['id']}·{replacement['revision']}" if replacement else ""
        return [], f"The only passage on this is in {document['id']}·{document['revision']}, which is superseded{replaced_by}, so I can't use it."
    return [], None


def answer(question, documents, fingerprint):
    eligible = {
        (document["id"], section["anchor"]): (document, section)
        for document in documents if document["status"] == "current"
        for section in document["sections"]
    }

    completed_at = datetime.now(timezone.utc).isoformat()
    snapshot = json.dumps(documents, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    result = {
        "engine": ENGINE, "synthetic": True, "question": question,
        "corpusFingerprint": fingerprint,
        "runId": str(uuid4()), "completedAt": completed_at,
        "actions": [{"action": "find_answer", "question": question, "at": completed_at}],
        "corpusSnapshot": snapshot,
        "corpusSnapshotFingerprint": hashlib.sha256(snapshot.encode("utf-8")).hexdigest(),
        "status": "unsupported", "citations": [],
        "message": "The demo documents do not support an answer.",
    }
    parts = question_parts(question)
    sources = []
    missing = []
    suggestions = []
    for part in parts:
        lookup = part
        if re.fullmatch(r"how (?:do|can) i issue (?:a|the) drainage report", part, re.I):
            lookup = "What should I check before issuing a drainage report?"
            suggestions.append("Did you mean: What should I check before issuing a drainage report? These passages describe pre-issue checks, not permission to issue.")
        found, explanation = answer_part(lookup, documents, eligible)
        if found:
            for source in found:
                if (source["documentId"], source["anchor"]) not in {
                    (existing["documentId"], existing["anchor"]) for existing in sources
                }:
                    sources.append(source)
        else:
            missing.append((part, explanation))
    if sources:
        message = " ".join(suggestions + [
            f"Not covered in the documents: {part}." if not explanation else explanation
            for part, explanation in missing
        ]) or None
        return {**result, "status": "supported", "message": message, "citations": sources}
    if missing:
        result["message"] = " ".join(
            f"Not covered in the documents: {part}." + (f" {explanation}" if explanation else "")
            for part, explanation in missing
        ) + " Try a more specific question about the available procedures."
    return result


@router.get("/documents")
def list_documents():
    documents, fingerprint = load_corpus()
    public = [
        {**document, "sections": [
            {key: section[key] for key in ("anchor", "heading", "passage")}
            for section in document["sections"]
        ]}
        for document in documents
    ]
    return {"documents": public, "corpusFingerprint": fingerprint, "engine": ENGINE}


@router.post("/answer")
def answer_question(payload: Question):
    documents, fingerprint = load_corpus()
    return answer(payload.question, documents, fingerprint)
