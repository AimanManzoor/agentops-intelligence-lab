from unittest import TestCase
from pathlib import Path
from evals.decision_bench.run import verdict, queue


class GateTests(TestCase):
    def setUp(self):
        self.r = {
            "intel": [dict(ok=True) for _ in range(9)],
            "ops": [dict(ok=True, delta=0) for _ in range(33)],
            "retail": [dict(ok=True) for _ in range(7)],
            "fraud": [dict(ok=True) for _ in range(6)],
            "bi": [dict(ok=True) for _ in range(9)],
            "modified": [],
        }

    def test_clean(self):
        self.assertEqual(verdict(self.r), "CHECKS PASSED")

    def test_loss_cannot_be_averaged_out(self):
        self.r["ops"][0]["delta"] = 100
        self.r["ops"][-1]["delta"] = -1
        self.assertEqual(verdict(self.r), "REVIEW")

    def test_block_precedes_review(self):
        self.r["ops"][0]["delta"] = -1
        self.r["retail"][0]["ok"] = False
        self.assertEqual(verdict(self.r), "BLOCK")

    def test_incomplete(self):
        self.r["intel"].pop()
        self.assertEqual(verdict(self.r), "BLOCK")

    def test_changed_code(self):
        self.r["modified"] = ["source.py"]
        self.assertEqual(verdict(self.r), "REVIEW")

    def test_shared_losses_survive_pooled_improvement(self):
        rows = queue(Path(__file__).resolve().parents[1])
        self.assertTrue(all(r["ok"] for r in rows))
        five = {(r["scope"], r["group"]): r["delta"] for r in rows if r["k"] == 5}
        self.assertEqual(five["total", "All"], 58)
        self.assertEqual(five["shared", "payment_etl"], -4)
        self.assertEqual(five["shared", "event_processing"], 15)
        self.assertEqual(five["dedicated", "event_processing"], -1)
        self.r["ops"] = rows
        self.assertEqual(verdict(self.r), "REVIEW")


class StabilityTests(TestCase):
    def test_partial_block_preserves_horizon(self):
        from evals.decision_bench.run import interval
        for size in (1, 7, 14):
            self.assertEqual(interval([2] * 15, size), [30, 30])
            self.assertEqual(interval([-1] * 15, size), [-15, -15])

    def test_daily_balance_and_full_circle(self):
        from evals.decision_bench.run import stability
        result = stability([1, -2, 0, 1, 0, 0, 0] * 2)
        self.assertEqual((result["wins"], result["ties"], result["losses"]), (4, 8, 2))
        self.assertEqual(result["intervals"]["14"], [0, 0])
        self.assertEqual(result["intervals"]["7"], [0, 0])

    def test_reproducible_and_invalid_lengths(self):
        from evals.decision_bench.run import interval, block_starts
        values = list(range(-10, 11))
        expected = interval(values, 7)
        block_starts.cache_clear()
        self.assertEqual(interval(values, 7), expected)
        for size in (0, 22):
            with self.assertRaises(ValueError):
                interval(values, size)
