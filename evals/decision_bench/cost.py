"""Illustrative shared-queue costs in whole USD over the replay horizon."""


def compare(rows, k, review, other, payment):
    if any(type(x) is not int or x < 0 for x in (review, other, payment)):
        raise ValueError("Use nonnegative whole-dollar costs")
    total, = [r for r in rows if r["k"] == k and r["scope"] == "total"]
    groups = [r for r in rows if r["k"] == k and r["scope"] == "shared"]
    pay, = [r for r in groups if r["group"] == "payment_etl"]
    if len({r["group"] for r in groups}) != len(groups):
        raise ValueError("Duplicate shared group")
    for field in ("failures", "cpu", "combined"):
        if total[field] != sum(r[field] for r in groups):
            raise ValueError(f"Shared {field} does not reconcile")
    if total["reviews"] != total["slots"] or total["reviews"] < 0:
        raise ValueError("Review volume differs from capacity")

    result = {}
    for policy in ("cpu", "combined"):
        if total[policy] > total["reviews"] or any(
            not 0 <= r[policy] <= r["failures"] for r in groups
        ):
            raise ValueError("Impossible catch count")
        missed = total["failures"] - total[policy]
        missed_pay = pay["failures"] - pay[policy]
        result[policy] = (
            total["reviews"] * review
            + (missed - missed_pay) * other
            + missed_pay * payment
        )
    return result


def summary(rows, review, other, payment):
    lines = [
        "### Shared queue · illustrative costs (USD)",
        "",
        f"Review {review:,} · other miss {other:,} · payment miss {payment:,}.",
        "Positive difference favors combined. Synthetic scenario only. REVIEW still applies.",
        "",
        "| Slots/day | CPU cost | Combined cost | CPU minus combined |",
        "|---:|---:|---:|---:|",
    ]
    for k in (1, 5, 10):
        costs = compare(rows, k, review, other, payment)
        a, b = costs["cpu"], costs["combined"]
        lines.append(f"| {k} | {a:,} | {b:,} | {a-b:+,} |")
    return "\n".join(lines)
