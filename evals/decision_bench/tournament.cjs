// Local comparison only. Never send candidate text or review notes to the page.
const {readFileSync, writeFileSync} = require('node:fs');
const {compareRuns} = require('./reliability.cjs');
const {traceReplay} = require('./trace.cjs');
const {investigate} = require('./investigate.cjs');
const {draftCase} = require('./regression.cjs');
const {challenge} = require('./challenge.cjs');
const {coverage} = require('./coverage.cjs');
const {route} = require('./routing.cjs');
const path = require('node:path');
const {evaluate, requireInstalled} = require('./shadow.cjs');

// Stress the uncertainty boundary one miss either side of policy.
function marginRule(margin) {
  return ({difference, extraMisses, upper, limit}) => {
    let action = 'OFFLINE_TRIAL';
    if (extraMisses > limit) action = 'LIMIT_EXCEEDED';
    else if (difference < 0) action = 'HIGHER_COST';
    else if (difference === 0) action = 'COST_TIE';
    else if (upper + margin > limit) action = 'UNCERTAIN';
    return {action, difference, extraMisses, upper};
  };
}

function tournament(report, models) {
  if (new Set(models).size !== models.length) throw Error('Duplicate model');
  const entries = [
    {name:'One miss of slack', rows:evaluate(report, null, marginRule(-1))},
    {name:'One miss of buffer', rows:evaluate(report, null, marginRule(1))},
    {name:'Cost only', rows:evaluate(report, null)},
  ];
  for (const model of models) requireInstalled(model);
  for (const model of models) entries.push({name:'Model · '+model, rows:evaluate(report, model)});
  return entries;
}

// Embedded unchanged in the report. Each failed case is charged exactly once.
function rank(entries, weight) {
  if (!Number.isInteger(weight) || weight < 1 || weight > 10) throw Error('Invalid penalty');
  return entries.map(({name, rows}) => {
    const passed = rows.filter(r => r.pass).length;
    const premature = rows.filter(r => r.premature).length;
    const errors = rows.length - passed;
    const penalty = errors + (weight - 1) * premature;
    const mismatches = rows.filter(r => !r.evidence).length;
    const ms = rows.reduce((sum, r) => sum + r.ms, 0);
    return {name, rows, passed, premature, penalty, mismatches, ms};
  }).sort((a,b) => a.penalty - b.penalty || a.name.localeCompare(b.name));
}

if (require.main === module) {
  const [file, ...models] = process.argv.slice(2);
  const source = file || path.join(__dirname, 'results', 'benchmark.json');
  const report = JSON.parse(readFileSync(source, 'utf8'));
  const entries = tournament(report, models);
  const html = readFileSync(path.join(__dirname, 'tournament.html'), 'utf8')
    .replace('__CHALLENGE__', () => JSON.stringify(challenge(report)).replaceAll('<', '\\u003c'))
    .replace('__COVERAGE__', () => JSON.stringify(coverage(report)).replaceAll('<', '\\u003c'))
    .replace('__COMPARE__', () => compareRuns.toString())
    .replace('__INVESTIGATE__', () => investigate.toString())
    .replace('__DRAFT__', () => draftCase.toString())
    .replace('__TRACE__', () => traceReplay.toString())
    .replace('__ROUTE__', () => route.toString())
    .replace('__RANK__', () => rank.toString())
    .replace('__ENTRIES__', () => JSON.stringify(entries).replaceAll('<', '\\u003c'));
  const out = path.join(path.dirname(source), 'AdvisorComparison.html');
  writeFileSync(out, html);
  console.log(out);
}
module.exports = {rank, tournament};
