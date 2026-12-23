"""Local decision benchmarks. Only run with repositories you trust."""

from pathlib import Path
import argparse
from datetime import date
import hashlib
import json
import runpy
import subprocess
import time

HERE = Path(__file__).resolve().parent
REPOS = [
    "Threat-intel-rag-assistant",
    "agentops-intelligence-lab",
    "kroger-retail",
    "fraud-investigation-lab",
    "BI-change-impact-lab-",
]
FILES = [
    ["src/evidence_reliability.py"],
    ["docs/dashboard/data.js", "docs/dashboard/capacity.js"],
    ["dashboard/sales_bridge.py"],
    ["src/fraud_economics.py"],
    ["src/contract_check.py", "examples/retail.sql"],
]


def fingerprint(root):
    return {
        f"{repo}/{file}": hashlib.sha256((root / repo / file).read_bytes()).hexdigest()
        for repo, files in zip(REPOS, FILES)
        for file in files
    }


def evidence(path):
    compare = runpy.run_path(str(path / FILES[0][0]))["compare"]
    base = dict(
        source="A",
        scope="Q1 checks",
        excerpt="Checks passed",
        position="Affirms",
        published="2026-01-01",
    )
    cases = [
        ("Matching labels at 90 days", {}, "LABELS_AGREE"),
        (
            "Opposing labels",
            dict(position="Denies", excerpt="One failed"),
            "POTENTIAL_CONFLICT",
        ),
        ("Duplicate source", dict(source=" a "), "NEEDS_REVIEW"),
        ("Stale by one day", dict(published="2025-12-31"), "NEEDS_REVIEW"),
        ("Future date", dict(published="2026-04-02"), "NEEDS_REVIEW"),
        ("Missing excerpt", dict(excerpt=" "), "NEEDS_REVIEW"),
        (
            "Different period",
            dict(scope="Q2 checks", position="Denies"),
            "NEEDS_REVIEW",
        ),
        ("Uncertain evidence", dict(position="Unclear"), "NEEDS_REVIEW"),
        ("Invalid date", dict(published="2026-02-30"), "NEEDS_REVIEW"),
    ]
    results = []
    for name, changes, expected in cases:
        other = dict(base, source="B")
        other.update(changes)

        def check(pair):
            return compare(pair, date(2026, 4, 1), 90)["status"]

        actual = check([base, other])
        reverse = check([other, base])
        results.append(
            dict(
                case=name,
                expected=expected,
                actual=actual,
                reversed=reverse,
                ok=actual == reverse == expected,
            )
        )
    return results


def queue(path):
    data = json.loads(
        subprocess.check_output(["node", str(HERE / "queue.cjs"), str(path)], text=True)
    )
    for r in data:
        r["delta"] = r["combined"] - r["cpu"]
        r["ok"] = (
            (
                r["scope"] == "shared"
                or (r["reviews"] == r["slots"] and r["reviews"] > 0)
            )
            and r["delta"] == r["added"] - r["lost"]
            and 0 <= r["lost"] <= r["cpu"]
            and 0 <= r["added"] <= r["combined"]
            and all(
                0 <= r[key] <= min(r["reviews"] or r["failures"], r["failures"])
                for key in ("combined", "cpu", "workload")
            )
        )
    for total in (r for r in data if r["scope"] == "total"):
        slices = [r for r in data if r["scope"] == "shared" and r["k"] == total["k"]]
        total["ok"] &= all(
            sum(r[key] for r in slices) == total[key]
            for key in ("failures", "cpu", "workload", "combined", "added", "lost")
        )
    return data


def sales(path):
    decompose = runpy.run_path(str(path / FILES[2][0]))["decompose"]
    cases = [
        ("Volume alone", (100, 10, 120, 12), (20, 20, 0)),
        ("Spend alone", (100, 10, 120, 10), (20, 0, 20)),
        ("Joint change", (100, 10, 144, 12), (44, 22, 22)),
        ("Offsetting changes", (100, 10, 100, 20), (0, 75, -75)),
        ("Rounding", (100, 3, 105, 4), (5, 29.79, -24.79)),
        ("Zero baskets", (100, 10, 0, 0), None),
        ("Missing sales", (float("nan"), 10, 120, 12), None),
    ]
    results = []

    def run(args):
        try:
            return tuple(float(x) for x in decompose(*args))
        except ValueError:
            return None

    for name, args, expected in cases:
        actual = run(args)
        reverse = run(args[2:] + args[:2])
        ok = actual == expected and reverse == (
            tuple(-x for x in expected) if expected else None
        )
        results.append(
            dict(case=name, expected=expected, actual=actual, reversed=reverse, ok=ok)
        )
    return results


