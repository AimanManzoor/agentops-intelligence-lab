// Keep the clock and export separate from the policy and reference labels.
function traceReplay(panel, budget, router) {
  const epoch = BigInt(Date.now()) * 1000000n;
  const start = performance.now();
  const now = () => epoch + BigInt(Math.round((performance.now() - start) * 1e6));
  const timings = [];
  const outcome = router(panel, budget, decide => {
    const begin = now();
    const decision = decide();
    timings.push([begin, now()]);
    return decision;
  });
  const end = now();
  const id = bytes => Array.from(crypto.getRandomValues(new Uint8Array(bytes)),
    b => b.toString(16).padStart(2,'0')).join('');
  const traceId = id(16);
  function span(name, begin, finish, fields) {
    const attributes = Object.entries(fields).map(([key, v]) => ({
      key: 'agentops.' + key,
      value: typeof v === 'boolean' ? {boolValue:v}
        : typeof v === 'number' ? {intValue:String(v)} : {stringValue:v}
    }));
    return {traceId, spanId:id(8), name, kind:1, startTimeUnixNano:String(begin),
      endTimeUnixNano:String(finish), attributes};
  }
  const deferred = outcome.results.filter(r => !r.action);
  const root = span('routing.replay', epoch, end, {
    budget, used:outcome.used, cases:outcome.results.length, deferred:deferred.length
  });
  const children = outcome.results.map((r,i) => {
    const [begin,finish] = timings[i];
    const pair = panel.slice(0,2).map(p=>p.rows[i]);
    const child = span('routing.case', begin, finish, {
      case_index:i+1, third_used:r.third, human_review:r.action===null,
      reason:r.reason, outcome:r.action ?? 'DEFER',
      disagreement:pair[0].action !== pair[1].action,
      evidence_valid:panel.slice(0,r.third?3:2).every(p=>p.rows[i].evidence===true)
    });
    return {...child, parentSpanId:root.spanId};
  });
  const payload = {resourceSpans:[{
    resource:{attributes:[{key:'service.name',value:{stringValue:'agentops-offline-replay'}}]},
    scopeSpans:[{scope:{name:'decision-bench.routing'}, spans:[root,...children]}]
  }]};
  return {outcome, payload, elapsedMs:Number(end-epoch)/1e6};
}
module.exports = {traceReplay};
