"""Replay pinned inputs and distinguish reproducibility from release approval."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from .cost import summary as cost_summary
from .run import HERE, SIZES, verdict

# Protocol 2.1 expected failures caught (CPU, combined) at 1, 5, 10 slots.
COUNTS = {
    "total/All": [(126, 144), (562, 620), (1052, 1071)],
    "shared/customer_ingestion": [(23, 28), (125, 129), (228, 235)],
    "dedicated/customer_ingestion": [(109, 112), (348, 353), (384, 384)],
    "shared/analytics_refresh": [(21, 32), (103, 118), (210, 216)],
    "dedicated/analytics_refresh": [(102, 116), (343, 343), (393, 393)],
    "shared/event_processing": [(35, 33), (122, 137), (213, 218)],
    "dedicated/event_processing": [(113, 115), (355, 354), (384, 384)],
    "shared/inventory_sync": [(19, 16), (91, 119), (188, 197)],
    "dedicated/inventory_sync": [(92, 105), (320, 322), (349, 349)],
    "shared/payment_etl": [(28, 35), (121, 117), (213, 205)],
    "dedicated/payment_etl": [(102, 106), (344, 340), (376, 375)],
}
EXPECTED = {
    (group, k): pair
    for group, pairs in COUNTS.items()
    for k, pair in zip((1, 5, 10), pairs, strict=True)
}


def check(report, code):
    manifest = json.loads((HERE / "sources.json").read_text())
    if (report["protocol"] != "2.1" or report["modified"]
            or report["files"] != manifest["files"]
            or report["reference"] != manifest["commits"]):
        raise ValueError("Unexpected inputs or protocol")
    if code != 2 or report["decision"] != "REVIEW" or verdict(report) != "REVIEW":
        raise ValueError("Expected all checks to pass with a REVIEW decision")
    pending = EXPECTED.copy()
    losses = []
    for row in report["ops"]:
        key = (f"{row['scope']}/{row['group']}", row["k"])
        pair = row["cpu"], row["combined"]
        expected = pending.pop(key, None)
        if expected != pair or row["delta"] != pair[1] - pair[0]:
            raise ValueError(f"{key} expected {expected}, got {pair}, delta {row['delta']}")
        if row["delta"] < 0:
            losses.append(f"| {key[0]} | {key[1]} | {pair[0]} | {pair[1]} | {row['delta']} |")
    if pending:
        raise ValueError(f"Missing comparisons {list(pending)}")
    return "\n".join([
        "## Decision Bench · REVIEW",
        "",
        f"{sum(SIZES.values())} checks passed. All {len(EXPECTED)} queue counts matched.",
        f"Combined ranking caught fewer failures in {len(losses)} comparisons.",
        "Human review is still required.",
        "",
        "| Queue | Slots/day | CPU | Combined | Difference |",
        "|---|---:|---:|---:|---:|",
        *losses,
    ])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=HERE / "reference")
    parser.add_argument("--review-cost", type=int, default=10)
    parser.add_argument("--other-miss", type=int, default=100)
    parser.add_argument("--payment-miss", type=int, default=2000)
    args = parser.parse_args()
    with TemporaryDirectory() as folder:
        run = subprocess.run([sys.executable, str(HERE / "run.py"),
                              "--root", str(args.root), "--output", folder])
        if run.returncode not in (0, 2):
            raise SystemExit(f"Replay failed with exit code {run.returncode}")
        report = json.loads((Path(folder) / "benchmark.json").read_text())
        summary = check(report, run.returncode)
        summary += "\n\n" + cost_summary(
            report["ops"], args.review_cost, args.other_miss, args.payment_miss
        )
        shadow = subprocess.run(
            ["node", str(HERE / "shadow.cjs"), str(Path(folder) / "benchmark.json")],
            check=True, stdout=subprocess.PIPE, text=True
        )
        summary += "\n\n" + shadow.stdout
        coverage = subprocess.run(
            ["node", str(HERE / "coverage.cjs"), str(Path(folder) / "benchmark.json")],
            check=True, stdout=subprocess.PIPE, text=True
        )
        summary += "\n\n" + coverage.stdout
    print(summary)
    if path := os.getenv("GITHUB_STEP_SUMMARY"):
        with open(path, "a", encoding="utf-8") as output:
            print(summary, file=output)


if __name__ == "__main__":
    main()
