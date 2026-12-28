// Who pays what? page. Reads the form, does the math in the browser, sends nothing.
(function () {
  'use strict';
  const { read: readAmount, split, excerpt } = globalThis.WhoPays;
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
    fields.forEach((f) => { $('wp-' + f).value = x[f]; tidy(f); });
    ['network', 'rule'].forEach((n) => { form.querySelector(`input[name="${n}"][value="${x[n]}"]`).checked = true; });
    render();
  }

  // One message under each field, shown only while its value can't be used.
  const problems = {
    grouping: 'Check the commas and spaces. Write it like 1,234.56 or 1234.56',
    decimals: 'Use no more than two decimal places',
    text: 'Use numbers only, like 1,234.56',
    high: 'The most this tool takes is $10,000,000',
  };
  const ranges = {
    billed: 'Enter a billed amount greater than $0', allowed: "Enter an allowed amount greater than $0. This tool doesn't cover claims where the plan allows nothing",
    ded: 'Enter $0 or more', copay: 'Enter $0 or more', coins: 'Enter a percentage from 0 to 100', limit: 'Enter $0 or more, or leave it blank',
  };
  const plain = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // Shows an amount the way it was read, so 1250 becomes 1,250.00.
  function tidy(f) {
    const { cents } = readAmount($('wp-' + f).value);
    if (f !== 'coins' && cents !== undefined && cents !== null) $('wp-' + f).value = plain(cents);
  }
  fields.forEach((f) => {
    const note = el('small', 'err');
    note.id = `wp-${f}-e`; note.hidden = true;
    $(`wp-${f}-h`).before(note);
  });

  function read() {
    const rule = pick('rule');
    const used = { billed: true, allowed: true, limit: true, copay: rule !== 'deductible', ded: rule !== 'copay', coins: rule !== 'copay' };
    const v = {};
    let bad = null;
    fields.forEach((f) => {
      const input = $('wp-' + f);
      input.closest('.wp-field').hidden = !used[f];
      const text = f === 'coins' ? input.value.replace('%', '') : input.value;
      const got = readAmount(text);
      let n = got.cents ?? null;
      const required = f === 'billed' || f === 'allowed';
      const wrong = used[f] && (!!got.problem || (required && !n) || (f === 'coins' && n > 10000));
      input.setAttribute('aria-invalid', wrong ? 'true' : 'false');
      $(`wp-${f}-e`).hidden = !wrong;
      if (wrong) $(`wp-${f}-e`).textContent = (f === 'coins' && got.problem !== 'decimals' ? '' : problems[got.problem]) || ranges[f];
      input.setAttribute('aria-describedby', wrong ? `wp-${f}-e wp-${f}-h` : `wp-${f}-h`);
      if (wrong && !bad) bad = input;
      if (n === null && f !== 'limit') n = 0;
      v[f] = n;
    });
    return { v, bad, rule, network: pick('network') };
  }

  function row(list, label, why, amount, cls, part) {
    const li = el('li', cls);
    if (part) li.dataset.part = part;
    const text = el('span', 'what', label);
    if (why) text.append(el('small', '', why));
    li.append(text, el('b', '', amount));
    list.append(li);
  }

  function render() {
    const { v, bad, rule, network } = read();
    const key = Object.keys(examples).find((k) => {
      const x = examples[k];
      return x.network === network && x.rule === rule && fields.every((f) => $('wp-' + f).closest('.wp-field').hidden || readAmount(x[f]).cents === readAmount($('wp-' + f).value).cents);
    });
    document.querySelectorAll('[data-example]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.example === key)));
    $('wp-result').hidden = !!bad;
    $('wp-error').hidden = !bad;
    $('wp-835').hidden = !!bad;
    if (bad) {
      $('wp-error').textContent = `Check "${form.querySelector(`label[for="${bad.id}"]`).textContent}" to see the result.`;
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
    $('wp-above-label').textContent = out ? 'Possible balance bill' : 'Provider writes off';
    $('wp-above-note').textContent = out ? 'The part above the allowed amount' : 'Nobody pays this. The contract rules it out';
    $('wp-member-label').textContent = out ? 'Member cost sharing' : 'Member owes';
    $('wp-result').classList.toggle('out', out);
    $('wp-could').hidden = !(out && above);
    $('wp-could-share').textContent = usd(r.member);
    $('wp-could-balance').textContent = usd(above);
    $('wp-could-total').textContent = usd(r.member + above);

    // The allowed amount on its own, so a large write-off doesn't hide the split.
    const planPct = Math.round(r.plan / r.base * 1000) / 10;
    $('wp-split').hidden = !above;
    $('wp-split-total').textContent = usd(r.base);
    [['plan', r.plan, planPct, 'Plan'], ['member', r.member, 100 - planPct, 'Member']].forEach(([k, c, p, name]) => {
      $('wp-split-' + k).style.flexGrow = c;
      $('wp-split-' + k).hidden = !c;
      $(`wp-split-${k}-t`).textContent = `${name} ${usd(c)} (${p.toFixed(1)}%)`;
    });
    [['plan', r.plan, 'Plan'], ['member', r.member, 'Member'], ['above', above, out ? 'Balance bill' : 'Write-off']].forEach(([k, c, name]) => {
      const s = $('wp-bar-' + k);
      s.style.flexGrow = c;
      s.hidden = !c;
      s.textContent = c / r.billed >= (name.length > 9 ? .35 : .22) ? name : '';
    });

    const steps = $('wp-steps');
    steps.replaceChildren();
    row(steps, 'Provider bills', '', usd(r.billed), '', 'billed');
    row(steps, out ? 'Take off the part above the allowed amount' : 'Take off the write-off', r.allowedCapped ? 'The allowed amount is higher than the bill, so this uses the bill' : `${usd(r.billed)} billed, ${usd(r.base)} allowed`, minus(above), 'above', 'above');
    row(steps, 'Allowed amount', 'The plan and the member split this part', usd(r.base), 'sum');
    let shown = 0;
    if (rule !== 'copay') {
      const d = Math.min(v.ded, r.base); shown += d;
      row(steps, 'Member pays the deductible', v.ded ? `${usd(v.ded)} left this year` : 'Already met this year', minus(d), 'mem', 'deductible');
    }
    if (rule !== 'deductible') {
      const c = Math.min(v.copay, r.base - shown); shown += c;
      row(steps, 'Member pays the copay', 'A flat amount', minus(c), 'mem', 'copay');
    }
    if (rule !== 'copay') row(steps, 'Member pays coinsurance', `${pct}% of the ${usd(r.coinsuranceBase)} still left`, minus(r.before - shown), 'mem', 'coinsurance');
    if (r.limitCut) {
      const kept = ['deductible', 'copay', 'coinsurance'].filter((k) => r.share[k]).map((k) => `${usd(r.share[k])} ${k}`);
      row(steps, 'Yearly limit reached', kept.length
        ? `The member had ${usd(v.limit)} to go, which covers ${kept.join(', then ')}. The plan picks up the rest. The 835 shows these reduced amounts`
        : 'The member had already reached it, so the plan pays the full allowed amount', '+' + usd(r.limitCut), 'plan');
    }
    row(steps, 'Plan pays', '', usd(r.plan), 'sum plan', 'plan');

    const codes = $('wp-codes');
    codes.replaceChildren();
    const line = (what, code, c, part) => { if (!c && part !== 'plan') return; const tr = el('tr'); tr.dataset.part = part; tr.append(el('td', '', what), el('td', 'code', code), el('td', 'num', usd(c))); codes.append(tr); };
    line('Above the allowed amount', out ? '45, group varies' : 'CO 45', above, 'above');
    if (rule !== 'copay') line('Deductible', 'PR 1', r.share.deductible, 'deductible');
    if (rule !== 'copay') line('Coinsurance', 'PR 2', r.share.coinsurance, 'coinsurance');
    if (rule !== 'deductible') line('Copay', 'PR 3', r.share.copay, 'copay');
    line('Plan payment', 'Paid amount', r.plan, 'plan');
    $('wp-codes-total').textContent = usd(above + r.member + r.plan);
    $('wp-example').hidden = out;
    $('wp-example-out').hidden = !out;
    if (!out) showExcerpt(r);
  }

  function showExcerpt(r) {
    const owed = [['deductible', 'deductible'], ['copay', 'copay'], ['coinsurance', 'coinsurance']].filter(([k]) => r.share[k]).map(([k, name]) => `${usd(r.share[k])} ${name}`);
    const about = {
      billed: ['CLP03', `the billed amount, ${usd(r.billed)}.`],
      plan: ['CLP04', `what the plan paid, ${usd(r.plan)}.`],
      member: ['CLP05', `what the member is responsible for, ${usd(r.member)}. It already includes the ${owed.join(' and the ')}, so don't add ${owed.length > 1 ? 'them' : 'it'} again.`],
      above: ['CAS with CO 45', `the write-off, ${usd(r.writeOff)}.`],
      deductible: ['CAS with PR 1', `the deductible, ${usd(r.share.deductible)}.`],
      coinsurance: ['CAS with PR 2', `the coinsurance, ${usd(r.share.coinsurance)}${r.limitCut ? ', after the yearly limit' : ''}.`],
      copay: ['CAS with PR 3', `the copay, ${usd(r.share.copay)}${r.limitCut ? ', after the yearly limit' : ''}.`],
    };
    const select = (part) => {
      const lit = part === 'member' ? ['deductible', 'copay', 'coinsurance'] : [part];
      document.querySelectorAll('#wp-steps [data-part], #wp-codes [data-part]').forEach((x) => x.classList.toggle('lit', lit.includes(x.dataset.part)));
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.part === part)));
      $('wp-x12-note').replaceChildren(...(part ? [el('b', '', about[part][0] + ': '), about[part][1]] : ['Select an amount to see what it means and highlight it in the table and the steps.']));
    };
    const box = $('wp-x12');
    box.replaceChildren(...excerpt(r).map((seg) => {
      const line = el('div');
      seg.forEach((e, i) => {
        if (i) line.append('*');
        if (typeof e === 'string') { line.append(e); return; }
        const b = el('button', '', e.text);
        b.type = 'button'; b.dataset.part = e.part;
        b.setAttribute('aria-label', `${e.text}, ${about[e.part][0]}`);
        b.addEventListener('click', () => select(b.getAttribute('aria-pressed') === 'true' ? '' : e.part));
        line.append(b);
      });
      line.append('~');
      return line;
    }));
    select('');
  }

  document.querySelectorAll('[data-example]').forEach((b) => b.addEventListener('click', () => {
    load(b.dataset.example);
    if (b.closest('.wp-compare')) $('wp-result').scrollIntoView({ block: 'center' });
  }));
  form.addEventListener('input', render);
  form.addEventListener('change', (e) => { if (e.target.id.startsWith('wp-')) tidy(e.target.id.slice(3)); });
  form.addEventListener('submit', (e) => e.preventDefault());
  $('wp-controls').disabled = false;
  load('mri');
})();
