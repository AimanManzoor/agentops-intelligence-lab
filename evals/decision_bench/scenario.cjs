// Embedded in the offline report. Use the full shared queue even when filtered.
function simulate(rows, k, assumptions) {
  const {review, other, payment, tolerance} = assumptions;
  if (![review, other, payment, tolerance].every(
    n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000
  )) return null;
  const batch = rows.filter(r => r.k === k && r.scope !== 'dedicated');
  const totals = batch.filter(r => r.scope === 'total');
  const groups = batch.filter(r => r.scope === 'shared');
  const payments = groups.filter(r => r.group === 'payment_etl');
  if (totals.length !== 1 || payments.length !== 1 ||
      new Set(groups.map(r => r.group)).size !== groups.length) return null;
  const [all] = totals, [pay] = payments;
  if (batch.some(r => !r.ok) || all.reviews !== all.slots ||
      ['failures','cpu','combined'].some(field =>
        all[field] !== groups.reduce((sum,r) => sum + r[field], 0))) return null;

  function cost(key) {
    const missedPayments = pay.failures - pay[key];
    const missedOthers = all.failures - all[key] - missedPayments;
    return all.reviews * review + missedPayments * payment + missedOthers * other;
  }
  const cpu = cost('cpu'), combined = cost('combined');
  const extraPaymentMisses = pay.cpu - pay.combined;
  return {assumptions, slots:k, reviews:all.reviews, cpu, combined,
    difference:cpu-combined, extraPaymentMisses,
    withinTolerance:extraPaymentMisses <= tolerance};
}
if (typeof module !== 'undefined') module.exports = {simulate};
