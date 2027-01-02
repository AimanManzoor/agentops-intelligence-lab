// Controlled policy mutations. Never modify the real advisor or its labels.
const {simulate, advise} = require('./scenario.cjs');
const {cases} = require('./shadow.cjs');

// Separate regression fixtures, never appended to the shadow benchmark.
// Expected actions follow the documented decision order, not probe output.
const regressions = [
  ['Limit before tie', 1550, 3, 7, 'LIMIT_EXCEEDED'],
  ['Tie before uncertainty', 1550, 4, 7, 'COST_TIE'],
  ['One-day risk window', 100, 20, 1, 'UNCERTAIN'],
];

const faults = [
  ['Reject a payment loss exactly at the limit', f => ({...f, strictLoss:true})],
  ['Ignore uncertainty', f => ({...f, upper:-Infinity})],
  ['Reject an interval exactly at the limit', f => ({...f, strictUpper:true})],
  ['Treat a tie as savings', f => ({...f, difference:f.difference || 1})],
  ['Check a cost tie before the payment limit', f => ({...f, tieFirst:true})],
  ['Check uncertainty before comparing costs', f => ({...f, uncertaintyFirst:true})],
  ['Always use the seven-day interval', f => ({...f, upper:f.sevenDay})],
];

function decide(f) {
  if (f.tieFirst && f.difference===0) return 'COST_TIE';
  if (f.strictLoss ? f.extra>=f.limit : f.extra>f.limit) return 'LIMIT_EXCEEDED';
  const uncertain=f.strictUpper ? f.upper>=f.limit : f.upper>f.limit;
  if (f.uncertaintyFirst && uncertain) return 'UNCERTAIN';
  if (f.difference<0) return 'HIGHER_COST';
  if (f.difference===0) return 'COST_TIE';
  return uncertain ? 'UNCERTAIN' : 'OFFLINE_TRIAL';
}

function coverage(report) {
  function probe(payment,limit,days) {
    const s=simulate(report.ops,5,{review:10,other:100,payment,tolerance:limit});
    const reference=advise(report,s,days,true);
    const seven=advise(report,s,7,true);
    if (!reference || !seven) throw Error('No eligible reference decision');
    const facts={payment,limit,days,extra:s.extraPaymentMisses,difference:s.difference,
      upper:reference.evidence.range[1],sevenDay:seven.evidence.range[1]};
    if (decide(facts)!==reference.action) throw Error('Coverage policy drift');
    return {...facts,reference:reference.action};
  }
  const labeled=cases.map(([name,payment,limit,expected])=>{
    const sample=probe(payment,limit,7);
    if (sample.reference!==expected) throw Error('Reference label drift');
    return {...sample,name};
  });
  const checks=regressions.map(([name,payment,limit,days,expected])=>{
    const sample=probe(payment,limit,days);
    if (sample.reference!==expected) throw Error('Regression failed: '+name);
    return {...sample,name};
  });
  const grid=[];
  for (const days of [7,1,14])
    for (const payment of [100,1549,1550,1551,2000])
      for (const limit of [3,4,19,20,21,22])
        grid.push(probe(payment,limit,days));
  return faults.map(([name,mutate])=>{
    const differs=f=>decide(mutate(f))!==f.reference;
    const caught=labeled.filter(differs).map(f=>f.name);
    const example=caught.length ? null : grid.find(differs);
    const additional=checks.filter(differs).map(f=>f.name);
    return {name,caught,additional,example:example ? {...example,changed:decide(mutate(example))} : null};
  });
}

if (require.main===module) {
  const report=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
  const results=coverage(report);
  const missed=results.filter(r=>!r.caught.length);
  console.log('### Advisor policy coverage');
  console.log('Labeled cases detected '+(results.length-missed.length)+'/'+results.length+' simulated policy faults.');
  const remaining=missed.filter(r=>!r.additional.length);
  console.log('With three targeted regression checks: '+(results.length-remaining.length)+'/'+results.length+'.');
  for(const r of missed) console.log('- '+r.name+' · '+(r.additional.join(', ') || 'Undetected'));
  if (remaining.length) process.exitCode=1;
}
module.exports={coverage};
