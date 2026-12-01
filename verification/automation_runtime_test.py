"""Isolated checks for fixture validation and local-runner failure handling."""
import os
from hashlib import sha256
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException

from api import automation


class AutomationFailureChecks(unittest.TestCase):
    def candidate(self):
        return automation.Candidate.model_validate({"export": "A", "recipe": {
            "name": "10-year proposed runoff summary", "steps": [
                {"op": "filter", "column": "scenario", "value": "proposed"},
                {"op": "filter", "column": "storm_event", "value": "10-year"},
                {"op": "select", "columns": ["basin_id", "peak_outflow_cfs", "storage_volume_ft3"]},
                {"op": "sort", "column": "basin_id"},
            ],
        }})

    def approve(self, candidate, session):
        payload = automation.ApprovalRequest(**candidate.model_dump(), session=session,
                                             approved_by="Demo reviewer",
                                             fingerprints=automation.preview(candidate)["fingerprints"])
        grant = automation.approve(payload)
        return automation.RunRequest(**payload.model_dump(), approval=grant["id"])

    def test_malformed_numeric_value_and_missing_schema(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            export = directory / "export-A.csv"
            with patch.object(automation, "FIXTURES", directory):
                export.write_text(
                    "basin_id,scenario,storm_event,peak_outflow_cfs,storage_volume_ft3\n"
                    "B-01,proposed,10-year,not-a-number,10500\n",
                    encoding="utf-8",
                )
                with self.assertRaises(HTTPException) as invalid:
                    automation.fixture("A")
                self.assertEqual(invalid.exception.status_code, 422)
                self.assertIn("row 2: peak_outflow_cfs", invalid.exception.detail)

                export.write_text("basin_id,scenario,storm_event,peak_outflow_cfs\n", encoding="utf-8")
                with self.assertRaises(HTTPException) as missing:
                    automation.fixture("A")
                self.assertEqual(missing.exception.status_code, 422)
                self.assertIn("missing required column storage_volume_ft3", missing.exception.detail)

    def test_same_filename_changed_bytes_require_new_approval_before_process_or_artifact(self):
        original = (automation.FIXTURES / "export-A.csv").read_bytes()
        with tempfile.TemporaryDirectory() as temp:
            fixtures = Path(temp) / "fixtures"
            fixtures.mkdir()
            source = fixtures / "export-A.csv"
            source.write_bytes(original)
            state = Path(temp) / "state"
            session = uuid4()
            with patch.object(automation, "FIXTURES", fixtures), patch.dict(os.environ, {"KAPUR_DATA_DIR": str(state)}):
                candidate = self.candidate()
                request = self.approve(candidate, session)
                source.write_bytes(original.replace(b"3.8", b"9.8"))
                with patch.object(automation.subprocess, "run") as process:
                    with self.assertRaises(HTTPException) as changed:
                        automation.run(request)
                    self.assertEqual(changed.exception.status_code, 409)
                    process.assert_not_called()
                self.assertEqual(automation.history(session), [])
                self.assertFalse((state / "automation-runs").exists())
                new_request = self.approve(candidate, session)
                receipt = automation.run(new_request)
                self.assertEqual(receipt["state"], "Succeeded")
                self.assertEqual(receipt["output_data"][0]["peak_outflow_cfs"], "9.8")
                self.assertNotEqual(request.fingerprints.input, new_request.fingerprints.input)
                self.assertEqual(source.read_bytes(), original.replace(b"3.8", b"9.8"))

    def test_recipe_or_generated_code_change_rejects_existing_approval(self):
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {"KAPUR_DATA_DIR": temp}):
            candidate = self.candidate()
            session = uuid4()
            request = self.approve(candidate, session)
            changed = candidate.model_copy(update={"recipe": candidate.recipe.model_copy(update={"name": "Renamed recipe"})})
            changed_payload = automation.RunRequest(**changed.model_dump(), session=session, approved_by=request.approved_by, approval=request.approval,
                fingerprints=automation.preview(changed)["fingerprints"])
            source = automation.getsource(automation.transform)
            with patch.object(automation.subprocess, "run") as process:
                with self.assertRaises(HTTPException) as changed_recipe:
                    automation.run(changed_payload)
                self.assertEqual(changed_recipe.exception.status_code, 409)
                with patch.object(automation, "getsource", return_value=source + "\n# Updated generator\n"):
                    with self.assertRaises(HTTPException) as changed_code:
                        automation.run(request)
                    self.assertEqual(changed_code.exception.status_code, 409)
                process.assert_not_called()
            self.assertEqual(automation.history(session), [])
            self.assertFalse((Path(temp) / "automation-runs").exists())

    def test_historical_artifacts_preserve_executed_input_recipe_and_python(self):
        original = (automation.FIXTURES / "export-A.csv").read_bytes()
        with tempfile.TemporaryDirectory() as temp:
            fixture_dir = Path(temp) / "fixtures"
            fixture_dir.mkdir()
            source = fixture_dir / "export-A.csv"
            source.write_bytes(original)
            with patch.object(automation, "FIXTURES", fixture_dir), patch.dict(os.environ, {"KAPUR_DATA_DIR": str(Path(temp) / "state")}):
                session = uuid4()
                request = self.approve(self.candidate(), session)
                receipt = automation.run(request)
                source.write_bytes(original.replace(b"3.8", b"8.8"))
                input_file = automation.run_artifact(session, receipt["id"], "input")
                python_file = automation.run_artifact(session, receipt["id"], "python")
                self.assertEqual(input_file.path.read_bytes(), original)
                self.assertEqual(sha256(python_file.path.read_bytes()).hexdigest(), receipt["fingerprints"]["code"])
                output = automation.output_file(session, receipt["id"])
                self.assertEqual(output.path.read_text(encoding="utf-8"),
                                 "basin_id,peak_outflow_cfs,storage_volume_ft3\nB-01,3.8,10500\nB-02,2.4,7200\n")
                self.assertEqual(sha256(output.path.read_bytes()).hexdigest(), receipt["output_fingerprint"])
                with self.assertRaises(HTTPException) as other_session:
                    automation.run_artifact(uuid4(), receipt["id"], "input")
                self.assertEqual(other_session.exception.status_code, 404)

    def test_second_recipe_on_export_b_requires_its_own_approval_and_executes_exact_steps(self):
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {"KAPUR_DATA_DIR": temp}):
            session = uuid4()
            first = self.candidate()
            first_request = self.approve(first, session)
            second_data = first.model_dump()
            second_data["export"] = "B"
            second_data["recipe"]["name"] = "100-year proposed runoff summary"
            second_data["recipe"]["steps"][1]["value"] = "100-year"
            second = automation.Candidate.model_validate(second_data)
            stale = automation.RunRequest(**second.model_dump(), session=session, approved_by=first_request.approved_by, approval=first_request.approval,
                                         fingerprints=automation.preview(second)["fingerprints"])
            with patch.object(automation.subprocess, "run") as process:
                with self.assertRaises(HTTPException) as rejected:
                    automation.run(stale)
                self.assertEqual(rejected.exception.status_code, 409)
                process.assert_not_called()
            self.assertEqual(automation.history(session), [])
            receipt = automation.run(self.approve(second, session))
            self.assertEqual(receipt["state"], "Succeeded")
            self.assertEqual(receipt["input"], "Export B")
            self.assertEqual(receipt["recipe"]["name"], "100-year proposed runoff summary")
            self.assertEqual(automation.output_file(session, receipt["id"]).path.read_text(encoding="utf-8"),
                             "basin_id,peak_outflow_cfs,storage_volume_ft3\nB-01,6.2,13500\nB-02,4.8,11000\n")

    def test_timeout_preserves_diagnostics_and_consumes_approval(self):
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {"KAPUR_DATA_DIR": temp}):
            session = uuid4()
            request = self.approve(self.candidate(), session)
            failure = subprocess.TimeoutExpired(["python"], 15, output=b"Started transformation", stderr=b"timeout diagnostic")
            with patch.object(automation.subprocess, "run", side_effect=failure):
                receipt = automation.run(request)
            self.assertEqual(receipt["state"], "Failed")
            self.assertEqual(receipt["artifacts"], [])
            self.assertEqual(receipt["stdout"], "Started transformation")
            self.assertEqual(receipt["stderr"], "timeout diagnostic")
            self.assertIsNone(receipt["exit_code"])
            self.assertTrue(receipt["ended_at"])
            self.assertEqual(automation.history(session), [receipt])
            with self.assertRaises(HTTPException) as repeat:
                automation.run(request)
            self.assertEqual(repeat.exception.status_code, 409)
            with self.assertRaises(HTTPException) as missing_output:
                automation.output_file(session, receipt["id"])
            self.assertEqual(missing_output.exception.status_code, 404)

    def test_failed_execution_preserves_log_without_exposing_output(self):
        candidate = automation.Candidate.model_validate(
            {"export": "A", "recipe": {
                "name": "Fixture replay", "steps": [{"op": "sort", "column": "basin_id"}],
            }},
        )
        session = uuid4()
        approved_payload = automation.ApprovalRequest(
            **candidate.model_dump(), session=session,
            approved_by="Demo reviewer",
            fingerprints=automation.preview(candidate)["fingerprints"],
        )
        with tempfile.TemporaryDirectory() as temp:
            with patch.dict(os.environ, {"KAPUR_DATA_DIR": temp}):
                authorization = automation.approve(approved_payload)
                request = automation.RunRequest(**approved_payload.model_dump(), approval=authorization["id"])
                failure = subprocess.CompletedProcess([], 7, "", "Simulated interpreter failure")
                with patch.object(automation.subprocess, "run", return_value=failure):
                    receipt = automation.run(request)
                self.assertEqual(receipt["state"], "Failed")
                self.assertEqual(receipt["artifacts"], [])
                self.assertEqual(receipt["exit_code"], 7)
                self.assertIn("Simulated interpreter failure", receipt["stderr"])
                self.assertEqual(automation.history(session), [receipt])
                with self.assertRaises(HTTPException) as unavailable:
                    automation.output_file(session, receipt["id"])
                self.assertEqual(unavailable.exception.status_code, 404)
