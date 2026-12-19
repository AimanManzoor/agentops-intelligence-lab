// Retrospective batches. Rank only on pre-run fields, then score outcomes.
function compareCapacity(rows, limit) {
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError('Invalid daily limit');
  const days = new Map();
  for (const row of rows) {
    const date = row.started_at.slice(0, 10);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(row);
  }
  function select(field) {
    const selected = new Set();
    for (const batch of days.values()) {
      const ranked = [...batch].sort((a, b) => b[field] - a[field] || a.run_id - b.run_id);
      for (const row of ranked.slice(0, limit)) selected.add(row.run_id);
    }
    return selected;
  }
  const cpu = select('cpu_usage_pct');
  const workload = select('expected_workload');
  let total = 0, both = 0, cpuOnly = 0, workloadOnly = 0;
  for (const row of rows) {
    if (!row.target_failed) continue;
    total++;
    const a = cpu.has(row.run_id), b = workload.has(row.run_id);
    if (a && b) both++;
    else if (a) cpuOnly++;
    else if (b) workloadOnly++;
  }
  return {reviews: cpu.size, total, both, cpuOnly, workloadOnly,
          neither: total - both - cpuOnly - workloadOnly};
}

if (typeof module !== 'undefined') module.exports = {compareCapacity};
