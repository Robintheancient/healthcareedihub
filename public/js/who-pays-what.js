// Who pays what? page. Reads the form, does the math in the browser, sends nothing.
(function () {
  'use strict';
  const { cents, split } = globalThis.WhoPays;
  const $ = (id) => document.getElementById(id);
  const form = $('wp-form');
  if (!form) return;
  const usd = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const minus = (c) => (c ? '−' + usd(c) : usd(0));
  const pick = (name) => form.querySelector(`input[name="${name}"]:checked`).value;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  const examples = {
    visit: { billed: '165.00', allowed: '98.50', network: 'in', rule: 'copay', copay: '30', ded: '500', coins: '20', limit: '3000' },
    mri: { billed: '1850.00', allowed: '612.40', network: 'in', rule: 'deductible', copay: '0', ded: '500', coins: '20', limit: '3000' },
    met: { billed: '1850.00', allowed: '612.40', network: 'in', rule: 'deductible', copay: '0', ded: '0', coins: '20', limit: '2500' },
    limit: { billed: '1850.00', allowed: '612.40', network: 'in', rule: 'deductible', copay: '0', ded: '0', coins: '20', limit: '50' },
    out: { billed: '900.00', allowed: '400.00', network: 'out', rule: 'deductible', copay: '0', ded: '0', coins: '40', limit: '' },
  };
  const fields = ['billed', 'allowed', 'ded', 'copay', 'coins', 'limit'];

  function load(key) {
    const x = examples[key];
    fields.forEach((f) => { $('wp-' + f).value = x[f]; });
    ['network', 'rule'].forEach((n) => { form.querySelector(`input[name="${n}"][value="${x[n]}"]`).checked = true; });
    render();
  }

  function read() {
    const rule = pick('rule');
    const used = { billed: true, allowed: true, limit: true, copay: rule !== 'deductible', ded: rule !== 'copay', coins: rule !== 'copay' };
    const v = {};
    let bad = null;
    fields.forEach((f) => {
      const input = $('wp-' + f);
      input.closest('.wp-field').hidden = !used[f];
      const text = f === 'coins' ? input.value.replace('%', '') : input.value;
      let n = cents(text);
      const required = f === 'billed' || f === 'allowed';
      const wrong = used[f] && (Number.isNaN(n) || (required && !n) || (f === 'coins' && n > 10000));
      input.setAttribute('aria-invalid', wrong ? 'true' : 'false');
      if (wrong && !bad) bad = input;
      if (n === null && f !== 'limit') n = 0;
      v[f] = n;
    });
    return { v, bad, rule, network: pick('network') };
  }

  function row(list, label, why, amount, cls) {
    const li = el('li', cls);
    const text = el('span', 'what', label);
    if (why) text.append(el('small', '', why));
    li.append(text, el('b', '', amount));
    list.append(li);
  }

  function render() {
    const { v, bad, rule, network } = read();
    const key = Object.keys(examples).find((k) => {
      const x = examples[k];
      return x.network === network && x.rule === rule && fields.every((f) => $('wp-' + f).closest('.wp-field').hidden || cents(x[f]) === cents($('wp-' + f).value));
    });
    document.querySelectorAll('[data-example]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.example === key)));
    $('wp-result').hidden = !!bad;
    $('wp-error').hidden = !bad;
    if (bad) {
      $('wp-error').textContent = bad.id === 'wp-coins' ? 'Enter a coinsurance from 0 to 100.'
        : `Enter a dollar amount for "${form.querySelector(`label[for="${bad.id}"]`).textContent}", such as 150.00.`;
      return;
    }
    const pct = v.coins / 100;
    const r = split({ billed: v.billed, allowed: v.allowed, network, rule, deductibleLeft: v.ded, copay: v.copay, coinsurance: pct, limitLeft: v.limit });
    const out = network === 'out';
    const above = out ? r.balance : r.writeOff;

    $('wp-billed-total').textContent = usd(r.billed);
    $('wp-plan').textContent = usd(r.plan);
    $('wp-member').textContent = usd(r.member);
    $('wp-above').textContent = usd(above);
    $('wp-above-label').textContent = out ? 'Above the allowed amount' : 'Provider writes off';
    $('wp-above-note').textContent = out ? 'The provider may bill the member for this, unless a law bars it' : 'Nobody pays this. The contract rules it out';
    $('wp-result').classList.toggle('out', out);
    [['plan', r.plan, 'Plan'], ['member', r.member, 'Member'], ['above', above, out ? 'Above allowed' : 'Write-off']].forEach(([k, c, name]) => {
      const s = $('wp-bar-' + k);
      s.style.flexGrow = c;
      s.hidden = !c;
      s.textContent = c / r.billed >= (name.length > 9 ? .35 : .22) ? name : '';
    });

    const steps = $('wp-steps');
    steps.replaceChildren();
    row(steps, 'Provider bills', '', usd(r.billed));
    row(steps, out ? 'Take off the part above the allowed amount' : 'Take off the write-off', r.allowedCapped ? 'The allowed amount is higher than the bill, so this uses the bill' : `${usd(r.billed)} billed, ${usd(r.base)} allowed`, minus(above), 'above');
    row(steps, 'Allowed amount', 'The plan and the member split this part', usd(r.base), 'sum');
    let shown = 0;
    if (rule !== 'copay') {
      const d = Math.min(v.ded, r.base); shown += d;
      row(steps, 'Member pays the deductible', v.ded ? `${usd(v.ded)} left this year` : 'Already met this year', minus(d), 'mem');
    }
    if (rule !== 'deductible') {
      const c = Math.min(v.copay, r.base - shown); shown += c;
      row(steps, 'Member pays the copay', 'A flat amount', minus(c), 'mem');
    }
    if (rule !== 'copay') row(steps, 'Member pays coinsurance', `${pct}% of the ${usd(r.coinsuranceBase)} still left`, minus(r.before - shown), 'mem');
    if (r.limitCut) row(steps, 'Yearly limit reached', `The member had ${usd(v.limit)} to go, so the plan picks up the rest`, '+' + usd(r.limitCut), 'plan');
    row(steps, 'Plan pays', '', usd(r.plan), 'sum plan');

    const codes = $('wp-codes');
    codes.replaceChildren();
    const line = (what, code, c) => { const tr = el('tr'); tr.append(el('td', '', what), el('td', 'code', code), el('td', 'num', usd(c))); codes.append(tr); };
    line('Above the allowed amount', out ? '45, group varies' : 'CO 45', above);
    if (rule !== 'copay') line('Deductible', 'PR 1', r.share.deductible);
    if (rule !== 'copay') line('Coinsurance', 'PR 2', r.share.coinsurance);
    if (rule !== 'deductible') line('Copay', 'PR 3', r.share.copay);
    line('Plan payment', 'Paid amount', r.plan);
    $('wp-codes-total').textContent = usd(above + r.member + r.plan);
  }

  document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => load(b.dataset.example)));
  form.addEventListener('input', render);
  form.addEventListener('submit', (e) => e.preventDefault());
  $('wp-controls').disabled = false;
  load('mri');
})();
