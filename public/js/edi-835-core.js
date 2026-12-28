// 835 to spreadsheet, part 1: turns an 835 into tables, and tables into .xlsx or .csv. Pure functions, no page access, no network.
// Reads the file with edi-check-core.js. Money stays in whole ten-thousandths of a dollar until it is written out.
(function (root) {
  'use strict';
  const GROUPS = ['CO', 'PR', 'OA', 'PI'];
  // Column kinds: t = text, m = money, n = number, d = date (YYYYMMDD in the file), c = balance check (0 = right, null = an amount is missing or could not be read).
  const TABLES = {
    claims: { name: 'Claims', cols: [
      ['row', 'Claim row ID', 't'], ['claim', 'Claim ID', 't'], ['payerClaim', 'Payer claim no.', 't'], ['status', 'Status code', 't'],
      ['patient', 'Patient', 't', 'who'], ['member', 'Member ID', 't', 'who'], ['service', 'Service date', 'd'],
      ['billed', 'Billed', 'm'], ['CO', 'CO', 'm'], ['PR', 'PR', 'm'], ['OA', 'OA', 'm'], ['PI', 'PI', 'm'], ['paid', 'Paid', 'm'], ['off', 'Adds up?', 'c'], ['resp', 'Patient share (CLP05)', 'm'], ['share', 'Patient share matches PR?', 'c'], ['trace', 'Payment trace no.', 't']] },
    lines: { name: 'Service lines', cols: [
      ['row', 'Claim row ID', 't'], ['claim', 'Claim ID', 't'], ['line', 'Line', 'n'], ['code', 'Procedure code', 't'], ['mods', 'Modifiers', 't'], ['rev', 'Revenue code', 't'], ['units', 'Units paid', 'n'], ['service', 'Service date', 'd'],
      ['billed', 'Billed', 'm'], ['allowed', 'Allowed', 'm'], ['CO', 'CO', 'm'], ['PR', 'PR', 'm'], ['OA', 'OA', 'm'], ['PI', 'PI', 'm'], ['paid', 'Paid', 'm'], ['remarks', 'Remark codes', 't'], ['off', 'Adds up?', 'c']] },
    adjustments: { name: 'Adjustments', cols: [
      ['row', 'Claim row ID', 't'], ['claim', 'Claim ID', 't'], ['level', 'Level', 't'], ['line', 'Line', 'n'], ['code', 'Procedure code', 't'], ['group', 'Group', 't'], ['reason', 'Reason code', 't'], ['amount', 'Amount', 'm'], ['qty', 'Quantity', 'n'], ['edi', 'File line', 'n']] },
    payments: { name: 'Payments', cols: [
      ['trace', 'Payment trace no.', 't'], ['date', 'Payment date', 'd'], ['method', 'Method', 't'], ['payer', 'Payer', 't'], ['payee', 'Payee', 't'], ['npi', 'Payee ID', 't'], ['count', 'Claims', 'n'],
      ['claimsPaid', 'Claims paid', 'm'], ['provider', 'Provider-level adjustments', 'm'], ['paid', 'Payment amount', 'm'], ['off', 'Adds up?', 'c']] },
    provider: { name: 'Provider-level', cols: [
      ['trace', 'Payment trace no.', 't'], ['npi', 'Provider ID', 't'], ['year', 'Fiscal year end', 'd'], ['reason', 'Reason code', 't'], ['ref', 'Reference', 't'], ['amount', 'Amount', 'm']] },
  };

  function read(text) {
    const r = root.EdiCheck.check(text), money = root.EdiCheck.money;
    const t = { claims: [], lines: [], adjustments: [], payments: [], provider: [] };
    const out = { empty: r.empty, notEdi: r.notEdi, production: r.production, issues: r.issues, tables: t, segments: r.segments, other: 0, totals: { billed: 0, adjusted: 0, paid: 0, provider: 0, deposit: 0 } };
    if (r.empty || r.notEdi) return out;
    let pay = null, claim = null, line = null, on = false, nm = '';
    // An amount that is missing or cannot be read stays blank (null), and the rows that depend on it are marked as not checked.
    const amt = (s, i, ...rows) => { const v = money(s.els[i] || ''); if (v === null) rows.forEach((x) => { if (x) x.unread = true; }); return v; };
    const groups = () => ({ CO: 0, PR: 0, OA: 0, PI: 0, adj: 0 });
    const gap = (x, v) => (x.unread ? null : v);
    // A sum with an unreadable amount in it is left blank too, so a partial total never looks complete.
    const lose = (x, k) => { if (x) (x.lost = x.lost || []).push(k); };
    const blank = (x) => { (x.lost || []).forEach((k) => { x[k] = null; }); };
    const closeClaim = () => {
      if (claim) {
        claim.off = gap(claim, claim.billed - claim.adj - claim.paid);
        // CLP05 should equal the PR adjustments of the claim and its lines. X12 RFI 2548 makes reversals the exception.
        claim.share = claim.status === '22' ? 'Reversal' : claim.lost || claim.respUnread ? null : claim.resp - claim.PR;
        blank(claim);
        if (!claim.service) claim.service = claim.first || '';
      }
      claim = line = null;
    };
    const closeLine = () => { if (line) { line.off = gap(line, line.billed - line.adj - line.paid); blank(line); } line = null; };
    const closePay = () => {
      closeLine(); closeClaim();
      if (pay) {
        if (!pay.bpr) pay.unread = true;
        pay.off = gap(pay, pay.claimsPaid - pay.provider - pay.paid); out.totals.deposit += pay.paid;
        blank(pay);
      }
      pay = null;
    };
    r.segments.forEach((s, i) => {
      const e = (k) => s.els[k] || '', comp = (k) => e(k).split(s.d.comp || ':');
      if (s.id === 'ST') {
        closePay();
        on = e(1) === '835';
        if (!on) { out.other++; return; }
        pay = { trace: '', date: '', method: '', payer: '', payee: '', npi: '', count: 0, claimsPaid: 0, provider: 0, paid: null, bpr: false, edi: i + 1 };
        t.payments.push(pay);
        return;
      }
      if (s.id === 'SE' || s.id === 'GE' || s.id === 'IEA') { closePay(); on = false; return; }
      if (!on || !pay) return;
      switch (s.id) {
        case 'BPR': pay.bpr = true; pay.paid = amt(s, 2, pay); pay.edi = i + 1; pay.method = e(4); pay.date = e(16); break;
        case 'TRN': if (!pay.trace) pay.trace = e(2); break;
        case 'N1':
          if (claim) break;
          if (e(1) === 'PR') pay.payer = e(2);
          if (e(1) === 'PE') { pay.payee = e(2); pay.npi = e(4); }
          break;
        case 'LX': closeLine(); closeClaim(); break;
        case 'CLP':
          closeLine(); closeClaim();
          claim = Object.assign({ row: 'C' + (t.claims.length + 1), edi: i + 1, trace: pay.trace, claim: e(1), status: e(2), resp: null, payerClaim: e(7), patient: '', member: '', service: '', count: 0 }, groups());
          claim.billed = amt(s, 3, claim); claim.paid = amt(s, 4, claim, pay);
          if (claim.paid === null) lose(pay, 'claimsPaid');
          if (e(5)) { claim.resp = amt(s, 5); claim.respUnread = claim.resp === null; }
          t.claims.push(claim);
          pay.count++; pay.claimsPaid += claim.paid; out.totals.billed += claim.billed; out.totals.paid += claim.paid;
          break;
        case 'NM1':
          if (claim && e(1) === 'QC') { claim.patient = [e(3), [e(4), e(5)].filter(Boolean).join(' ')].filter(Boolean).join(', '); if (!claim.member) claim.member = e(9); }
          if (claim && e(1) === 'IL' && e(9)) claim.member = e(9);
          break;
        case 'SVC': {
          if (!claim) break;
          closeLine();
          const p = comp(1), drug = /^N[46]$/.test(p[0]);
          line = Object.assign({ row: claim.row, edi: i + 1, claim: claim.claim, line: ++claim.count, code: p[0] === 'NU' ? '' : p[1] || '', mods: drug ? '' : p.slice(2, 6).filter(Boolean).join(' '), rev: p[0] === 'NU' ? p[1] : e(4), units: e(5) || '1', service: '', allowed: null, remarks: '' }, groups());
          line.billed = amt(s, 2, line); line.paid = amt(s, 3, line);
          t.lines.push(line);
          break;
        }
        case 'DTM':
          if (line && (e(1) === '472' || e(1) === '150')) { line.service = e(2); if (!claim.first) claim.first = e(2); }
          else if (claim && !line && e(1) === '232') claim.service = e(2);
          break;
        case 'AMT': if (line && e(1) === 'B6') line.allowed = amt(s, 2); break;
        case 'LQ': if (line && e(1) === 'HE') line.remarks += (line.remarks ? ' ' : '') + e(2); break;
        case 'CAS':
          if (!claim) break;
          for (let k = 2; k < s.els.length; k += 3) {
            if (!e(k) && !e(k + 1)) continue;
            const v = amt(s, k + 1, claim, line), g = e(1);
            out.totals.adjusted += v;
            [claim, line].forEach((x) => { if (x) { x.adj += v; if (GROUPS.includes(g)) x[g] += v; if (v === null) lose(x, g); } });
            t.adjustments.push({ row: claim.row, claim: claim.claim, level: line ? 'Line' : 'Claim', line: line ? line.line : '', code: line ? line.code : '', group: g, reason: e(k), amount: v, qty: e(k + 2), edi: i + 1 });
          }
          break;
        case 'PLB':
          closeLine(); closeClaim();
          for (let k = 3; k < s.els.length; k += 2) {
            if (!e(k) && !e(k + 1)) continue;
            const c = comp(k), v = amt(s, k + 1, pay);
            out.totals.provider += v;
            pay.provider += v;
            if (v === null) lose(pay, 'provider');
            t.provider.push({ trace: pay.trace, npi: e(1), year: e(2), reason: c[0], ref: c.slice(1).join(':'), amount: v });
          }
      }
    });
    closePay();
    // Every check that failed: what the file reports, and what its other amounts work out to.
    out.failed = [['payments', 'Payment', 'BPR02'], ['claims', 'Claim', 'CLP04'], ['lines', 'Service line', 'SVC03']].flatMap(([table, name, element]) =>
      t[table].map((x, index) => ({ table, index, name, element, claim: x.claim, line: x.line, edi: x.edi, calculated: x.paid + x.off, reported: x.paid, difference: Math.abs(x.off), off: x.off })).filter((x) => x.off));
    // The payment can balance while a patient share is wrong, so these do not count against `balanced`.
    const shares = t.claims.map((x, index) => ({ table: 'claims', index, name: 'Patient share on claim', element: 'CLP05', claim: x.claim, edi: x.edi, calculated: x.PR, reported: x.resp || 0, difference: Math.abs(x.share), off: x.share })).filter((x) => typeof x.off === 'number' && x.off);
    out.unread = [t.payments, t.claims, t.lines].some((rows) => rows.some((x) => x.unread)) || t.claims.some((x) => x.share === null);
    out.balanced = !out.failed.length && ![t.payments, t.claims, t.lines].some((rows) => rows.some((x) => x.unread));
    out.failed.push(...shares);
    out.nothing = !t.claims.length && !t.provider.length && !t.payments.some((x) => x.bpr);
    const taken = t.claims.filter((x) => x.billed < 0);
    out.reversed = { count: taken.length, billed: taken.reduce((a, x) => a + x.billed, 0) };
    return out;
  }

  // Where segment number n sits in the pasted text: [start, end]. Line breaks inside a segment are allowed.
  function locate(text, segments, n) {
    let at = 0, start = -1;
    for (let k = 0; k < n; k++) {
      const raw = segments[k].raw;
      start = text.indexOf(raw.slice(0, 2), at);
      if (start < 0) return null;
      at = start;
      for (let j = 0; j < raw.length; at++) {
        if (at >= text.length) return null;
        if (text[at] === raw[j]) j++; else if (text[at] !== '\n' && text[at] !== '\r') return null;
      }
    }
    return [start, at];
  }

  // Adds up each group and reason pair, largest first.
  function byCode(adjustments) {
    const m = new Map();
    adjustments.forEach((a) => {
      const k = a.group + '-' + a.reason, x = m.get(k) || { group: a.group, reason: a.reason, amount: 0, count: 0 };
      x.amount += a.amount; x.count++; m.set(k, x);
    });
    return [...m.values()].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  }

  function isoDate(v) {
    const m = /^(\d{4})(\d\d)(\d\d)$/.exec(v || '');
    if (!m) return null;
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d.toISOString().slice(0, 10) : null;
  }
  const columns = (key, who) => TABLES[key].cols.filter((c) => who || c[3] !== 'who');
  // What a cell shows as text, on the page and in a .csv.
  function show(v, kind) {
    if (kind === 'c' && v === null) return 'Not checked';
    if (v === null || v === undefined || v === '') return '';
    if (kind === 'm') return root.EdiCheck.cash(v);
    if (kind === 'd') return isoDate(v) || v;
    if (kind === 'c') return typeof v === 'string' ? v : v ? 'Off by ' + root.EdiCheck.cash(Math.abs(v)) : 'Yes';
    return String(v);
  }
  // A leading = + - @ would run as a formula when a .csv opens, so those text cells get an apostrophe in front.
  function csv(key, rows, who) {
    const cols = columns(key, who), q = (s) => /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    return '\uFEFF' + [cols.map((c) => q(c[1]))].concat(rows.map((r) => cols.map((c) => {
      const s = show(r[c[0]], c[2]);
      return q(c[2] === 'm' || c[2] === 'n' && /^-?[\d.]+$/.test(s) ? s : s.replace(/^(?=[=+\-@\t])/, "'"));
    }))).map((r) => r.join(',')).join('\r\n') + '\r\n';
  }

  // ---- .xlsx: a zip of small XML files, stored without compression ----
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    const enc = new TextEncoder(), parts = [], dir = [];
    let at = 0, dirLen = 0;
    const head = (sig, fields) => { const v = new DataView(new ArrayBuffer(4 + fields.reduce((a, f) => a + f[0], 0))); let o = 4; v.setUint32(0, sig, true); fields.forEach(([n, x]) => { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; }); return new Uint8Array(v.buffer); };
    files.forEach(([name, text]) => {
      const n = enc.encode(name), b = enc.encode(text), c = crc32(b);
      const same = [[2, 20], [2, 0], [2, 0], [2, 0], [2, 33], [4, c], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
      const h = head(0x04034b50, same);
      const d = head(0x02014b50, [[2, 20]].concat(same, [[2, 0], [2, 0], [2, 0], [4, 0], [4, at]]));
      parts.push(h, n, b); dir.push(d, n);
      at += h.length + n.length + b.length; dirLen += d.length + n.length;
    });
    const all = parts.concat(dir, [head(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirLen], [4, at], [2, 0]])]);
    const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
    let o = 0; all.forEach((p) => { out.set(p, o); o += p.length; });
    return out;
  }
  const esc = (s) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  function sheet(cols, rows) {
    const cell = (ref, v, kind) => {
      const s = show(v, kind);
      if (s === '') return '';
      if (kind === 'm') return `<c r="${ref}" s="2"><v>${v / 10000}</v></c>`;
      if (kind === 'n' && /^-?\d+(\.\d+)?$/.test(s)) return `<c r="${ref}"><v>${s}</v></c>`;
      if (kind === 'd' && isoDate(v)) return `<c r="${ref}" s="3"><v>${Date.parse(isoDate(v)) / 86400000 + 25569}</v></c>`;
      return `<c r="${ref}" s="${kind === 'c' && v !== 0 && typeof v !== 'string' ? 5 : 4}" t="inlineStr"><is><t xml:space="preserve">${esc(s)}</t></is></c>`;
    };
    const wide = cols.map((c) => Math.min(40, 3 + rows.slice(0, 500).reduce((a, r) => Math.max(a, show(r[c[0]], c[2]).length), c[1].length)));
    const last = letter(cols.length - 1);
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'
      + wide.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>'
      + '<row r="1">' + cols.map((c, i) => `<c r="${letter(i)}1" s="1" t="inlineStr"><is><t>${esc(c[1])}</t></is></c>`).join('') + '</row>'
      + rows.map((r, y) => `<row r="${y + 2}">` + cols.map((c, i) => cell(letter(i) + (y + 2), r[c[0]], c[2])).join('') + '</row>').join('')
      + `</sheetData><autoFilter ref="A1:${last}${rows.length + 1}"/></worksheet>`;
  }
  function xlsx(tables, who) {
    const keys = Object.keys(TABLES).filter((k) => tables[k].length), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const NS = 'http://schemas.openxmlformats.org/', R = NS + 'officeDocument/2006/relationships', M = NS + 'spreadsheetml/2006/main', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const xf = (num, font, fill) => `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`;
    return zip([
      ['[Content_Types].xml', X + `<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${keys.map((k, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', X + `<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', X + `<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${keys.map((k, i) => `<sheet name="${TABLES[k].name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', X + `<Relationships xmlns="${NS}package/2006/relationships">${keys.map((k, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${keys.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', X + `<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF9B2C2C"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C1B2A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF9EEEE"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0, 0, 0)}${xf(0, 1, 2)}${xf(4, 0, 0)}${xf(164, 0, 0)}${xf(49, 0, 0)}${xf(0, 2, 3)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ].concat(keys.map((k, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(columns(k, who), tables[k])])));
  }

  root.Edi835 = { read, locate, byCode, columns, show, csv, xlsx, zip, TABLES, GROUPS };
})(globalThis);
