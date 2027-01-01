// Compare only after routing. Expected actions never enter the router.
function compareRuns(base, current) {
  const invalid = () => { throw Error('Incompatible baseline. Choose a matching routing snapshot.'); };
  const actions = ['LIMIT_EXCEEDED','HIGHER_COST','COST_TIE','UNCERTAIN'];
  const retained = ['Agreement','Majority'];
  const deferred = ['Check evidence or format','No third opinion left',
    'Check third response','No majority','Trial needs review'];
  if (!base || base.schema !== current.schema || !Array.isArray(base.rows) ||
      base.rows.length !== current.rows.length || !Number.isInteger(base.budget) ||
      base.budget < 0 || base.budget > base.rows.length ||
      !Array.isArray(base.panel) || base.panel.length !== 3 ||
      new Set(base.panel).size !== 3 ||
      base.panel.some(n=>typeof n !== 'string' || !n || n.length>256)) invalid();
  const changes = [];
  let before=0, after=0, regressions=0;
  current.rows.forEach((row,i)=>{
    const old=base.rows[i];
    if (!old || old.name!==row.name || old.expected!==row.expected ||
        (old.action===null ? !deferred.includes(old.reason)
          : !actions.includes(old.action) || !retained.includes(old.reason))) invalid();
    if (old.action===null) before++;
    if (row.action===null) after++;
    const wasWrong=old.action!==null && old.action!==old.expected;
    const wrong=row.action!==null && row.action!==row.expected;
    if (wrong && !wasWrong) regressions++;
    if (row.action===old.action && row.reason===old.reason) return;
    const label = wrong && !wasWrong ? 'New policy mismatch'
      : row.action===null && old.action!==null ? 'New review'
      : old.action===null && row.action!==null ? 'Review removed'
      : wasWrong && !wrong ? 'Corrected' : 'Route changed';
    changes.push({name:row.name, before:old.action ?? old.reason,
      after:row.action ?? row.reason, label, reason:row.reason, wrong});
  });
  return {changes, before, after, regressions,
    configurationChanged:base.budget!==current.budget ||
      base.panel.some((n,i)=>n!==current.panel[i])};
}
module.exports={compareRuns};
