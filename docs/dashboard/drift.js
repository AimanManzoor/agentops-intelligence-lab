// Two-sample Kolmogorov–Smirnov distance. Advance both samples through ties.
function ksDistance(left, right) {
  if (!left.length || !right.length || !left.every(Number.isFinite) || !right.every(Number.isFinite))
    throw new RangeError('Expected two nonempty numeric samples');
  const a = [...left].sort((x,y) => x-y);
  const b = [...right].sort((x,y) => x-y);
  let i = 0, j = 0, gap = 0;
  while (i < a.length || j < b.length) {
    const x = Math.min(a[i] ?? Infinity, b[j] ?? Infinity);
    while (a[i] <= x) i++;
    while (b[j] <= x) j++;
    gap = Math.max(gap, Math.abs(i / a.length - j / b.length));
  }
  return gap;
}

function inputShift(rows) {
  const sorted = [...rows].sort((a,b) => a.started_at.localeCompare(b.started_at));
  const n = Math.floor(sorted.length / 2);
  if (n < 30) return null;
  const earlier = sorted.slice(0,n), later = sorted.slice(-n);
  const fields = [['CPU (%)','cpu_usage_pct'], ['Memory (%)','memory_usage_pct'],
                  ['Workload','expected_workload'], ['Recent failure rate','recent_failure_rate']];
  const metrics = fields.map(([name,key]) => {
    const a = earlier.map(row => row[key]), b = later.map(row => row[key]);
    const avg = xs => xs.reduce((s,x) => s+x,0) / xs.length;
    return {name, earlier:avg(a), later:avg(b), gap:ksDistance(a,b)};
  });
  return {n, metrics:metrics.sort((a,b) => b.gap - a.gap)};
}

if (typeof module !== 'undefined') module.exports = {ksDistance, inputShift};
