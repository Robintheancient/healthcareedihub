// Rejection reader, part 2: the page. PRIVACY RULE: the files must never reach the network, the address bar, the title,
// the console, cookies or browser storage. The only copy made is the fix list the visitor chooses to copy.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const form = $('rr-form');
  if (!form || !globalThis.EdiAck) return;
  const A = globalThis.EdiAck, C = globalThis.EdiCheck;
  const box = $('rr-in'), file = $('rr-file'), sentBox = $('rr-sent'), sentFile = $('rr-sent-file'), status = $('rr-status'), out = $('rr-out'), who = $('rr-who');
  const PAGE = 50, PER_CARD = 50, OK_PAGE = 100, MAX_FILE = 25 * 1024 * 1024;
  let data = null, list = [], rows = [], only = null, page = 0, okPage = 0, run = 0, origin = '', sampleSent = false;

  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const usd = (v) => '$' + C.cash(v).replace(/\B(?=(\d{3})+\.)/g, ',');
  const say = (text, cls) => { status.textContent = text; status.className = 'edi-status' + (cls ? ' ' + cls : ''); };
  const mark = (k) => document.querySelectorAll('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sample === k)));
  function wipe() {
    data = null; list = []; rows = []; only = null; page = okPage = 0; out.hidden = true; $('rr-source').textContent = ''; $('rr-jump').hidden = true;
    who.checked = false; // Showing personal details is a choice for one result, never for the next file.
    $('rr-prod').hidden = true; $('rr-copied').textContent = '';
    ['rr-gates', 'rr-warnings', 'rr-reasons', 'rr-list', 'rr-ok', 'rr-ok-head', 'rr-said'].forEach((i) => { $(i).textContent = ''; });
  }

  // ---- The three gates ----
  function gates() {
    const worst = (a) => (a.includes('rejected') ? 'bad' : a.includes('partial') ? 'part' : a.includes('unclear') ? 'none' : a.length ? 'ok' : 'none');
    const { bad, sent, conflicts, unread } = totals(), claims = data.cas.flatMap((c) => c.claims);
    const no = claims.filter((c) => c.state === 'rejected').length, yes = claims.filter((c) => c.state === 'accepted').length, wait = claims.filter((c) => c.state === 'received').length;
    const refused = data.cas.some((c) => c.refused.length), noted = data.nines.some((n) => n.state === 'noted' || n.sets.some((s) => s.state === 'noted'));
    const nine = data.nines.map((n) => (n.conflict ? 'unclear' : n.off && n.passed ? 'partial' : n.off ? 'rejected' : n.unread.length ? 'unclear' : n.state));
    const names = (a, all) => { const u = [...new Set(a)]; return u.length ? u.join(' and ') : all; };
    const recs = data.advice.flatMap((a) => a.records), recNo = recs.filter((x) => x.state === 'rejected').length, total = claims.length + recs.length, off = no + recNo, half = recs.some((x) => x.state === 'partial'), blank = claims.length - no - yes - wait + recs.filter((x) => x.state === 'unclear').length;
    const steps = [
      ['TA1', 'Can the envelope be read?', worst(data.ta1.map((t) => t.state)), data.ta1.length ? (data.ta1.some((t) => t.state === 'unclear') && !data.ta1.some((t) => t.state === 'rejected') ? 'Unclear' : data.ta1.some((t) => t.state === 'rejected') ? 'Rejected' : data.ta1.some((t) => t.state === 'noted') ? 'Accepted, with errors noted' : 'Accepted') : ''],
      [names(data.nines.map((n) => n.name), '999 or 997'), 'Is the file built right?', worst(nine), data.nines.length ? (conflicts ? 'Totals don\'t agree' + (bad ? `. ${bad} of ${sent} rejected in other groups` : '') : bad ? `${bad} of ${sent} rejected${unread.length ? `, ${unread.length} to check` : ''}` : unread.length ? `${unread.length} of ${sent} with no clear status` : worst(nine) === 'bad' ? 'Rejected' : worst(nine) === 'part' ? 'Partly accepted' : worst(nine) === 'none' ? 'Unclear' : noted ? 'Accepted, with errors noted' : 'Accepted') : ''],
      [names([...data.cas.map(() => '277CA'), ...data.advice.map(() => '824')], '277CA or 824'), data.advice.length || !data.cas.length ? 'Did each claim or record get in?' : 'Did each claim get in?',
        refused ? (yes || wait ? 'part' : 'bad') : off ? (off < total ? 'part' : 'bad') : half ? 'part' : !total || wait || blank ? 'none' : 'ok',
        !data.cas.length && !data.advice.length ? '' : refused ? (claims.length ? 'Some turned away as a group' : 'All rejected') : off ? `${off} of ${total} rejected${blank ? `, ${blank} to check` : ''}` : half ? 'Partly accepted' : blank ? `${blank} of ${total} with no clear answer` : wait ? `${wait} of ${total} received only` : total ? (total === 1 ? 'Accepted' : `All ${total} accepted`) : 'Nothing listed'],
    ];
    // A 271 or 278 answers a question, so it stands on its own and is not a step after the 277CA.
    if (!(data.ta1.length + data.nines.length + data.cas.length + data.advice.length)) steps.length = 0;
    [['271', 'Did the payer answer?'], ['278', 'What did the payer decide?']].forEach(([type, ask]) => {
      const mine = data.asks.filter((a) => a.type === type), t = tally(mine), whole = mine.some((a) => a.whole.length);
      if (!mine.length) return;
      const text = [whole ? (t.all ? 'Some turned away as a group' : 'Not answered') : '', type === '278' ? outcomes(t).join(' · ') : [t.error ? `${t.error} of ${C.plural(t.all, 'check')} with errors` : '', !t.error && !whole ? (t.unsettled ? 'Answered, but read the benefits' : t.answered ? 'Answered' : 'Nothing listed') : ''].filter(Boolean).join('')].filter(Boolean).join('. ');
      const good = type === '271' ? t.clean : t.approved, trouble = whole || t.error || t.refused || t.partial || t.mixed;
      steps.push([type, ask, trouble ? (good || t.pending || t.partial || t.mixed ? 'part' : 'bad') : good && !t.unsettled && !t.pending && !t.unknown && !t.other ? 'ok' : 'none', text || 'Nothing listed', true]);
    });
    steps.forEach(([name, ask, state, text, alone]) => {
      const li = node('li', 'is-' + state + (alone ? ' alone' : ''));
      li.append(node('b', '', name), node('span', 'ask', ask), node('span', 'say', text || 'Not in this file'));
      $('rr-gates').appendChild(li);
    });
  }

  // A group whose totals and list disagree is left out, because its result is not certain.
  // Transactions counted from each group's own totals, because an answer may list only the rejected ones.
  function totals() {
    const sure = data.nines.filter((n) => !n.conflict), sum = (k) => sure.reduce((t, n) => t + n[k], 0);
    return { bad: sum('off'), sent: sum('total'), passed: sum('passed'), conflicts: data.nines.length - sure.length, unread: sure.flatMap((n) => n.unread) };
  }
  function tally(asks) {
    const t = { all: 0, error: 0, approved: 0, partial: 0, refused: 0, pending: 0, mixed: 0, unknown: 0, other: 0, both: 0, unsettled: 0, answered: 0, clean: 0 };
    asks.flatMap((a) => a.asks).forEach((q) => { t.all++; t[q.outcome]++; if (q.failed && q.decisions.length) t.both++; if (q.unsettled) t.unsettled++; if (q.answered) t.answered++; if (q.answered && !q.failed) t.clean++; });
    return t;
  }
  const outcomes = (t) => [['approved', 'approved'], ['partial', 'partly approved'], ['refused', 'not approved'], ['pending', 'pending'], ['mixed', 'with a different answer for each service'], ['error', 'with an error'], ['unknown', 'with an unclear decision'], ['other', 'with another answer']].filter(([k]) => t[k]).map(([k, w]) => `${t[k]} ${w}`);

  function askVerdict() {
    const parts = [], turned = data.asks.flatMap((a) => a.whole).length;
    let tone = 'is-ok';
    const worse = (x) => { if (tone !== 'is-bad') tone = x; };
    if (turned) {
      worse('is-bad');
      if (!data.asks.some((a) => a.asks.length)) return ['The payer did not answer anything in this request, because of a problem with the request as a whole.', 'is-bad'];
      parts.push(`The payer turned away everything from ${turned === 1 ? 'one part' : `${turned} parts`} of the request. The rest is listed below.`);
    }
    const e = tally(data.asks.filter((a) => a.type === '271')), h = tally(data.asks.filter((a) => a.type === '278'));
    if (e.error) { worse('is-bad'); parts.push(`${e.error} of ${C.plural(e.all, 'eligibility check')} came back with an error. An error doesn't mean there is no coverage.`); }
    else if (e.answered) { if (e.unsettled) worse('is-warn'); parts.push('The payer answered the eligibility check. Read the benefits to see what is covered, because an answer alone is not a yes.'); }
    else if (e.all) { worse('is-warn'); parts.push('This eligibility answer lists no benefits.'); }
    if (h.all) {
      parts.push(`${C.plural(h.all, 'authorization request')}: ${outcomes(h).join(', ')}.`);
      if (h.error) parts.push('An error is not a denial. The payer made no decision on that part.');
      if (h.both) parts.push(`${h.both === 1 ? 'One' : h.both} of those with an error also ${h.both === 1 ? 'has' : 'have'} a decision on another part, so read each one below.`);
      if (h.pending) parts.push('Pending is not approved.');
      if (h.error || h.refused || h.partial || h.mixed) worse('is-bad'); else if (h.pending || h.unknown || h.other || h.unsettled) worse('is-warn');
    }
    return [parts.join(' '), tone];
  }
  // Pasting two kinds of answer together gives both headlines, so one can't hide the other.
  function verdict() {
    const v = answer();
    // Two answers for one number that disagree: nothing should go out until the reader knows which one stands.
    return data.clash ? [`${v[0]} The same number also has a different result in another answer here, so check which one is the latest first.`, v[1] === 'is-ok' ? 'is-warn' : v[1]] : v;
  }
  function answer() {
    const file = data.ta1.length || data.nines.length || data.cas.length || data.advice.length ? fileVerdict() : null, ask = data.asks.length ? askVerdict() : null;
    const { bad, sent, conflicts, unread } = totals();
    if (file && !file[2] && conflicts) { file[0] += ` Also, ${CLASH}`; if (file[1] === 'is-ok') file[1] = 'is-warn'; }
    if (file && !file[2] && unread.length) { file[0] += ` Also, ${unreadText(unread)}`; if (file[1] === 'is-ok') file[1] = 'is-warn'; }
    if (file && bad && !file[2]) { file[0] += ` Also, ${bad} of ${C.plural(sent, 'transaction')} ${bad === 1 ? 'was' : 'were'} rejected for the file format.`; file[1] = 'is-bad'; }
    if (!file || !ask) return file || ask;
    const order = ['is-ok', 'is-warn', 'is-bad'];
    return [`${file[0]} ${ask[0]}`, order[Math.max(order.indexOf(file[1]), order.indexOf(ask[1]))]];
  }
  const CLASH = 'the totals and the transactions listed in the format answer don\'t agree, so its result is not certain. Ask the receiver to confirm it before you send that group again.';
  const inGroup = (x) => new Set(data.nines.map((n) => n.group)).size > 1 ? ` in group ${x.group}` : '';
  const unreadText = (u) => `${u.length === 1 ? `transaction ${u[0].no}${inGroup(u[0])} has` : `${u.length} transactions have`} a status this tool can't read. Ask the receiver whether ${u.length === 1 ? 'it was' : 'they were'} accepted.`;
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  function fileVerdict() {
    const claims = data.cas.flatMap((c) => c.claims), no = claims.filter((c) => c.state === 'rejected').length, wait = claims.filter((c) => c.state === 'received').length;
    const sets = data.nines.flatMap((n) => n.sets), { bad, sent, passed, conflicts, unread } = totals(), refused = data.cas.some((c) => c.refused.length);
    if (data.ta1.some((t) => t.state === 'rejected')) return ['The envelope was rejected, so nothing inside that file was read.', 'is-bad'];
    if (refused) return ['The payer turned away a whole group of claims at once. Those claims were returned before any review.' + (claims.length ? ' Other claims in this file were answered one by one.' : ''), 'is-bad'];
    const hold = claims.filter((c) => /^(conflict|unclear)$/.test(c.state)).length, clash = claims.filter((c) => c.state === 'conflict').length;
    if (no) {
      const by = [...new Set(data.cas.map((c) => c.payer).filter(Boolean))], one = no === 1;
      return [`${no === claims.length ? (one ? 'The claim was' : `All ${no} claims were`) : `${no} of ${claims.length} claims ${one ? 'was' : 'were'}`} rejected${by.length === 1 ? ` by ${by[0]}` : ''}. ${one ? 'It was' : 'They were'} returned before review, so ${one ? 'it' : 'they'} won't be paid until fixed and sent again.${hold ? ` ${hold} more ${hold === 1 ? 'has' : 'have'} a conflicting or unclear status. Check with the sender before you send ${hold === 1 ? 'that one' : 'those'} again.` : ''}`, 'is-bad'];
    }
    if (clash) return [`${clash} of ${C.plural(claims.length, 'claim')} ${clash === 1 ? 'has' : 'have'} conflicting statuses. Check with the sender of this answer before you send ${clash === 1 ? 'it' : 'them'} again.`, 'is-warn'];
    const recs = data.advice.flatMap((a) => a.records), off = recs.filter((x) => x.state === 'rejected').length;
    if (off) return [`${off} of ${C.plural(recs.length, 'record')} ${off === 1 ? 'was' : 'were'} rejected by the receiver's system. Don't count ${off === 1 ? 'it' : 'them'} as loaded until ${off === 1 ? 'it is' : 'they are'} fixed and sent again.`, 'is-bad'];
    if (conflicts) return [cap(CLASH) + (bad ? ` In the other groups, ${bad} of ${C.plural(sent, 'transaction')} ${bad === 1 ? 'was' : 'were'} rejected.` : '') + (unread.length ? ` ${cap(unreadText(unread))}` : ''), bad ? 'is-bad' : 'is-warn', true];
    if (data.nines.length && data.nines.every((n) => n.state === 'rejected' && !n.listed && !n.passed)) return ['The whole group was rejected. Nothing inside it got in.', 'is-bad', true];
    if (bad) {
      const unnamed = data.nines.reduce((t, n) => t + (n.conflict || (n.state === 'rejected' && !n.accepted) ? 0 : n.off - n.listed), 0);
      const held = !conflicts && bad === sets.filter((s) => s.state === 'rejected').length && sets.filter((s) => s.state === 'rejected').every((s) => s.sent && s.sent.type === '837') ? sets.reduce((t, s) => t + (s.state === 'rejected' ? s.sent.claims : 0), 0) : 0;
      return [`${bad} of ${C.plural(sent, 'transaction')} ${bad === 1 ? 'was' : 'were'} rejected for how ${bad === 1 ? 'it was' : 'they were'} built.${held ? ` ${bad === 1 ? 'It held' : 'They held'} ${C.plural(held, 'claim')}, and none got in.` : ` Nothing inside ${bad === 1 ? 'it' : `those ${bad}`} got in.`}${passed ? ` ${passed === 1 && sent - bad === 1 ? 'The other one' : passed} ${passed === 1 ? 'was' : 'were'} accepted.` : ''}${unnamed > 0 ? ` This answer doesn't name ${unnamed === bad ? (bad === 1 ? 'the rejected one' : 'the rejected ones') : `${unnamed} of the rejected ones`}.` : ''}${unread.length ? ` ${cap(unreadText(unread))}` : ''}`, 'is-bad', true];
    }
    if (unread.length && !claims.length && !recs.length) return [data.nines.every((n) => /^(accepted|noted)$/.test(n.state)) ? `The group was accepted, but ${unreadText(unread)}` : cap(unreadText(unread)), 'is-warn', true];
    if (data.nines.some((n) => n.state === 'partial')) return [`Only part of the file was accepted, and this answer does not say which part. Ask the receiver what was left out.`, 'is-bad'];
    if (recs.some((x) => x.state === 'partial')) return ['The receiver\'s system took only part of this. Check what was left out before you count it as loaded.', 'is-bad'];
    const blank = hold + recs.filter((x) => x.state === 'unclear').length;
    if (blank) return [`${blank} of ${C.plural(claims.length + recs.length, claims.length ? 'claim' : 'record')} ${blank === 1 ? 'has' : 'have'} no clear answer here. Don't count ${blank === 1 ? 'it' : 'them'} as accepted.`, 'is-warn'];
    if (wait) return [`${C.plural(wait, 'claim')} received, but not accepted yet. Keep ${wait === 1 ? 'it' : 'them'} open and wait for the next answer. Don't send ${wait === 1 ? 'it' : 'them'} again.`, 'is-warn'];
    if (claims.length) return [`${claims.length === 1 ? 'The claim was' : `All ${claims.length} claims were`} accepted for review. That does not mean approved or paid.`, 'is-ok'];
    if (recs.some((x) => x.state === 'noted')) return ['The receiver\'s system took this, but noted errors. Fix them before the next file.', 'is-warn'];
    if (recs.length) return ['The receiver\'s system took what this 824 lists. For enrollment, still check the member\'s coverage on the plan\'s side.', 'is-ok'];
    if (data.nines.some((n) => n.state === 'unclear')) return ['This answer has no clear accept or reject answer.', 'is-warn'];
    if (data.nines.length && data.nines.every((n) => n.name === '997')) return ['The basic X12 format passed. A 997 doesn\'t report on the stricter HIPAA guide rules, and it doesn\'t show that anything inside got in.', 'is-ok'];
    if (data.nines.length) return [data.nines.some((n) => n.type === 'BE') ? 'The file format passed. This does not show that any member was enrolled.' : data.nines.some((n) => n.type === 'HC') ? 'The file format passed. This does not show that any claim got in, so look for the 277CA next.' : 'The file format passed. This answers for the format only.', 'is-ok'];
    if (data.ta1.some((t) => t.state === 'unclear')) return ['This TA1 does not say clearly whether the envelope was accepted. Ask the receiver.', 'is-warn'];
    if (data.ta1.length) return ['The envelope could be read. This says nothing about what was inside it.', 'is-ok'];
    return ['This 277CA lists no claims.', 'is-warn'];
  }

  // ---- What went wrong most ----
  function reasons() {
    const groups = A.byReason(list), max = groups.length ? groups[0].count : 1, ul = $('rr-reasons');
    ul.textContent = '';
    const hit = list.filter((p) => p.reasons.length).length, kinds = [...new Set(list.map((p) => p.kind))], word = kinds.length > 1 ? 'item' : kinds[0] === 'ask' ? (data.asks.every((a) => a.type === '271') ? 'check' : 'request') : { claim: 'claim', record: 'record', set: 'transaction' }[kinds[0]] || 'item';
    $('rr-issues').textContent = `${C.plural(groups.reduce((t, g) => t + g.count, 0), 'issue')} across ${C.plural(hit, word)}. Select a reason to see only those.`;
    $('rr-reasons-box').hidden = groups.length < 2 || (max === 1 && list.length < 2);
    groups.slice(0, 8).forEach((g) => {
      const li = node('li'), b = node('button', 'o-' + g.owner), track = node('span', 'track'), bar = node('i');
      b.type = 'button'; b.dataset.key = g.key; b.setAttribute('aria-pressed', String(only === g.key));
      bar.style.width = g.count / max * 100 + '%'; track.appendChild(bar);
      b.append(node('b', '', g.short), track, node('span', 'amt', String(g.count)), node('span', 'rr-owner', A.OWNERS[g.owner]));
      b.setAttribute('aria-label', `${g.short}, ${g.count}, usually fixed by ${A.OWNERS[g.owner]}. Show only these.`);
      b.addEventListener('click', () => { only = only === g.key ? null : g.key; page = 0; reasons(); cards(); $('rr-said').textContent = only ? `Showing ${shown().length} of ${list.length}` : `Showing all ${list.length}`; const again = [...ul.querySelectorAll('button')].find((x) => x.dataset.key === g.key); if (again) again.focus(); });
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
    row(r.hold || r.follow ? 'Usually followed up by' : 'Usually fixed by', node('span', 'rr-owner', A.OWNERS[r.owner]));
    if (r.say) d.append(node('p', '', 'The payer says: ' + r.say));
    row('Look at', r.where);
    const next = node('span', '', r.next + ' ');
    if (r.link) { const a = node('a', '', 'Open X12\'s list'); a.href = r.link; next.append(a); }
    row('Next step', next);
    d.append(dl);
    if (r.sent) d.append(code('What you sent', r.sent.seg, r.personal, r.sent.line));
    d.append(code('What came back', r.seg, r.personal && /^([IA]K4|TED)$/.test(r.seg.id), r.line));
    (r.more || []).forEach((m) => d.append(code('What came back', m.seg, false, m.line)));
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
      if (p.answer) facts.push(p.answer);
      if (p.kind === 'set' && p.claims) facts.push(C.plural(p.claims, 'claim') + ' inside');
      head.append(node('span', 'rr-facts', facts.join(' · ')));
      li.append(head);
      if (p.confirm) li.append(node('p', 'rr-note', 'First, ' + p.confirm));
      if (data.sent && p.link === 'no') li.append(node('p', 'rr-note', 'Not found in the file you sent, so there is no original line to show.'));
      if (data.sent && p.link === 'twice') li.append(node('p', 'rr-note', 'This number appears more than once in the file you sent, so the original line can\'t be picked safely.'));
      // A card that is open because of a filter starts with the reasons that match it.
      const all = only ? [...p.reasons].sort((a, b) => hits(b) - hits(a)) : p.reasons;
      all.slice(0, PER_CARD).forEach((r) => li.append(reason(r)));
      if (all.length > PER_CARD) li.append(node('p', 'rr-reason', `The first ${PER_CARD} of ${all.length} errors are shown. Copy the fix list to get them all.`));
      ol.append(li);
    });
    $('rr-fix').hidden = !list.length;
    $('rr-filter').hidden = !only;
    $('rr-copy').textContent = only ? `Copy ${C.plural(all.length, 'matching item')}` : 'Copy the fix list';
    if (only) $('rr-filter-name').textContent = only.split('|')[1];
    $('rr-pager').hidden = all.length <= PAGE;
    $('rr-range').textContent = `${from + 1} to ${Math.min(from + PAGE, all.length)} of ${all.length}`;
    $('rr-prev').disabled = !page; $('rr-next').disabled = from + PAGE >= all.length;
  }

  // Everything without a card: accepted, received or answered. The columns follow the kind of answer.
  const ANSWER = { accepted: '✓ Accepted', noted: 'Accepted, errors noted', partial: 'Partly accepted', received: 'Received only' };
  function accepted() {
    const carded = new Set(list.map((p) => p.claim));
    const claims = data.cas.flatMap((c) => c.claims).concat(data.advice.flatMap((a) => a.records.map((x) => (x.id ? x : Object.assign(x, { id: x.set ? 'Transaction ' + x.set : '' }))))).filter((c) => !carded.has(c));
    const asks = data.asks.flatMap((a) => a.asks.filter((q) => !q.reasons.length).map((q) => ({ id: q.id, amount: null, payerNo: q.number, answer: q.answer })));
    const only278 = !claims.length && data.asks.every((a) => a.type === '278'), only271 = !claims.length && data.asks.every((a) => a.type === '271');
    rows = claims.concat(asks);
    const heads = only271 ? ['Check', 'Answer'] : only278 ? ['Request', 'Decision', 'Authorization reference'] : ['Claim or record', 'Answer', 'Payer reference', 'Amount'], tr = node('tr');
    heads.forEach((h) => { const th = node('th', '', h); th.scope = 'col'; tr.append(th); });
    $('rr-ok-head').textContent = ''; $('rr-ok-head').append(tr);
    $('rr-ok-box').hidden = !rows.length;
    $('rr-ok-count').textContent = rows.length;
    okRows(heads);
  }
  function okRows(heads) {
    const body = $('rr-ok'), from = okPage * OK_PAGE, labels = heads || [...$('rr-ok-head').querySelectorAll('th')].map((h) => h.textContent);
    body.textContent = '';
    rows.slice(from, from + OK_PAGE).forEach((c) => {
      const tr = node('tr'), cells = [c.id, c.answer || pickState(c.state), c.payerNo, c.amount === null ? '' : usd(c.amount)];
      labels.forEach((l, i) => { const td = node('td', '', cells[i] || 'Not given'); td.dataset.label = l; tr.append(td); });
      body.append(tr);
    });
    $('rr-ok-pager').hidden = rows.length <= OK_PAGE;
    $('rr-ok-range').textContent = `${from + 1} to ${Math.min(from + OK_PAGE, rows.length)} of ${rows.length}`;
    $('rr-ok-prev').disabled = !okPage; $('rr-ok-next').disabled = from + OK_PAGE >= rows.length;
  }
  const pickState = (k) => ANSWER[k] || 'Unclear';

  // Says whose file this is, so a sample is never mistaken for your own result.
  function source() {
    const count = (n, w) => (n ? C.plural(n, w) : ''), claims = data.cas.flatMap((c) => c.claims).length, recs = data.advice.flatMap((a) => a.records).length;
    const names = [data.ta1.length ? 'TA1' : '', ...new Set(data.nines.map((n) => n.name)), data.cas.length ? '277CA' : '', data.advice.length ? '824' : '', ...new Set(data.asks.map((a) => a.type))].filter(Boolean).join(', ');
    const of = (type) => data.asks.filter((a) => a.type === type).flatMap((a) => a.asks).length;
    return [origin, names, count(claims, 'claim'), count(recs, 'record'), claims || recs ? '' : count(data.nines.reduce((t, n) => t + n.total, 0), 'transaction'), count(of('271'), 'check'), count(of('278'), 'request'), data.repeats ? `${C.plural(data.repeats, 'exact repeat')} not counted` : '', data.sent ? (sampleSent ? 'sample original included' : 'original file included') : ''].filter(Boolean).join(' · ');
  }

  // What to do about sending again. Anything on hold is always called out, so no line tells you to resend it.
  function resend(r) {
    const say = [], has = (f) => list.some(f), hold = list.filter((p) => p.hold && p.kind === 'claim').length;
    const { bad, conflicts, unread } = totals();
    if (list.length && !bad && !conflicts && !unread.length && list.every((p) => p.noted)) return 'This was accepted, so don\'t send it again. Fix the cause before the next file, because the next one could be rejected.';
    if (has((p) => p.kind === 'claim' && !p.hold && !p.confirm)) say.push('Payers usually want only the rejected claims sent again, as new claims. Check the payer\'s instructions first. There is nothing to appeal, because no decision was made.');
    else if (r.ta1.some((t) => t.state === 'rejected' && !t.clash)) say.push('Fix the envelope, then send the whole file again.');
    else if (has((p) => p.kind === 'record' && !p.confirm)) say.push('Follow the receiver\'s guide for corrections. Some want only the rejected records again, and others want the whole file.');
    else if (has((p) => /^(set|group|all)$/.test(p.kind) && !p.noted && !p.hold && !p.confirm)) say.push('Send only the rejected part again, and follow the receiver\'s instructions.');
    if (hold) say.push(`Don't send ${hold === 1 ? 'the claim' : `the ${hold} claims`} with a conflicting or unclear status again until the sender of this answer explains it.`);
    if (r.clash) say.push('Where the same number has two different results, find out which answer is the latest before you send it again.');
    if (conflicts) say.push('Don\'t send a group again if the totals in its 999 or 997 don\'t agree with the list, until the receiver confirms the result.');
    if (unread.length) say.push(`Don't send ${unread.length === 1 ? `transaction ${unread[0].no}${inGroup(unread[0])}` : `the ${unread.length} transactions`} with an unclear status again until the receiver says whether ${unread.length === 1 ? 'it was' : 'they were'} accepted.`);
    const errs = (type) => r.asks.filter((a) => a.type === type).flatMap((a) => [...a.whole, ...a.asks]).filter((q) => !q.clash).flatMap((q) => q.reasons), can = (type) => errs(type).some((x) => x.ask === 'fix');
    if (can('271')) say.push('Correct the flagged fields and repeat the eligibility check. Then review the returned benefits for coverage.');
    if (can('278')) say.push('Correct the part of an authorization request that came back with an error, then ask again for that part only.' + (tally(r.asks.filter((a) => a.type === '278')).both ? ' Don\'t ask again for services the payer already approved or is still deciding.' : ''));
    if ([...errs('271'), ...errs('278')].some((x) => x.ask === 'wait')) say.push('Where the payer says to wait or not to send it again, do that instead.');
    if (r.asks.some((a) => a.type === '278' && a.asks.some((q) => q.refused))) say.push('For a request that was not approved, follow the payer\'s review steps instead.');
    return say.join(' ');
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
    $('rr-resend').textContent = resend(r);
    $('rr-source').textContent = source();
    ['271', '278'].forEach((t) => { $('rr-learn-' + t).hidden = !r.asks.some((a) => a.type === t); });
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
    run++; mark(k); origin = 'Sample';
    [box.value, sentBox.value] = SAMPLES[k]();
    sampleTop = box.value.slice(0, 106); sampleSent = !!sentBox.value;
    box.scrollTop = 0; $('rr-more').removeAttribute('open'); noteSent();
    explain(box.value, sentBox.value);
  }
  const noteSent = () => { $('rr-sent-on').textContent = sentBox.value.trim() ? 'Added' : 'Optional'; };

  form.addEventListener('submit', (e) => { e.preventDefault(); run++; explain(box.value, sentBox.value); });
  function dropSampleSent() { sampleTop = ''; if (sampleSent) sentBox.value = ''; sampleSent = false; }
  // Pasting your own answer over a sample drops the sample's sent file. Editing the sample keeps it.
  box.addEventListener('input', () => { if (sampleTop && box.value.slice(0, 106) !== sampleTop) dropSampleSent(); });
  sentBox.addEventListener('input', () => { sampleSent = false; });
  [box, sentBox].forEach((b) => b.addEventListener('input', () => { run++; mark(''); noteSent(); origin = 'Your pasted response'; wipe(); say(''); }));
  // A new answer file makes the old sent file stale, unless the visitor typed or opened that one too.
  file.addEventListener('change', () => { dropSampleSent(); noteSent(); openFile(file, box, () => { origin = 'Your file'; explain(box.value, sentBox.value); }); });
  sentFile.addEventListener('change', () => openFile(sentFile, sentBox, () => { sampleSent = false; noteSent(); if (box.value.trim()) explain(box.value, sentBox.value); }));
  who.addEventListener('change', () => { if (data) cards(); });
  $('rr-clear').addEventListener('click', () => { run++; box.value = sentBox.value = ''; mark(''); noteSent(); wipe(); say('Cleared.'); box.focus(); });
  $('rr-unfilter').addEventListener('click', () => { only = null; page = 0; reasons(); cards(); $('rr-said').textContent = `Showing all ${list.length}`; $('rr-fix-title').focus({ preventScroll: true }); });
  const turn = (n) => { page += n; cards(); $('rr-fix-title').scrollIntoView({ block: 'start' }); $('rr-fix-title').focus({ preventScroll: true }); };
  $('rr-view').addEventListener('click', () => { $('rr-source').scrollIntoView({ block: 'start' }); $('rr-source').focus({ preventScroll: true }); });
  const okTurn = (n) => { okPage += n; okRows(); $('rr-ok-title').scrollIntoView({ block: 'start' }); $('rr-ok-title').focus({ preventScroll: true }); };
  $('rr-ok-prev').addEventListener('click', () => okTurn(-1));
  $('rr-ok-next').addEventListener('click', () => okTurn(1));
  $('rr-prev').addEventListener('click', () => turn(-1));
  $('rr-next').addEventListener('click', () => turn(1));
  $('rr-copy').addEventListener('click', async () => {
    const items = shown();
    try { await navigator.clipboard.writeText(A.fixList(items)); $('rr-copied').textContent = `Copied ${C.plural(items.length, 'item')}`; } catch (e) { $('rr-copied').textContent = 'Your browser blocked the copy'; }
  });
  document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => {
    sample(b.dataset.sample);
    // On a phone the result starts below the first screen, so say what happened next to the button.
    $('rr-jump-text').textContent = status.textContent.split(/(?<=[.]) /)[0]; $('rr-jump').hidden = false; $('rr-jump').scrollIntoView({ block: 'nearest' });
  }));
  window.addEventListener('pagehide', () => { run++; box.value = sentBox.value = ''; wipe(); });
  window.addEventListener('pageshow', () => { if (!data) sample('mixed'); });
  $('rr-controls').disabled = false;
  sample('mixed');
})();
