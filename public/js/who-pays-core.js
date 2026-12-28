// Who pays what? The math only, in whole cents, so it can be tested without a page.
(function (root) {
  'use strict';
  const MAX = 1000000000; // $10,000,000.00
  // Reads a typed amount. Commas must sit in groups of three: "12,50" could mean 12.50 or 1,250, so it is never guessed.
  // Gives { cents } (null when blank) or { problem: 'grouping' | 'decimals' | 'negative' | 'high' | 'text' }.
  function read(text) {
    const t = String(text).trim().replace(/^\$\s*/, '');
    if (t === '') return { cents: null };
    if (/^((\d{1,3}(,\d{3})+|\d+)(\.\d{0,2})?|\.\d{1,2})$/.test(t)) {
      const c = Math.round(Number(t.replace(/,/g, '')) * 100);
      return c > MAX ? { problem: 'high' } : { cents: c };
    }
    if (/^[-−(]\s*\$?\s*[\d.]/.test(t)) return { problem: 'negative' };
    if (/^(\d{1,3}(,\d{3})+|\d*)\.\d{3,}$/.test(t)) return { problem: 'decimals' };
    return { problem: /^[\d.,\s]*\d[\d.,\s]*$/.test(t) && /[,\s]/.test(t) ? 'grouping' : 'text' };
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
  // Claim-level 835 excerpt for an in-network result. Each segment is a list of elements; `part` marks a dollar amount.
  const amount = (c) => (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
  function excerpt(r) {
    const money = (c, part) => ({ text: amount(c), part });
    const segs = [['CLP', 'CLAIM001', '1', money(r.billed, 'billed'), money(r.plan, 'plan'), r.member ? money(r.member, 'member') : '', '12', 'ABC123']];
    if (r.writeOff) segs.push(['CAS', 'CO', '45', money(r.writeOff, 'above')]);
    const pr = [['1', 'deductible'], ['2', 'coinsurance'], ['3', 'copay']].filter(([, k]) => r.share[k]);
    if (pr.length) segs.push(['CAS', 'PR', ...pr.flatMap(([code, k], i) => [...(i ? [''] : []), code, money(r.share[k], k)])]);
    return segs;
  }
  root.WhoPays = { read, split, excerpt };
})(globalThis);
