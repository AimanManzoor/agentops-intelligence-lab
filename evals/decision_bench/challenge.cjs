// Expectations fixed from the pinned counts and policy, independent of advisor output.
// One slot saves 11 other misses and 7 payment misses. Ten saves 27 but adds 8.
const {simulate, advise} = require('./scenario.cjs');

// Name, slots, payment miss cost, tolerance, block days, expected action.
const checks = [
  ['Observed gain, uncertain tail', 1, 270, 3, 14, 'UNCERTAIN'],
  ['At the uncertainty limit', 1, 270, 4, 14, 'OFFLINE_TRIAL'],
  ['Shorter blocks change risk', 1, 270, 4, 1, 'UNCERTAIN'],
  ['Savings with excess misses', 10, 269, 7, 7, 'LIMIT_EXCEEDED'],
  ['Observed limit met', 10, 269, 8, 7, 'UNCERTAIN'],
  ['Below break-even', 10, 269, 28, 7, 'OFFLINE_TRIAL'],
  ['At break-even', 10, 270, 28, 7, 'COST_TIE'],
  ['Above break-even', 10, 271, 28, 7, 'HIGHER_COST'],
];

function challenge(report) {
  if (report.protocol!=='2.1' || report.decision!=='REVIEW' || report.modified.length)
    throw Error('Expected a protocol 2.1 reference replay');
  return checks.map(([name,k,payment,limit,days,expected])=>{
    const sample=review=>simulate(report.ops,k,{review,other:80,payment,tolerance:limit});
    const s=sample(10);
    const advice=advise(report,s,days,true);
    if (!advice) throw Error('Missing evidence for '+name);
    const difference=k===1 ? 11*80+7*payment : 27*80-8*payment;
    const upper=k===1 ? (days===14 ? 4 : 5) : 28;
    const actual=advice.action;
    // Changing equal per-review fees cannot change the relative cost.
    const expensive=sample(1000);
    const feeInvariant=expensive?.difference===difference &&
      advise(report,expensive,days,true)?.action===actual;
    const unreviewed=advise(report,s,days,false);
    const missing={...report,ops:report.ops.map(r=>
      r.k===k && r.scope==='shared' && r.group==='payment_etl' ? {...r,stability:null} : r)};
    const withheld=unreviewed?.action===null && advise(missing,s,days,true)===null;
    const pass=actual===expected && s.difference===difference &&
      s.extraPaymentMisses===(k===1 ? -7 : 8) && advice.evidence.range[1]===upper &&
      feeInvariant && withheld;
    return {name,k,payment,limit,days,expected,actual,difference:s.difference,
      upper:advice.evidence.range[1],feeInvariant,withheld,pass};
  });
}

if (require.main===module) {
  const rows=challenge(JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')));
  const passed=rows.filter(r=>r.pass).length;
  console.log('### Cross-budget challenge');
  console.log(passed+'/'+rows.length+' policy cases passed across one and ten daily slots.');
  for(const row of rows.filter(r=>!r.pass)) console.log(JSON.stringify(row));
  if(passed!==rows.length) process.exitCode=1;
}
module.exports={challenge};
