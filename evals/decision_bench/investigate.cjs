// Explore the recorded panel at higher budgets. Only score after routing.
function investigate(inputs, current, router) {
  const outcomes = [];
  for (let budget=current.budget; budget<=current.rows.length; budget++) {
    outcomes.push(router(inputs,budget).results);
  }
  const findings=[];
  current.rows.forEach((row,i)=>{
    const first=outcomes[0][i];
    if (first.name!==row.name || first.action!==row.action || first.reason!==row.reason)
      throw Error('Replay no longer matches the selected run.');
    if (row.action===row.expected) return;
    const mismatch=row.action!==null;
    const offset=outcomes.findIndex(rows=>rows[i].reason!=='No third opinion left');
    const test=offset<0 ? first : outcomes[offset][i];
    const budget=offset<0 ? null : current.budget+offset;
    let next;
    if (mismatch || (test.action!==null && test.action!==row.expected))
      next='Escalate the policy mismatch. Compare the votes with the expected action.';
    else if (test.action===row.expected)
      next='Review the extra capacity cost before changing the budget.';
    else if (test.reason==='Trial needs review')
      next='Keep human review. Inspect the proposed trial and payment risk.';
    else if (test.reason==='No majority')
      next='Ask an analyst to reconcile the conflicting votes.';
    else if (test.reason==='No third opinion left')
      next='Check panel availability and case order.';
    else next='Verify the response format and evidence before another run.';
    findings.push({name:row.name, observed:row.action ?? row.reason, expected:row.expected,
      budget, replay:test.action ?? test.reason, next,
      resolved:!mismatch && test.action===row.expected,
      mismatch:mismatch || (test.action!==null && test.action!==row.expected)});
  });
  return findings;
}
module.exports={investigate};
