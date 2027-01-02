"""Check the draft workflow and run each explicitly reviewed routing case."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from unittest import TestCase

from evals.decision_bench.run import HERE


class RoutingCases(TestCase):
    def test_reviewed_cases(self):
        folder = Path(__file__).resolve().parent / "routing_cases"
        for case in sorted(folder.glob("*.json")):
            with self.subTest(case=case.name):
                self.assertIsNotNone(json.loads(case.read_text())["expected"])
                subprocess.run(["node", str(HERE / "regression.cjs"), str(case)],
                               check=True, timeout=10)

    def test_review_workflow(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root / "evals" / "decision_bench"
            folder.mkdir(parents=True)
            for name in ("routing.cjs", "regression.cjs"):
                shutil.copy(HERE / name, folder)
            case = root / "draft.json"
            draft = dict(schema="routing-case/v1", index=1, budget=1, expected=None,
                         votes=[[[a, True]] * 8 for a in
                                ("UNCERTAIN", "COST_TIE", "UNCERTAIN")])
            case.write_text(json.dumps(draft))

            def run(*args):
                return subprocess.run(["node", str(folder / "regression.cjs"),
                                       str(case), *args], text=True, capture_output=True)

            self.assertIn("No third opinion left", run().stdout)
            self.assertNotEqual(run("--expect", "REVIEW", "../unsafe").returncode, 0)
            cases = root / "tests" / "routing_cases"
            self.assertFalse(cases.exists())
            self.assertEqual(run("--expect", "REVIEW", "review").returncode, 0)
            self.assertNotEqual(run("--expect", "COST_TIE", "review").returncode, 0)
            self.assertEqual(json.loads((cases / "review.json").read_text())["expected"],
                             "REVIEW")
            result = run("--expect", "UNCERTAIN", "regression")
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Expected UNCERTAIN, got REVIEW", result.stderr)
            self.assertTrue((cases / "regression.json").exists())
            draft["votes"][0][0][0] = "unknown"
            case.write_text(json.dumps(draft))
            self.assertNotEqual(run("--expect", "REVIEW", "bad").returncode, 0)
            self.assertFalse((cases / "bad.json").exists())
