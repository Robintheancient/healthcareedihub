// EDI file compare, part 2: the page. Everything stays in this browser tab.
// PRIVACY RULE: pasted text must never reach the network, the address bar, the title, the console, cookies or
// browser storage. scripts/check-dist.mjs fails the build if this file uses any of them, and the page's
// security policy blocks all connections (Base.astro, `privatePage`).
(function () {
  var form = document.getElementById('cmp-form');
  if (!form || !window.EdiCompare) return;
  var $ = function (id) { return document.getElementById(id); };
  var status = $('cmp-status'), out = $('cmp-out'), facts = $('cmp-facts'), list = $('cmp-list'), more = $('cmp-more'), notes = $('cmp-notes'), skippedEl = $('cmp-skipped'), prod = $('cmp-prod'), skip = $('cmp-skip');
  var MAX_FILE = 10 * 1024 * 1024, MAX_BOX = 300000, NEAR = 2, STEP = 100, MAX_SAME = 300, MAX_SKIPPED = 200;
  var plural = EdiCheck.plural;
  var result = null, groups = [], drawn = 0, run = 0;
  // `big` holds a file that is too long to show in its box.
  var sides = ['a', 'b'].map(function (k) { return { name: 'File ' + k.toUpperCase(), box: $('cmp-' + k), file: $('cmp-file-' + k), info: $('cmp-info-' + k), big: '', turn: 0 }; });

  function node(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function say(text, cls) { status.textContent = text; status.className = 'edi-status' + (cls ? ' ' + cls : ''); }
  function wipeResults() { run++; result = null; groups = []; drawn = 0; out.hidden = true; prod.hidden = true; more.hidden = true; [facts, list, notes, skippedEl].forEach(function (e) { e.textContent = ''; }); }
  function clearSide(s) { s.turn++; s.box.value = ''; s.file.value = ''; s.big = ''; s.info.textContent = ''; }
  function clearAll() { sides.forEach(clearSide); wipeResults(); say(''); }
  function fact(name, value) { var d = node('div'); d.appendChild(node('dt', '', name)); d.appendChild(node('dd', '', value)); facts.appendChild(d); }

  // Makes empty values, outer spaces and very long values readable.
  function value(v, other) {
    if (v === '') return '(empty)';
    var full = v.length;
    if (full > 160) {
      for (var i = 0; i < full && v[i] === other[i]; i++);
      var from = Math.max(0, Math.min(i, full - 1) - 40);
      return (from ? '…' : '') + v.slice(from, from + 120) + (from + 120 < full ? '…' : '') + ' (' + full + ' characters)';
    }
    return v !== v.trim() ? '"' + v + '" (' + plural(full, 'character') + ')' : v;
  }
  function shown(row) {
    if (row.t === 'run') return !skip.checked;
    return row.t !== 'same';
  }
  function listed(row) { return row.diffs.filter(function (d) { return !d.skip || !skip.checked; }); }

  // One file's side of a row, with the elements that differ marked.
  function cell(side, r, at, marks) {
    var c = node('div', 'cmp-cell');
    if (at < 0) { c.className += ' is-none'; c.appendChild(node('span', '', 'Not in ' + side)); return c; }
    var s = r.segments[at];
    c.appendChild(node('span', 'sr-only', side + ', line '));
    c.appendChild(node('span', 'cmp-no', String(at + 1)));
    var code = node('code');
    s.els.forEach(function (e, i) {
      if (i) code.appendChild(document.createTextNode(s.d.sep));
      var text = e.length > 400 ? e.slice(0, 400) + '…' : e;
      code.appendChild(i ? (marks[i] ? node('mark', '', text) : document.createTextNode(text)) : node('b', '', text));
    });
    c.appendChild(code);
    return c;
  }
  function fill(e, d) {
    e.appendChild(node('b', '', d.at));
    e.appendChild(document.createTextNode(' ' + value(d.a, d.b)));
    e.appendChild(node('span', 'cmp-to', ' → '));
    e.appendChild(document.createTextNode(value(d.b, d.a)));
  }
  function problems(r) { return r.issues.filter(function (i) { return i.sev === 'error'; }).length; }
  // A match says nothing about whether the files are sound, so the headline names what was ignored or is wrong.
  function flawed() {
    var says = [['File A', result.a], ['File B', result.b]].map(function (x) {
      var bad = problems(x[1]), l = x[1].layout, has = [];
      if (bad) has.push(plural(bad, 'problem'));
      if (l.empty) has.push(plural(l.empty, 'empty segment'));
      if (l.indented) has.push('spaces before ' + plural(l.indented, 'segment'));
      return has.length ? x[0] + ' has ' + has.join(' and ') : '';
    }).filter(Boolean);
    return says.join(' and ');
  }
  var TAG = { change: 'Changed', run: 'Changed', a: 'Only in File A', b: 'Only in File B' };
  function drawRow(row, before) {
    var on = shown(row), li = node('li', 'cmp-row' + (on ? ' is-' + (row.t === 'run' ? 'change' : row.t) : ''));
    var diffs = on ? listed(row) : [], marks = {};
    diffs.forEach(function (d) { marks[d.i] = 1; });
    // A block that is only in one file gets its label once, on the first row.
    if (on && !(before && before.t === row.t && (row.t === 'a' || row.t === 'b'))) {
      var top = node('div', 'cmp-what');
      top.appendChild(node('span', 'edi-sev', TAG[row.t]));
      diffs.forEach(function (d) {
        var p = node('span', 'cmp-diff');
        fill(p, d);
        top.appendChild(p);
      });
      li.appendChild(top);
    }
    li.appendChild(cell('File A', result.a, row.a, marks));
    li.appendChild(cell('File B', result.b, row.b, marks));
    return li;
  }
  // Differences that sit close together in the same claim or member are shown as one group.
  function group() {
    groups = [];
    var rows = result.rows, g = null;
    for (var i = 0; i < rows.length; i++) {
      if (!shown(rows[i])) continue;
      var place = result.place(rows[i]), joined = g && i === g.last + 1 && result.joined(rows[g.last], rows[i]);
      if (joined) { g.title = joined + place.slice('Claim'.length); g.place = place; g.last = i; }
      else if (g && g.place === place && i - g.last <= 2 * NEAR + 1) g.last = i;
      else { g = { place: place, title: place, first: i, last: i }; groups.push(g); }
    }
  }
  function same(from, to) {
    var d = node('details', 'cmp-same'), n = to - from;
    d.appendChild(node('summary', '', plural(n, 'matching segment')));
    d.addEventListener('toggle', function () {
      if (d.children.length > 1) return;
      var ol = node('ol', 'cmp-rows');
      result.rows.slice(from, Math.min(to, from + MAX_SAME)).forEach(function (r) { ol.appendChild(drawRow(r)); });
      if (n > MAX_SAME) ol.appendChild(node('li', 'meta', 'And ' + (n - MAX_SAME) + ' more.'));
      d.appendChild(ol);
    });
    return d;
  }
  function drawGroups() {
    var frag = document.createDocumentFragment(), rows = result.rows, end = Math.min(drawn + STEP, groups.length), left = 3000;
    var at = drawn ? groups[drawn - 1].to : 0;
    for (; drawn < end && left > 0; drawn++) {
      var g = groups[drawn], next = groups[drawn + 1];
      var from = Math.max(at, g.first - NEAR);
      g.to = Math.min(rows.length, g.last + 1 + NEAR, next ? next.first : rows.length);
      if (from - at < 3) from = at;
      if (from > at) frag.appendChild(same(at, from));
      frag.appendChild(node('h3', 'cmp-place', g.title));
      var ol = node('ol', 'cmp-rows');
      for (var i = from; i < g.to; i++, left--) ol.appendChild(drawRow(rows[i], i > from && rows[i - 1]));
      frag.appendChild(ol);
      at = g.to;
    }
    if (drawn === groups.length && at < rows.length) frag.appendChild(same(at, rows.length));
    list.appendChild(frag);
    more.hidden = drawn >= groups.length;
    var rest = groups.length - drawn;
    more.textContent = rest === 1 ? 'Show the last place with a difference' : rest <= STEP ? 'Show the last ' + rest + ' places with differences' : 'Show more differences (' + rest + ' places left)';
  }

  function draw() {
    [facts, list, notes, skippedEl].forEach(function (e) { e.textContent = ''; });
    drawn = 0;
    var n = { change: 0, a: 0, b: 0, same: 0 }, skipped = [], ids = {};
    result.rows.forEach(function (r) {
      var on = shown(r);
      if (skip.checked) r.diffs.forEach(function (d) { if (d.skip) skipped.push([r, d]); });
      if (!on) { n.same++; return; }
      n[r.t === 'run' ? 'change' : r.t]++;
      var id = (r.a >= 0 ? result.a.segments[r.a] : result.b.segments[r.b]).id;
      ids['$' + id] = (ids['$' + id] || 0) + 1;
    });
    var total = n.change + n.a + n.b, aside = skipped.length ? ' ' + plural(skipped.length, 'run value') + (skipped.length === 1 ? ' was' : ' were') + ' different and skipped.' : '';
    var flaws = flawed();
    if (total) say(plural(total, 'segment') + (total === 1 ? ' is' : ' are') + ' different.' + aside, 'is-warn');
    else if (flaws) say('The segment values match, but ' + flaws + '.' + aside, 'is-warn');
    else say((skipped.length ? 'Everything else matches.' : 'The two files match.') + aside, 'is-ok');
    fact('Changed', String(n.change));
    fact('Only in File A', String(n.a));
    fact('Only in File B', String(n.b));
    fact('Matching', String(n.same));
    var top = Object.keys(ids).sort(function (x, y) { return ids[y] - ids[x]; });
    if (top.length) fact('Where', top.slice(0, 6).map(function (k) { return k.slice(1) + ' × ' + ids[k]; }).join(', ') + (top.length > 6 ? ', …' : ''));

    function note(text) { notes.appendChild(node('li', '', text)); }
    if (result.moved) note(plural(result.moved, 'segment') + (result.moved === 1 ? ' is' : ' are') + ' in both files but in a different place, so ' + (result.moved === 1 ? 'it is' : 'they are') + ' listed once under File A and once under File B.');
    if (result.trailing) note(plural(result.trailing, 'segment') + (result.trailing === 1 ? ' differs' : ' differ') + ' only in empty elements at the end. They count as matching.');
    if (result.byPosition) note(plural(result.byPosition, 'member') + (result.byPosition === 1 ? ' shares an ID with others and has' : ' share IDs with others and have') + ' a different name in each file, so ' + (result.byPosition === 1 ? 'it was' : 'they were') + ' paired by position. Check that it is the same person.');
    if (result.rough) note('These files have very little in common, so some segments may be paired up poorly.');
    [['File A', result.a], ['File B', result.b]].forEach(function (x) {
      var bad = problems(x[1]), l = x[1].layout;
      if (l.empty) note(x[0] + ' has ' + plural(l.empty, 'empty segment') + ', where two segment endings sit next to each other. ' + (l.empty === 1 ? 'It was' : 'They were') + ' left out.');
      if (l.indented) note(x[0] + ' has spaces before ' + plural(l.indented, 'segment') + '. They were ignored here, but a receiver may reject them.');
      if (l.wrapped) note(x[0] + ' has line breaks inside ' + plural(l.wrapped, 'segment') + '. They were ignored here.');
      if (bad) {
        note(x[0] + ' has ' + plural(bad, 'problem') + ' of its own, such as a wrong count. To see ' + (bad === 1 ? 'it' : 'them') + ', paste the file into the ');
        // Opens in a new tab, because leaving this page clears both files. Nothing is passed along.
        var link = node('a', '', 'EDI file checker (new tab)');
        link.href = $('cmp-checker').href; link.target = '_blank'; link.rel = 'noopener';
        notes.lastChild.appendChild(link);
        notes.lastChild.appendChild(document.createTextNode('.'));
      }
    });
    notes.hidden = !notes.children.length;
    if (skipped.length) {
      var d = node('details', 'cmp-same'), ul = node('ul', 'cmp-skips');
      d.appendChild(node('summary', '', skipped.length === 1 ? 'See the skipped value' : 'See the ' + skipped.length + ' skipped values'));
      skipped.slice(0, MAX_SKIPPED).forEach(function (x) {
        var li = node('li', 'cmp-diff');
        fill(li, x[1]);
        li.appendChild(node('span', 'meta', x[0].a === x[0].b ? '  line ' + (x[0].a + 1) : '  line ' + (x[0].a + 1) + ' in File A, ' + (x[0].b + 1) + ' in File B'));
        ul.appendChild(li);
      });
      if (skipped.length > MAX_SKIPPED) ul.appendChild(node('li', 'meta', 'And ' + (skipped.length - MAX_SKIPPED) + ' more. Untick the skip box to see them all.'));
      d.appendChild(ul);
      skippedEl.appendChild(d);
    }
    group();
    list.hidden = $('cmp-title').hidden = !groups.length;
    if (groups.length) drawGroups(); else more.hidden = true;
    out.hidden = false;
  }

  function compare() {
    wipeResults();
    var mine = run, text = sides.map(function (s) { return s.big || s.box.value; });
    for (var i = 0; i < 2; i++) if (!text[i].trim()) return say(sides[i].name + ' is empty. Paste both files or open them first.', 'is-warn');
    say('Comparing…');
    // Lets the browser show the line above before a long comparison starts.
    setTimeout(function () {
      if (mine !== run) return;
      var r = EdiCompare.compare(text[0], text[1]);
      for (var k = 0; k < 2; k++) if ((k ? r.b : r.a).notEdi) return say(sides[k].name + ' does not look like an X12 file. It should start with ISA, or with GS or ST if you only have part of one.', 'is-bad');
      for (k = 0; k < 2; k++) if (r.unsure[k]) return say(sides[k].name + ' has no ISA line, and this page cannot tell which character ends each segment. Add the ISA line from the original file, then compare again.', 'is-bad');
      result = r;
      prod.hidden = !(r.a.production || r.b.production);
      draw();
    }, 20);
  }

  function readFile(s, f) {
    if (!f) return;
    clearSide(s);
    wipeResults();
    say('');
    var mine = s.turn;
    if (f.size > MAX_FILE) { s.info.textContent = 'That file is over 10 MB, which is too large for this page.'; return; }
    s.info.textContent = 'Reading the file on your device…';
    var reader = new FileReader();
    reader.onload = function () {
      if (mine !== s.turn) return;
      var text = String(reader.result);
      s.file.value = '';
      if (text.length <= MAX_BOX) { s.box.value = text; s.info.textContent = 'File loaded.'; }
      else { s.big = text; s.info.textContent = 'File loaded. It is too long to show here, but it will be compared in full.'; }
    };
    reader.onerror = function () { if (mine === s.turn) s.info.textContent = 'Your browser could not read that file.'; };
    reader.readAsText(f);
  }

  function pad(s, n) { return (s + new Array(n + 1).join(' ')).slice(0, n); }
  // Made-up professional claims (837P). Each claim is [claim number, line charges, place of service].
  function sample(no, day, time, claims) {
    var body = ['BHT*0019*00*CLAIM' + no + '*' + day + '*' + time + '*CH', 'NM1*41*2*EXAMPLE CLINIC*****46*TESTCLINIC', 'PER*IC*TEST DESK*TE*5555550100', 'NM1*40*2*EXAMPLE HEALTH PLAN*****46*TESTPLAN',
      'HL*1**20*1', 'NM1*85*2*EXAMPLE CLINIC*****XX*1234567893', 'N3*100 TEST ST', 'N4*AUSTIN*TX*787010000', 'REF*EI*000000000'];
    claims.forEach(function (c, i) {
      body.push('HL*' + (i + 2) + '*1*22*0', 'SBR*P*18*******CI', 'NM1*IL*1*SAMPLE*PAT****MI*TEST0000' + (i + 1), 'DMG*D8*19800101*F', 'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN',
        'CLM*' + c[0] + '*' + c[1].reduce(function (x, y) { return x + y; }, 0) + '***' + c[2] + ':B:1*Y*A*Y*Y', 'HI*ABK:Z0000');
      c[1].forEach(function (amount, k) { body.push('LX*' + (k + 1), 'SV1*HC:' + (k ? 'J3420' : 'G0438') + '*' + amount + '*UN*1***1', 'DTP*472*D8*20261215'); });
    });
    return ['ISA*00*' + pad('', 10) + '*00*' + pad('', 10) + '*ZZ*' + pad('TESTCLINIC', 15) + '*ZZ*' + pad('TESTPLAN', 15) + '*' + day.slice(2) + '*' + time + '*^*00501*000000' + no + '*0*T*:',
      'GS*HC*TESTCLINIC*TESTPLAN*' + day + '*' + time + '*' + no + '*X*005010X222A1', 'ST*837*0001*005010X222A1'].concat(body, ['SE*' + (body.length + 2) + '*0001', 'GE*1*' + no, 'IEA*1*000000' + no]);
  }
  function load(kind) {
    var before = [['TESTCLAIM1', [200], '11'], ['TESTCLAIM2', [150], '11']];
    var after = kind === 'fix' ? [['TESTCLAIM1', [200, 40], '11'], ['TESTCLAIM2', [150], '22']] : before;
    clearAll();
    sides[0].box.value = sample('301', '20261221', '0900', before).join('~\n') + '~';
    // The second run has no line breaks, to show that layout does not matter.
    sides[1].box.value = sample('302', '20261222', '1015', after).join(kind === 'fix' ? '~\n' : '~') + '~';
    skip.checked = true;
    compare();
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); compare(); });
  sides.forEach(function (s) {
    s.box.addEventListener('input', function () { s.turn++; s.big = ''; s.info.textContent = ''; wipeResults(); say(''); });
    s.file.addEventListener('change', function () { readFile(s, s.file.files[0]); });
  });
  skip.addEventListener('change', function () { if (result) draw(); });
  more.addEventListener('click', function () {
    var last = list.children.length;
    drawGroups();
    var next = list.children[last];
    if (next && more.hidden) { next.tabIndex = -1; next.focus({ preventScroll: true }); }
  });
  $('cmp-clear').addEventListener('click', function () { clearAll(); say('Cleared.'); sides[0].box.focus(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (b) { b.addEventListener('click', function () { load(b.getAttribute('data-sample')); $('cmp-status').scrollIntoView({ block: 'start' }); }); });
  // A dropped file goes to the box it lands on, or else to the first empty one. Two files fill both.
  // Without this, the browser would open the file and show its path.
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) {
    var files = e.dataTransfer && e.dataTransfer.files, over = sides.filter(function (s) { return e.target === s.box; })[0];
    if (files && files.length) {
      e.preventDefault();
      if (files.length > 1) return sides.forEach(function (s, i) { readFile(s, files[i]); });
      readFile(over || sides.filter(function (s) { return !s.big && !s.box.value; })[0] || sides[1], files[0]);
    } else if (!over) e.preventDefault();
  });
  // Leaving the page empties it, so the Back button cannot bring the text back.
  window.addEventListener('pagehide', clearAll);
  window.addEventListener('pageshow', clearAll);
  $('cmp-controls').disabled = false;
})();
