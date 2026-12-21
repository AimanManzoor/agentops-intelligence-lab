const assert = require('node:assert/strict');
const {test} = require('node:test');
const {ksDistance,inputShift} = require('./drift');
require('./data');
test('distance handles ties, disjoint samples and invalid data', () => {
  assert.equal(ksDistance([1,2],[2,1,2,1]),0);
  assert.equal(ksDistance([5,6],[1,2]),1);
  assert.equal(ksDistance([0,1],[1,1]),0.5);
  assert.throws(()=>ksDistance([], [1]), RangeError);
  assert.throws(()=>ksDistance([NaN], [1]), RangeError);
});
test('small samples abstain and odd groups skip the middle run', () => {
  const rows = globalThis.AGENTOPS_DATA.slice(0,61);
  assert.equal(inputShift(rows.slice(0,59)),null);
  const expected = inputShift(rows);
  assert.equal(expected.n,30);
  rows[30] = {...rows[30], cpu_usage_pct:999};
  assert.deepEqual(inputShift(rows.reverse()),expected);
});
test('outcomes do not affect shift metrics', () => {
  const rows = globalThis.AGENTOPS_DATA.slice(0,100);
  assert.deepEqual(inputShift(rows), inputShift(rows.map(r=>({...r,target_failed:1,root_cause:null}))));
});
