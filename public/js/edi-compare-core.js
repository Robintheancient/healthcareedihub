// EDI file compare, part 1: lines up two files segment by segment. Pure functions: two texts in, rows out.
// No page access, no network, no storage. Files are read by edi-check-core.js. Tested by scripts/test-edi-compare.mjs.
(function (root) {
  // Elements that normally change every time a file is created: control numbers, run dates and times, run references.
  var RUN = { ISA: [9, 10, 13], IEA: [2], GS: [4, 5, 6], GE: [2], ST: [2], SE: [2], BHT: [3, 4, 5], BGN: [2, 3, 4] };
  // In these segments the first element says what the rest means, so REF*EI and REF*0F are different things.
  var QUALIFIED = { REF: 1, DTP: 1, DTM: 1, NM1: 1, N1: 1, AMT: 1, QTY: 1, CAS: 1, SBR: 1, EB: 1, PRV: 1 };
  // A new record starts here, so an added or removed block should start here too when there is a choice.
  var STARTS = { ISA: 1, GS: 1, ST: 1, HL: 1, INS: 1, CLM: 1, CLP: 1, SVC: 1, LX: 1 };
  var RENUMBERED = { HL: 1, LX: 1 };
  var NO_ANCHOR = { ISA: 1, IEA: 1, GS: 1, GE: 1, ST: 1, SE: 1, HL: 1, LX: 1 };
  var FULL = 4e6, PART = 1e6, WINDOW = 1000;

  function two(n) { return ('0' + n).slice(-2); }
  function trimEnd(list) { var n = list.length; while (n && list[n - 1] === '') n--; return n === list.length ? list : list.slice(0, n); }

  // Rewrites an element without its file's own separators, so two files with different separators can be compared.
  function parts(value, comp, rep) {
    return (rep ? value.split(rep) : [value]).map(function (v) { return trimEnd(comp ? v.split(comp) : [v]); });
  }
  function read(segs, fallback) {
    return segs.map(function (s) {
      var comp = s.d.comp || fallback.comp, r = s.d.els ? s.d.els[11] : fallback.rep, rep = r && r.length === 1 && !/[A-Za-z0-9\s]/.test(r) ? r : '';
      var vals = s.els.map(function (e, i) {
        if (s.id === 'ISA') return (i === 16 && e === comp) || (i === 11 && e === rep) ? '\x1d' : e;
        return (comp && e.indexOf(comp) >= 0) || (rep && e.indexOf(rep) >= 0) ? parts(e, comp, rep).map(function (p) { return p.join('\x1d'); }).join('\x1e') : e;
      });
      vals = trimEnd(vals);
      var run = RUN[s.id];
      return { id: s.id, vals: vals, size: s.els.length, key: (run ? vals.map(function (v, i) { return run.indexOf(i) >= 0 ? '' : v; }) : vals).join('\x1f') };
    });
  }

  // Two claims, members or subscriber blocks with different IDs are never mixed, as long as at least one of them is in both files.
  function clash(a, b) { return a.rec !== b.rec && a.rec !== '' && b.rec !== '' && (a.both || b.both); }

  // How well two segments pair up. 0 means they must not be paired.
  function likeness(a, b) {
    if (a.id !== b.id || clash(a, b)) return 0;
    if (RENUMBERED[a.id]) return 1;
    if (a.key === b.key) return 3;
    var n = Math.max(a.vals.length, b.vals.length), same = 0;
    for (var i = 1; i < n; i++) if ((a.vals[i] || '') === (b.vals[i] || '')) same++;
    if (QUALIFIED[a.id] && a.vals[1] !== b.vals[1]) return n > 2 && same === n - 2 ? 0.5 : 0;
    return 0.4 + 1.6 * same / Math.max(1, n - 1);
  }

  // Best line-up of A[a0..a1) and B[b0..b1). Starting an added or removed block has a cost, so blocks stay whole.
  function align(A, a0, a1, B, b0, b1, pairs) {
    var n = a1 - a0, m = b1 - b0, w = m + 1, i, j;
    if (!n || !m) return;
    var from = new Uint8Array((n + 1) * w), LOW = -1e9;
    var M = new Float64Array(w).fill(LOW), X = new Float64Array(w).fill(LOW), Y = new Float64Array(w).fill(LOW);
    var openB = new Float64Array(w);
    for (j = 1; j <= m; j++) openB[j] = STARTS[B[b0 + j - 1].id] ? 0.3 : 0.6;
    M[0] = 0;
    for (j = 1; j <= m; j++) { Y[j] = j === 1 ? -openB[1] : Y[j - 1]; from[j] = j === 1 ? 0 : 2 << 3; }
    for (i = 1; i <= n; i++) {
      var a = A[a0 + i - 1], openA = STARTS[a.id] ? 0.3 : 0.6;
      var dM = M[0], dX = X[0], dY = Y[0];
      var x0 = M[0] - openA, bits = 0;
      if (X[0] >= x0) { x0 = X[0]; bits = 4; }
      M[0] = LOW; X[0] = x0; Y[0] = LOW; from[i * w] = bits;
      for (j = 1; j <= m; j++) {
        var uM = M[j], uX = X[j], uY = Y[j], s = likeness(a, B[b0 + j - 1]), best = LOW;
        bits = 0;
        if (s) {
          best = dM;
          if (dX > best) { best = dX; bits = 1; }
          if (dY > best) { best = dY; bits = 2; }
          best += s;
        }
        var x = uM - openA;
        if (uX >= x) { x = uX; bits |= 4; }
        var y = M[j - 1] - openB[j], yf = 0;
        if (X[j - 1] - openB[j] > y) { y = X[j - 1] - openB[j]; yf = 1; }
        if (Y[j - 1] >= y) { y = Y[j - 1]; yf = 2; }
        M[j] = best; X[j] = x; Y[j] = y;
        from[i * w + j] = bits | yf << 3;
        dM = uM; dX = uX; dY = uY;
      }
    }
    var state = M[m] >= X[m] && M[m] >= Y[m] ? 0 : X[m] >= Y[m] ? 1 : 2, found = [];
    i = n; j = m;
    while (i > 0 || j > 0) {
      var f = from[i * w + j];
      if (state === 0) { found.push([a0 + i - 1, b0 + j - 1]); state = f & 3; i--; j--; }
      else if (state === 1) { state = f & 4 ? 1 : 0; i--; }
      else { state = f >> 3; j--; }
    }
    for (i = found.length - 1; i >= 0; i--) pairs.push(found[i]);
  }

  // A claim or member is recognized by its ID, even when the rest of the segment changed.
  function mark(s) { return s.rec && (s.id === 'CLM' || s.id === 'CLP' || s.id === 'INS') ? '#' + s.rec : s.key; }
  // Segments that appear exactly once in each part, kept in the longest run that is in order in both.
  function anchors(A, a0, a1, B, b0, b1) {
    var seen = new Map(), i, e;
    for (i = a0; i < a1; i++) if (!NO_ANCHOR[A[i].id]) { e = seen.get(mark(A[i])); if (e) e.n = 9; else seen.set(mark(A[i]), { n: 1, a: i, b: -1 }); }
    for (i = b0; i < b1; i++) { e = seen.get(mark(B[i])); if (e) { if (e.b >= 0) e.n = 9; e.b = i; } }
    var list = [], tails = [], prev = [];
    seen.forEach(function (x) { if (x.n === 1 && x.b >= 0 && !clash(A[x.a], B[x.b])) list.push(x); });
    list.forEach(function (x, k) {
      var lo = 0, hi = tails.length;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (list[tails[mid]].b < x.b) lo = mid + 1; else hi = mid; }
      prev[k] = lo ? tails[lo - 1] : -1;
      tails[lo] = k;
    });
    var out = [], k = tails.length ? tails[tails.length - 1] : -1;
    while (k >= 0) { out.push([list[k].a, list[k].b]); k = prev[k]; }
    return out.reverse();
  }

  function lineUp(A, B) {
    function same(x, y) { return x.key === y.key && !clash(x, y); }
    var pairs = [], n = Math.min(A.length, B.length), head = 0, tail = 0, rough = false;
    while (head < n && same(A[head], B[head])) head++;
    if (head < A.length || head < B.length) {
      // Step back to the start of the record, so a removed record is not split across two neighbours.
      for (var k = head - 1; k >= 0 && k > head - 200; k--) if (STARTS[A[k].id]) { head = k; break; }
    }
    while (tail < n - head && same(A[A.length - 1 - tail], B[B.length - 1 - tail])) tail++;
    for (var i = 0; i < head; i++) pairs.push([i, i]);
    (function part(a0, a1, b0, b1, limit) {
      if ((a1 - a0) * (b1 - b0) <= limit) return align(A, a0, a1, B, b0, b1, pairs);
      var fixed = anchors(A, a0, a1, B, b0, b1);
      if (!fixed.length) {
        rough = true;
        for (; a0 < a1 && b0 < b1; a0 += WINDOW, b0 += WINDOW) align(A, a0, Math.min(a1, a0 + WINDOW), B, b0, Math.min(b1, b0 + WINDOW), pairs);
        return;
      }
      fixed.forEach(function (p) { part(a0, p[0], b0, p[1], PART); pairs.push(p); a0 = p[0] + 1; b0 = p[1] + 1; });
      part(a0, a1, b0, b1, PART);
    })(head, A.length - tail, head, B.length - tail, FULL);
    for (i = tail; i > 0; i--) pairs.push([A.length - i, B.length - i]);
    return { pairs: pairs, rough: rough };
  }

  // Which elements differ. `at` is the position, such as CLM02, or SV101-2 for one part of a composite.
  function elements(a, b) {
    var out = [], run = RUN[a.id] || [], n = Math.max(a.vals.length, b.vals.length);
    for (var i = 1; i < n; i++) {
      var x = a.vals[i] || '', y = b.vals[i] || '', at = a.id + two(i);
      if (x === y) continue;
      // A value that is there in one file and empty in the other is never just a new run.
      var skip = run.indexOf(i) >= 0 && !!x.trim() && !!y.trim();
      if (a.id !== 'ISA' && (x + y).indexOf('\x1d') >= 0 && (x + y).indexOf('\x1e') < 0) {
        var p = x.split('\x1d'), q = y.split('\x1d');
        for (var k = 0; k < Math.max(p.length, q.length); k++) if ((p[k] || '') !== (q[k] || '')) out.push({ i: i, at: at + '-' + (k + 1), a: p[k] || '', b: q[k] || '', skip: skip });
      } else out.push({ i: i, at: at, a: x.replace(/\x1e/g, ' ^ ').replace(/\x1d/g, ':'), b: y.replace(/\x1e/g, ' ^ ').replace(/\x1d/g, ':'), skip: skip });
    }
    return out;
  }

  // Finds the claim, member or subscriber block each segment belongs to, and its ST.
  // A block that several claims share (from HL to the first CLM) is a record of its own, so losing one claim leaves it alone.
  function places(segs) {
    var none = { key: '', label: '' }, rec = none, st = -1, members = {};
    function until(i, stop, take) { for (var k = i + 1; k < segs.length && segs[k].id !== stop && segs[k].id !== 'SE'; k++) take(segs[k]); }
    var list = segs.map(function (s, i) {
      if (s.id === 'ST') { st = i; rec = none; }
      else if (s.id === 'HL') {
        var claims = [];
        until(i, 'HL', function (x) { if (x.id === 'CLM' && x.els[1]) claims.push(x.els[1]); });
        var who = s.els[3] === '22' ? 'Subscriber' : 'Patient';
        rec = claims.length ? { key: '', claims: claims, who: who, label: who + ' of claim ' + claims[0] + (claims.length > 1 ? ' and ' + (claims.length - 1) + ' more' : '') } : none;
      } else if (s.id === 'CLM' || s.id === 'CLP') {
        var no = s.els[1] || '';
        rec = { key: no && 'C' + no, claim: no, label: ('Claim ' + no).trim() };
      } else if (s.id === 'INS') {
        var id = '', person = '';
        until(i, 'INS', function (x) {
          if (!id && x.id === 'REF' && x.els[1] === '0F') id = x.els[2] || '';
          if (!person && x.id === 'NM1' && (x.els[1] === 'IL' || x.els[1] === '74')) person = x.els.slice(3, 6).join('\x1f') || ' ';
        });
        rec = id ? { key: '', member: id, person: person, line: i + 1, label: 'Member ' + id } : none;
        if (id) { var same = members['$' + id] = members['$' + id] || []; same.push(rec); rec.nth = same.length; rec.same = same; }
      } else if (s.id === 'SE' || s.id === 'PLB') rec = none;
      else if (s.id === 'ISA' || s.id === 'IEA' || s.id === 'GS' || s.id === 'GE') { st = -1; rec = none; }
      return { rec: rec, st: st };
    });
    return { list: list, members: members };
  }

  // Gives both files' records matching keys, and says which of them are in both files.
  function link(A, pa, B, pb) {
    var up = new Map();
    function top(x) { while (up.has(x) && up.get(x) !== x) x = up.get(x); return x; }
    function each(p, fn) { var last = null; p.list.forEach(function (x) { if (x.rec !== last) { last = x.rec; fn(last); } }); }
    [pa, pb].forEach(function (p) { each(p, function (r) { if (r.claims) r.claims.forEach(function (c) { var x = top(c), y = top(r.claims[0]); if (x !== y) up.set(x, y); }); }); });
    // Family members can share one member ID. Then the name tells them apart.
    function shared(id) { return [pa, pb].some(function (p) { return (p.members['$' + id] || []).length > 1; }); }
    var keys = [pa, pb].map(function (p) {
      var set = new Set();
      each(p, function (r) {
        if (r.claims) r.key = 'H' + top(r.claims[0]);
        else if (r.member) { r.family = shared(r.member); r.key = 'M' + r.member + (r.family ? '\x1f' + r.person : ''); }
        set.add(r.key);
      });
      return set;
    });
    [[A, pa, keys[1]], [B, pb, keys[0]]].forEach(function (x) { x[0].forEach(function (s, i) { s.rec = x[1].list[i].rec.key; s.both = x[2].has(s.rec); }); });
  }

  function compare(textA, textB) {
    var a = root.EdiCheck.check(textA, true), b = root.EdiCheck.check(textB, true);
    var out = { a: a, b: b, rows: [], rough: false, moved: 0, trailing: 0, byPosition: 0, unsure: [a, b].map(function (r) { return !!(r.d && r.d.unsure); }) };
    if (!a.segments.length || !b.segments.length || out.unsure[0] || out.unsure[1]) return out;
    // A file without an ISA does not say what its inner separators are, so it borrows them from the other file.
    function own(r) { return { comp: r.d.comp, rep: r.d.els && r.d.els[11] }; }
    var fa = own(a), fb = own(b);
    var A = read(a.segments, fb.comp ? fb : { comp: ':', rep: '^' }), B = read(b.segments, fa.comp ? fa : { comp: ':', rep: '^' });
    var pa = places(a.segments), pb = places(b.segments), partner = [{}, {}];
    link(A, pa, B, pb);
    var res = lineUp(A, B), rows = out.rows, i = 0, j = 0, gone = new Map();
    out.rough = res.rough;
    function flush(toA, toB) {
      for (; i < toA; i++) { rows.push({ t: 'a', a: i, b: -1, diffs: [] }); gone.set(A[i].key, (gone.get(A[i].key) || 0) + 1); }
      for (; j < toB; j++) rows.push({ t: 'b', a: -1, b: j, diffs: [] });
    }
    res.pairs.forEach(function (p) {
      flush(p[0], p[1]);
      var x = A[i], y = B[j], diffs = elements(x, y);
      if (!diffs.length && x.size !== y.size) out.trailing++;
      if (x.id === 'ST') { partner[0][i] = j; partner[1][j] = i; }
      if (x.id === 'INS' && pa.list[i].rec.family && x.rec !== y.rec) out.byPosition++;
      rows.push({ t: !diffs.length ? 'same' : diffs.every(function (d) { return d.skip; }) ? 'run' : 'change', a: i, b: j, diffs: diffs });
      i++; j++;
    });
    flush(A.length, B.length);
    rows.forEach(function (r) {
      if (r.t !== 'b') return;
      var n = gone.get(B[r.b].key);
      if (n) { out.moved++; gone.set(B[r.b].key, n - 1); }
    });

    function both(x, y) { return x === y || !y ? x : !x ? y : x + ' in File A, ' + y + ' in File B'; }
    function recOf(row) { return (row.a >= 0 ? pa.list[row.a] : pb.list[row.b]).rec; }
    // Tells members with a shared ID apart by where their INS is.
    function which(r) { return r && r.family ? 'INS ' + r.nth + ' of ' + r.same.length + ' on line ' + r.line : ''; }
    // Names the place of a row. When a number differs between the files, both are given.
    out.place = function (row) {
      var x = row.a >= 0 ? pa.list[row.a] : null, y = row.b >= 0 ? pb.list[row.b] : null;
      var sa = x ? x.st : y.st >= 0 && y.st in partner[1] ? partner[1][y.st] : -1, sb = y ? y.st : x.st >= 0 && x.st in partner[0] ? partner[0][x.st] : -1;
      if (sa < 0 && sb < 0) return 'File envelope';
      function el(r, at, n) { return at < 0 ? '' : r.segments[at].els[n] || (n === 1 ? '?' : ''); }
      var rec = both(x ? x.rec.label : '', y ? y.rec.label : ''), ins = both(x ? which(x.rec) : '', y ? which(y.rec) : '');
      var ta = el(a, sa, 1), tb = el(b, sb, 1), word = ' transaction ', na = el(a, sa, 2), nb = el(b, sb, 2);
      return (rec ? rec + (ins ? ' (' + ins + ')' : '') + ' · ' : '') + (ta && tb && ta !== tb ? both(ta + word + na, tb + word + nb) : (ta || tb) + word + both(na, nb));
    };
    // A subscriber who was added or removed along with a claim is named together with it.
    out.joined = function (before, row) {
      var r = recOf(before), c = recOf(row);
      return before.t === row.t && (row.t === 'a' || row.t === 'b') && !!r.claims && !!c.claim && r.claims[0] === c.claim ? r.who + ' and claim' : '';
    };
    return out;
  }

  root.EdiCompare = { compare: compare };
})(typeof globalThis !== 'undefined' ? globalThis : window);
