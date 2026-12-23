const dir = process.argv[2] + '/docs/dashboard/';
require(dir + 'data.js');
const {compareCapacity} = require(dir + 'capacity.js');
const rows = globalThis.AGENTOPS_DATA;
const groups = ['All', ...new Set(rows.map(r=>r.pipeline_name))];
const output = [];
for (const group of groups) {
  const batch = group === 'All' ? rows : rows.filter(r=>r.pipeline_name === group);
  const days = new Map();
  for (const r of batch) {
    const day=r.started_at.slice(0,10);
    days.set(day,(days.get(day)||0)+1);
  }
  for (const k of [1,5,10]) {
    const r=compareCapacity(batch,k);
    const cpu=r.both+r.cpuOnly;
    const slots=[...days.values()].reduce((s,n)=>s+Math.min(n,k),0);
    // Keep all competing runs. Only mask outcomes outside this pipeline.
    // The pinned ranker uses outcomes exclusively after selection.
    if (group !== 'All') {
      const masked = rows.map(row => row.pipeline_name === group ? row : {...row, target_failed:0});
      const pooled = compareCapacity(masked,k);
      output.push({group,k,scope:'shared',slots:null,reviews:null,failures:pooled.total,
        cpu:pooled.both+pooled.cpuOnly,combined:pooled.blend.hits,added:pooled.blend.gainedVsCpu,
        lost:pooled.blend.lostVsCpu, workload:pooled.both+pooled.workloadOnly});
    }
    output.push({group,k,scope:group==='All'?'total':'dedicated',slots, reviews:r.reviews, failures:r.total,cpu,
      combined:r.blend.hits, added:r.blend.gainedVsCpu, lost:r.blend.lostVsCpu,
      workload:r.both+r.workloadOnly});
  }
}
console.log(JSON.stringify(output));
