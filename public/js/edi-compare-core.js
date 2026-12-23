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

  // Two claims or members with different IDs are never mixed, as long as at least one of them is in both files.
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

  // Segments that appear exactly once in each part, kept in the longest run that is in order in both.
  function anchors(A, a0, a1, B, b0, b1) {
    var seen = new Map(), i, e;
    for (i = a0; i < a1; i++) if (!NO_ANCHOR[A[i].id]) { e = seen.get(A[i].key); if (e) e.n = 9; else seen.set(A[i].key, { n: 1, a: i, b: -1 }); }
    for (i = b0; i < b1; i++) { e = seen.get(B[i].key); if (e) { if (e.b >= 0) e.n = 9; e.b = i; } }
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
      var skip = run.indexOf(i) >= 0;
      if (a.id !== 'ISA' && (x + y).indexOf('\x1d') >= 0 && (x + y).indexOf('\x1e') < 0) {
        var p = x.split('\x1d'), q = y.split('\x1d');
        for (var k = 0; k < Math.max(p.length, q.length); k++) if ((p[k] || '') !== (q[k] || '')) out.push({ i: i, at: at + '-' + (k + 1), a: p[k] || '', b: q[k] || '', skip: skip });
      } else out.push({ i: i, at: at, a: x.replace(/\x1e/g, ' ^ ').replace(/\x1d/g, ':'), b: y.replace(/\x1e/g, ' ^ ').replace(/\x1d/g, ':'), skip: skip });
    }
    return out;
  }

  // Names the claim or member each segment belongs to, so a difference can be found again.
  function places(segs) {
    var st = '', rec = '';
    function ahead(i, id, stop, qual) {
      for (var k = i + 1; k < segs.length && segs[k].id !== stop && segs[k].id !== 'SE'; k++) {
        if (segs[k].id === id && (!qual || segs[k].els[1] === qual)) return segs[k].els[qual ? 2 : 1] || '';
      }
      return '';
    }
    return segs.map(function (s, i) {
      var v;
      if (s.id === 'ST') { st = (s.els[1] || '?') + ' transaction ' + (s.els[2] || ''); rec = ''; }
      else if (s.id === 'HL') { v = ahead(i, 'CLM', 'HL'); rec = v && 'Claim ' + v; }
      else if (s.id === 'CLM' || s.id === 'CLP') rec = 'Claim ' + (s.els[1] || '');
      else if (s.id === 'INS') { v = ahead(i, 'REF', 'INS', '0F'); rec = v ? 'Member ' + v : ''; }
      else if (s.id === 'SE' || s.id === 'PLB') rec = '';
      else if (s.id === 'ISA' || s.id === 'IEA' || s.id === 'GS' || s.id === 'GE') { st = ''; rec = ''; }
      return { rec: rec, text: st ? (rec ? rec + ' · ' : '') + st : 'File envelope' };
    });
  }

  function compare(textA, textB) {
    var a = root.EdiCheck.check(textA), b = root.EdiCheck.check(textB);
    var out = { a: a, b: b, rows: [], rough: false, moved: 0, trailing: 0 };
    if (!a.segments.length || !b.segments.length) return out;
    // A file without an ISA does not say what its inner separators are, so it borrows them from the other file.
    function own(r) { return { comp: r.d.comp, rep: r.d.els && r.d.els[11] }; }
    var fa = own(a), fb = own(b);
    var A = read(a.segments, fb.comp ? fb : { comp: ':', rep: '^' }), B = read(b.segments, fa.comp ? fa : { comp: ':', rep: '^' });
    var pa = places(a.segments), pb = places(b.segments), recA = new Set(), recB = new Set();
    pa.forEach(function (p) { recA.add(p.rec); });
    pb.forEach(function (p) { recB.add(p.rec); });
    A.forEach(function (x, k) { x.rec = pa[k].rec; x.both = recB.has(x.rec); });
    B.forEach(function (x, k) { x.rec = pb[k].rec; x.both = recA.has(x.rec); });
    out.placeA = pa.map(function (p) { return p.text; });
    out.placeB = pb.map(function (p) { return p.text; });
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
      rows.push({ t: !diffs.length ? 'same' : diffs.every(function (d) { return d.skip; }) ? 'run' : 'change', a: i, b: j, diffs: diffs });
      i++; j++;
    });
    flush(A.length, B.length);
    rows.forEach(function (r) {
      if (r.t !== 'b') return;
      var n = gone.get(B[r.b].key);
      if (n) { out.moved++; gone.set(B[r.b].key, n - 1); }
    });
    return out;
  }

  root.EdiCompare = { compare: compare };
})(typeof globalThis !== 'undefined' ? globalThis : window);