def fraud(path):
    economics = runpy.run_path(str(path / FILES[3][0]))["economics"]

    # Synthetic counts fixed before the recovery sweep. Costs in dataset units.
    def policy(n, hits):
        return dict(alerts=n, reviewed=n, hits=hits, overflow_days=0)

    snapshot = dict(
        labels=116, policies={"legacy": policy(16, 16), "combined": policy(34, 20)}
    )
    results = []
    for rate, expected in [
        (0, -620),
        (5, -220),
        (7, -60),
        (8, 20),
        (70, 4980),
        (100, 7380),
    ]:
        a, b = economics(snapshot, 15, 2000, rate, 25)
        actual = b["Net value"] - a["Net value"]
        results.append(
            dict(
                case=f"{rate}% recovery",
                expected=expected,
                actual=actual,
                detail=b["Total cost"] - a["Total cost"],
                ok=actual == expected and b["Total cost"] - a["Total cost"] == 620,
            )
        )
    return results


def bi(path):
    validate = runpy.run_path(str(path / FILES[4][0]))["validate"]
    results = []
    for scenario, expected in [
        ("baseline", ("pass", "pass", "pass")),
        ("rename", ("schema", "query error", "pass")),
        ("calculation", ("calculation", "calculation", "pass")),
    ]:
        rows = validate(scenario)
        by_view = {r["view"]: r for r in rows}
        for view, want in zip(
            ("order_summary", "regional_sales", "customer_directory"), expected
        ):
            row = by_view[view]
            observed = (
                "query error"
                if "error" in row
                else "schema"
                if not row["schema_pass"]
                else "calculation"
                if not row["calculation_pass"]
                else "pass"
            )
            status = "PASS" if want == "pass" else "FAIL"
            results.append(
                dict(
                    case=f"{scenario} / {view}",
                    expected=want,
                    actual=observed,
                    detail=row["status"],
                    ok=observed == want and row["status"] == status and len(rows) == 3,
                )
            )
    return results


SIZES = {"intel": 9, "ops": 33, "retail": 7, "fraud": 6, "bi": 9}


def verdict(report):
    if any(len(report.get(k, [])) != size for k, size in SIZES.items()):
        return "BLOCK"
    if any(not report[k] or not all(row["ok"] for row in report[k]) for k in SIZES):
        return "BLOCK"
    if report["modified"] or any(r["delta"] < 0 for r in report["ops"]):
        return "REVIEW"
    return "CHECKS PASSED"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=HERE.parents[2])
    parser.add_argument("--output", type=Path, default=HERE / "results")
    parser.add_argument("--allow-changes", action="store_true")
    args = parser.parse_args()
    root = args.root.resolve()
    baseline = json.loads((HERE / "sources.json").read_text())
    actual = fingerprint(root)
    changed = [p for p, h in actual.items() if baseline["files"].get(p) != h]
    if changed and not args.allow_changes:
        raise SystemExit(
            f"Source mismatch {changed}. Review before using --allow-changes."
        )
    report = dict(
        protocol="2.0",
        files=actual,
        reference=baseline["commits"],
        modified=changed,
        provider_calls=0,
        elapsed_ms={},
    )
    for key, repo, fn in zip(
        SIZES, REPOS, (evidence, queue, sales, fraud, bi), strict=True
    ):
        start = time.perf_counter()
        report[key] = fn(root / repo)
        report["elapsed_ms"][key] = round(1000 * (time.perf_counter() - start), 2)
    report["decision"] = verdict(report)
    out = args.output
    out.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(report, indent=2, allow_nan=False)
    html = (
        (HERE / "template.html")
        .read_text()
        .replace("__DATA__", payload.replace("<", r"\u003c"))
    )
    (out / "benchmark.json").write_text(payload)
    (out / "DecisionBench.html").write_text(html)
    print(report["decision"], out / "DecisionBench.html")
    return {"BLOCK": 1, "REVIEW": 2, "CHECKS PASSED": 0}[report["decision"]]


if __name__ == "__main__":
    raise SystemExit(main())
