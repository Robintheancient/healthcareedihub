// Code lookup on /free/code-lookup/. Everything runs in the browser: the code tables are
// downloaded in pieces and searched here. What people type is never put in the address or
// sent anywhere, because a search for a diagnosis is private.
(function () {
  var form = document.getElementById('code-form');
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var input = $('cq'), list = $('code-results'), status = $('code-status'), note = $('code-note'), more = $('code-more'), chips = $('code-filters');
  var base = form.getAttribute('data-base');
  var releases = JSON.parse(form.getAttribute('data-releases'));
  var SETS = ['icd10cm', 'icd10pcs', 'hcpcs', 'pos', 'taxonomy'];
  var PAGE = 25, INJURY = { s: 1, t: 1 };
  var d = new Date();
  var today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  var set = '', seq = 0, timer = 0, found = [], shown = 0, query = '';
  var cache = {};

  // The release in effect today, by the visitor's own date.
  function current(kind) {
    var r = releases[kind].filter(function (x) { return x.from <= today; });
    return r[r.length - 1] || releases[kind][0];
  }
  var ICD = current('icd10cm'), HC = current('hcpcs'), PCS = current('icd10pcs'), POS = releases.pos[0], TAX = current('taxonomy');

  function norm(s) { return s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  // Searchable text: small words go, so "replacement knee" is a phrase in "Replacement of Knee".
  function hay(s) { return ' ' + norm(s).replace(/\b(?:of|the|and|in|to|with|for|on|or|an?) /g, ''); }
  function get(path) {
    if (!cache[path]) {
      cache[path] = fetch(base + path).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
      cache[path].catch(function () { delete cache[path]; });
    }
    return cache[path];
  }
  var tables = {};
  function icd(part) { return icd10('icd10cm', ICD.id, part); }
  // Which diagnoses may be listed first, from the official guidelines and Medicare's claim editor (scripts/build_sequencing.py).
  var order = null;
  function sequencing() {
    return order ? Promise.resolve() : get('icd10cm/sequencing.json').then(function (t) { order = JSON.parse(t); });
  }
  function inGroup(name, code) { return order[name].some(function (p) { return code.indexOf(p) === 0; }); }
  function pcs(part) { return icd10('icd10pcs', PCS.id, part); }
  function icd10(kind, id, part) {
    var key = kind + part;
    if (!tables[key]) {
      tables[key] = Promise.all([get(kind + '/' + id + '/' + part + '.txt'), kind === 'icd10cm' ? sequencing() : null]).then(function (got) {
        var t = got[0];
        return t.trim().split('\n').map(function (l) {
          var f = l.split('\t');
          return { set: kind, code: f[0], bill: f[1] === '1', text: f[2], hay: hay(f[2]) };
        });
      });
      tables[key].catch(function () { delete tables[key]; });
    }
    return tables[key];
  }
  function hcpcs() {
    if (!tables.h) {
      tables.h = get('hcpcs/' + HC.id + '/all.txt').then(function (t) {
        return t.trim().split('\n').map(function (l) {
          var f = l.split('\t');
          return { set: 'hcpcs', code: f[0], mod: f[1] === 'm', text: f[2], added: f[3] || '', ended: f[4] || '', hay: hay(f[2]) };
        });
      });
      tables.h.catch(function () { delete tables.h; });
    }
    return tables.h;
  }
  function pos() {
    if (!tables.p) {
      tables.p = get('pos/' + POS.id + '/all.txt').then(function (t) {
        return t.trim().split('\n').map(function (l) {
          var f = l.split('\t');
          return { set: 'pos', code: f[0], text: f[2], desc: f[3], hay: hay(f[2]), more: hay(f[2] + ' ' + f[3]) };
        });
      });
      tables.p.catch(function () { delete tables.p; });
    }
    return tables.p;
  }
  function taxonomy() {
    if (!tables.t) {
      tables.t = get('taxonomy/' + TAX.id + '/all.txt').then(function (t) {
        return t.trim().split('\n').map(function (l) {
          var f = l.split('\t');
          return { set: 'taxonomy', code: f[0], text: f[2], path: [f[3], f[4], f[5]].filter(Boolean).join(' › '), section: f[6] || '', desc: f[7] || '', notes: f[8] || '',
            hay: hay(f[2]), more: hay([f[2], f[3], f[4], f[5], f[7]].join(' ')) };
        });
      });
      tables.t.catch(function () { delete tables.t; });
    }
    return tables.t;
  }
  function isTaxonomy(c) { return /^\d{3}[0-9A-Z]{0,7}$/.test(c); }
  function everyday() { return get('everyday-terms.json').then(JSON.parse); }

  function dotted(c) { return c.code.length > 3 && c.set === 'icd10cm' ? c.code.slice(0, 3) + '.' + c.code.slice(3) : c.code; }

  // ---- What was typed ----
  // ICD-10-PCS: seven letters and digits, never I or O. Any start of one counts once it has a digit in it.
  function isPcs(q) {
    var c = asCode(q);
    return q.indexOf('.') === -1 && !/\s/.test(q.trim()) && /^[0-9BCDFGHX][0-9A-HJ-NP-Z]{1,6}$/.test(c) && /\d/.test(c);
  }
  // Surgery (section 0) is stored by its first two characters, the rest by the first.
  function pcsPart(c) { return (c[0] === '0' ? c.slice(0, 2) : c[0]).toLowerCase(); }
  function asCode(q) { return q.toUpperCase().replace(/[\s.]/g, ''); }
  // "POS 11", "ICD-10: J45.909": a label pasted in front of a code. Only when a real code shape follows.
  var LABELS = [
    [/^(?:pos|place of service)(?: code)?\s*[:#-]?\s*(?=\d{2}$)/i, function () { return 'pos'; }],
    [/^(?:icd[- ]?10(?:[- ]?cm|[- ]?pcs)?|dx|diagnosis)(?: codes?)?\s*[:#-]?\s*(?=[a-z0-9.]{3,9}$)(?=\S*\d)/i, function (c, label) { return /pcs/i.test(label) || /^\d/.test(c) ? 'icd10pcs' : 'icd10cm'; }],
    [/^hcpcs(?: codes?)?\s*[:#-]?\s*(?=[a-z]\d{4}$)/i, function () { return 'hcpcs'; }],
    [/^cpt(?: codes?)?\s*[:#-]?\s*(?=\d{4}[0-9a-z]$)/i, function () { return ''; }],
    [/^(?:provider )?taxonomy(?: codes?)?\s*[:#-]?\s*(?=[a-z0-9]{10}$)/i, function () { return 'taxonomy'; }]
  ];
  function unlabel(q) {
    for (var i = 0; i < LABELS.length; i++) {
      var m = LABELS[i][0].exec(q);
      if (m) { var code = q.slice(m[0].length); return { code: code, set: LABELS[i][1](code, m[0]) }; }
    }
    return null;
  }
  function looksLikeCode(q) {
    var c = asCode(q);
    if (isPcs(q) || /^\d{2}$/.test(c) || (isTaxonomy(c) && !/\s/.test(q.trim()))) return true;
    return /^[A-Z](?:[0-9]|[A-Z][0-9])[0-9A-Z]{0,5}$/.test(c) && c.length < 8 && !/\s\S*[a-z]{2}/i.test(q.trim());
  }
  function elsewhere(q) {
    var c = asCode(q);
    if (/\./.test(q)) return null;
    if (/^\d{4}[0-9FTUM]$/.test(c)) return ['This looks like a CPT code.', ' CPT covers office visits, surgery, imaging and lab tests. The American Medical Association owns it and requires a license to show the descriptions, so it is not in this lookup. On a claim it goes in the same place as a HCPCS code: SV101 on the 837P, SV202 on the 837I, with qualifier HC.'];
    if (/^D\d{4}$/.test(c)) return ['A D and four digits is also the format of a dental (CDT) code.', ' The American Dental Association owns CDT and requires a license, so dental codes are not in this lookup. On a dental claim (837D) the code goes in SV301 with qualifier AD.'];
    return null;
  }

  // ---- Matching ----
  function stem(w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w; }
  var STOP = { a: 1, an: 1, the: 1, of: 1, 'in': 1, on: 1, and: 1, or: 1, 'with': 1, 'for': 1, to: 1, my: 1, is: 1, code: 1, codes: 1, icd: 1, hcpcs: 1, pcs: 1, diagnosis: 1 };
  function words(q) { return plain(q).map(stem); }
  function plain(q) {
    var w = norm(q).split(' ').filter(Boolean);
    var k = w.filter(function (x) { return !STOP[x]; });
    return k.length ? k : w;
  }
  // "broken arm" -> ["fracture humerus", ...]. The longest everyday phrase found is swapped; other words stay.
  // Plurals count ("heart attacks"), and so does another word order ("replacement knee"), but the typed order wins.
  function one(w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : stem(w); }
  function rewrites(q, terms) {
    var w = norm(q).split(' '), s = w.map(one), best = '', at = 0, size = 0, rank = 0;
    Object.keys(terms).forEach(function (k) {
      var kw = norm(k).split(' ').map(one), n = kw.length, same = kw.join(' '), mixed = kw.slice().sort().join(' ');
      for (var i = 0; i + n <= s.length; i++) {
        var part = s.slice(i, i + n), r = part.join(' ') === same ? 2 : part.sort().join(' ') === mixed ? 1 : 0;
        if (r && (r > rank || (r === rank && same.length > size))) { best = k; at = i; size = same.length; rank = r; }
      }
    });
    if (!best) return { alts: [], used: [] };
    var end = at + norm(best).split(' ').length;
    return {
      alts: terms[best].map(function (a) { return w.slice(0, at).concat(norm(a), w.slice(end)).join(' '); }),
      used: terms[best].filter(function (a) { return norm(a) !== norm(best); })
    };
  }
  var ASIDE = / (history|screening|family|exposure|newborn|resulting|sequela|stress|pathological|osteoporosis|torus|pregnancy|childbirth|puerperium|delivery|underlying|drug|assault|self|abortion|status|failure|rejection|following|infection)/g;
  function score(r, ws, phrase, rank, whole) {
    var s = rate(r, r.hay, ws, phrase, rank, whole);
    if (s < 0 && r.more) { s = rate(r, r.more, ws, phrase, rank, whole); if (s >= 0) s = Math.max(0, s - 250); }   // only in the long description
    return s;
  }
  function rate(r, text, ws, phrase, rank, whole) {
    // Short everyday words (flu, tia) must match whole words, or "flu" finds "fluid".
    for (var i = 0; i < ws.length; i++) if ((whole && ws[i].length < 4 ? (text + ' ').indexOf(' ' + ws[i] + ' ') : text.indexOf(' ' + ws[i])) === -1) return -1;
    var s = 1000 - Math.min(text.length, 400) - rank * 20;
    if (r.hay === ' ' + phrase && r.bill !== false && r.set !== 'taxonomy') s += 300;   // the description is exactly what was typed
    else if (r.hay.indexOf(' ' + phrase) === 0) s += 150; else if (r.hay.indexOf(' ' + phrase) !== -1) s += 80;
    if (/ unspecified| not otherwise| without complication| uncomplicated/.test(r.hay)) s += 45;   // the general code first
    if (/ (subsequent|sequela)/.test(r.hay)) s -= 40;
    var side = (r.hay.match(ASIDE) || []).some(function (w) { return (' ' + phrase).indexOf(w) === -1; });
    if (side) s -= 120;                    // special cases after the plain condition
    if (r.set === 'icd10pcs' && /^ (revision|removal|change) /.test(r.hay) && !/revision|removal|change/.test(phrase)) s -= 150;
    if (r.set === 'hcpcs' && (/^(M|G[89])\d/.test(r.code) || / mips specialty set/.test(r.hay))) s -= 100;   // quality-reporting codes
    if (r.bill === false) s -= 60;
    if (r.ended && r.ended < today) s -= 200;
    return s;
  }
  // Someone who types a kind of provider wants its taxonomy code; anyone else wants the condition or service first.
  var PROVIDER = /\b(doctor|physician|surgeon|nurse|therapist|specialist|dentist|pediatrician|psychiatrist|podiatrist|optometrist|obgyn|\w+ologist|allergist|primary care)s?$/i;
  function byWords(rows, tries, provider) {
    var out = [];
    rows.forEach(function (r) {
      var best = -1;
      tries.forEach(function (t) { var s = score(r, t.ws, t.phrase, t.rank, t.whole); if (s > best) best = s; });
      if (best >= 0) out.push({ r: r, s: r.set === 'taxonomy' ? Math.max(0, best + (provider ? 80 : -80)) : best });
    });
    return out;
  }
  function byCode(rows, c) {
    return rows.filter(function (r) { return r.code.indexOf(c) === 0; }).map(function (r) { return { r: r, s: r.code === c ? 1e6 : 0 }; });
  }

  // ---- Showing results ----
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function para(label, text) { var p = el('p'); p.appendChild(el('b', '', label)); p.appendChild(document.createTextNode(' ' + text)); return p; }
  // NUCC text carries <br/> and list tags: show them as separate lines, words untouched.
  function lines(s) { return s.split(/<\/?(?:br|ul|li)\s*\/?>/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function table(rows) {
    var t = el('table', 'stack code-where'), h = el('thead'), hr = el('tr'), b = el('tbody');
    ['Used as', 'Where', 'Looks like'].forEach(function (x) { var th = el('th', '', x); th.scope = 'col'; hr.appendChild(th); });
    h.appendChild(hr); t.appendChild(h);
    rows.forEach(function (r) {
      var tr = el('tr');
      r.forEach(function (x, i) { var td = el('td'); td.setAttribute('data-label', ['Used as', 'Where', 'Looks like'][i]); td.appendChild(i === 2 ? el('code', '', x) : document.createTextNode(x)); tr.appendChild(td); });
      b.appendChild(tr);
    });
    t.appendChild(b);
    return t;
  }
  function detail(r) {
    var box = el('div', 'code-detail');
    if (r.set === 'taxonomy') {
      box.appendChild(para('Group:', r.path + (r.section ? ' (' + r.section + ')' : '')));
      if (r.desc) lines(r.desc).forEach(function (x) { box.appendChild(el('p', '', x)); });
      box.appendChild(el('h3', '', 'Where it goes in the claim'));
      var who = [['Billing provider (837P and 837I)', 'Loop 2000A, PRV03', 'PRV*BI*PXC*' + r.code + '~']];
      if (r.section !== 'Non-Individual') who.push(
        ['Rendering provider (837P)', 'Loop 2310B, PRV03; loop 2420A for one service line', 'PRV*PE*PXC*' + r.code + '~'],
        ['Attending provider (837I)', 'Loop 2310A, PRV03', 'PRV*AT*PXC*' + r.code + '~']);
      box.appendChild(table(who));
      box.appendChild(para('Match it to the provider\u2019s NPI record.', 'Some payers use the taxonomy code to find the right provider record or contract, so a mismatch can hold up or deny a claim.'));
      if (r.notes) { box.appendChild(el('h3', '', 'NUCC notes')); lines(r.notes).forEach(function (x) { box.appendChild(el('p', 'code-src', x)); }); }
      box.appendChild(el('p', 'code-src', '\u00a9 2026 American Medical Association, published with the National Uniform Claim Committee. See the full notice below.'));
      return box;
    }
    if (r.set === 'pos') {
      box.appendChild(el('p', '', r.desc));
      box.appendChild(el('h3', '', 'Where it goes in the claim'));
      box.appendChild(table([
        ['Whole claim, professional (837P)', 'Loop 2300, CLM05, first part', 'CLM*…*' + r.code + ':B:1*…~'],
        ['One service line, only when it differs from the claim', 'Loop 2400, SV105', 'SV1*HC:[code]*…*' + r.code + '*…~']
      ]));
      box.appendChild(para('Not on hospital claims.', 'The 837I uses the same CLM05 spot for the type of bill, so 11 there means something else.'));
      return box;
    }
    if (r.bill === false) {
      box.appendChild(para('This is a heading, not a complete code.', 'A claim that carries it can be rejected because the ' + (r.set === 'icd10pcs' ? 'procedure code needs all seven characters.' : 'diagnosis needs more characters.')));
      var b = el('button', 'btn outline', 'Show the codes under ' + dotted(r)); b.type = 'button'; b.setAttribute('data-q', dotted(r));
      box.appendChild(b);
      return box;
    }
    if (r.set === 'icd10pcs') {
      box.appendChild(el('h3', '', 'Where it goes in the claim'));
      box.appendChild(table([
        ['Main procedure, inpatient hospital claim (837I)', 'Loop 2300, HI segment, qualifier BBR, with the procedure date', 'HI*BBR:' + r.code + ':D8:[date]~'],
        ['Other procedures, same claim', 'Loop 2300, a separate HI segment, qualifier BBQ', 'HI*BBQ:' + r.code + ':D8:[date]~']
      ]));
      box.appendChild(para('Inpatient hospital claims only.', 'The surgeon\u2019s own claim (837P) and outpatient hospital claims report the procedure with a CPT or HCPCS code on the service line.'));
      if (r.code[0] === '0') box.appendChild(para('How to read it.', 'Each of the seven characters has a job: section, body system, type of operation, body part, approach, device and qualifier. Z in the last two means none.'));
      return box;
    }
    if (r.set === 'icd10cm') {
      var ext = /^[VWXY]/.test(r.code), c = r.code;
      var second = !ext && inGroup('second', c), first = !ext && inGroup('first', c), usually = !ext && inGroup('usually', c);
      var notInpatient = !ext && inGroup('inpatient', c);
      var main = [['Main diagnosis' + (notInpatient ? ', but not for an inpatient hospital stay' : ' (837P and 837I)'), 'Loop 2300, HI01, qualifier ABK', 'HI*ABK:' + c + '~']];
      var extra = [
        ['Additional diagnosis on an 837P', 'Loop 2300, same HI segment, HI02 or later, qualifier ABF', 'HI*ABK:…*ABF:' + c + '~'],
        ['Additional diagnosis on an 837I', 'Loop 2300, a separate HI segment, qualifier ABF', 'HI*ABF:' + c + '~']
      ];
      box.appendChild(el('h3', '', 'Where it goes in the claim'));
      box.appendChild(table(ext ? [
        ['External cause, hospital or facility claim (837I)', 'Loop 2300, its own HI segment, qualifier ABN', 'HI*ABN:' + c + '~'],
        ['Additional diagnosis, professional claim (837P)', 'Loop 2300, HI02 or later, qualifier ABF', 'HI*ABK:…*ABF:' + c + '~']
      ] : second || usually ? extra : first ? main : main.concat(extra)));
      if (c.length > 3) box.appendChild(para('Drop the dot.', 'People write ' + dotted(r) + '; the file carries ' + c + '.'));
      if (ext) box.appendChild(para('Never the main diagnosis.', 'This code adds how, where or while doing what an injury or condition happened. The injury or condition itself goes first.'));
      else if (second) box.appendChild(para('Never the main diagnosis.', 'This code adds detail to another one. The condition it goes with is reported separately and goes first.'));
      else if (usually) box.appendChild(para('Usually an additional diagnosis.', 'This code adds a fact about the patient. The condition treated, or the reason for the visit, normally goes first.'));
      else {
        if (/^Z38/.test(c)) box.appendChild(para('Always first on the birth record.', 'It goes on the newborn\u2019s own claim for the birth stay, once. It never goes on the mother\u2019s claim, or on a claim from a hospital the baby is moved to.'));
        else if (first) box.appendChild(para('Only the main diagnosis.', 'The official guidelines do not allow it as an additional diagnosis' + (c[0] === 'Z' ? ', unless records from several visits on the same day are combined.' : '.')));
        if (notInpatient) box.appendChild(para('Not first on an inpatient stay.', 'Medicare\u2019s claim editor does not accept it as the main diagnosis of an inpatient hospital stay. For other visits, the official guidelines decide.'));
        else if (!first) box.appendChild(para('Order matters.', 'The main diagnosis is the main reason for the visit or stay. Some codes must follow another one: check the \u201ccode first\u201d notes in the official code book, which are not shown here.'));
        box.appendChild(para('Tie it to the service.', 'On an 837P, each service line points back to a diagnosis by its position in the HI segment (SV107): 1 means the first one.'));
      }
      return box;
    }
    if (r.ended && r.ended < today) box.appendChild(para('Ended ' + r.ended + '.', 'Use it only for service dates up to then.'));
    box.appendChild(el('h3', '', 'Where it goes in the claim'));
    if (r.mod) {
      box.appendChild(table([
        ['Modifier, professional claim (837P)', 'Loop 2400, SV101, after the procedure code', 'SV1*HC:[code]:' + r.code + '*…~'],
        ['Modifier, hospital or facility claim (837I)', 'Loop 2400, SV202, after the procedure code', 'SV2*[revenue code]*HC:[code]:' + r.code + '*…~']
      ]));
      box.appendChild(para('It never travels alone.', 'A modifier adds detail to the procedure code in front of it. A line can carry up to four.'));
    } else {
      box.appendChild(table([
        ['Service line, professional claim (837P)', 'Loop 2400, SV101, qualifier HC', 'SV1*HC:' + r.code + '*…~'],
        ['Service line, hospital or facility claim (837I)', 'Loop 2400, SV202, qualifier HC, next to a revenue code', 'SV2*[revenue code]*HC:' + r.code + '*…~']
      ]));
      if (/^J/.test(r.code)) box.appendChild(para('Drug codes often need the NDC too.', 'Many payers also want the National Drug Code, in loop 2410 (LIN03, qualifier N4).'));
      box.appendChild(para('You will see it again on the remittance.', 'The 835 reports the paid or denied line in SVC01 with the same HC qualifier.'));
    }
    return box;
  }
  function item(x, open) {
    var r = x.r, li = el('li', { icd10cm: 'is-dx', icd10pcs: 'is-px', hcpcs: 'is-hc', pos: 'is-pos', taxonomy: 'is-tax' }[r.set]), det = el('details'), sum = el('summary');
    sum.appendChild(el('span', 'code-id', dotted(r)));
    var body = el('span', 'code-text', r.text), tags = el('span', 'code-tags');
    tags.appendChild(el('span', 'code-kind', r.set === 'icd10cm' ? 'Diagnosis' : r.set === 'icd10pcs' ? 'Inpatient procedure' : r.set === 'taxonomy' ? 'Provider taxonomy' : r.set === 'pos' ? 'Place of service' : r.mod ? 'HCPCS modifier' : 'HCPCS'));
    if (r.bill != null) tags.appendChild(el('span', r.bill ? 'code-ok' : 'code-no', r.bill ? '✓ Complete code' : '✕ Needs more characters'));
    else if (r.ended && r.ended < today) tags.appendChild(el('span', 'code-no', '✕ Ended ' + r.ended));
    body.appendChild(tags); sum.appendChild(body); det.appendChild(sum);
    function fill() { if (!det.querySelector('.code-detail')) det.appendChild(detail(r)); }
    det.addEventListener('toggle', function () { if (det.open) fill(); });
    if (open) { fill(); det.open = true; }
    li.appendChild(det);
    return li;
  }
  function show(reset) {
    if (reset) { list.textContent = ''; shown = 0; }
    var next = found.slice(shown, shown + PAGE);
    next.forEach(function (x) { list.appendChild(item(x, reset && x.s === 1e6)); });
    shown += next.length;
    more.hidden = shown >= found.length;
    more.textContent = 'Show more (' + (found.length - shown).toLocaleString('en-US') + ' left)';
  }
  function sortFound() {
    found.sort(function (a, b) { return b.s - a.s || (a.r.code < b.r.code ? -1 : a.r.code > b.r.code ? 1 : 0); });
  }
  function say(extra) {
    var n = found.length;
    status.textContent = (n ? n.toLocaleString('en-US') + (n === 1 ? ' match' : ' matches') + ' for “' + query + '”.' : 'No matches for “' + query + '”.') + (extra ? ' ' + extra : '');
  }
  function tell(parts) {
    note.textContent = ''; note.hidden = !parts;
    if (parts) { var p = el('p'); p.appendChild(el('b', '', parts[0])); p.appendChild(document.createTextNode(parts[1])); note.appendChild(p); }
  }

  function pick(s) {
    set = s;
    Array.prototype.forEach.call(chips.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-set') === s)); });
  }
  function chip(s) { return chips.querySelector('button[data-set="' + s + '"]'); }
  var NAMES = {};
  SETS.forEach(function (s) { NAMES[s] = chip(s).textContent; });
  // When results come from other sets than the chosen one, mark theirs with a count and fade the chosen one: { hcpcs: 5 }.
  function mark(counts) {
    var any = Object.keys(counts).length > 0;
    SETS.forEach(function (s) {
      var none = any && s === set;
      var b = chip(s), old = b.querySelector('span');
      if (old) b.removeChild(old);
      b.classList.toggle('has-hits', !!counts[s]);
      b.classList.toggle('no-hits', none);
      if (none) b.appendChild(el('span', '', ' 0'));
      if (counts[s]) b.appendChild(el('span', '', ' ✓ ' + counts[s].toLocaleString('en-US')));
    });
  }

  // The tables of one code set that could hold this code.
  function codeTables(s, q, c) {
    var dot = q.indexOf('.') !== -1;   // a dot means a diagnosis
    if (s === 'icd10cm') return /^[A-Z]/.test(c) && ICD.parts.indexOf(c[0].toLowerCase()) !== -1 ? [icd(c[0].toLowerCase())] : [];
    if (s === 'icd10pcs') return isPcs(q) && PCS.parts.indexOf(pcsPart(c)) !== -1 ? [pcs(pcsPart(c))] : [];
    if (dot) return [];
    if (s === 'hcpcs') return [hcpcs()];
    if (s === 'pos') return /^\d{1,2}$/.test(c) ? [pos()] : [];
    return isTaxonomy(c) ? [taxonomy()] : [];
  }
  function wordTables(s) {
    return s === 'icd10cm' ? ICD.parts.map(icd) : s === 'icd10pcs' ? PCS.parts.map(pcs) : [s === 'hcpcs' ? hcpcs() : s === 'pos' ? pos() : taxonomy()];
  }
  // The chosen filter found nothing. Search the other sets and show what they have, good news first.
  // Resolves to true if there was something to show.
  function searchOthers(my, scope, tablesOf, match) {
    var others = scope ? SETS.filter(function (s) { return s !== scope; }) : [];
    if (!others.length) return Promise.resolve(false);
    status.textContent = 'Searching all code sets…';
    return Promise.all(others.map(function (s) {
      return Promise.all(tablesOf(s)).then(function (t) { return { set: s, hits: t.reduce(function (h, rows) { return h.concat(match(rows)); }, []) }; });
    })).then(function (all) {
      all = all.filter(function (x) { return x.hits.length; });
      if (my !== seq || !all.length) return false;
      var counts = {};
      all.forEach(function (x) { counts[x.set] = x.hits.length; found = found.concat(x.hits); });
      sortFound(); show(true); mark(counts);
      var n = found.length;
      status.textContent = '';
      status.className = 'search-status is-found';
      status.appendChild(el('b', '', all.length === 1 ? 'Found in ' + NAMES[all[0].set]
        : 'Found in ' + all.length + ' other code sets: ' + all.map(function (x) { return (/\((.+)\)/.exec(NAMES[x.set]) || [0, NAMES[x.set]])[1]; }).join(', ')));
      status.appendChild(document.createTextNode(' '));
      status.appendChild(el('span', '', n.toLocaleString('en-US') + (n === 1 ? ' match' : ' matches') + ' for “' + query + '”. ' + (scope === 'pos' && /^\d\d$/.test(query) ? query + ' is not an assigned place of service code' : 'Nothing in ' + NAMES[scope]) + ', so we searched all code sets.'));
      return true;
    });
  }

  function run() {
    // Full-width letters and digits, as typed on some keyboards, become ordinary ones.
    var my = ++seq, q = (input.value.normalize ? input.value.normalize('NFKC') : input.value).trim();
    var full = input.value.length >= input.maxLength, label = unlabel(q), scope = set;
    if (label) { q = label.code; scope = set || label.set; }
    query = q; found = []; more.hidden = true;
    status.className = 'search-status'; mark({});
    var other = q ? elsewhere(q) : null;
    tell(other || (label && label.set ? ['Read as:', ' ' + { pos: 'place of service', icd10cm: 'ICD-10-CM', icd10pcs: 'ICD-10-PCS', hcpcs: 'HCPCS', taxonomy: 'provider taxonomy' }[label.set] + ' code ' + q.toUpperCase() + '.'] : full ? ['The box holds ' + input.maxLength + ' characters.', ' Anything after that was cut off.'] : null));
    var size = norm(q).replace(/ /g, '').length;
    if (size < 2) {
      list.textContent = '';
      status.textContent = !q ? '' : size ? 'Keep typing: two letters or more.' : 'Type a code, such as J45.909, or a word in English, such as asthma.';
      return;
    }
    status.textContent = 'Searching…';
    var fail = function () { if (my === seq) { list.textContent = ''; status.textContent = 'The code tables could not load. Check your connection and try again.'; } };

    // A misplaced or doubled dot is forgiven, but say how the code is written.
    function dots() {
      var c = asCode(q), typed = q.replace(/\s/g, '');
      if (typed.indexOf('.') === -1 || c.length < 3 || /^[^.]{3}\.[^.]*$/.test(typed)) return;
      tell(['Check the dot.', ' An ICD-10-CM code has one dot, after the third character: ' + c.slice(0, 3) + (c.length > 3 ? '.' + c.slice(3) : '') + '.']);
    }
    function twins() {
      if (found.filter(function (x) { return x.s === 1e6; }).length > 1) tell(['The same characters mean two things.', ' ' + asCode(q) + ' is a code in more than one set. In a claim, its position and qualifier tell them apart.']);
    }
    if (looksLikeCode(q)) {
      var c = asCode(q), jobs = [], dot = q.indexOf('.') !== -1;
      (scope ? [scope] : SETS).forEach(function (s) { jobs = jobs.concat(codeTables(s, q, c)); });
      Promise.all(jobs).then(function (t) {
        if (my !== seq) return;
        t.forEach(function (rows) { found = found.concat(byCode(rows, c)); });
        if (!found.length) {
          return searchOthers(my, scope, function (s) { return codeTables(s, q, c); }, function (rows) { return byCode(rows, c); }).then(function (shownOthers) {
            if (my !== seq) return;
            if (shownOthers) { twins(); dots(); return; }
            // B12 or H1N1 looks like a code but is not one: search it as a word instead.
            if (!other && !dot && c.length < 5) { byWord(); return; }
            show(true);
            if (other) status.textContent = '';
            else say('It may be mistyped, retired, or from a code set this lookup does not have.');
          });
        }
        sortFound(); show(true);
        if (scope && other) tell(null);   // the chosen set has it, so the note about CPT or CDT would only distract
        twins(); dots();
        say('');
      }).catch(fail);
      return;
    }
    if (other) { list.textContent = ''; status.textContent = ''; return; }
    byWord();

    function byWord() {

    // Words. Injuries (two thirds of ICD-10-CM is S and T codes) and inpatient procedures come second, because they are the biggest tables.
    everyday().then(function (terms) {
      var text = q.replace(/\bicd[- ]?10(?:[- ]?(?:cm|pcs))?\b/ig, ' ');   // "asthma icd 10" is a search for asthma
      if (!norm(text)) text = q;
      var rw = rewrites(text, terms);
      var tries = [text].concat(rw.alts).map(function (x, i) { return { ws: words(x), phrase: plain(x).join(' '), rank: i ? i - 1 : rw.alts.length ? 8 : 0, whole: i === 0 && rw.alts.length > 0 }; });
      if (rw.used.length) tell(['Medical wording:', ' also searched for ' + rw.used.join(', ') + '.']);
      var letters = !scope || scope === 'icd10cm' ? ICD.parts : [];
      var procs = !scope || scope === 'icd10pcs' ? PCS.parts : [];
      var first = letters.filter(function (p) { return !INJURY[p]; }).map(icd);
      if (!scope || scope === 'hcpcs') first.push(hcpcs());
      if (!scope || scope === 'pos') first.push(pos());
      if (!scope || scope === 'taxonomy') first.push(taxonomy());
      // A two-character modifier such as RT or LT is also a word search.
      var mod = /^[a-z][a-z0-9]$/i.test(q) ? q.toUpperCase() : '';
      function hitsIn(rows) {
        var hits = byWords(rows, tries, PROVIDER.test(q.trim()));
        if (mod) {
          hits = hits.filter(function (x) { return x.r.code !== mod; });
          rows.forEach(function (r) { if (r.mod && r.code === mod) hits.push({ r: r, s: 1e6 }); });
        }
        return hits;
      }
      function add(t) {
        t.forEach(function (rows) { found = found.concat(hitsIn(rows)); });
        sortFound();
      }
      function done() {
        if (found.length) { say(''); return; }
        return searchOthers(my, scope, wordTables, hitsIn).then(function (shownOthers) {
          if (my === seq && !shownOthers) say('Try fewer or simpler words.');
        });
      }
      return Promise.all(first).then(function (t) {
        if (my !== seq) return;
        add(t); show(true);
        var rest = letters.filter(function (p) { return INJURY[p]; }).map(function (p) { return function () { return icd(p); }; })
          .concat(procs.map(function (p) { return function () { return pcs(p); }; }));
        if (!rest.length) return done();
        if (letters.length) say('Checking ' + (procs.length ? 'injuries and inpatient procedures…' : 'injury codes…'));
        else status.textContent = 'Searching…';
        return Promise.all(rest.map(function (f) { return f(); })).then(function (t2) {
          if (my !== seq) return;
          if (list.querySelector('details[open]')) {      // someone is already reading: keep what is on screen, add below
            var kept = found.slice(0, shown); found = found.slice(shown);
            add(t2); found = kept.concat(found); shown = kept.length;
            more.hidden = shown >= found.length;
            more.textContent = 'Show more (' + (found.length - shown).toLocaleString('en-US') + ' left)';
          } else { add(t2); show(true); }
          return done();
        });
      });
    }).catch(fail);
    }
  }

  // After Look up or an example, bring the search box to the top if the answer would start off screen. Typing never scrolls.
  function reveal() {
    var h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    if (status.getBoundingClientRect().top > h - 160) form.scrollIntoView({ block: 'start' });
    else input.scrollIntoView({ block: 'nearest' });
  }
  function look(q) { input.value = q; run(); reveal(); }
  form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); run(); if (input.value.trim()) reveal(); });
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 250); });
  $('code-try').addEventListener('click', function (e) { var b = e.target.closest('[data-q]'); if (b) { pick(''); look(b.getAttribute('data-q')); } });   // an example must always find something
  list.addEventListener('click', function (e) { var b = e.target.closest('button[data-q]'); if (b) look(b.getAttribute('data-q')); });
  more.addEventListener('click', function () { show(false); });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-set]'); if (!b) return;
    pick(b.getAttribute('data-set'));
    run();
  });
  // The page may have been built before the latest switchover, so name the releases by today's date.
  $('code-release').textContent = 'In effect today: ICD-10-CM ' + ICD.label + ', ICD-10-PCS ' + PCS.label + ' and HCPCS ' + HC.label + '.';
  if (input.value) run();   // text kept by the browser after Back
})();
