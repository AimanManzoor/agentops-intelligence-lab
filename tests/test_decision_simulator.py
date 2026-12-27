import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from unittest import TestCase, skipUnless

from evals.decision_bench.cost import compare
from evals.decision_bench.run import HERE, queue


class SimulatorTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = queue(HERE.parents[1])

    def simulate(self, k=5, payment=2000, tolerance=0):
        script = """
        const {simulate} = require('./scenario.cjs');
        const args = JSON.parse(require('fs').readFileSync(0, 'utf8'));
        console.log(JSON.stringify(simulate(...args)));
        """
        inputs = dict(review=10, other=100, payment=payment, tolerance=tolerance)
        return json.loads(subprocess.check_output(
            ["node", "-e", script], cwd=HERE, text=True,
            input=json.dumps([self.rows, k, inputs])
        ))

    def test_python_parity(self):
        for k in (1, 5, 10):
            expected = compare(self.rows, k, 10, 100, 2000)
            actual = self.simulate(k)
            self.assertEqual(actual["cpu"], expected["cpu"])
            self.assertEqual(actual["combined"], expected["combined"])

    def test_risk_is_independent_of_cost(self):
        cheaper = self.simulate(payment=100)
        self.assertEqual(cheaper["difference"], 5800)
        self.assertFalse(cheaper["withinTolerance"])
        tie = self.simulate(payment=1550, tolerance=4)
        self.assertTrue(tie["withinTolerance"])
        self.assertEqual(tie["difference"], 0)

    def test_bad_input(self):
        for x in (None, -1, 0.5, 1000001):
            self.assertIsNone(self.simulate(payment=x))

    @skipUnless(shutil.which("google-chrome"), "Chrome unavailable")
    def test_offline_controls(self):
        report = dict(ops=self.rows, intel=[], fraud=[], retail=[], bi=[],
                      modified=[], decision="REVIEW")
        html = (HERE / "template.html").read_text().replace(
            "__SCENARIO__", (HERE / "scenario.cjs").read_text()
        ).replace("__DATA__", json.dumps(report))
        checks = """
        <script>
        function expect(ok){if(!ok) throw Error("Unexpected simulator state")}
        expect(scenario.difference === -1800);
        el('payment').value = '100';
        el('payment').dispatchEvent(new Event('input'));
        expect(scenario.difference === 5800 && !scenario.withinTolerance);
        let exported;
        window.Blob = class {constructor(parts){exported=parts.join('')}};
        URL.createObjectURL = () => 'blob:test';
        HTMLAnchorElement.prototype.click = () => {};
        el('save').click();
        el('payment').value = '';
        el('payment').dispatchEvent(new Event('input'));
        expect(el('save').disabled && scenario === null);
        el('resetCosts').click();
        expect(!el('save').disabled && scenario.difference === -1800);
        el('scope').value = 'dedicated';
        el('scope').dispatchEvent(new Event('change'));
        expect(el('sim').hidden && scenario === null);
        expect(JSON.parse(exported).review.scenario.difference === 5800);
        document.body.dataset.passed='yes';
        </script>
        """
        with tempfile.TemporaryDirectory() as folder:
            page = Path(folder) / "test.html"
            page.write_text(html.replace("</main>", checks + "</main>"))
            dom = subprocess.check_output([
                "google-chrome", "--headless", "--disable-gpu",
                f"--user-data-dir={folder}/profile", "--virtual-time-budget=2000",
                "--dump-dom", page.as_uri()
            ], text=True, timeout=30)
            self.assertTrue('data-passed="yes"' in dom)
