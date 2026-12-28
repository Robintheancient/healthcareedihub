// EDI file checker, part 2: the page. Everything stays in this browser tab.
// PRIVACY RULE: pasted text must never reach the network, the address bar, the title, the console, cookies or
// browser storage. scripts/check-dist.mjs fails the build if this file uses any of them, and the page's
// security policy blocks all connections (Base.astro, `privatePage`).
(function () {
  var form = document.getElementById('edi-form');
  if (!form || !window.EdiCheck) return;
  var $ = function (id) { return document.getElementById(id); };
  var box = $('edi-in'), file = $('edi-file'), status = $('edi-status'), out = $('edi-out'), issuesEl = $('edi-issues'), linesEl = $('edi-lines'), facts = $('edi-facts'), pager = $('edi-pager'), prod = $('edi-prod');
  var PAGE = 500, MAX_FILE = 25 * 1024 * 1024, MAX_BOX = 300000, MAX_ISSUES = 50, MAX_SETS = 10;
  var result = null, page = 0, run = 0;

  function node(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function say(text, cls) { status.textContent = text; status.className = 'edi-status' + (cls ? ' ' + cls : ''); }
  function wipeResults() { result = null; page = 0; out.hidden = true; prod.hidden = true; issuesEl.textContent = ''; linesEl.textContent = ''; facts.textContent = ''; }
  function clearAll() { run++; box.value = ''; file.value = ''; wipeResults(); say(''); }

  function drawLines() {
    var from = page * PAGE, segs = result.segments, to = Math.min(from + PAGE, segs.length), frag = document.createDocumentFragment();
    var flagged = {};
    result.issues.forEach(function (x) { if (x.line && flagged[x.line] !== 'error') flagged[x.line] = x.sev; if (x.also && !flagged[x.also]) flagged[x.also] = x.sev; });
    for (var i = from; i < to; i++) {
      var s = segs[i], li = node('li', 'lv' + s.level + (flagged[i + 1] ? ' is-' + flagged[i + 1] : ''));
      li.value = i + 1;
      li.tabIndex = -1;
      li.appendChild(node('b', '', s.id));
      li.appendChild(node('span', '', s.raw.slice(s.id.length) + (result.d.term === '\n' ? '' : result.d.term)));
      if (flagged[i + 1]) li.appendChild(node('span', 'sr-only', flagged[i + 1] === 'error' ? ' (problem on this line)' : ' (check this line)'));
      frag.appendChild(li);
    }
    linesEl.textContent = '';
    linesEl.start = from + 1;
    linesEl.appendChild(frag);
    pager.hidden = segs.length <= PAGE;
    $('edi-range').textContent = 'Lines ' + (from + 1) + ' to ' + to + ' of ' + segs.length;
    $('edi-prev').disabled = from === 0;
    $('edi-next').disabled = to >= segs.length;
  }
  function goTo(line) {
    page = Math.floor((line - 1) / PAGE);
    drawLines();
    var li = linesEl.children[(line - 1) % PAGE];
    li.scrollIntoView({ block: 'center' });
    li.focus({ preventScroll: true });
  }
  function fact(name, value) { var d = node('div'); d.appendChild(node('dt', '', name)); d.appendChild(node('dd', '', value)); facts.appendChild(d); }

  // Says which dollar checks ran, so a skipped one never reads as a pass. Only used when nothing is wrong.
  function money(b) {
    var plural = EdiCheck.plural, left = [];
    if (b.skipped) left.push(plural(b.skipped, 'claim'));
    if (b.skippedPayments) left.push(plural(b.skippedPayments, 'payment total'));
    var done = [];
    if (b.claims) done.push(plural(b.claims, 'claim'));
    if (b.payments) done.push(plural(b.payments, 'payment'));
    if (!done.length && !left.length) return '.';
    if (!left.length && b.patient) return ', and the payments balance, but patient responsibility disagrees on ' + plural(b.patient, 'claim') + '.';
    var one = b.claims + b.payments === 1;
    return (!left.length ? ', and the dollar amounts balance.' : '.' + (done.length ? ' ' + done.join(' and ') + (one ? ' balances.' : ' balance.') : '') + ' ' + left.join(' and ') + ' could not be checked.') +
      (b.patient ? ' Patient responsibility disagrees on ' + plural(b.patient, 'claim') + '.' : '');
  }
  function separatorText(d) {
    return 'element ' + EdiCheck.show(d.sep) + (d.rep ? '  repetition ' + EdiCheck.show(d.rep) : '') + '  component ' + (d.comp ? EdiCheck.show(d.comp) : 'unknown') + '  segment end ' + EdiCheck.show(d.term);
  }

  function runCheck(text) {
    wipeResults();
    var r = EdiCheck.check(text);
    if (r.empty) return say('Paste a file or open one first.', 'is-warn');
    if (r.notEdi) return say('This does not look like an X12 file. It should start with ISA, or with GS or ST if you only have part of one.', 'is-bad');
    result = r;
    prod.hidden = !r.production;
    var bad = r.issues.filter(function (x) { return x.sev === 'error'; }).length, warn = r.issues.length - bad;
    var also = warn ? ', and ' + EdiCheck.plural(warn, 'thing') + ' to look at' : '';
    if (bad) say(EdiCheck.plural(bad, 'problem') + ' found' + also + '.', 'is-bad');
    else {
      say('All counts and control numbers match' + money(r.balanced) + (warn ? ' ' + EdiCheck.plural(warn, 'thing') + ' to look at.' : '') + ' This is not a full 5010 check, so a payer could still reject the file.', warn ? 'is-warn' : 'is-ok');
    }

    r.issues.slice(0, MAX_ISSUES).forEach(function (x) {
      var li = node('li', 'is-' + x.sev);
      li.appendChild(node('span', 'edi-sev', x.sev === 'error' ? 'Problem' : 'Check'));
      li.appendChild(node('b', '', x.title));
      [x.also, x.line].forEach(function (line) {
        if (!line || line > r.segments.length) return;
        var b = node('button', 'code-eg', 'Go to line ' + line);
        b.type = 'button';
        b.addEventListener('click', function () { goTo(line); });
        li.appendChild(b);
      });
      li.appendChild(node('p', '', x.detail));
      issuesEl.appendChild(li);
    });
    if (r.issues.length > MAX_ISSUES) issuesEl.appendChild(node('li', '', 'And ' + (r.issues.length - MAX_ISSUES) + ' more. Fix these first, then check again.'));

    var types = Object.keys(r.types).map(function (k) { return k.slice(1) + (r.types[k] > 1 ? ' × ' + r.types[k] : ''); });
    fact('Segments', String(r.segments.length));
    fact('Interchanges (ISA)', String(r.totals.isa));
    fact('Groups (GS)', String(r.totals.gs));
    fact('Transactions (ST)', r.totals.st + (types.length ? ': ' + types.slice(0, 6).join(', ') : ''));
    if (r.types.$837 || r.types.$835) fact('Balancing checked', EdiCheck.plural(r.balanced.claims, 'claim') + (r.types.$835 ? ', ' + EdiCheck.plural(r.balanced.payments, 'payment') : ''));
    // One row when every interchange uses the same separators, otherwise one row per ISA.
    var sets = r.separators.length ? r.separators : [r.d];
    var mixed = sets.some(function (d) { return separatorText(d) !== separatorText(sets[0]); });
    fact(mixed ? 'Mixed separators' : 'Separators', !mixed ? separatorText(sets[0]) : sets.slice(0, MAX_SETS).map(function (d) { return 'ISA on line ' + d.line + ':  ' + separatorText(d); }).join('\n') + (sets.length > MAX_SETS ? '\nand ' + (sets.length - MAX_SETS) + ' more' : ''));
    drawLines();
    out.hidden = false;
  }

  function openFile(f) {
    if (!f) return;
    var mine = ++run;
    box.value = '';
    wipeResults();
    if (f.size > MAX_FILE) { file.value = ''; return say('That file is over 25 MB, which is too large for this page.', 'is-bad'); }
    say('Reading the file on your device…');
    var reader = new FileReader();
    reader.onload = function () {
      if (mine !== run) return;
      var text = String(reader.result);
      if (text.length <= MAX_BOX) box.value = text;
      file.value = '';
      runCheck(text);
    };
    reader.onerror = function () { if (mine === run) say('Your browser could not read that file.', 'is-bad'); };
    reader.readAsText(f);
  }

  function pad(s, n) { return (s + new Array(n + 1).join(' ')).slice(0, n); }
  // Made-up eligibility requests (270). The "bad" one has a wrong SE01 and an IEA02 that does not match.
  function sample(bad) {
    function set(no, count) {
      return ['ST*270*' + no + '*005010X279A1', 'BHT*0022*13*REQ' + no + '*20261222*0900', 'HL*1**20*1', 'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN',
        'HL*2*1*21*1', 'NM1*1P*2*EXAMPLE CLINIC*****XX*1234567893', 'HL*3*2*22*0', 'NM1*IL*1*SAMPLE*PAT****MI*TEST' + no, 'DMG*D8*19800101',
        'DTP*291*D8*20261222', 'EQ*30', 'SE*' + count + '*' + no];
    }
    return ['ISA*00*' + pad('', 10) + '*00*' + pad('', 10) + '*ZZ*' + pad('TESTCLINIC', 15) + '*ZZ*' + pad('TESTPLAN', 15) + '*261222*0900*^*00501*000000101*0*T*:',
      'GS*HS*TESTCLINIC*TESTPLAN*20261222*0900*101*X*005010X279A1']
      .concat(set('0001', 12), set('0002', bad ? 11 : 12), ['GE*2*101', 'IEA*1*' + (bad ? '000000110' : '000000101')]).join('~') + '~';
  }

  // A made-up professional claim (837P). The claim total says 250, but its two lines are 200 and 40.
  function claimSample() {
    return ['ISA*00*' + pad('', 10) + '*00*' + pad('', 10) + '*ZZ*' + pad('TESTCLINIC', 15) + '*ZZ*' + pad('TESTPLAN', 15) + '*261222*0900*^*00501*000000102*0*T*:',
      'GS*HC*TESTCLINIC*TESTPLAN*20261222*0900*102*X*005010X222A1', 'ST*837*0001*005010X222A1', 'BHT*0019*00*CLAIM0001*20261222*0900*CH',
      'NM1*41*2*EXAMPLE CLINIC*****46*TESTCLINIC', 'PER*IC*TEST DESK*TE*5555550100', 'NM1*40*2*EXAMPLE HEALTH PLAN*****46*TESTPLAN',
      'HL*1**20*1', 'NM1*85*2*EXAMPLE CLINIC*****XX*1234567893', 'N3*100 TEST ST', 'N4*AUSTIN*TX*787010000', 'REF*EI*000000000',
      'HL*2*1*22*0', 'SBR*P*18*******CI', 'NM1*IL*1*SAMPLE*PAT****MI*TEST00001', 'N3*200 TEST ST', 'N4*AUSTIN*TX*787010000', 'DMG*D8*19800101*F', 'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN',
      'CLM*TESTCLAIM1*250***11:B:1*Y*A*Y*Y', 'HI*ABK:Z0000', 'LX*1', 'SV1*HC:G0438*200*UN*1***1', 'DTP*472*D8*20261222', 'LX*2', 'SV1*HC:J3420*40*UN*1***1', 'DTP*472*D8*20261222',
      'SE*26*0001', 'GE*1*102', 'IEA*1*000000102'].join('~') + '~';
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); run++; runCheck(box.value); });
  box.addEventListener('input', function () { run++; if (result) wipeResults(); say(''); });
  file.addEventListener('change', function () { openFile(file.files[0]); });
  $('edi-clear').addEventListener('click', function () { clearAll(); say('Cleared.'); box.focus(); });
  $('edi-prev').addEventListener('click', function () { page--; drawLines(); });
  $('edi-next').addEventListener('click', function () { page++; drawLines(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (b) {
    b.addEventListener('click', function () { run++; var kind = b.getAttribute('data-sample'); box.value = kind === 'claim' ? claimSample() : sample(kind === 'bad'); runCheck(box.value); $('edi-status').scrollIntoView({ block: 'start' }); });
  });
  // A file dropped anywhere on the page is read here. Without this, the browser would open it and show its path.
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) {
    var t = e.dataTransfer;
    if (t && t.files && t.files.length) { e.preventDefault(); openFile(t.files[0]); }
    else if (e.target !== box) e.preventDefault();
  });
  // Leaving the page empties it, so the Back button cannot bring the text back.
  window.addEventListener('pagehide', clearAll);
  window.addEventListener('pageshow', clearAll);
  $('edi-controls').disabled = false;
})();
