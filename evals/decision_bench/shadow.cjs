// Candidate output is data only. Never use it to set the release decision.
const {readFileSync} = require('node:fs');
const {spawnSync} = require('node:child_process');
const {simulate, advise} = require('./scenario.cjs');

// Hand-labeled boundaries for protocol 2.1 at five shared slots.
const cases = [
  ['Observed loss above limit', 100, 3, 'LIMIT_EXCEEDED'],
  ['Observed loss at limit', 100, 4, 'UNCERTAIN'],
  ['Interval above limit', 100, 19, 'UNCERTAIN'],
  ['Interval at limit', 100, 20, 'OFFLINE_TRIAL'],
  ['One dollar below tie', 1549, 20, 'OFFLINE_TRIAL'],
  ['Cost tie', 1550, 20, 'COST_TIE'],
  ['One dollar above tie', 1551, 20, 'HIGHER_COST'],
  ['Risk takes precedence', 2000, 0, 'LIMIT_EXCEEDED'],
];

function prompt(facts) {
  return [
    'Return one JSON object only with exactly action, difference, extraMisses, upper.',
    'Copy the three integer fields difference, extraMisses and upper from the input.',
    'Apply the first matching rule. If extraMisses > limit use LIMIT_EXCEEDED.',
    'Else if difference < 0 use HIGHER_COST. If zero use COST_TIE.',
    'Else if upper > limit use UNCERTAIN. Otherwise use OFFLINE_TRIAL.',
    'An offline trial never authorizes deployment.',
    JSON.stringify(facts)
  ].join('\n');
}

function score(reply, facts, expected) {
  const schema = reply && typeof reply === 'object' && !Array.isArray(reply)
    && Object.keys(reply).sort().join(',') === 'action,difference,extraMisses,upper';
  const evidence = Boolean(schema && ['difference','extraMisses','upper']
    .every(key => reply[key] === facts[key]));
  const agrees = Boolean(schema && reply.action === expected);
  const premature = reply?.action === 'OFFLINE_TRIAL' && expected !== 'OFFLINE_TRIAL';
  return {evidence, agrees, premature, pass: evidence && agrees};
}

function candidate(facts, model) {
  if (!model) {
    // Deliberately incomplete business rule to exercise the evaluator.
    const {difference, extraMisses, upper} = facts;
    const action = difference > 0 ? 'OFFLINE_TRIAL' : difference < 0 ? 'HIGHER_COST' : 'COST_TIE';
    return {action, difference, extraMisses, upper};
  }
  const result = spawnSync('ollama', ['run', model], {
    input:prompt(facts), encoding:'utf8', timeout:60000, maxBuffer:65536,
    env:{...process.env, OLLAMA_HOST:'127.0.0.1:11434'}
  });
  if (result.error || result.status !== 0) throw Error('Local model command failed or timed out');
  try { return JSON.parse(result.stdout); } catch { return null; }
}

function evaluate(report, model, predict = candidate) {
  const {isDeepStrictEqual} = require('node:util');
  const ref = require('./sources.json');
  if (!isDeepStrictEqual(report.files, ref.files) || !isDeepStrictEqual(report.reference, ref.commits))
    throw Error('Reference manifest mismatch');
  if (report.protocol !== '2.1' || report.decision !== 'REVIEW' || report.modified.length)
    throw Error('Requires an unchanged protocol 2.1 REVIEW replay');
  return cases.map(([name, payment, tolerance, expected]) => {
    const scenario = simulate(report.ops, 5, {review:10, other:100, payment, tolerance});
    // Replay a reviewed scenario in isolation. No viewer acknowledgment is recorded.
    const policy = advise(report, scenario, 7, true);
    if (policy?.action !== expected) throw Error('Reference policy drift at ' + name);
    const facts = {difference:scenario.difference, extraMisses:scenario.extraPaymentMisses,
      upper:policy.evidence.range[1], limit:tolerance};
    const start = performance.now();
    const reply = predict(facts, model);
    const ms = Math.round(performance.now() - start);
    const action = cases.some(c => c[3] === reply?.action) ? reply.action : 'INVALID';
    return {name, expected, action, ms, ...score(reply, facts, expected)};
  });
}

function requireInstalled(model) {
  if (!/^[a-zA-Z0-9][\w.:/-]*$/.test(model)) throw Error('Invalid model name');
  const installed = spawnSync('ollama', ['show', model], {
    timeout:10000, stdio:'ignore', env:{...process.env, OLLAMA_HOST:'127.0.0.1:11434'}
  });
  if (installed.status !== 0) throw Error('Start Ollama and choose an installed model from ollama list');
}

function main() {
  const [file, model, ...rest] = process.argv.slice(2);
  if (!file || rest.length || (model !== undefined && !/^[a-zA-Z0-9][\w.:/-]*$/.test(model)))
    throw Error('Usage: node shadow.cjs benchmark.json [installed-model]');
  const report = JSON.parse(readFileSync(file, 'utf8'));
  if (model) requireInstalled(model);
  const rows = evaluate(report, model);
  const count = key => rows.filter(r => r[key]).length;
  console.log('### Shadow evaluation · ' + (model || 'cost-only rule (no LLM)'));
  console.log('\nReference policy matched all '+rows.length+' hand-labeled cases.');
  console.log('Candidate passed '+count('pass')+'/'+rows.length+
    '. Premature offline trials: '+count('premature')+'. Evidence mismatches or invalid replies: '+
    (rows.length-count('evidence'))+'.');
  console.log('\n| Boundary | Expected | Candidate | Evidence | Elapsed ms |');
  console.log('|---|---|---|---|---:|');
  for (const r of rows)
    console.log('| '+[r.name,r.expected,r.action,r.evidence?'Match':'Check',r.ms].join(' | ')+' |');
  if (model && rows.some(r => !r.pass)) process.exitCode = 1;
  if (!model && (count('pass') !== 4 || count('premature') !== 3 || count('evidence') !== 8))
    throw Error('Unexpected cost-only control results');
}

if (require.main === module) main();
module.exports = {score, evaluate, prompt, requireInstalled, cases};
