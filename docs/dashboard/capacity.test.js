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
    {reviews:2,total:2,both:1,cpuOnly:0,workloadOnly:1,neither:0});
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
    {reviews:1045,total:1886,both:142,cpuOnly:420,workloadOnly:391,neither:933});
});
