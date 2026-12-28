// EDI file checker, part 1: reads the file and checks its envelopes. Pure functions: text in, findings out. The file compare tool reads files with it too.
// No page access, no network, no storage. Tested by scripts/test-edi-checker.mjs.
(function (root) {
  var ISA_WIDTH = [2, 10, 2, 10, 2, 15, 2, 15, 6, 4, 1, 5, 9, 1, 1, 1];
  var FIRST = /^(ISA|GS|ST|TA1)([^A-Za-z0-9\s])/;

  function two(n) { return ('0' + n).slice(-2).toUpperCase(); }
  function show(c) { return c === '\n' ? 'line break' : c === ' ' ? 'space' : c < ' ' || c === '\x7f' ? 'control character 0x' + two(c.charCodeAt(0).toString(16)) : c; }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // Reads the separators from the fixed-width ISA. Returns null when there are not 16 ISA elements.
  function readIsa(text, pos) {
    var sep = text[pos + 3];
    var raw = text.substr(pos, 106);
    if (raw.length === 106 && raw[103] === sep && raw.slice(0, 105).split(sep).length === 17 && !/[A-Za-z0-9]/.test(raw[105])) {
      return { sep: sep, comp: raw[104], term: raw[105], end: pos + 105, els: raw.slice(0, 105).split(sep), wrapped: raw.slice(0, 105).indexOf('\n') >= 0 };
    }
    // Spaces lost in copying, or a line break in the middle: walk the 16 separators instead.
    var at = pos + 3, starts = [];
    for (var i = 0; i < 16; i++) {
      if (at < 0 || at - pos > 400) return null;
      starts.push(at);
      at = text.indexOf(sep, at + 1);
    }
    var c = starts[15] + 1;
    while (text[c] === '\n') c++;
    var comp = text[c], t = c + 1;
    if (!comp) return null;
    var term = text[t] || '\n';
    if (/[A-Za-z0-9]/.test(term)) return null;
    // "~" on the next line still ends the segment when the file was wrapped.
    if (term === '\n' && text[t + 1] && /[^A-Za-z0-9\s]/.test(text[t + 1])) { t++; term = text[t]; }
    var body = text.slice(pos, c + 1);
    return { sep: sep, comp: comp, term: term, end: t, els: body.replace(/\n/g, '').split(sep), wrapped: body.indexOf('\n') >= 0 };
  }

  // Splits the text into segments. Each ISA sets its own separators.
  function split(text, issues) {
    var segs = [], pos = 0, d = null, wrapped = 0, empty = 0;
    function add(raw, line) { segs.push({ raw: raw, els: line || raw.split(d.sep), id: (line || raw.split(d.sep))[0], d: d }); }
    while (pos < text.length) {
      while (text[pos] === '\n' || (/\s/.test(text[pos] || '') && !text.slice(pos).trim())) pos++;
      if (pos >= text.length) break;
      if (text.substr(pos, 3) === 'ISA' && /[^A-Za-z0-9\s]/.test(text[pos + 3] || ' ')) {
        var isa = readIsa(text, pos);
        if (isa) {
          d = isa;
          if (isa.wrapped) wrapped++;
          add(text.slice(pos, isa.end).replace(/\n/g, ''), isa.els);
          pos = isa.end + 1;
          continue;
        }
        issues.push({ sev: 'error', line: segs.length + 1, title: 'The ISA segment is incomplete', detail: 'It should have 16 elements, a segment ending character right after them, and be 106 characters long. The separators below are a best guess.' });
      }
      if (!d) {
        var sep = text.substr(pos, 4).match(FIRST);
        d = { sep: sep[2], comp: '', term: text.indexOf('~') >= 0 ? '~' : '\n', guessed: true };
      }
      var end = text.indexOf(d.term, pos), last = end < 0;
      if (last) end = text.length;
      var raw = text.slice(pos, end);
      if (d.term !== '\n' && raw.indexOf('\n') >= 0) {
        if (raw.trim().indexOf('\n') >= 0) wrapped++;
        raw = raw.replace(/\n/g, '');
      }
      if (last) raw = raw.replace(/\s+$/, '');
      if (raw) {
        add(raw);
        if (last && d.term !== '\n') issues.push({ sev: 'error', line: segs.length, title: 'The last segment has no ending character', detail: 'Expected ' + show(d.term) + ' at the end. The file may have been cut off.' });
      } else if (!last) empty++;
      pos = end + 1;
    }
    if (empty) issues.push({ sev: 'warn', line: 0, title: plural(empty, 'empty segment'), detail: 'Two segment ending characters sit next to each other. Empty segments are left out of the counts here.' });
    if (wrapped) issues.push({ sev: 'warn', line: 0, title: 'Line breaks inside ' + plural(wrapped, 'segment'), detail: 'They were ignored here. Some systems wrap long lines, but a receiver may read the breaks as data.' });
    return { segs: segs, d: d };
  }

  // Money is kept in whole ten-thousandths of a dollar, so sums are exact (0.10 + 0.20 is 0.30).
  function money(s) {
    var m = /^([+-]?)(\d*)(?:\.(\d{0,4}))?$/.exec(s);
    if (!m || !(m[2] || m[3])) return null;
    return (m[1] === '-' ? -1 : 1) * (Number(m[2] || 0) * 10000 + Number(((m[3] || '') + '0000').slice(0, 4)));
  }
  function cash(v) {
    var a = Math.abs(v), c = ('000' + a % 10000).slice(-4).replace(/00$/, '');
    return (v < 0 ? '-' : '') + Math.floor(a / 10000) + '.' + c;
  }

  // Balancing for one ST to SE. 837: claim total = sum of its line charges. 835: billed minus adjustments = paid,
  // for each service line and each claim, and payment = claims paid minus provider-level adjustments.
  function balancer(type, err, done) {
    var claim = null, svc = null, bpr = null, paid = 0, plb = 0, plbs = 0, payOk = true;
    var CHARGE = { SV1: 2, SV2: 3, SV3: 2 };
    function amount(s, i, line) {
      var raw = s.els[i] === undefined ? '' : s.els[i], v = money(raw);
      if (v === null) err(line, s.id + two(i) + ' is not a dollar amount', 'It is ' + (raw || 'empty') + ', so the totals that depend on it were not checked.');
      return v;
    }
    // Amounts sit at every third element of CAS (03, 06, ...) and every second one of PLB (04, 06, ...).
    function sum(s, from, step, line) {
      for (var i = from, t = 0; i < s.els.length; i += step) {
        if (s.els[i] === '') continue;
        var v = amount(s, i, line);
        if (v === null) return null;
        t += v;
      }
      return t;
    }
    function closeSvc() {
      if (svc && svc.ok && svc.billed - svc.adj !== svc.paid) {
        err(svc.line, 'This service line does not balance', 'Billed ' + cash(svc.billed) + ' minus adjustments ' + cash(svc.adj) + ' is ' + cash(svc.billed - svc.adj) + ', but SVC03 says ' + cash(svc.paid) + ' was paid.');
      }
      svc = null;
    }
    function closeClaim() {
      closeSvc();
      if (!claim) return;
      if (type === '837') {
        if (!claim.lines) err(claim.line, 'This claim has no service lines', 'There are no line charges to compare with its total.', 'warn');
        else if (claim.ok) {
          done.claims++;
          if (claim.total !== claim.sum) err(claim.line, 'The claim total does not match its line charges', 'CLM02 is ' + cash(claim.total) + ', but the ' + plural(claim.lines, 'service line') + (claim.lines === 1 ? ' adds' : ' add') + ' up to ' + cash(claim.sum) + '. The difference is ' + cash(Math.abs(claim.total - claim.sum)) + '.');
        }
      } else if (claim.ok) {
        done.claims++;
        if (claim.total - claim.adj !== claim.paid) err(claim.line, 'This claim payment does not balance', 'Billed ' + cash(claim.total) + ' minus all claim and line adjustments ' + cash(claim.adj) + ' is ' + cash(claim.total - claim.adj) + ', but CLP04 says ' + cash(claim.paid) + ' was paid.');
      }
      claim = null;
    }
    return {
      seg: function (s, line) {
        var v, w;
        if (type === '837') {
          if (s.id === 'HL') closeClaim();
          else if (s.id === 'CLM') { closeClaim(); v = amount(s, 2, line); claim = { line: line, total: v, ok: v !== null, sum: 0, lines: 0 }; }
          else if (claim && CHARGE[s.id]) { claim.lines++; v = amount(s, CHARGE[s.id], line); if (v === null) claim.ok = false; else claim.sum += v; }
          return;
        }
        if (s.id === 'BPR') { v = amount(s, 2, line); bpr = { line: line, total: v, ok: v !== null }; }
        else if (s.id === 'LX' || s.id === 'TS3') closeClaim();
        else if (s.id === 'CLP') {
          closeClaim();
          v = amount(s, 3, line); w = amount(s, 4, line);
          claim = { line: line, total: v, paid: w, ok: v !== null && w !== null, adj: 0 };
          if (w === null) payOk = false; else paid += w;
        } else if (s.id === 'SVC') {
          closeSvc();
          v = amount(s, 2, line); w = amount(s, 3, line);
          svc = { line: line, billed: v, paid: w, ok: v !== null && w !== null, adj: 0 };
        } else if (s.id === 'CAS') {
          v = sum(s, 3, 3, line);
          [svc, claim].forEach(function (x) { if (x) { if (v === null) x.ok = false; else x.adj += v; } });
        } else if (s.id === 'PLB') {
          closeClaim();
          v = sum(s, 4, 2, line); plbs++;
          if (v === null) payOk = false; else plb += v;
        }
      },
      // Only called when SE closes the transaction. A cut-off one is reported as such and not balanced.
      end: function () {
        closeClaim();
        if (type !== '835' || !bpr || !bpr.ok || !payOk) return;
        done.payments++;
        if (paid - plb !== bpr.total) err(bpr.line, 'The payment total does not balance', 'Claims paid ' + cash(paid) + (plbs ? ' minus provider-level adjustments ' + cash(plb) + ' is ' + cash(paid - plb) : '') + ', but BPR02 says the payment is ' + cash(bpr.total) + '.');
      }
    };
  }

  function check(input) {
    var text = String(input).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^\s+/, '');
    var out = { ok: false, segments: [], issues: [], totals: { isa: 0, gs: 0, st: 0 }, types: {}, production: false, balanced: { claims: 0, payments: 0 } };
    if (!text.trim()) { out.empty = true; return out; }
    var issues = out.issues;
    if (!FIRST.test(text)) {
      var at = text.search(/\bISA[^A-Za-z0-9\s]/);
      if (at < 0) { out.notEdi = true; return out; }
      issues.push({ sev: 'error', line: 1, title: 'There is text before the ISA segment', detail: 'An X12 file has to begin with ISA. The first ' + plural(at, 'character') + ' were skipped.' });
      text = text.slice(at);
    }
    var parts = split(text, issues), segs = parts.segs;
    out.d = parts.d;
    if (parts.d.guessed) issues.push({ sev: 'warn', line: 1, title: 'No ISA segment at the start', detail: 'This looks like part of a file, so the separators are a best guess and the outer envelope was not checked.' });

    var isa = null, gs = null, st = null, seenIsa = {}, seenGs, seenSt, stray = false, bal = null;
    function err(line, title, detail, sev) { issues.push({ sev: sev || 'error', line: line, title: title, detail: detail }); }
    function el(s, i) { return s.els[i] === undefined ? '' : s.els[i]; }

    function count(line, name, given, actual, what) {
      if (!/^\d+$/.test(given)) return err(line, name + ' is not a number', 'It should hold the count of ' + what + ', which is ' + actual + '.');
      if (Number(given) !== actual) err(line, name + ' has the wrong count', 'It says ' + given + ', but there ' + (actual === 1 ? 'is 1' : 'are ' + actual) + ' (' + what + ').');
    }
    function control(line, name, given, headName, expected, headLine) {
      if (given === expected) return;
      if (/^\d+$/.test(given) && /^\d+$/.test(expected) && Number(given) === Number(expected)) {
        return err(line, name + ' and ' + headName + ' differ only in leading zeros', name + ' is ' + given + ' and ' + headName + ' on line ' + headLine + ' is ' + expected + '. Some systems compare them character by character.', 'warn');
      }
      err(line, name + ' does not match ' + headName, name + ' is ' + (given || 'empty') + ', but ' + headName + ' on line ' + headLine + ' is ' + (expected || 'empty') + '. The two control numbers must be the same.');
    }
    function closeSt(where) { if (st) { err(st.line, 'ST has no matching SE', 'Transaction ' + (st.no || '(no number)') + ' starts here, but ' + where + ' before an SE segment closes it.'); st = null; } }
    function closeGs(where) { closeSt(where); if (gs) { err(gs.line, 'GS has no matching GE', 'Group ' + (gs.no || '(no number)') + ' starts here, but ' + where + ' before a GE segment closes it.'); gs = null; } }
    function closeIsa(where) { closeGs(where); if (isa) { err(isa.line, 'ISA has no matching IEA', 'Interchange ' + (isa.no || '(no number)') + ' starts here, but ' + where + ' before an IEA segment closes it.'); isa = null; } }

    for (var i = 0; i < segs.length; i++) {
      var s = segs[i], n = i + 1;
      s.level = 0;
      switch (s.id) {
        case 'ISA':
          closeIsa('another ISA comes');
          isa = { line: n, no: el(s, 13), groups: 0 };
          seenGs = {}; out.totals.isa++;
          for (var k = 0, bad = []; k < 16; k++) if (el(s, k + 1).length !== ISA_WIDTH[k]) bad.push('ISA' + two(k + 1) + ' has ' + el(s, k + 1).length + ' of ' + ISA_WIDTH[k]);
          if (s.els.length === 17 && bad.length) err(n, 'The ISA segment is not 106 characters long', 'Every ISA element has a fixed length. ' + bad.join(', ') + ' characters. Padding spaces are often lost when text is copied from an email or a web page.');
          if (seenIsa[isa.no]) err(n, 'ISA13 is used twice', 'Control number ' + isa.no + ' is also on line ' + seenIsa[isa.no] + '. A receiver may treat the second one as a duplicate.', 'warn');
          else seenIsa[isa.no] = n;
          if (el(s, 15) === 'P') out.production = true;
          break;
        case 'IEA':
          closeGs('IEA comes');
          if (!isa) { err(n, 'IEA has no ISA before it', 'This closes an interchange that was never opened.'); break; }
          count(n, 'IEA01', el(s, 1), isa.groups, 'GS groups in this interchange');
          control(n, 'IEA02', el(s, 2), 'ISA13', isa.no, isa.line);
          isa = null;
          break;
        case 'GS':
          closeGs('another GS comes');
          s.level = 1;
          if (!isa && out.totals.isa) err(n, 'GS is outside an interchange', 'A group has to sit between ISA and IEA.');
          gs = { line: n, no: el(s, 6), sets: 0 };
          seenSt = {}; out.totals.gs++;
          if (isa) isa.groups++;
          seenGs = seenGs || {};
          if (seenGs[gs.no]) err(n, 'GS06 is used twice', 'Control number ' + gs.no + ' is also on line ' + seenGs[gs.no] + ' in this interchange.', 'warn');
          else seenGs[gs.no] = n;
          break;
        case 'GE':
          s.level = 1;
          closeSt('GE comes');
          if (!gs) { err(n, 'GE has no GS before it', 'This closes a group that was never opened.'); break; }
          count(n, 'GE01', el(s, 1), gs.sets, 'ST transactions in this group');
          control(n, 'GE02', el(s, 2), 'GS06', gs.no, gs.line);
          gs = null;
          break;
        case 'ST':
          closeSt('another ST comes');
          s.level = 2;
          if (!gs && (out.totals.isa || out.totals.gs)) err(n, 'ST is outside a group', 'A transaction has to sit between GS and GE.');
          st = { line: n, no: el(s, 2) };
          bal = /^83[57]$/.test(el(s, 1)) ? balancer(el(s, 1), err, out.balanced) : null;
          out.totals.st++;
          var t = el(s, 1) || '?';
          out.types['$' + t] = (out.types['$' + t] || 0) + 1;
          if (gs) gs.sets++;
          seenSt = seenSt || {};
          if (seenSt['$' + st.no]) err(n, 'ST02 is used twice', 'Control number ' + st.no + ' is also on line ' + seenSt['$' + st.no] + '. Each transaction in a group needs its own.');
          else seenSt['$' + st.no] = n;
          break;
        case 'SE':
          s.level = 2;
          if (!st) { err(n, 'SE has no ST before it', 'This closes a transaction that was never opened.'); break; }
          if (bal) bal.end();
          count(n, 'SE01', el(s, 1), n - st.line + 1, 'segments from ST to SE, counting both');
          control(n, 'SE02', el(s, 2), 'ST02', st.no, st.line);
          st = null;
          break;
        case 'TA1':
          s.level = 1;
          break;
        default:
          s.level = 3;
          if (st && bal) bal.seg(s, n);
          if (!/^[A-Z][A-Z0-9]{1,2}$/.test(s.id)) {
            err(n, 'This line does not start with a segment ID', 'A segment starts with 2 or 3 capital letters or digits. Often the segment ending character was typed inside a name or address, or a separator is missing.');
          } else if (!st && !stray) {
            stray = true;
            err(n, s.id + ' is outside a transaction', 'Only envelope segments can sit outside ST and SE. Other lines like this are not repeated in this list.');
          }
          if (s.id === 'BIN' || s.id === 'BDS') out.binary = true;
      }
    }
    closeIsa('the file ends');
    if (out.binary) err(0, 'This file carries a raw attachment', 'Attachment data can contain the same characters as the separators, so the counts here may be off.', 'warn');
    var rank = { error: 0, warn: 1 };
    issues.sort(function (a, b) { return rank[a.sev] - rank[b.sev] || a.line - b.line; });
    out.segments = segs;
    out.ok = !issues.some(function (x) { return x.sev === 'error'; });
    return out;
  }

  root.EdiCheck = { check: check, show: show, plural: plural, money: money, cash: cash };
})(typeof globalThis !== 'undefined' ? globalThis : window);
