// Who pays what? The math only, in whole cents, so it can be tested without a page.
(function (root) {
  'use strict';
  // "$1,850.00" -> 185000. Blank -> null. Anything that is not an amount of 0 or more -> NaN.
  function cents(text) {
    const t = String(text).replace(/[$,\s]/g, '');
    if (t === '') return null;
    return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(t) && Number(t) <= 10000000 ? Math.round(Number(t) * 100) : NaN;
  }

  // Money in cents. rule: 'copay' | 'deductible' | 'both'. limitLeft: null = no yearly limit entered.
  function split({ billed, allowed, network = 'in', rule, deductibleLeft = 0, copay = 0, coinsurance = 0, limitLeft = null }) {
    const base = Math.min(billed, allowed);
    const above = billed - base;
    let left = base;
    const take = (amount) => { const x = Math.min(left, amount); left -= x; return x; };
    const share = { deductible: 0, copay: 0, coinsurance: 0 };
    if (rule !== 'copay') share.deductible = take(deductibleLeft);
    if (rule !== 'deductible') share.copay = take(copay);
    const coinsuranceBase = left;
    if (rule !== 'copay') share.coinsurance = take(Math.round(left * coinsurance / 100));
    const before = share.deductible + share.copay + share.coinsurance;

    // The yearly limit takes off the last cost added first.
    let over = limitLeft === null ? 0 : Math.max(0, before - limitLeft);
    const limitCut = over;
    for (const k of ['coinsurance', 'copay', 'deductible']) { const x = Math.min(share[k], over); share[k] -= x; over -= x; }

    const member = before - limitCut;
    return {
      billed, base, share, member, coinsuranceBase, limitCut, before,
      plan: base - member,
      writeOff: network === 'in' ? above : 0,
      balance: network === 'in' ? 0 : above,
      allowedCapped: allowed > billed,
    };
  }
  root.WhoPays = { cents, split };
})(globalThis);
