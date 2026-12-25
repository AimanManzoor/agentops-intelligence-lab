from unittest import TestCase

from evals.decision_bench.cost import compare


class CostTests(TestCase):
    def setUp(self):
        self.rows = [
            dict(scope="total", k=5, reviews=1045, slots=1045,
                 failures=1886, cpu=562, combined=620),
            dict(scope="shared", k=5, group="payment_etl",
                 failures=376, cpu=121, combined=117),
            dict(scope="shared", k=5, group="others",
                 failures=1510, cpu=441, combined=503),
            dict(scope="dedicated", k=5, group="payment_etl",
                 failures=376, cpu=344, combined=340),
        ]

    def test_cost_reversal(self):
        self.assertEqual(compare(self.rows, 5, 10, 100, 2000),
                         {"cpu": 627350, "combined": 629150})

    def test_threshold(self):
        for payment, expected in [(100, 5800), (1550, 0), (1551, -4)]:
            for review in (0, 10):
                costs = compare(self.rows, 5, review, 100, payment)
                self.assertEqual(costs["cpu"] - costs["combined"], expected)

    def test_negative_cost(self):
        with self.assertRaises(ValueError):
            compare(self.rows, 5, -1, 100, 2000)

    def test_missing_group(self):
        with self.assertRaises(ValueError):
            compare(self.rows[:2], 5, 10, 100, 2000)

    def test_inconsistent_capacity(self):
        self.rows[0]["reviews"] = 1000
        with self.assertRaises(ValueError):
            compare(self.rows, 5, 10, 100, 2000)
