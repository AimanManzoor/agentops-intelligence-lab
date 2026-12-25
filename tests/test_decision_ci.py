import json
from unittest import TestCase

from evals.decision_bench.ci import EXPECTED, check
from evals.decision_bench.run import HERE, SIZES


class ReplayTests(TestCase):
    def setUp(self):
        manifest = json.loads((HERE / "sources.json").read_text())
        self.report = {key: [dict(ok=True) for _ in range(n)] for key, n in SIZES.items()}
        self.report.update(protocol="2.1", files=manifest["files"], modified=[],
                           reference=manifest["commits"], decision="REVIEW", ops=[])
        self.rows = self.report["ops"]
        for (name, k), (cpu, combined) in EXPECTED.items():
            scope, group = name.split("/")
            self.rows.append(dict(scope=scope, group=group, k=k, cpu=cpu,
                                  combined=combined, delta=combined - cpu, ok=True))

    def test_known_loss_is_visible(self):
        summary = check(self.report, 2)
        self.assertIn("shared/payment_etl | 5 | 121 | 117 | -4", summary)
        self.assertIn("7 comparisons", summary)

    def test_unchanged_total_can_hide_a_worse_slice(self):
        for row in self.rows:
            if row["scope"] == "shared" and row["k"] == 5:
                change = {"payment_etl": -1, "inventory_sync": 1}.get(row["group"], 0)
                row["combined"] += change
                row["delta"] += change
        with self.assertRaises(ValueError):
            check(self.report, 2)

    def test_duplicate_replacing_missing_key(self):
        self.rows[-1] = self.rows[0]
        with self.assertRaises(ValueError):
            check(self.report, 2)

    def test_changed_input(self):
        self.report["files"] = {}
        with self.assertRaises(ValueError):
            check(self.report, 2)

    def test_failed_check(self):
        self.report["bi"][0]["ok"] = False
        with self.assertRaises(ValueError):
            check(self.report, 2)

    def test_exit_status_must_match(self):
        with self.assertRaises(ValueError):
            check(self.report, 0)
