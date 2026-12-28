// Test file maker, part 2: the page. Everything is made in the browser. Nothing is sent or stored.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), T = globalThis.TestFiles, C = globalThis.EdiCheck;
  if (!T || !C || !$('tf-form')) return;
  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const usd = (c) => '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',');
  const START = {
    clean: { members: 6, children: true, outcome: 'mix', mistake: '', tab: '834' },
    member: { members: 6, children: true, outcome: 'mix', mistake: 'member', tab: '837' },
    payment: { members: 6, children: true, outcome: 'mix', mistake: 'payment', tab: '835' },
    big: { members: 50, children: true, outcome: 'mix', mistake: '', tab: '834' },
  };
  let set = null, tab = '834', who = null, last = '';

  function settings() {
    const m = Math.round(Number($('tf-members').value)), n = Math.round(Number($('tf-set').value)), d = $('tf-start').value;
    const ok = { members: m >= 1 && m <= 50, set: n >= 1 && n <= 9999, start: /^20[2-4]\d-\d\d-\d\d$/.test(d) };
    Object.keys(ok).forEach((k) => $('tf-' + k).setAttribute('aria-invalid', String(!ok[k])));
    $('tf-error').hidden = ok.members && ok.set && ok.start;
    $('tf-error').textContent = !ok.members ? 'Enter 1 to 50 people.' : !ok.set ? 'Enter a set number from 1 to 9999.' : 'Enter a start date between 2020 and 2049.';
    return ok.members && ok.set && ok.start ? { members: m, set: n, start: d, children: $('tf-children').checked, outcome: document.querySelector('[name=tf-outcome]:checked').value, mistake: $('tf-mistake').value } : null;
  }

  function draw() {
    const segs = set.files[tab], ol = $('tf-lines');
    ol.textContent = '';
    segs.forEach((s) => {
      const li = node('li', (s.bad ? 'is-error ' : '') + (who !== null && s.who === who ? 'is-who' : '')), at = s.t.indexOf('*');
      li.append(node('b', '', s.t.slice(0, at)), s.t.slice(at) + '~');
      ol.appendChild(li);
    });
    document.querySelectorAll('[data-file]').forEach((b) => { const on = b.dataset.file === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $('tf-panel').setAttribute('aria-labelledby', 'tf-tab-' + tab);
    const found = C.check(T.text(segs)), box = $('tf-check');
    box.textContent = '';
    if (found.issues.length) { box.className = 'tf-check is-bad'; box.append(node('b', '', 'The EDI file checker finds: '), found.issues[0].title + '. ' + found.issues[0].detail); }
    else {
      const here = set.bad && set.bad.file === tab;
      box.className = 'tf-check' + (here ? ' is-warn' : '');
      box.append(node('b', '', here ? 'The EDI file checker does not catch this one. ' : 'Checked. '), 'Counts and control numbers' + (tab === '834' ? '' : ' match, and the amounts') + (tab === '834' ? ' match' : ' add up') + (here ? ', so your system has to find it.' : '.'));
    }
    document.querySelectorAll('#tf-key tbody tr').forEach((tr, i) => { tr.classList.toggle('is-who', i === who); tr.querySelector('button').setAttribute('aria-pressed', String(i === who)); });
    $('tf-one').textContent = 'Download the ' + tab;
    $('tf-saved').textContent = '';
    const target = who !== null ? ol.querySelector('.is-who') : ol.querySelector('.is-error');
    $('tf-scroll').scrollTop = target ? Math.max(0, target.offsetTop - 60) : 0;
    $('tf-scroll').scrollLeft = 0;
  }

  function drawKey() {
    const body = $('tf-key').tBodies[0];
    body.textContent = '';
    set.people.forEach((p) => {
      const tr = node('tr'), b = node('button', 'code-eg', `${p.first} ${p.last}`), cell = (label, v, cls) => { const td = node('td', cls || ''); td.dataset.label = label; td.append(v); tr.appendChild(td); return td; };
      b.type = 'button'; b.addEventListener('click', () => { who = who === p.i ? null : p.i; draw(); if (who !== null && innerWidth < 821) $('tf-tabs').scrollIntoView({ block: 'start' }); });
      cell('Person', b).append(node('small', '', p.child ? `Child of ${p.sub.first}` : 'Subscriber'));
      cell('Member ID', node('code', '', p.id)); cell('Claim ID', node('code', '', p.claim));
      cell('Billed', usd(p.billed), 'num'); cell('Member owes', usd(p.owes), 'num'); cell('Plan pays', usd(p.paid), 'num');
      const r = cell('Expected result', node('span', 'tf-tag ' + (p.denied ? 'no' : 'yes'), p.denied ? 'Denied' : 'Paid'));
      r.append(node('small', '', T.codes(p).map((c) => c[0]).join(', ')));
      if (set.bad && set.bad.who === p.i) r.append(node('span', 'tf-tag bad', 'Mistake in the ' + set.bad.file));
      body.appendChild(tr);
    });
  }

  function build() {
    const o = settings();
    if (!o) return;
    const sig = JSON.stringify(o);
    if (sig === last) return;
    last = sig; set = T.make(o); who = null;
    const n = set.people.length, pl = (c, w) => C.plural(c, w);
    $('tf-n-834').textContent = n === 1 ? '1 person enrolled' : n + ' people enrolled';
    $('tf-n-837').textContent = `${pl(n, 'claim')}, ${usd(set.billed)} billed`;
    $('tf-n-835').textContent = `${usd(set.paid)} paid, ${set.denied} denied`;
    document.querySelectorAll('[data-file]').forEach((b) => b.classList.toggle('has-bad', !!set.bad && set.bad.file === b.dataset.file));
    $('tf-bad').hidden = !set.bad;
    if (set.bad) {
      $('tf-bad-title').textContent = `Planted in the ${set.bad.file}, line ${set.bad.line}: ${set.bad.label.charAt(0).toLowerCase() + set.bad.label.slice(1)}`;
      $('tf-was').textContent = set.bad.was + '~'; $('tf-now').textContent = set.bad.now + '~';
      $('tf-expect').textContent = set.bad.expect;
    }
    drawKey(); draw();
  }
  const pressed = (k) => document.querySelectorAll('[data-start]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.start === k)));

  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
    const s = START[b.dataset.start];
    $('tf-members').value = s.members; $('tf-children').checked = s.children; $('tf-mistake').value = s.mistake;
    document.querySelector(`[name=tf-outcome][value=${s.outcome}]`).checked = true;
    if (!settings()) { $('tf-set').value = 1024; $('tf-start').value = '2027-01-01'; }
    tab = s.tab; last = ''; pressed(b.dataset.start); build();
  }));
  $('tf-form').addEventListener('submit', (e) => e.preventDefault());
  $('tf-form').addEventListener('input', (e) => { pressed(''); const m = T.MISTAKES[$('tf-mistake').value]; if (e.target.id === 'tf-mistake' && m) tab = m.file; build(); });
  $('tf-new').addEventListener('click', () => { $('tf-set').value = Math.floor(Math.random() * 9999) + 1; pressed(''); build(); });
  const tabs = [...document.querySelectorAll('[data-file]')];
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => { tab = b.dataset.file; draw(); });
    b.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const t = tabs[(i + d + 3) % 3]; t.focus(); t.click(); });
  });

  const say = (t) => { $('tf-saved').textContent = t; };
  async function save(name, data, type) {
    try {
      if (globalThis.tfSave) await globalThis.tfSave(name, data, type);
      else { const a = node('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
      say('Saved ' + name);
    } catch { say('The file was not saved.'); }
  }
  const stem = () => 'test-set-' + String(Math.round(Number($('tf-set').value))).padStart(4, '0');
  const now = () => T.text(set.files[tab], $('tf-oneline').checked);
  $('tf-one').addEventListener('click', () => save(`${stem()}-${tab}${set.bad && set.bad.file === tab ? '-with-mistake' : ''}.txt`, now(), 'text/plain'));
  $('tf-csv').addEventListener('click', () => save(stem() + '-answer-key.csv', T.key(set), 'text/csv'));
  $('tf-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(now()); say('Copied the ' + tab); } catch { say('Copy is blocked here. Use Download instead.'); } });
  build();
})();
