// Export only controlled action codes and evidence flags, never model text.
function draftCase(inputs, budget, index) {
  const votes = inputs.map(p=>p.rows.map(r=>[r.action,r.evidence]));
  return {schema:'routing-case/v1',budget,index,votes,expected:null};
}

const fs = require('node:fs');
const path = require('node:path');
const {route} = require('./routing.cjs');
const actions = ['LIMIT_EXCEEDED','HIGHER_COST','COST_TIE','UNCERTAIN'];
const outcomes = [...actions,'REVIEW'];
const codes = new Set([...actions,'OFFLINE_TRIAL','INVALID']);

function replay(data) {
  const fail = () => { throw Error('Invalid routing case'); };
  if (data?.schema !== 'routing-case/v1' ||
      Object.keys(data).sort().join() !== 'budget,expected,index,schema,votes' ||
      !Array.isArray(data.votes) || data.votes.length !== 3 ||
      !Number.isInteger(data.index) || data.index<0 || data.index>=8 ||
      !(data.expected===null || outcomes.includes(data.expected))) fail();
  const panel=data.votes.map((votes,i)=>{
    if (!Array.isArray(votes) || votes.length!==8) fail();
    const rows=votes.map((v,j)=>{
      if (!Array.isArray(v) || v.length!==2 || !codes.has(v[0]) ||
          typeof v[1]!=='boolean') fail();
      return {name:String(j),action:v[0],evidence:v[1]};
    });
    return {name:String(i),rows};
  });
  const result=route(panel,data.budget).results[data.index];
  return {outcome:result.action ?? 'REVIEW',reason:result.reason};
}

function verify(data) {
  const actual=replay(data);
  if (data.expected===null) throw Error('Draft requires a human-selected expectation');
  if (actual.outcome!==data.expected)
    throw Error('Expected '+data.expected+', got '+actual.outcome+' ('+actual.reason+')');
  return actual;
}

function main(args) {
  const [file,flag,expected,slug]=args;
  if (![1,4].includes(args.length) || (args.length===4 &&
      (flag!=='--expect' || !outcomes.includes(expected) || !/^[a-z0-9-]{1,60}$/.test(slug))))
    throw Error('Usage: node regression.cjs FILE [--expect '+outcomes.join('|')+' case-name]');
  if (fs.statSync(file).size>16384) throw Error('Case file too large');
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  if (args.length===1) {
    console.log(data.expected===null?'Draft replay':'Verified case',
      data.expected===null?replay(data):verify(data));
    return;
  }
  if (data.expected!==null) throw Error('Only drafts can be promoted');
  replay(data);
  data.expected=expected;
  const dir=path.resolve(__dirname,'../../tests/routing_cases');
  fs.mkdirSync(dir,{recursive:true});
  const out=path.join(dir,slug+'.json');
  fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
  console.log('Review before committing',out);
  verify(data); // Keep a failing human-labeled case so the defect can be reproduced.
}

if (require.main===module) {
  try { main(process.argv.slice(2)); }
  catch(error) { console.error(error.message); process.exitCode=1; }
}
module.exports={draftCase,replay,verify};
