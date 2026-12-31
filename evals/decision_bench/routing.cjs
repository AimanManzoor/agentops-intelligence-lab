// Replay recorded responses. Keep the answer key out of the routing inputs.
function route(panel, budget, measure = decide => decide()) {
  if (panel.length !== 3 || new Set(panel.map(p => p.name)).size !== 3)
    throw Error('Choose three different advisors.');
  const [first, second, third] = panel.map(p => p.rows);
  if (!Number.isInteger(budget) || budget < 0 || budget > first.length)
    throw Error('Invalid third opinion budget.');
  if (!first.length || new Set(first.map(r => r.name)).size !== first.length ||
      panel.some(p => p.rows.length !== first.length ||
        p.rows.some((r,i) => r.name !== first[i].name)))
    throw Error('Case lists do not match.');
  const allowed = new Set(['LIMIT_EXCEEDED','HIGHER_COST','COST_TIE','UNCERTAIN','OFFLINE_TRIAL']);
  const valid = r => r.evidence === true && allowed.has(r.action);
  let used = 0;
  const results = first.map((a,i) => measure(() => {
    const b = second[i];
    const record = {name:a.name, third:false, action:null};
    const review = reason => ({...record, reason});
    if (!valid(a) || !valid(b)) return review('Check evidence or format');
    let vote = a.action;
    if (vote !== b.action) {
      if (used >= budget) return review('No third opinion left');
      used++;
      record.third = true;
      const c = third[i];
      if (!valid(c)) return review('Check third response');
      if (c.action !== vote && c.action !== b.action) return review('No majority');
      vote = c.action;
    }
    if (vote === 'OFFLINE_TRIAL') return review('Trial needs review');
    return {...record, action:vote, reason:record.third ? 'Majority' : 'Agreement'};
  }));
  return {results, used};
}

module.exports = {route};
