// Test file maker, part 1: builds a matched 834, 837P and 835 for the same made-up people. Pure functions: settings in, files out.
// The same settings always give the same files. Amounts are whole cents. No page access, no network, no storage.
(function (root) {
  'use strict';
  const LAST = 'Abbott Barlow Castell Dunmore Ellery Farrow Gantry Holloway Ingram Jessup Kerrigan Lockhart Marlowe Norwood Oakes Prescott Quillen Radley Sandoval Thorne Underhill Vance Whitlock Yates Zeller Ashdown Bellamy Corwin Draper Easton Fenwick Garrick Hollis Ivers Jardine Keswick Langford Merritt Nolan Osgood Pell Quimby Rowan Selby Tilden Upton Verity Winslow Yarrow Zane'.split(' ');
  const FIRST = { F: 'Ada Bella Cora Dina Elsa Faye Gwen Hana Iris June Kira Lena Mara Nora Opal'.split(' '), M: 'Alan Boyd Carl Dean Evan Finn Glen Hugo Ivan Joel Kurt Liam Milo Neil Omar'.split(' ') };
  const STREET = 'Fable Court,Sample Way,Placeholder Lane,Mockup Drive,Pretend Road'.split(',');
  // Public HCPCS Level II codes only. CPT codes are licensed by the AMA, so none are used.
  const ADULT = [{ dx: 'E119', lines: [['G0108', 2, 13000, 9120], ['S9470', 1, 11000, 7450]] }, { dx: 'Z1331', lines: [['G0444', 1, 6500, 4285]] }, { dx: 'E669', lines: [['G0447', 1, 7800, 5240]] }, { dx: 'Z713', lines: [['S9470', 1, 11000, 7450]] }];
  const CHILD = [{ dx: 'J45909', lines: [['S9441', 1, 9500, 6325]] }, { dx: 'Z713', lines: [['S9470', 1, 11000, 7450]] }];
  const PLAN = 'LONE PEAK HEALTH PLAN', PLAN_ID = 'LONEPEAKHP', CLINIC = 'WESTLAKE PRIMARY CARE', CLINIC_ID = 'WESTLAKEPC', NPI = '1234567877', DOCTOR = 'NM1*82*1*CRUZ*ELENA****XX*1234567885', GROUP = '77001';

  const VERSION = '1.1'; // Raise this whenever the same settings would give different files.
  const NAME = { 834: '834', 837: '837P', 835: '835' };
  const RULE = 'Fictional data. ISA15 = T. For test systems only.';
  const MISTAKES = {
    'date': { file: '834', at: 'DMG02', label: 'Birth date that doesn\'t exist (February 30)', expect: 'The date has the right format, so counting segments won\'t find it. A check of the values should. A receiver might return a 999 that points to this DMG segment, or hold the member record for review.' },
    'count': { file: '837', at: 'SE01', label: 'Segment count one too high', expect: 'A receiver would normally return a 999 that rejects the transaction. None of its claims should reach adjudication.' },
    'total': { file: '837', at: 'CLM02', label: 'Claim total $10 more than its lines', expect: 'The structure is fine, but the amounts don\'t add up. A balancing check should reject the claim, in a 999 or a 277CA depending on the payer.' },
    'member': { file: '837', at: 'NM109', label: 'One character missing from a subscriber ID', expect: 'The ID differs from enrollment, but a format check can still pass. Compare the 837P subscriber ID with the 834, then check the response. A receiver might accept the file in a 999 and reject the claim in a 277CA because the member can\'t be found. Some payers accept the claim and deny it later.' },
    'control': { file: '837', at: 'IEA02', label: 'Closing interchange number doesn\'t match', expect: 'A receiver might return a TA1 that rejects the whole interchange, so nothing inside it is processed.' },
    'payment': { file: '835', at: 'BPR02', label: 'Payment $10 more than its claims', expect: 'The receiving system should stop the file before it posts any payments.' },
  };

  // Says what is wrong with the settings, or null. Nothing may be made or saved while there is a problem.
  function problem(o) {
    if (!Number.isInteger(o.members) || o.members < 1 || o.members > 50) return { field: 'members', text: 'Enter a whole number of people from 1 to 50.' };
    if (!/^20[2-4]\d-\d\d-\d\d$/.test(o.start) || isNaN(new Date(o.start + 'T00:00:00Z')) || new Date(o.start + 'T00:00:00Z').toISOString().slice(0, 10) !== o.start) return { field: 'start', text: 'Enter a start date from 2020 to 2049.' };
    // With nothing paid, the 835 is a notice only (BPR01 H, BPR04 NON) and BPR02 has to be 0. Adding $10 would break two rules at once.
    if (o.mistake === 'payment' && o.outcome === 'denied') return { field: 'mistake', text: 'This mistake needs at least one paid claim. With every claim denied, the extra $10 would break a second rule too.', fix: 'paid' };
    if (!Number.isInteger(o.set) || o.set < 1 || o.set > 9999) return { field: 'set', text: 'Enter a whole set number from 1 to 9999.' };
    return null;
  }

  function random(seed) { // mulberry32
    let a = seed * 7919;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const pad = (n, w) => String(n).padStart(w, '0');
  const amt = (c) => { const s = (Math.abs(c) / 100).toFixed(2).replace(/\.?0+$/, ''); return (c < 0 ? '-' : '') + s; };
  const day = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
  const plus = (d, n) => new Date(d.getTime() + n * 86400000);
  const weekday = (d) => { while (d.getUTCDay() % 6 === 0) d = plus(d, 1); return d; };

  function people(o) {
    const r = random(o.set), pick = (a) => a[Math.floor(r() * a.length)];
    const mix = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const last = mix(LAST), first = { F: mix(FIRST.F), M: mix(FIRST.M) }, out = [], year = Number(o.start.slice(0, 4)), start = new Date(o.start + 'T00:00:00Z');
    let sub = null;
    for (let i = 0; i < o.members; i++) {
      const child = o.children && i % 3 === 1, sex = r() < 0.5 ? 'F' : 'M', no = pad(o.set, 4) + pad(i + 1, 3);
      const p = { i, child, sex, first: first[sex][i % 15].toUpperCase(), last: child ? sub.last : last[i].toUpperCase(), id: child ? sub.id : 'TM' + no, claim: 'TC' + no, payerClaim: 'LP' + no };
      p.dob = String(year - (child ? 6 + Math.floor(r() * 10) : 26 + Math.floor(r() * 36))) + pad(1 + Math.floor(r() * 12), 2) + pad(1 + Math.floor(r() * 28), 2);
      p.street = child ? sub.street : (100 + Math.floor(r() * 899)) + ' ' + pick(STREET).toUpperCase();
      if (child) { p.sub = sub; sub.kids = 1; } else sub = p;
      const care = pick(child ? CHILD : ADULT);
      p.dx = care.dx;
      p.date = day(weekday(plus(start, 6 + Math.floor(r() * 18))));
      p.denied = o.outcome === 'denied' || (o.outcome === 'mix' && (i % 3 === 2 || (o.members === 2 && i === 1)));
      const copay = child || r() < 0.5;
      p.lines = care.lines.map(([code, units, billed, allowed], n) => {
        const l = { code, units, billed, allowed, cas: [], paid: 0 };
        if (p.denied) { l.allowed = 0; l.cas.push(['CO', [['197', billed]]]); return l; }
        const owes = copay ? (n ? [] : [['3', 3000]]) : n ? [['2', Math.round(allowed * 0.2)]] : [['1', 2500], ['2', Math.round((allowed - 2500) * 0.2)]];
        l.cas.push(['CO', [['45', billed - allowed]]]);
        if (owes.length) l.cas.push(['PR', owes]);
        l.owes = owes.reduce((t, x) => t + x[1], 0);
        l.paid = allowed - l.owes;
        return l;
      });
      const sum = (k) => p.lines.reduce((t, l) => t + (l[k] || 0), 0);
      p.billed = sum('billed'); p.allowed = sum('allowed'); p.owes = sum('owes'); p.paid = sum('paid'); p.off = p.billed - p.allowed;
      out.push(p);
    }
    return out;
  }

  // Wraps a transaction in its envelopes. Each segment remembers which person it belongs to (who), so the page can highlight it.
  function wrap(kind, o, body, from, to, date, gs, version) {
    const n = pad(o.set * 10 + { 834: 1, 837: 2, 835: 3 }[kind], 9), short = String(Number(n)), side = (x) => x.padEnd(15), segs = [];
    const add = (t, who) => segs.push({ t, who: who === undefined ? null : who });
    add(`ISA*00*${' '.repeat(10)}*00*${' '.repeat(10)}*ZZ*${side(from)}*ZZ*${side(to)}*${date.slice(2)}*1030*^*00501*${n}*0*T*:`);
    add(`GS*${gs}*${from}*${to}*${date}*1030*${short}*X*${version}`);
    // The 5010 835 names its guide in GS08 only, so its ST line has no third value.
    add(kind === '835' ? `ST*${kind}*0001` : `ST*${kind}*0001*${version}`);
    body(add);
    add(`SE*${segs.length - 1}*0001`);
    add(`GE*1*${short}`);
    add(`IEA*1*${n}`);
    return segs;
  }

  function make(o) {
    const wrong = problem(o);
    if (wrong) throw new Error(wrong.text);
    const list = people(o), start = new Date(o.start + 'T00:00:00Z'), from = day(start);
    const sent = list.map((p) => p.date).sort().pop(), later = (n) => day(weekday(plus(new Date(sent.replace(/(....)(..)(..)/, '$1-$2-$3') + 'T00:00:00Z'), n)));
    const d834 = day(weekday(plus(start, -16))), d837 = later(1), d835 = later(14), total = list.reduce((t, p) => t + p.paid, 0), no = pad(o.set, 4);

    const f834 = wrap('834', o, (add) => {
      add(`BGN*00*TE${no}*${d834}*1030****2`); add(`REF*38*${GROUP}`);
      add('N1*P5*CEDAR RIDGE LOGISTICS LLC*FI*070000001'); add(`N1*IN*${PLAN}*FI*070000002`);
      list.forEach((p) => {
        const a = (t) => add(t, p.i);
        a(p.child ? 'INS*N*19*021*28*A' : 'INS*Y*18*021*28*A***FT');
        a('REF*0F*' + p.id); a('REF*1L*' + GROUP); a('DTP*356*D8*' + from);
        a(`NM1*IL*1*${p.last}*${p.first}`);
        if (!p.child) { a('PER*IP**TE*51255501' + pad(p.i % 100, 2)); a('N3*' + p.street); a('N4*AUSTIN*TX*78701'); }
        a(`DMG*D8*${p.dob}*${p.sex}`);
        a('HD*021**HLT*PPO GOLD' + (p.child ? '' : p.kids ? '*ECH' : '*EMP')); a('DTP*348*D8*' + from);
      });
    }, 'CEDARRIDGE', PLAN_ID, d834, 'BE', '005010X220A1');

    const f837 = wrap('837', o, (add) => {
      add(`BHT*0019*00*TB${no}*${d837}*1030*CH`);
      add(`NM1*41*2*${CLINIC}*****46*${CLINIC_ID}`); add('PER*IC*BILLING OFFICE*TE*5125550190'); add(`NM1*40*2*${PLAN}*****46*LPHP1`);
      add('HL*1**20*1'); add(`NM1*85*2*${CLINIC}*****XX*${NPI}`); add('N3*2200 EXAMPLE PARKWAY'); add('N4*AUSTIN*TX*787010001'); add('REF*EI*070000007');
      let hl = 1;
      list.forEach((p) => {
        const a = (t) => add(t, p.i), s = p.sub || p, home = () => { a('N3*' + p.street); a('N4*AUSTIN*TX*78701'); a(`DMG*D8*${p.dob}*${p.sex}`); };
        a(`HL*${++hl}*1*22*${p.child ? 1 : 0}`); a(`SBR*P*${p.child ? '' : 18}*${GROUP}******CI`); a(`NM1*IL*1*${s.last}*${s.first}****MI*${p.id}`);
        if (!p.child) home();
        a(`NM1*PR*2*${PLAN}*****PI*LPHP1`);
        if (p.child) { a(`HL*${++hl}*${hl - 1}*23*0`); a('PAT*19'); a(`NM1*QC*1*${p.last}*${p.first}`); home(); }
        a(`CLM*${p.claim}*${amt(p.billed)}***11:B:1*Y*A*Y*Y`); a('HI*ABK:' + p.dx); a(DOCTOR);
        p.lines.forEach((l, n) => { a(`LX*${n + 1}`); a(`SV1*HC:${l.code}*${amt(l.billed)}*UN*${l.units}***1`); a('DTP*472*D8*' + p.date); });
      });
    }, CLINIC_ID, PLAN_ID, d837, 'HC', '005010X222A1');

    const f835 = wrap('835', o, (add) => {
      add(total ? `BPR*I*${amt(total)}*C*ACH*CCP*01*999000003*DA*1234500001*1070000002**01*999000002*DA*9876500001*${d835}` : `BPR*H*0*C*NON************${d835}`);
      add(`TRN*1*TT${no}*1070000002`); add('DTM*405*' + d835);
      add('N1*PR*' + PLAN); add('N3*PO BOX 4400'); add('N4*SALT LAKE CITY*UT*84101'); add('PER*BL*EDI SUPPORT*TE*8005550142');
      add(`N1*PE*${CLINIC}*XX*${NPI}`); add('REF*TJ*070000007'); add('LX*1');
      list.forEach((p) => {
        const a = (t) => add(t, p.i);
        a(`CLP*${p.claim}*1*${amt(p.billed)}*${amt(p.paid)}*${p.owes ? amt(p.owes) : ''}*12*${p.payerClaim}*11*1`);
        if (p.child) { a(`NM1*QC*1*${p.last}*${p.first}`); a(`NM1*IL*1*${p.sub.last}*${p.sub.first}****MI*${p.id}`); } else a(`NM1*QC*1*${p.last}*${p.first}****MI*${p.id}`);
        a(DOCTOR); a('DTM*050*' + d837);
        p.lines.forEach((l) => {
          a(`SVC*HC:${l.code}*${amt(l.billed)}*${amt(l.paid)}**${l.units}`); a('DTM*472*' + p.date);
          l.cas.forEach(([g, codes]) => a(`CAS*${g}*` + codes.map(([c, v]) => `${c}*${amt(v)}`).join('**')));
          if (l.allowed) a('AMT*B6*' + amt(l.allowed));
        });
      });
    }, PLAN_ID, CLINIC_ID, d835, 'HP', '005010X221A1');

    const files = { 834: f834, 837: f837, 835: f835 }, m = MISTAKES[o.mistake];
    let bad = null;
    if (m) {
      const segs = files[m.file], find = (re) => segs.findIndex((s) => re.test(s.t));
      const swap = (i, re, to) => { const was = segs[i].t; segs[i].t = was.replace(re, to); segs[i].bad = true; const el = Number(m.at.slice(-2)), before = was.split('*')[el], after = segs[i].t.split('*')[el];
        bad = { file: m.file, name: NAME[m.file], segment: i + 1, el, at: m.at, before, after, who: segs[i].who, was, now: segs[i].t, label: m.label, expect: m.expect };
        if (o.mistake === 'total' || o.mistake === 'payment') bad.sums = { right: before, wrong: after, from: o.mistake === 'total' ? 'The service lines add up to' : 'The claims were paid' };
      };
      if (o.mistake === 'date') swap(find(/^DMG/), /(\*\d{4})\d{4}/, '$10230');
      if (o.mistake === 'count') swap(find(/^SE\*/), /^SE\*(\d+)/, (_, n) => 'SE*' + (Number(n) + 1));
      if (o.mistake === 'total') swap(find(/^CLM/), /^(CLM\*\w+\*)[\d.]+/, '$1' + amt(list[0].billed + 1000));
      if (o.mistake === 'member') swap(find(/^NM1\*IL/), /\d$/, '');
      if (o.mistake === 'control') swap(find(/^IEA/), /\d$/, (d) => (Number(d) + 1) % 10);
      if (o.mistake === 'payment') swap(find(/^BPR/), /^(BPR\*\w\*)[\d.]+/, '$1' + amt(total + 1000));
    }
    const add = (k) => list.reduce((t, p) => t + p[k], 0);
    return { settings: { ...o }, people: list, files, bad, off: add('off'), owes: add('owes'), billed: list.reduce((t, p) => t + p.billed, 0), paid: total, denied: list.filter((p) => p.denied).length };
  }

  const text = (segs, oneLine) => segs.map((s) => s.t + '~').join(oneLine ? '' : '\r\n') + (oneLine ? '' : '\r\n');
  const iso = (d) => d.replace(/(....)(..)(..)/, '$1-$2-$3');
  const codes = (p) => { const seen = new Map(); p.lines.forEach((l) => l.cas.forEach(([g, c]) => c.forEach(([r, v]) => seen.set(g + '-' + r, (seen.get(g + '-' + r) || 0) + v)))); return [...seen]; };
  const cell = (c) => /[",\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : String(c);
  // One row for each person, always. The planted mistake repeats on every row, so no row is ever without a person.
  function key(set) {
    const b = set.bad, plan = b ? [b.name, b.segment, b.at, b.before, b.after, b.label] : ['', '', '', '', '', 'None'];
    const rows = [['Last name', 'First name', 'Relationship', 'Subscriber ID', 'Birth date', 'Claim ID', 'Service date', 'Procedure codes', 'Billed', 'Adjustments', 'Allowed', 'Member owes', 'Plan pays', 'Clean result', 'Adjustment codes', 'Mistake is on this person', 'Mistake file', 'Mistake segment number', 'Mistake element', 'Correct value', 'Value in file', 'Planted mistake']];
    set.people.forEach((p) => rows.push([p.last, p.first, p.child ? 'Child' : 'Subscriber', p.id, iso(p.dob), p.claim, iso(p.date), p.lines.map((l) => l.code).join(' '), ...[p.billed, p.off, p.allowed, p.owes, p.paid].map((c) => (c / 100).toFixed(2)), p.denied ? 'Denied' : 'Paid', codes(p).map((c) => c[0]).join(' '), b && b.who === p.i ? 'Yes' : 'No', ...plan]));
    return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  // Every setting is in the name, so two different sets never share one.
  const stem = (o) => `test-set-${pad(o.set, 4)}-${o.members}-${o.members === 1 ? 'person' : 'people'}${o.children ? '' : '-no-children'}-${o.outcome}-${o.start}`;
  const fileName = (set, kind) => `${stem(set.settings)}-${NAME[kind]}${set.bad && set.bad.file === kind ? '-mistake-' + set.settings.mistake : ''}.txt`;
  function manifest(set, oneLine) {
    const o = set.settings, b = set.bad;
    return [RULE, '', 'To make this set again, enter these settings at https://healthcareedihub.com/free/test-file-maker/',
      `Set number: ${o.set}`, `People: ${o.members}`, `Coverage starts: ${o.start}`, `Include children: ${o.children ? 'Yes' : 'No'}`, `Claims: ${{ paid: 'All paid', mix: 'Mix', denied: 'All denied' }[o.outcome]}`, `Planted mistake: ${b ? b.label : 'None'}`, `Whole file on one line: ${oneLine ? 'Yes' : 'No'}`, `Test file maker version: ${VERSION} (another version may give different files)`,
      ...(b ? ['', 'The mistake', `File: ${b.name}`, `Segment: ${b.segment}, element ${b.at}`, `Correct value: ${b.before}`, `Value in the file: ${b.after}`, `What to expect: ${b.expect}`] : []),
      '', 'Files', ...['834', '837', '835'].map((k) => fileName(set, k)), stem(o) + '-answer-key.csv'].join('\r\n') + '\r\n';
  }
  // [name, text] for everything in the full download.
  const bundle = (set, oneLine) => [...['834', '837', '835'].map((k) => [fileName(set, k), text(set.files[k], oneLine)]), [stem(set.settings) + '-answer-key.csv', key(set)], ['settings.txt', manifest(set, oneLine)]];
  root.TestFiles = { make, problem, text, key, codes, iso, stem, fileName, manifest, bundle, MISTAKES, NAME, VERSION };
})(globalThis);
