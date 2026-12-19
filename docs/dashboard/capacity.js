// Retrospective batches. Rank only on pre-run fields, then score outcomes.
function compareCapacity(rows, limit) {
  if (!Number.isInteger(limit) || limit < 0) throw new RangeError('Invalid daily limit');
  const days = new Map();
  for (const row of rows) {
    const date = row.started_at.slice(0, 10);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(row);
  }
  const cpu = new Set(), workload = new Set(), blended = new Set();
  for (const batch of days.values()) {
    const sum = new Map(batch.map(row => [row.run_id, 0]));
    function rank(field, selected) {
      const ranked = [...batch].sort((a, b) => b[field] - a[field] || a.run_id - b.run_id);
      let position = 0;
      ranked.forEach((row, i) => {
        // Equal feature values share a rank. IDs only break final selection ties.
        if (!i || row[field] !== ranked[i - 1][field]) position = i + 1;
        sum.set(row.run_id, sum.get(row.run_id) + position);
        if (i < limit) selected.add(row.run_id);
      });
    }
    rank('cpu_usage_pct', cpu);
    rank('expected_workload', workload);
    const order = [...sum.keys()].sort((a, b) => sum.get(a) - sum.get(b) || a - b);
    for (const id of order.slice(0, limit)) blended.add(id);
  }
  const blend = {hits: 0, gainedVsCpu: 0, lostVsCpu: 0, missedByBothFound: 0};
  let total = 0, both = 0, cpuOnly = 0, workloadOnly = 0;
  for (const row of rows) {
    if (!row.target_failed) continue;
    total++;
    const a = cpu.has(row.run_id), b = workload.has(row.run_id);
    if (blended.has(row.run_id)) {
      blend.hits++;
      if (!a) blend.gainedVsCpu++;
      if (!a && !b) blend.missedByBothFound++;
    } else if (a) {
      blend.lostVsCpu++;
    }
    if (a && b) both++;
    else if (a) cpuOnly++;
    else if (b) workloadOnly++;
  }
  return {blend, reviews: cpu.size, total, both, cpuOnly, workloadOnly,
          neither: total - both - cpuOnly - workloadOnly};
}

if (typeof module !== 'undefined') module.exports = {compareCapacity};
