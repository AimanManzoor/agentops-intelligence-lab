import json
import os
from pathlib import Path
import subprocess
import tempfile
from unittest import TestCase

from evals.decision_bench.run import HERE, queue


class ShadowTests(TestCase):
    @classmethod
    def setUpClass(cls):
        ref = json.loads((HERE / "sources.json").read_text())
        cls.report = dict(protocol="2.1", decision="REVIEW", modified=[],
                          files=ref["files"], reference=ref["commits"],
                          ops=queue(HERE.parents[1]))

    def replay(self, reply=None, **changes):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            report = folder / "report.json"
            report.write_text(json.dumps({**self.report, **changes}))
            cmd = ["node", str(HERE / "shadow.cjs"), str(report)]
            env = dict(os.environ)
            if reply is not None:
                # Simulate the command boundary without downloading or calling a model.
                stub = folder / "ollama"
                stub.write_text("""#!/bin/sh
[ "$1" = show ] && exit 0
[ "$1" = run ] || exit 1
grep -q extraMisses || exit 1
printf '%s' "$REPLY"
""")
                stub.chmod(0o700)
                env.update(PATH=temp + os.pathsep + env["PATH"], REPLY=reply)
                cmd.append("stub")
            return subprocess.run(cmd, text=True, capture_output=True, env=env)

    def test_control(self):
        result = self.replay()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("passed 4/8", result.stdout)
        self.assertIn("Premature offline trials: 3", result.stdout)

    def test_wrong_evidence_rejected_even_with_correct_action(self):
        result = self.replay('{"action":"UNCERTAIN","difference":5801,"extraMisses":4,"upper":20}')
        self.assertEqual(result.returncode, 1)
        self.assertIn("UNCERTAIN | UNCERTAIN | Check", result.stdout)
        self.assertIn("passed 0/8", result.stdout)

    def test_malformed_response_is_not_echoed(self):
        result = self.replay("untrusted response")
        self.assertEqual(result.returncode, 1)
        self.assertIn("INVALID", result.stdout)
        self.assertNotIn("untrusted response", result.stdout)

    def test_ineligible_replay(self):
        for changes in (dict(decision="BLOCK"), dict(modified=["x"]), dict(files={})):
            self.assertNotEqual(self.replay(**changes).returncode, 0)
