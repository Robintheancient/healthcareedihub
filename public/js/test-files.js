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
  let set = null, tab = '834', who = null, last = '', stale = false;
  const number = (id) => $(id).value.trim() === '' ? NaN : Number($(id).value);

  function settings() {
    const o = { members: number('tf-members'), set: number('tf-set'), start: $('tf-start').value, children: $('tf-children').checked, outcome: document.querySelector('[name=tf-outcome]:checked').value, mistake: $('tf-mistake').value };
    const wrong = T.problem(o);
    ['members', 'set', 'start', 'mistake'].forEach((k) => $('tf-' + k).setAttribute('aria-invalid', String(!!wrong && wrong.field === k)));
    $('tf-error').hidden = !wrong;
    $('tf-error-text').textContent = wrong ? wrong.text : '';
    $('tf-fix').hidden = !(wrong && wrong.fix);
    return wrong ? null : o;
  }
  // While a setting is wrong, the files on screen belong to the last good settings, so none of them can be saved or copied.
  function setStale(on) {
    stale = on;
    $('tf-stale').hidden = !on;
    $('tf-panel').classList.toggle('is-stale', on);
    ['tf-all', 'tf-one', 'tf-copy', 'tf-csv'].forEach((i) => { $(i).disabled = on; });
    if (on) { $('tf-saved').textContent = ''; $('tf-ready').hidden = true; }
  }
  function toFile() { $('tf-tabs').scrollIntoView({ block: 'start' }); $('tf-scroll').focus({ preventScroll: true }); }

  function draw() {
    const segs = set.files[tab], ol = $('tf-lines');
    ol.textContent = '';
    segs.forEach((s) => {
      const li = node('li', (s.bad ? 'is-error ' : '') + (who !== null && s.who === who ? 'is-who' : '')), at = s.t.indexOf('*');
      if (s.bad) {
        const els = s.t.split('*'), el = set.bad.el;
        li.append(node('b', '', els[0]), '*' + els.slice(1, el).map((x) => x + '*').join(''), node('mark', '', els[el]), els.slice(el + 1).map((x) => '*' + x).join('') + '~');
      } else li.append(node('b', '', s.t.slice(0, at)), s.t.slice(at) + '~');
      ol.appendChild(li);
    });
    document.querySelectorAll('[data-file]').forEach((b) => { const on = b.dataset.file === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $('tf-panel').setAttribute('aria-labelledby', 'tf-tab-' + tab);
    const found = C.check(T.text(segs)), box = $('tf-check');
    box.textContent = '';
    if (found.issues.length) { box.className = 'tf-check is-bad'; box.append(node('b', '', 'The EDI file checker finds: '), found.issues[0].title + '. ' + found.issues[0].detail.replace(/ on line (\d+)/g, ' in segment $1')); }
    else {
      const here = set.bad && set.bad.file === tab;
      box.className = 'tf-check' + (here ? ' is-warn' : '');
      box.append(node('b', '', here ? 'The EDI file checker does not catch this one. ' : 'Checked. '), 'Counts and control numbers' + (tab === '834' ? '' : ' match, and the amounts') + (tab === '834' ? ' match' : ' add up') + (here ? ', so your system has to find it.' : '.'));
    }
    document.querySelectorAll('#tf-key tbody tr').forEach((tr, i) => { tr.classList.toggle('is-who', i === who); tr.querySelector('button').setAttribute('aria-pressed', String(i === who)); });
    $('tf-one').textContent = 'Download the ' + T.NAME[tab];
    drawPerson();
    $('tf-saved').textContent = '';
    const target = who !== null ? ol.querySelector('.is-who') : ol.querySelector('.is-error');
    $('tf-scroll').scrollTop = target ? Math.max(0, target.offsetTop - 60) : 0;
    $('tf-scroll').scrollLeft = 0;
    const mark = who === null && ol.querySelector('mark');
    if (mark && mark.offsetLeft + mark.offsetWidth > $('tf-scroll').clientWidth) $('tf-scroll').scrollLeft = mark.offsetLeft - 80;
  }

  // One person, start to finish: how to find them in this file and how their claim adds up.
  const FIND = {
    834: (p) => p.child ? `Look for the INS segment that starts with N, then the name. The subscriber ID belongs to ${p.sub.first}.` : 'Look for the INS segment that starts with Y, then the subscriber ID.',
    837: (p) => p.child ? `The subscriber loop names ${p.sub.first}. The patient loop below it names ${p.first}, and then comes claim ${p.claim}.` : `The subscriber is the patient here, so claim ${p.claim} sits right in the subscriber loop.`,
    835: (p) => `Match on claim ID ${p.claim} in CLP01` + (p.child ? `, not on the subscriber ID. ${p.sub.first} has the same one.` : '.'),
  };
  function drawPerson() {
    $('tf-person').hidden = who === null;
    if (who === null) return;
    const p = set.people[who];
    $('tf-person-name').textContent = `${p.first} ${p.last}, claim ${p.claim}`;
    $('tf-person-sum').textContent = `${usd(p.billed)} billed − ${usd(p.off)} adjustments − ${usd(p.owes)} member share = ${usd(p.paid)} plan payment`;
    $('tf-person-find').textContent = FIND[tab](p);
  }

  function drawKey() {
    const body = $('tf-key').tBodies[0];
    body.textContent = '';
    set.people.forEach((p) => {
      const tr = node('tr'), b = node('button', 'code-eg', `${p.first} ${p.last}`), cell = (label, v, cls) => { const td = node('td', cls || ''); td.dataset.label = label; td.append(v); tr.appendChild(td); return td; };
      b.type = 'button'; b.addEventListener('click', () => { who = who === p.i ? null : p.i; draw(); if (who !== null) toFile(); });
      cell('Person', b).append(node('small', '', p.child ? `Child of ${p.sub.first}` : 'Subscriber'));
      cell('Subscriber ID', node('code', '', p.id)); cell('Claim ID', node('code', '', p.claim));
      cell('Billed', usd(p.billed), 'num'); cell('Adjustments', usd(p.off), 'num'); cell('Member share', usd(p.owes), 'num'); cell('Plan payment', usd(p.paid), 'num');
      const r = cell('Clean result', node('span', 'tf-tag ' + (p.denied ? 'no' : 'yes'), p.denied ? 'Denied' : 'Paid'));
      r.append(node('small', '', T.codes(p).map((c) => c[0]).join(', ')));
      if (set.bad && set.bad.who === p.i) r.append(node('span', 'tf-tag bad', 'Mistake in the ' + set.bad.name));
      body.appendChild(tr);
    });
  }

  function build() {
    const o = settings();
    if (!o) { setStale(true); return; }
    setStale(false);
    const sig = JSON.stringify(o);
    if (sig === last) return;
    last = sig; $('tf-ready').hidden = true; set = T.make(o); who = null;
    const n = set.people.length, pl = (c, w) => C.plural(c, w);
    $('tf-n-834').textContent = n === 1 ? '1 person enrolled' : n + ' people enrolled';
    $('tf-n-837').textContent = `${pl(n, 'claim')}, ${usd(set.billed)} billed`;
    $('tf-n-835').textContent = `${usd(set.paid)} paid, ${set.denied} denied`;
    document.querySelectorAll('[data-file]').forEach((b) => b.classList.toggle('has-bad', !!set.bad && set.bad.file === b.dataset.file));
    $('tf-bad').hidden = !set.bad;
    if (set.bad) {
      const b = set.bad, dollars = (x) => usd(Math.round(Number(x) * 100));
      $('tf-bad-title').textContent = `Planted in the ${b.name}, segment ${b.segment} (${b.at}): ${b.label.charAt(0).toLowerCase() + b.label.slice(1)}`;
      $('tf-was').textContent = b.was + '~'; $('tf-now').textContent = b.now + '~';
      $('tf-sums').hidden = !b.sums;
      if (b.sums) $('tf-sums-text').textContent = `${b.sums.from} ${dollars(b.sums.right)}. ${b.at} says ${dollars(b.sums.wrong)}. The difference is +$10.00.`;
      $('tf-expect').textContent = b.expect;
    }
    $('tf-t-billed').textContent = usd(set.billed); $('tf-t-off').textContent = usd(set.off); $('tf-t-owes').textContent = usd(set.owes); $('tf-t-paid').textContent = usd(set.paid);
    $('tf-denied').hidden = !set.denied;
    $('tf-single').hidden = n > 1;
    drawKey(); draw();
  }
  const pressed = (k) => document.querySelectorAll('[data-start]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.start === k)));

  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
    const s = START[b.dataset.start];
    $('tf-members').value = s.members; $('tf-children').checked = s.children; $('tf-mistake').value = s.mistake;
    document.querySelector(`[name=tf-outcome][value=${s.outcome}]`).checked = true;
    const now = T.problem({ members: s.members, set: number('tf-set'), start: $('tf-start').value, outcome: s.outcome, mistake: s.mistake });
    if (now && now.field === 'set') $('tf-set').value = 1024;
    if (now && now.field === 'start') { $('tf-start').value = '2027-01-01'; if (!Number.isInteger(number('tf-set')) || number('tf-set') < 1 || number('tf-set') > 9999) $('tf-set').value = 1024; }
    tab = s.tab; last = ''; pressed(b.dataset.start); build();
    const bad = set.bad;
    $('tf-ready-text').textContent = bad ? `${bad.name} ready, 1 planted mistake.` : `All three files ready for ${C.plural(set.people.length, 'claim')}, no mistakes.`;
    $('tf-view').textContent = bad ? `View segment ${bad.segment}` : 'View the files';
    $('tf-ready').hidden = false;
  }));
  $('tf-form').addEventListener('submit', (e) => e.preventDefault());
  $('tf-form').addEventListener('input', (e) => { pressed(''); const m = T.MISTAKES[$('tf-mistake').value]; if (e.target.id === 'tf-mistake' && m) tab = m.file; build(); });
  $('tf-new').addEventListener('click', () => { $('tf-set').value = Math.floor(Math.random() * 9999) + 1; pressed(''); build(); });
  $('tf-fix').addEventListener('click', () => { document.querySelector('[name=tf-outcome][value=paid]').checked = true; pressed(''); build(); $('tf-mistake').focus(); });
  $('tf-view').addEventListener('click', () => { if (set.bad && tab !== set.bad.file) tab = set.bad.file; who = null; draw(); toFile(); });
  $('tf-back').addEventListener('click', () => { const b = document.querySelectorAll('#tf-key tbody button')[who]; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); });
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
  const oneLine = () => $('tf-oneline').checked, now = () => T.text(set.files[tab], oneLine());
  const act = (id, f) => $(id).addEventListener('click', () => { if (!stale) f(); });
  act('tf-all', () => save(T.stem(set.settings) + (set.bad ? '-mistake-' + set.settings.mistake : '') + '.zip', globalThis.Edi835.zip(T.bundle(set, oneLine())), 'application/zip'));
  act('tf-one', () => save(T.fileName(set, tab), now(), 'text/plain'));
  act('tf-csv', () => save(T.stem(set.settings) + (set.bad ? '-mistake-' + set.settings.mistake : '') + '-answer-key.csv', T.key(set), 'text/csv'));
  act('tf-copy', async () => { try { await navigator.clipboard.writeText(now()); say('Copied the ' + T.NAME[tab]); } catch { say('Copy is blocked here. Use Download instead.'); } });
  build();
})();
