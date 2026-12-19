const assert = require('node:assert/strict');
const {test} = require('node:test');
const {compareCapacity} = require('./capacity');
require('./data');

const batch = [[2,1,90,50,1],[1,1,90,20,0],[3,2,80,10,1]].map(
  ([run_id, day, cpu_usage_pct, expected_workload, target_failed]) => ({
    run_id, started_at: '2026-01-0'+day, cpu_usage_pct, expected_workload, target_failed
  }));

test('daily reset, lower ID tie break and no input mutation', () => {
  const original = structuredClone(batch);
  assert.deepEqual(compareCapacity(batch,1),
    {blend:{hits:2,gainedVsCpu:1,lostVsCpu:0,missedByBothFound:0},reviews:2,total:2,both:1,cpuOnly:0,workloadOnly:1,neither:0});
  assert.deepEqual(batch,original);
});

test('zero, excess, empty and invalid capacity', () => {
  assert.equal(compareCapacity(batch,0).neither,2);
  assert.equal(compareCapacity(batch,24).reviews,3);
  assert.equal(compareCapacity([],5).total,0);
  for (const bad of [-1, 1.5, NaN]) assert.throws(() => compareCapacity(batch,bad), RangeError);
});

test('synthetic sample overlap at five slots', () => {
  assert.deepEqual(compareCapacity(globalThis.AGENTOPS_DATA,5),
    {blend:{hits:620,gainedVsCpu:266,lostVsCpu:208,missedByBothFound:71},reviews:1045,total:1886,both:142,cpuOnly:420,workloadOnly:391,neither:933});
});

test('combined ranking can select a run missed by both single rankings', () => {
  const rows = [[99,1],[80,80],[1,99],[2,2]].map(([cpu_usage_pct, expected_workload], i) => ({
    run_id:i+1, started_at:'2026-01-01', cpu_usage_pct, expected_workload, target_failed:Number(i===1)
  }));
  assert.equal(compareCapacity(rows,1).blend.missedByBothFound,1);
  const rescaled = rows.map(r => ({...r, expected_workload:r.expected_workload*10000}));
  assert.deepEqual(compareCapacity(rescaled.reverse(),1),compareCapacity(rows,1));
});

test('daily budgets reconcile gains, losses and the original overlap', () => {
  for (let k=0;k<=24;k++) {
    const {blend,both,cpuOnly,neither,reviews} = compareCapacity(globalThis.AGENTOPS_DATA,k);
    assert.equal(blend.hits, both+cpuOnly+blend.gainedVsCpu-blend.lostVsCpu);
    assert.ok(blend.hits <= reviews);
    assert.ok(blend.missedByBothFound <= Math.min(neither,blend.gainedVsCpu));
    if (k===24) assert.equal(blend.hits,1886);
  }
});

test('equal rank sums favor lower ID independently of outcomes or hidden probability', () => {
  const rows = [1,2].map(run_id => ({run_id, started_at:'2026-02-01', cpu_usage_pct:run_id,
    expected_workload:3-run_id, target_failed:run_id-1, failure_probability:run_id-1}));
  assert.equal(compareCapacity(rows,1).blend.hits,0);
  assert.equal(compareCapacity(rows.map(r=>({...r,target_failed:1-r.target_failed})),1).blend.hits,1);
});
