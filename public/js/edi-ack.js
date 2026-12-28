// Rejection reader, part 2: the page. PRIVACY RULE: the files must never reach the network, the address bar, the title,
// the console, cookies or browser storage. The only copy made is the fix list the visitor chooses to copy.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const form = $('rr-form');
  if (!form || !globalThis.EdiAck) return;
  const A = globalThis.EdiAck, C = globalThis.EdiCheck;
  const box = $('rr-in'), file = $('rr-file'), sentBox = $('rr-sent'), sentFile = $('rr-sent-file'), status = $('rr-status'), out = $('rr-out'), who = $('rr-who');
  const PAGE = 50, PER_CARD = 50, MAX_FILE = 25 * 1024 * 1024;
  let data = null, list = [], only = null, page = 0, run = 0;

  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const usd = (v) => '$' + C.cash(v).replace(/\B(?=(\d{3})+\.)/g, ',');
  const say = (text, cls) => { status.textContent = text; status.className = 'edi-status' + (cls ? ' ' + cls : ''); };
  const mark = (k) => document.querySelectorAll('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sample === k)));
  function wipe() {
    data = null; list = []; only = null; page = 0; out.hidden = true; $('rr-prod').hidden = true; $('rr-copied').textContent = '';
    ['rr-gates', 'rr-warnings', 'rr-reasons', 'rr-list', 'rr-ok'].forEach((i) => { $(i).textContent = ''; });
  }

  // ---- The three gates ----
  function gates() {
    const worst = (a) => (a.includes('rejected') ? 'bad' : a.includes('partial') ? 'part' : a.includes('unclear') ? 'none' : a.length ? 'ok' : 'none');
    const sets = data.nines.flatMap((n) => n.sets), bad = sets.filter((s) => s.state === 'rejected').length, claims = data.cas.flatMap((c) => c.claims);
    const no = claims.filter((c) => c.state === 'rejected').length, yes = claims.filter((c) => c.state === 'accepted').length, wait = claims.length - no - yes;
    const refused = data.cas.some((c) => c.refused.length), noted = data.nines.some((n) => n.state === 'noted' || n.sets.some((s) => s.state === 'noted'));
    const nine = data.nines.map((n) => (n.state === 'rejected' && bad && bad < sets.length ? 'partial' : n.state));
    const names = (a, all) => { const u = [...new Set(a)]; return u.length ? u.join(' and ') : all; };
    const recs = data.advice.flatMap((a) => a.records), recNo = recs.filter((x) => x.state === 'rejected').length, total = claims.length + recs.length, off = no + recNo, half = recs.some((x) => x.state === 'partial'), blank = claims.filter((c) => c.state === 'unclear').length + recs.filter((x) => x.state === 'unclear').length;
    const rows = [
      ['TA1', 'Can the envelope be read?', worst(data.ta1.map((t) => t.state)), data.ta1.length ? (data.ta1.some((t) => t.state === 'rejected') ? 'Rejected' : data.ta1.some((t) => t.state === 'noted') ? 'Accepted, with errors noted' : 'Accepted') : ''],
      [names(data.nines.map((n) => n.name), '999 or 997'), 'Is the file built right?', worst(nine), data.nines.length ? (bad ? `${bad} of ${sets.length} rejected` : worst(nine) === 'bad' ? 'Rejected' : worst(nine) === 'part' ? 'Partly accepted' : worst(nine) === 'none' ? 'Unclear' : noted ? 'Accepted, with errors noted' : 'Accepted') : ''],
      [names([...data.cas.map(() => '277CA'), ...data.advice.map(() => '824')], '277CA or 824'), data.advice.length || !data.cas.length ? 'Did each claim or record get in?' : 'Did each claim get in?',
        refused ? (yes || wait ? 'part' : 'bad') : off ? (off < total ? 'part' : 'bad') : half ? 'part' : !total || wait || blank ? 'none' : 'ok',
        !data.cas.length && !data.advice.length ? '' : refused ? (claims.length ? 'Some turned away as a group' : 'All rejected') : off ? `${off} of ${total} rejected` : half ? 'Partly accepted' : blank ? `${blank} of ${total} with no clear answer` : wait ? `${wait} of ${total} received only` : total ? (total === 1 ? 'Accepted' : `All ${total} accepted`) : 'Nothing listed'],
    ];
    // A 271 or 278 answers a question, so it stands on its own and is not a step after the 277CA.
    const steps = data.ta1.length + data.nines.length + data.cas.length + data.advice.length, kinds = [['271', 'Is the patient covered?', 'check'], ['278', 'Is the care approved?', 'request']];
    if (!steps) rows.length = 0;
    kinds.forEach(([type, ask, word]) => {
      const mine = data.asks.filter((a) => a.type === type), qs = mine.flatMap((a) => a.asks), err = qs.filter((q) => q.failed).length, no = qs.filter((q) => q.refused).length, whole = mine.some((a) => a.whole.length), unsettled = qs.filter((q) => q.unsettled).length;
      const good = qs.some((q) => q.answered && !q.failed && !q.refused), text = [whole ? (qs.length ? 'Some turned away as a group' : 'Not answered') : '', err ? `${err} of ${C.plural(qs.length, word)} with errors` : '', no ? `${no} not fully approved` : ''].filter(Boolean).join(', ');
      if (mine.length) rows.push([type, ask, text ? (good ? 'part' : 'bad') : good && !unsettled ? 'ok' : 'none', text || (unsettled ? (type === '271' ? 'Answered, but read the benefits' : `${unsettled} of ${C.plural(qs.length, word)} not approved yet`) : good ? 'Answered' : 'Nothing listed'), true]);
    });
    rows.forEach(([name, ask, state, text, alone]) => {
      const li = node('li', 'is-' + state + (alone ? ' alone' : ''));
      li.append(node('b', '', name), node('span', 'ask', ask), node('span', 'say', text || 'Not in this file'));
      $('rr-gates').appendChild(li);
    });
  }

  function askVerdict() {
    const whole = data.asks.flatMap((a) => a.whole).length, qs = data.asks.flatMap((a) => a.asks), err = qs.filter((q) => q.failed).length, no = qs.filter((q) => q.refused).length;
    const elig = data.asks.every((a) => a.type === '271'), one = elig ? 'eligibility check' : data.asks.every((a) => a.type === '278') ? 'authorization request' : 'question';
    if (whole && !qs.length) return ['The payer did not answer anything in this request, because of a problem with the request as a whole.', 'is-bad'];
    const said = [
      whole ? `The payer turned away everything from ${whole === 1 ? 'one part' : `${whole} parts`} of the request. The rest was answered.` : '',
      err ? `${err} of ${C.plural(qs.length, one)} came back with an error. ${elig ? 'An error doesn\'t mean there is no coverage. Fix it and ask again.' : 'An error is not a denial. The payer made no decision on that part.'}` : '',
      no ? `${no} of ${C.plural(qs.length, one)} ${no === 1 ? 'was' : 'were'} not approved, or only in part. That is a decision by the payer, not a file error.` : '',
    ].filter(Boolean).join(' ');
    if (said) return [said, 'is-bad'];
    if (!qs.some((q) => q.answered)) return ['This answer lists no benefits or decisions.', 'is-warn'];
    return [elig ? 'The payer answered. Read the benefits to see what is covered, because an answer alone is not a yes.' : 'The payer answered with no errors. Check each decision below, because pended is not approved.', qs.some((q) => q.unsettled) ? 'is-warn' : 'is-ok'];
  }
  // Pasting two kinds of answer together gives both headlines, so one can't hide the other.
  function verdict() {
    const file = data.ta1.length || data.nines.length || data.cas.length || data.advice.length ? fileVerdict() : null, ask = data.asks.length ? askVerdict() : null;
    if (!file || !ask) return file || ask;
    const order = ['is-ok', 'is-warn', 'is-bad'];
    return [`${file[0]} ${ask[0]}`, order[Math.max(order.indexOf(file[1]), order.indexOf(ask[1]))]];
  }
  function fileVerdict() {
    const claims = data.cas.flatMap((c) => c.claims), no = claims.filter((c) => c.state === 'rejected').length, wait = claims.filter((c) => c.state === 'received').length;
    const sets = data.nines.flatMap((n) => n.sets), bad = sets.filter((s) => s.state === 'rejected').length, refused = data.cas.some((c) => c.refused.length);
    if (data.ta1.some((t) => t.state === 'rejected')) return ['The envelope was rejected, so nothing inside that file was read.', 'is-bad'];
    if (refused) return ['The payer turned away a whole group of claims at once. None of those claims got in.' + (claims.length ? ' Other claims in this file were answered one by one.' : ''), 'is-bad'];
    if (no) return [`${no === claims.length ? (no === 1 ? 'The claim was' : `All ${no} claims were`) : `${no} of ${claims.length} claims ${no === 1 ? 'was' : 'were'}`} rejected. ${no === 1 ? 'It' : 'They'} never got into the payer's system, so ${no === 1 ? 'it' : 'they'} won't be reviewed or paid until fixed and sent again.`, 'is-bad'];
    const recs = data.advice.flatMap((a) => a.records), off = recs.filter((x) => x.state === 'rejected').length;
    if (off) return [`${off} of ${C.plural(recs.length, 'record')} ${off === 1 ? 'was' : 'were'} rejected by the receiver's system. Don't count ${off === 1 ? 'it' : 'them'} as loaded until ${off === 1 ? 'it is' : 'they are'} fixed and sent again.`, 'is-bad'];
    if (bad) {
      const held = sets.filter((s) => s.state === 'rejected').every((s) => s.sent && s.sent.type === '837') ? sets.reduce((t, s) => t + (s.state === 'rejected' ? s.sent.claims : 0), 0) : 0;
      return [`${bad} of ${C.plural(sets.length, 'transaction')} ${bad === 1 ? 'was' : 'were'} rejected for how ${bad === 1 ? 'it was' : 'they were'} built.${held ? ` ${bad === 1 ? 'It held' : 'They held'} ${C.plural(held, 'claim')}, and none got in.` : ' Nothing inside got in.'}`, 'is-bad'];
    }
    if (data.nines.some((n) => n.state === 'rejected')) return ['The whole group was rejected. Nothing inside it got in.', 'is-bad'];
    if (data.nines.some((n) => n.state === 'partial')) return ['Only part of the file was accepted, and this answer does not say which part. Ask the receiver what was left out.', 'is-bad'];
    if (recs.some((x) => x.state === 'partial')) return ['The receiver\'s system took only part of this. Check what was left out before you count it as loaded.', 'is-bad'];
    const blank = claims.filter((c) => c.state === 'unclear').length + recs.filter((x) => x.state === 'unclear').length;
    if (blank) return [`${blank} of ${C.plural(claims.length + recs.length, claims.length ? 'claim' : 'record')} ${blank === 1 ? 'has' : 'have'} no clear answer here. Don't count ${blank === 1 ? 'it' : 'them'} as accepted.`, 'is-warn'];
    if (wait) return [`${C.plural(wait, 'claim')} received, but not accepted yet. Keep ${wait === 1 ? 'it' : 'them'} open and wait for the next answer. Don't send ${wait === 1 ? 'it' : 'them'} again.`, 'is-warn'];
    if (claims.length) return [`${claims.length === 1 ? 'The claim is' : `All ${claims.length} claims are`} in the payer's system. That means accepted for review, not approved or paid.`, 'is-ok'];
    if (recs.some((x) => x.state === 'noted')) return ['The receiver\'s system took this, but noted errors. Fix them before the next file.', 'is-warn'];
    if (recs.length) return ['The receiver\'s system took what this 824 lists. For enrollment, still check the member\'s coverage on the plan\'s side.', 'is-ok'];
    if (data.nines.some((n) => n.state === 'unclear')) return ['This answer has no clear accept or reject answer.', 'is-warn'];
    if (data.nines.length && data.nines.every((n) => n.name === '997')) return ['The basic X12 format passed. A 997 doesn\'t report on the stricter HIPAA guide rules, and it doesn\'t show that anything inside got in.', 'is-ok'];
    if (data.nines.length) return [data.nines.some((n) => n.type === 'BE') ? 'The file format passed. This does not show that any member was enrolled.' : data.nines.some((n) => n.type === 'HC') ? 'The file format passed. This does not show that any claim got in, so look for the 277CA next.' : 'The file format passed. This answers for the format only.', 'is-ok'];
    if (data.ta1.length) return ['The envelope could be read. This says nothing about what was inside it.', 'is-ok'];
    return ['This 277CA lists no claims.', 'is-warn'];
  }

  // ---- What went wrong most ----
  function reasons() {
    const groups = A.byReason(list), max = groups.length ? groups[0].count : 1, ul = $('rr-reasons');
    ul.textContent = '';
    $('rr-reasons-box').hidden = groups.length < 2 || (max === 1 && list.length < 2);
    groups.slice(0, 8).forEach((g) => {
      const li = node('li'), b = node('button', 'o-' + g.owner), track = node('span', 'track'), bar = node('i');
      b.type = 'button'; b.dataset.key = g.key; b.setAttribute('aria-pressed', String(only === g.key));
      bar.style.width = g.count / max * 100 + '%'; track.appendChild(bar);
      b.append(node('b', '', g.short), track, node('span', 'amt', String(g.count)), node('span', 'rr-owner', A.OWNERS[g.owner]));
      b.setAttribute('aria-label', `${g.short}, ${g.count}, usually fixed by ${A.OWNERS[g.owner]}. Show only these.`);
      b.addEventListener('click', () => { only = only === g.key ? null : g.key; page = 0; reasons(); cards(); const again = [...ul.querySelectorAll('button')].find((x) => x.dataset.key === g.key); if (again) again.focus(); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // ---- One card per rejection ----
  // A line that describes a person keeps its shape, but its values are hidden until the visitor asks for them.
  function mask(seg, personal) {
    const text = A.lineText(seg);
    if (!personal || who.checked) return [text, false];
    const keep = /^[IA]K4$/.test(seg.id) ? 3 : seg.id === 'TED' ? 5 : seg.id === 'IK3' ? 9 : seg.id === 'NM1' ? 2 : /^(REF|DMG)$/.test(seg.id) ? 1 : 0;
    let hid = false;
    const els = seg.els.map((v, i) => { if (i > keep && v) { hid = true; return '•••'; } return v; });
    return [els.join(seg.d.sep) + (seg.d.term === '\n' ? '' : seg.d.term), hid];
  }
  function code(label, seg, personal, n) {
    const d = node('div', 'rr-line'), [text, hid] = mask(seg, personal);
    d.append(node('span', '', `${label}, line ${n}`), node('code', '', text));
    if (hid) d.append(node('small', '', 'Personal details are hidden. Tick the box above to show them.'));
    return d;
  }
  function reason(r) {
    const d = node('div', 'rr-reason o-' + r.owner), h = node('h4', '', r.head), dl = node('dl');
    d.append(h);
    if (r.svc || r.claim) d.append(node('p', 'rr-on', r.svc ? 'On the service line for ' + r.svc : 'In claim ' + r.claim));
    if (r.mean) d.append(node('p', '', r.mean));
    if (r.note) d.append(node('p', '', 'The payer\'s message: ' + r.note));
    const row = (t, v) => { const w = node('div'), dd = node('dd'); if (typeof v === 'string') dd.textContent = v; else dd.append(v); w.append(node('dt', '', t), dd); dl.append(w); };
    row('Usually fixed by', node('span', 'rr-owner', A.OWNERS[r.owner]));
    if (r.say) d.append(node('p', '', 'The payer says: ' + r.say));
    row('Look at', r.where);
    const next = node('span', '', r.next + ' ');
    if (r.link) { const a = node('a', '', 'Open X12\'s list'); a.href = r.link; next.append(a); }
    row('Next step', next);
    d.append(dl);
    if (r.sent) d.append(code('What you sent', r.sent.seg, r.personal, r.sent.line));
    d.append(code('What came back', r.seg, r.personal && /^([IA]K4|TED)$/.test(r.seg.id), r.line));
    return d;
  }
  const hits = (r) => Number(r.owner + '|' + r.short === only);
  const shown = () => (only ? list.filter((p) => p.reasons.some(hits)) : list);
  function cards() {
    const all = shown(), from = page * PAGE, ol = $('rr-list');
    ol.textContent = '';
    all.slice(from, from + PAGE).forEach((p) => {
      const li = node('li'), head = node('div', 'rr-head'), c = p.claim;
      head.append(node('h3', '', p.title));
      const facts = [];
      if (c) { if (who.checked && c.name) facts.push(c.name + (c.member ? ', ID ' + c.member : '')); if (c.amount !== null) facts.push(usd(c.amount)); if (c.date) facts.push('Service date ' + c.date); }
      if (p.kind === 'set' && p.claims) facts.push(C.plural(p.claims, 'claim') + ' inside');
      head.append(node('span', 'rr-facts', facts.join(' · ')));
      li.append(head);
      // A card that is open because of a filter starts with the reasons that match it.
      const all = only ? [...p.reasons].sort((a, b) => hits(b) - hits(a)) : p.reasons;
      all.slice(0, PER_CARD).forEach((r) => li.append(reason(r)));
      if (all.length > PER_CARD) li.append(node('p', 'rr-reason', `The first ${PER_CARD} of ${all.length} errors are shown. Copy the fix list to get them all.`));
      ol.append(li);
    });
    $('rr-fix').hidden = !list.length;
    $('rr-filter').hidden = !only;
    if (only) $('rr-filter-name').textContent = only.split('|')[1];
    $('rr-pager').hidden = all.length <= PAGE;
    $('rr-range').textContent = `${from + 1} to ${Math.min(from + PAGE, all.length)} of ${all.length}`;
    $('rr-prev').disabled = !page; $('rr-next').disabled = from + PAGE >= all.length;
  }

  function accepted() {
    const rows = data.cas.flatMap((c) => c.claims).concat(data.advice.flatMap((a) => a.items.filter((x) => x.level === 'I'))).filter((c) => c.state !== 'rejected').concat(data.asks.flatMap((a) => a.asks.filter((q) => (q.answered || !q.reasons.length) && q.answer !== 'Not approved').map((q) => ({ id: q.id, amount: null, payerNo: q.number, answer: q.answer + (q.failed ? '. Other parts have errors' : '') })))), body = $('rr-ok');
    body.textContent = '';
    $('rr-ok-box').hidden = !rows.length;
    $('rr-ok-count').textContent = rows.length;
    rows.slice(0, 200).forEach((c) => {
      const tr = node('tr'), cell = (l, v) => { const td = node('td', '', v || 'Not given'); td.dataset.label = l; tr.append(td); };
      cell('Claim', c.id); cell('Answer', c.answer ? c.answer : c.state === 'accepted' ? '✓ Accepted' : c.state === 'noted' ? 'Accepted, errors noted' : c.state === 'partial' ? 'Partly accepted' : c.state === 'received' ? 'Received only' : 'Unclear'); cell('Amount', c.amount === null ? '' : usd(c.amount)); cell('Payer claim number', c.payerNo);
      body.append(tr);
    });
    $('rr-ok-more').textContent = rows.length > 200 ? `The first 200 of ${rows.length} are shown.` : '';
  }

  function explain(text, sentText) {
    wipe();
    const r = A.read(text, sentText);
    if (r.empty) return say('Paste an answer file first, or open one.', 'is-warn');
    if (r.notEdi) return say('This does not look like an X12 file. It should start with ISA, or with GS or ST if you only have part of one. If the clearinghouse sent a report in words, ask for the X12 file behind it.', 'is-bad');
    if (!r.nines.length && !r.cas.length && !r.ta1.length && !r.advice.length && !r.asks.length) {
      if (r.status277) return say('This is a 277 claim status answer, not a 277CA. It answers a question about a claim that was already sent, so there is no rejection to read here.', 'is-warn');
      const t = Object.keys(r.other)[0];
      return say(t && t !== '?' ? `This is a file of type ${t}, not an answer to one. Paste what came back${/^(83[47]|27[068])$/.test(t) ? ', and put this file in "Add the file you sent"' : ''}.` : 'This tool found no TA1, 999, 997, 277CA, 824, 271 or 278 answer in this file.', 'is-warn');
    }
    data = r; list = A.problems(r);
    $('rr-prod').hidden = !r.production;
    say(...verdict());
    gates();
    if (r.sentBad) r.warnings.push('The file in "Add the file you sent" does not look like an X12 file, so it was not used.');
    r.warnings.forEach((w) => { const li = node('li', 'is-warn'); li.append(node('span', 'edi-sev', 'Check'), w); $('rr-warnings').append(li); });
    $('rr-resend').textContent = list.length && list.every((p) => p.noted) ? 'This was accepted, so don\'t send it again. Fix the cause before the next file, because the next one could be rejected.' : r.cas.some((c) => c.claims.some((x) => x.state === 'rejected')) ? 'Send only the rejected claims again, as new claims, and follow the payer\'s instructions. There is nothing to appeal, because no decision was made.' : r.ta1.some((t) => t.state === 'rejected') ? 'Fix the envelope, then send the whole file again.' : r.advice.length ? 'Follow the receiver\'s guide for corrections. Some want only the rejected records again, and others want the whole file.' : r.asks.length ? 'Correct the request and ask again. For a request that was not approved, follow the payer\'s review steps instead.' : 'Send only the rejected part again, and follow the receiver\'s instructions.';
    out.hidden = false;
    reasons(); cards(); accepted();
  }

  function openFile(input, target, then) {
    const f = input.files[0];
    if (!f) return;
    const mine = ++run;
    mark('');
    if (f.size > MAX_FILE) { input.value = ''; return say('That file is over 25 MB, which is too large for this page.', 'is-bad'); }
    const reader = new FileReader();
    reader.onload = () => { if (mine !== run) return; target.value = String(reader.result); input.value = ''; then(); };
    reader.onerror = () => { if (mine === run) say('Your browser could not read that file.', 'is-bad'); };
    reader.readAsText(f);
  }

  // ---- Made-up samples ----
  const pad = (s) => (s + ' '.repeat(15)).slice(0, 15);
  function wrap(from, to, no, date, time, gs, guide, sets) {
    const n = String(no).padStart(9, '0'), type = guide === '005010' ? '997' : { HC: '837', FA: '999', HN: '277', HB: '271', HI: '278', HS: '270', AG: '824', BE: '834' }[gs];
    return [`ISA*00*${' '.repeat(10)}*00*${' '.repeat(10)}*ZZ*${pad(from)}*ZZ*${pad(to)}*${date.slice(2)}*${time}*^*00501*${n}*0*T*:`, `GS*${gs}*${from}*${to}*${date}*${time}*${no}*X*${guide}`,
      ...sets.flatMap((body, i) => { const c = String(i + 1).padStart(4, '0'); return [`ST*${type}*${c}` + (guide === '005010' ? '' : `*${guide}`), ...body, `SE*${body.length + 2}*${c}`]; }), `GE*${sets.length}*${no}`, `IEA*1*${n}`].join('~\n') + '~\n';
  }
  // One claim for the sample 837. Procedure codes are HCPCS Level II, so no licensed code set is used.
  const claim837 = (hl, o) => [`HL*${hl}*1*22*0`, 'SBR*P*18*******CI', `NM1*IL*1*${o.name}****MI*${o.id}`, 'N3*10 SAMPLE ST', 'N4*AUSTIN*TX*787010000', `DMG*D8*${o.born}*F`, 'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN',
    `CLM*${o.no}*${o.amt}***11:B:1*Y*A*Y*Y`, `HI*ABK:${o.dx}`, ...(o.npi ? [`NM1*82*1*TESTER*SAM****XX*${o.npi}`] : []), 'LX*1', `SV1*HC:${o.proc}*${o.amt}*UN*1***1`, `DTP*472*D8*${o.date}`, `REF*6R*${o.no}-1`];
  const head837 = (batch, zip) => [`BHT*0019*00*${batch}*20261214*0900*CH`, 'NM1*41*2*EXAMPLE CLINIC*****46*TESTCLINIC', 'PER*IC*BILLING*TE*8005550100', 'NM1*40*2*EXAMPLE HEALTH PLAN*****46*TESTPLAN', 'HL*1**20*1', 'NM1*85*2*EXAMPLE CLINIC*****XX*1234567893', 'N3*100 TEST ST', `N4*AUSTIN*TX*${zip}`, 'REF*EI*999999992'];
  const sevenClaims = [
    { no: 'TESTCLAIM1', name: 'SAMPLE*PAT', id: 'TEST00001', born: '19800115', amt: 240, dx: 'M25562', proc: 'G0463', date: '20261203' },
    { no: 'TESTCLAIM2', name: 'DEMO*LEE', id: 'TEST0002', born: '19750620', amt: 180, dx: 'M25561', proc: 'G0463', date: '20261203' },
    { no: 'TESTCLAIM3', name: 'EXAMPLE*ANA', id: 'TEST00003', born: '19911102', amt: 310, dx: 'M2556', proc: 'G0463', date: '20261204' },
    { no: 'TESTCLAIM4', name: 'TESTER*KIM', id: 'TEST00004', born: '19680309', amt: 95, dx: 'E119', proc: 'G0463', date: '20261204', npi: '1234567839' },
    { no: 'TESTCLAIM5', name: 'MOCK*JO', id: 'TEST00005', born: '20010717', amt: 420, dx: 'M25561', proc: 'L1830:XX', date: '20261207' },
    { no: 'TESTCLAIM6', name: 'TRIAL*MAX', id: 'TEST000O6', born: '19590228', amt: 150, dx: 'E119', proc: 'G0463', date: '20261207' },
    { no: 'TESTCLAIM7', name: 'SAMPLE*RAY', id: 'TEST00007', born: '19880930', amt: 205, dx: 'M25562', proc: 'G0463', date: '20261208' }];
  function mixed() {
    const sent = wrap('TESTCLINIC', 'TESTPLAN', 501, '20261214', '0900', 'HC', '005010X222A1', [[...head837('BATCH0501', '787010000'), ...sevenClaims.flatMap((c, i) => claim837(i + 2, c))]]);
    const answer = { TESTCLAIM2: ['A3:33:IL'], TESTCLAIM3: ['A7:255'], TESTCLAIM4: ['A7:562:82'], TESTCLAIM5: ['A7:21', 'A7:453'], TESTCLAIM6: ['A3:33:IL'] };
    const body = sevenClaims.flatMap((c, i) => {
      const no = answer[c.no], out = [`HL*${i + 4}*3*PT`, `NM1*QC*1*${c.name}****MI*${c.id}`, `TRN*2*${c.no}`, `STC*${no ? no[0] : 'A2:20:PR'}*20261214*${no ? 'U' : 'WQ'}*${c.amt}`];
      if (!no) out.push(`REF*1K*2634800${i + 1}`);
      out.push(`DTP*472*D8*${c.date}`);
      if (no && no[1]) out.push(`SVC*HC:${c.proc}*${c.amt}`, `STC*${no[1]}*20261214*U`, `REF*FJ*${c.no}-1`);
      return out;
    });
    const yes = sevenClaims.filter((c) => !answer[c.no]), sum = (a) => a.reduce((t, c) => t + c.amt, 0), ok = sum(yes), bad = sum(sevenClaims) - ok, n = yes.length;
    return [wrap('TESTPLAN', 'TESTCLINIC', 7001, '20261214', '1115', 'HN', '005010X214', [['BHT*0085*08*TESTACK7001*20261214*1115*TH', 'HL*1**20*1', 'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN', 'TRN*1*TESTACK7001', 'DTP*050*D8*20261214', 'DTP*009*D8*20261214',
      'HL*2*1*21*1', 'NM1*41*2*EXAMPLE CLINIC*****46*TESTCLINIC', 'TRN*2*BATCH0501', `STC*A1:19:PR*20261214*WQ*${ok + bad}`, `QTY*90*${n}`, `QTY*AA*${7 - n}`, `AMT*YU*${ok}`, `AMT*YY*${bad}`,
      'HL*3*2*19*1', 'NM1*85*2*EXAMPLE CLINIC*****XX*1234567893', 'TRN*1*0', `QTY*QA*${n}`, `QTY*QC*${7 - n}`, `AMT*YU*${ok}`, `AMT*YY*${bad}`, ...body]]), sent];
  }
  // The book's running case: one zero is missing from Jane's member ID.
  function jane() {
    const ta1 = `ISA*00*${' '.repeat(10)}*00*${' '.repeat(10)}*ZZ*${pad('LONEPEAKHP')}*ZZ*${pad('PRAIRIEGATE')}*270305*1645*^*00501*000071190*0*T*:~\nTA1*000009120*270305*1640*A*000~\nIEA*0*000071190~\n`;
    const nine = wrap('LONEPEAKHP', 'PRAIRIEGATE', 71201, '20270305', '1730', 'FA', '005010X231A1', [['AK1*HC*9120*005010X222A1', 'AK2*837*0001*005010X222A1', 'IK5*A', 'AK9*A*1*1*1']]);
    return [ta1 + nine + wrap('LONEPEAKHP', 'PRAIRIEGATE', 71215, '20270305', '1815', 'HN', '005010X214', [['BHT*0085*08*LPACK0305071215*20270305*1815*TH', 'HL*1**20*1', 'NM1*PR*2*LONE PEAK HEALTH PLAN*****PI*LPHP1', 'TRN*1*LPACK0305071215', 'DTP*050*D8*20270305', 'DTP*009*D8*20270305',
      'HL*2*1*21*1', 'NM1*41*2*CAPITOL IMAGING CENTER LLC*****46*CIC4471', 'TRN*2*CIC0305B04', 'STC*A1:19:PR*20270305*WQ*1850', 'QTY*AA*1', 'AMT*YY*1850', 'HL*3*2*19*1', 'NM1*85*2*CAPITOL IMAGING CENTER LLC*****XX*1234567836', 'TRN*1*0', 'QTY*QC*1', 'AMT*YY*1850',
      'HL*4*3*PT', 'NM1*QC*1*RIVERA*JANE****MI*90000123', 'TRN*2*CIC2703030081', 'STC*A3:33:IL*20270305*U*1850', 'DTP*472*RD8*20270303-20270303']]), ''];
  }
  function format(broken) {
    const c = [{ no: 'TESTCLAIM8', name: 'SAMPLE*PAT', id: 'TEST00001', born: '19800115', amt: 240, dx: 'M25562', proc: 'G0463', date: '20261209' }, { no: 'TESTCLAIM9', name: 'DEMO*LEE', id: 'TEST00002', born: broken ? '19751320' : '19751220', amt: 180, dx: 'M25561', proc: 'G0463', date: '20261209' }, { no: 'TESTCLAIM10', name: 'EXAMPLE*ANA', id: 'TEST00003', born: '19911102', amt: broken ? '31O' : 310, dx: 'M25561', proc: 'G0463', date: '20261210' }];
    const second = [...head837('BATCH0602', broken ? '78' : '787010000'), ...claim837(2, c[1]), ...claim837(3, c[2])];
    const pos = (t) => second.findIndex((x) => x.startsWith(t)) + 2; // ST is segment 1
    const no = broken ? 602 : 603, sent = wrap('TESTCLINIC', 'TESTPLAN', no, '20261215', '0900', 'HC', '005010X222A1', [[...head837('BATCH0601', '787010000'), ...claim837(2, c[0])], second]);
    const errors = broken ? [`IK3*N4*${pos('N4*AUSTIN*TX*78')}*2010AA*8`, 'IK4*3*116*4*78', `IK3*DMG*${pos('DMG*D8*1975')}*2010BA*8`, 'IK4*2*1251*8*19751320', `IK3*CLM*${pos('CLM*TESTCLAIM10')}*2300*8`, 'CTX*CLM01:TESTCLAIM10', 'IK4*2*782*6*31O'] : [];
    return [wrap('TESTPLAN', 'TESTCLINIC', no + 7000, '20261215', '0912', 'FA', '005010X231A1', [[`AK1*HC*${no}*005010X222A1`, 'AK2*837*0001*005010X222A1', 'IK5*A', 'AK2*837*0002*005010X222A1', ...errors, broken ? 'IK5*R*5' : 'IK5*A', broken ? 'AK9*P*2*2*1' : 'AK9*A*2*2*2']]), sent];
  }
  function envelope() {
    return [`ISA*00*${' '.repeat(10)}*00*${' '.repeat(10)}*ZZ*${pad('TESTPLAN')}*ZZ*${pad('TESTCLINIC')}*261216*0905*^*00501*000007701*0*T*:~\nTA1*000000701*261216*0900*R*006~\nIEA*0*000007701~\n`, ''];
  }
  // An older-style 997 for a 270 eligibility batch.
  function older() {
    return [wrap('TESTPLAN', 'TESTCLINIC', 7801, '20261216', '1005', 'FA', '005010', [['AK1*HS*801', 'AK2*270*0001', 'AK5*A', 'AK2*270*0002', 'AK3*DTP*14**8', 'AK4*2*1250*7*D9', 'AK3*XYZ*15**1', 'AK5*R*5', 'AK2*270*0003', 'AK5*R*4', 'AK9*P*3*3*1']]), ''];
  }
  // An 824 for a three-member enrollment file. The plan's error codes are made up.
  function advice() {
    const m = (name, id, born, plan, from) => ['INS*Y*18*021*28*A***FT', `REF*0F*${id}`, 'REF*1L*TESTGROUP', `NM1*IL*1*${name}****ZZ*${id}`, 'N3*10 SAMPLE ST', 'N4*AUSTIN*TX*787010000', `DMG*D8*${born}*F`, `HD*021**HLT*${plan}*EMP`, `DTP*348*D8*${from}`];
    const file = ['BGN*00*ENROLL0901*20261216*0900****2', 'N1*P5*EXAMPLE EMPLOYER*FI*999999992', 'N1*IN*EXAMPLE HEALTH PLAN*FI*999999993', ...m('SAMPLE*PAT', 'TEST00001', '19800115', 'PLANA', '20270101'), ...m('DEMO*LEE', 'TEST00002', '19750620', 'PLANZ', '20270101'), ...m('EXAMPLE*ANA', 'TEST00003', '19911102', 'PLANA', '20250101')];
    const pos = (t) => file.findIndex((x) => x.startsWith(t)) + 2, oti = (a, q, id) => `OTI*${a}*${q}*${id}***20261216*0900*901*0001*834*005010X220A1`;
    return [wrap('TESTPLAN', 'TESTEMPLOYER', 7901, '20261216', '1130', 'AG', '005010X186A1', [['BGN*11*ADVICE7901*20261216*1130', 'N1*41*EXAMPLE HEALTH PLAN*FI*999999993', 'N1*40*EXAMPLE EMPLOYER*FI*999999992', oti('TP', 'TN', 'ENROLL0901'), oti('IA', 'IX', '1'),
      oti('IR', 'IX', '2'), 'NM1*IL*1*DEMO*LEE****ZZ*TEST00002', `TED*024**HD*${pos('HD*021**HLT*PLANZ')}*4**PLANZ`, 'RED*PLAN NOT OFFERED TO THIS GROUP**94**IBP*TEST01',
      oti('IR', 'IX', '3'), 'NM1*IL*1*EXAMPLE*ANA****ZZ*TEST00003', `TED*024**DTP*${pos('DTP*348*D8*2025')}*3**20250101`, 'RED*COVERAGE STARTS BEFORE THE GROUP CONTRACT**94**IBP*TEST02']]),
    wrap('TESTEMPLOYER', 'TESTPLAN', 901, '20261216', '0900', 'BE', '005010X220A1', [file])];
  }
  // Four eligibility checks. The third is the most common mix-up: a child sent as the policyholder.
  function eligibility() {
    const q = [['1', 'SAMPLE*PAT', 'TEST00001', '19800115'], ['2', 'DEMO*LEE', 'TEST0002', '19750620'], ['3', 'TESTER*KID', 'TEST00004', '20180905'], ['4', 'MOCK*JO', 'TEST00005', '20010717']];
    const eb = { 1: ['EB*1**30**TEST PLAN', 'EB*C*IND*30***23*500'], 2: ['AAA*N**75*C'], 3: ['AAA*N**73*C', 'AAA*N**71*C'], 4: ['EB*6**30'] };
    const top = (no) => [`BHT*0022*${no}*ELIG8001*20261217*0900`, 'HL*1**20*1', 'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN', 'HL*2*1*21*1', 'NM1*1P*2*EXAMPLE CLINIC*****XX*1234567893'];
    const body = (ask) => q.flatMap(([n, name, id, born]) => [`HL*${Number(n) + 2}*2*22*0`, `TRN*${ask ? 1 : 2}*CHECK${n}*9999999992`, `NM1*IL*1*${name}****MI*${id}`, ...(ask ? [`DMG*D8*${born}`, 'DTP*291*D8*20261217', 'EQ*30'] : eb[n])]);
    return [wrap('TESTPLAN', 'TESTCLINIC', 8001, '20261217', '0901', 'HB', '005010X279A1', [[...top('11'), ...body(false)]]), wrap('TESTCLINIC', 'TESTPLAN', 801, '20261217', '0900', 'HS', '005010X279A1', [[...top('13'), ...body(true)]])];
  }
  function authorization() {
    const q = [['1', 'SAMPLE*PAT', 'TEST00001', '19800115', 'M25562'], ['2', 'DEMO*LEE', 'TEST00002', '19750620', 'M2556'], ['3', 'EXAMPLE*ANA', 'TEST00003', '19911102', 'M25561'], ['4', 'TESTER*KIM', 'TEST00004', '19680309', 'E119']];
    const say = { 1: ['HCR*A1*TESTAUTH1'], 2: ['AAA*N**AF*C'], 3: ['HCR*A3'], 4: ['HCR*A4'] };
    const one = ([n, name, id, born, dx], i, ask) => { const h = 3 + i * 2; return [`HL*${h}*2*22*1`, `NM1*IL*1*${name}****MI*${id}`, ...(ask ? [`DMG*D8*${born}`] : []), `HL*${h + 1}*${h}*EV*0`, `TRN*${ask ? 1 : 2}*AUTHREQ${n}*9999999992`, ...(ask ? [] : say[n][0].startsWith('AAA') ? say[n] : []), 'UM*HS*I*73', ...(ask ? [`HI*ABK:${dx}`] : say[n][0].startsWith('HCR') ? say[n] : [])]; };
    const make = (ask) => [`BHT*0007*${ask ? '13' : '11'}*AUTH8101*20261217*1000${ask ? '' : '*18'}`, 'HL*1**20*1', 'NM1*X3*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN', 'HL*2*1*21*1', 'NM1*1P*2*EXAMPLE CLINIC*****XX*1234567893', ...q.flatMap((x, i) => one(x, i, ask))];
    return [wrap('TESTPLAN', 'TESTCLINIC', 8101, '20261217', '1002', 'HI', '005010X217', [make(false)]), wrap('TESTCLINIC', 'TESTPLAN', 811, '20261217', '1000', 'HI', '005010X217', [make(true)])];
  }
  const SAMPLES = { eligibility, authorization, envelope, older, advice, mixed, jane, format: () => format(true), passed: () => format(false) };
  let sampleTop = '';
  function sample(k) {
    run++; mark(k); who.checked = false;
    [box.value, sentBox.value] = SAMPLES[k]();
    sampleTop = box.value.slice(0, 106);
    box.scrollTop = 0; $('rr-more').removeAttribute('open'); noteSent();
    explain(box.value, sentBox.value);
  }
  const noteSent = () => { $('rr-sent-on').textContent = sentBox.value.trim() ? 'Added' : 'Optional'; };

  form.addEventListener('submit', (e) => { e.preventDefault(); run++; explain(box.value, sentBox.value); });
  // Pasting your own answer over a sample drops the sample's sent file. Editing the sample keeps it.
  box.addEventListener('input', () => { if (sampleTop && box.value.slice(0, 106) !== sampleTop) { sampleTop = ''; sentBox.value = ''; } });
  sentBox.addEventListener('input', () => { sampleTop = ''; });
  [box, sentBox].forEach((b) => b.addEventListener('input', () => { run++; mark(''); noteSent(); if (data) wipe(); say(''); }));
  // A new answer file makes the old sent file stale, unless the visitor typed or opened that one too.
  file.addEventListener('change', () => { if (document.querySelector('[data-sample][aria-pressed="true"]')) { sentBox.value = ''; noteSent(); } openFile(file, box, () => explain(box.value, sentBox.value)); });
  sentFile.addEventListener('change', () => openFile(sentFile, sentBox, () => { noteSent(); if (box.value.trim()) explain(box.value, sentBox.value); }));
  who.addEventListener('change', () => { if (data) cards(); });
  $('rr-clear').addEventListener('click', () => { run++; box.value = sentBox.value = ''; mark(''); noteSent(); wipe(); say('Cleared.'); box.focus(); });
  $('rr-unfilter').addEventListener('click', () => { only = null; page = 0; reasons(); cards(); });
  const turn = (n) => { page += n; cards(); $('rr-fix-title').scrollIntoView({ block: 'start' }); };
  $('rr-prev').addEventListener('click', () => turn(-1));
  $('rr-next').addEventListener('click', () => turn(1));
  $('rr-copy').addEventListener('click', async () => {
    const items = shown();
    try { await navigator.clipboard.writeText(A.fixList(items)); $('rr-copied').textContent = `Copied ${C.plural(items.length, 'item')}`; } catch (e) { $('rr-copied').textContent = 'Your browser blocked the copy'; }
  });
  document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => sample(b.dataset.sample)));
  window.addEventListener('pagehide', () => { run++; box.value = sentBox.value = ''; wipe(); });
  window.addEventListener('pageshow', () => { if (!data) sample('mixed'); });
  $('rr-controls').disabled = false;
  sample('mixed');
})();
