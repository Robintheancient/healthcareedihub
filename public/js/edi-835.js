// 835 to spreadsheet, part 2: the page. PRIVACY RULE: the file must never reach the network, the address bar, the title,
// the console, cookies or browser storage. The only copy made is the spreadsheet the visitor saves.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const form = $('x8-form');
  if (!form || !globalThis.Edi835) return;
  const E = globalThis.Edi835, C = globalThis.EdiCheck, box = $('x8-in'), file = $('x8-file'), status = $('x8-status'), out = $('x8-out'), who = $('x8-who');
  const PAGE = 100, MAX_FILE = 25 * 1024 * 1024, MAX_BOX = 300000;
  let data = null, tab = 'claims', page = 0, run = 0, only = null, marked = -1;

  const node = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const usd = (v) => (v < 0 ? '−$' : '$') + C.cash(Math.abs(v)).replace(/\B(?=(\d{3})+\.)/g, ',');
  const say = (text, cls) => { status.textContent = text; status.className = 'edi-status' + (cls ? ' ' + cls : ''); };
  const mark = (k) => document.querySelectorAll('[data-sample]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sample === k)));
  // Names and member IDs are a fresh choice for every file.
  const fresh = () => { who.checked = false; };
  function wipe() { data = null; only = null; page = 0; marked = -1; out.hidden = true; $('x8-prod').hidden = true; ['x8-table', 'x8-codes', 'x8-problems', 'x8-failed'].forEach((i) => { $(i).textContent = ''; }); $('x8-saved').textContent = ''; }

  const rows = () => tab === 'adjustments' && only ? data.tables.adjustments.filter((a) => a.group + '-' + a.reason === only) : data.tables[tab];

  function drawTable() {
    const cols = E.columns(tab, who.checked), all = rows(), from = page * PAGE, part = all.slice(from, from + PAGE), table = $('x8-table');
    table.textContent = '';
    const tr = node('tr');
    cols.forEach((c) => { const th = node('th', 'k-' + c[2] + (E.GROUPS.includes(c[0]) ? ' g-' + c[0] : ''), c[1]); th.scope = 'col'; tr.appendChild(th); });
    const head = node('thead'), body = node('tbody');
    head.appendChild(tr);
    part.forEach((r, i) => {
      const row = node('tr', ([r.off, r.share].some((v) => v === null || (typeof v === 'number' && v !== 0)) ? 'is-off' : '') + (from + i === marked ? ' is-marked' : ''));
      if (from + i === marked) row.tabIndex = -1;
      cols.forEach((c) => {
        const v = r[c[0]], text = E.show(v, c[2]), td = node('td', 'k-' + c[2] + (c[2] === 'm' && v === 0 ? ' zero' : '') + (c[2] === 'c' && (v === null || (typeof v === 'number' && v !== 0)) ? ' is-bad' : ''));
        if (c[0] === 'group') td.appendChild(node('span', 'x8-chip g-' + v, text)); else td.textContent = text;
        row.appendChild(td);
      });
      body.appendChild(row);
    });
    table.append(head, body);
    document.querySelectorAll('[data-tab]').forEach((b) => {
      const k = b.dataset.tab;
      b.setAttribute('aria-selected', String(k === tab)); b.tabIndex = k === tab ? 0 : -1;
      b.hidden = !data.tables[k].length;
      b.lastElementChild.textContent = data.tables[k].length.toLocaleString('en-US');
    });
    $('x8-panel').setAttribute('aria-labelledby', 'x8-tab-' + tab);
    $('x8-pager').hidden = all.length <= PAGE;
    $('x8-range').textContent = `Rows ${from + 1} to ${Math.min(from + PAGE, all.length)} of ${all.length.toLocaleString('en-US')}`;
    $('x8-prev').disabled = !page; $('x8-next').disabled = from + PAGE >= all.length;
    $('x8-filter').hidden = !(tab === 'adjustments' && only);
    $('x8-filter-name').textContent = only || '';
    $('x8-csv').textContent = tab === 'adjustments' && only ? `Download ${C.plural(all.length, 'filtered row')} (.csv)` : 'Download this tab (.csv)';
    
  }

  function drawCodes() {
    const list = E.byCode(data.tables.adjustments), top = list.slice(0, 8), max = Math.max(1, ...top.map((x) => Math.abs(x.amount))), ul = $('x8-codes');
    ul.textContent = '';
    top.forEach((x) => {
      const li = node('li'), b = node('button', 'g-' + x.group), key = x.group + '-' + x.reason;
      b.type = 'button';
      b.appendChild(node('b', '', key));
      const track = node('span', 'track'), bar = node('i'); bar.style.width = Math.max(1, Math.abs(x.amount) / max * 100) + '%'; track.appendChild(bar);
      b.append(track, node('span', 'amt', usd(x.amount)), node('small', '', C.plural(x.count, 'time')));
      b.setAttribute('aria-label', `${key}, ${usd(x.amount)}, used ${C.plural(x.count, 'time')}. Show these rows.`);
      b.addEventListener('click', () => { only = key; tab = 'adjustments'; page = 0; marked = -1; drawTable(); $('x8-tabs').scrollIntoView({ block: 'start' }); });
      li.appendChild(b); ul.appendChild(li);
    });
    $('x8-codes-box').hidden = !list.length;
    $('x8-codes-more').textContent = list.length > 8 ? `The ${list.length - 8} smaller codes are in the Adjustments tab.` : '';
  }

  // Selects a segment in the box, so the visitor can see and fix it. Very large files are not kept in the box.
  function showSource(n) {
    const at = E.locate(box.value, data.segments, n);
    if (!at) return;
    const twin = box.cloneNode();
    twin.removeAttribute('id'); twin.setAttribute('aria-hidden', 'true');
    twin.style.cssText = `position:absolute;visibility:hidden;height:0;min-height:0;width:${box.offsetWidth}px`;
    twin.value = box.value.slice(0, at[0]);
    box.after(twin);
    const top = twin.scrollHeight;
    twin.remove();
    box.focus({ preventScroll: true });
    box.setSelectionRange(at[0], at[1]);
    box.scrollTop = Math.max(0, top - box.clientHeight / 2);
    box.scrollIntoView({ block: 'center' });
  }
  function sourceLink(n) {
    if (!n || !box.value) return node('span', '', n ? 'Line ' + n : '');
    const b = node('button', 'code-eg', 'Line ' + n);
    b.type = 'button'; b.setAttribute('aria-label', `Show line ${n} in the file`);
    b.addEventListener('click', () => showSource(n));
    return b;
  }
  function showRow(x) {
    tab = x.table; only = null; marked = x.index; page = Math.floor(x.index / PAGE);
    drawTable();
    const row = document.querySelector('#x8-table .is-marked');
    $('x8-tabs').scrollIntoView({ block: 'start' });
    row.scrollIntoView({ block: 'nearest' }); row.focus({ preventScroll: true });
  }

  // Three states: the sum when everything balances, a comparison when it does not, a note when an amount could not be read.
  function drawSummary() {
    const r = data, t = r.totals, few = r.failed.slice(0, 10);
    $('x8-sum').hidden = !r.balanced;
    $('x8-billed').textContent = usd(t.billed); $('x8-adj').textContent = usd(t.adjusted); $('x8-paid').textContent = usd(t.paid);
    $('x8-plb').textContent = usd(t.provider); $('x8-deposit').textContent = usd(t.deposit);
    $('x8-deposit-note').textContent = C.plural(r.tables.payments.length, 'payment') + ' in this file';
    const back = r.reversed;
    $('x8-reversal').hidden = !(r.balanced && back.count);
    $('x8-reversal').textContent = back.count ? `Why Billed shows ${usd(t.billed)}: ${C.plural(back.count, 'reversal')} ${back.count === 1 ? 'takes' : 'take'} back ${usd(-back.billed)}, and the other claims bill ${usd(t.billed - back.billed)}. A reversal also takes back its old adjustments, so that total can drop below zero.` : '';
    $('x8-compare').hidden = !r.failed.length;
    few.forEach((x) => {
      const tr = node('tr'), cell = (label, child, cls) => { const td = node('td', cls); td.dataset.label = label; if (typeof child === 'string') td.textContent = child; else td.appendChild(child); tr.appendChild(td); };
      cell('Check', `${x.name}${x.line ? ' ' + x.line : ''}${x.claim ? (x.line ? ' of ' : ' ') + x.claim : ''} (${x.element})`);
      cell('File line', sourceLink(x.edi));
      cell('Calculated', usd(x.calculated), 'num'); cell('Reported', usd(x.reported), 'num'); cell('Difference', usd(x.difference), 'num diff');
      const b = node('button', 'code-eg', 'Show row'); b.type = 'button';
      b.setAttribute('aria-label', `Show the spreadsheet row for ${x.name.toLowerCase()} ${x.claim || ''} on file line ${x.edi}`);
      b.addEventListener('click', () => showRow(x));
      cell('Spreadsheet', b);
      $('x8-failed').appendChild(tr);
    });
    const both = r.failed.some((x) => x.table === 'lines') && r.failed.some((x) => x.element === 'CLP04');
    $('x8-compare-note').textContent = (r.failed.length > few.length ? `The first ${few.length} of ${r.failed.length} are listed. The rest are marked in red in the spreadsheet. ` : '')
      + (both ? 'A service line that is off usually makes its claim off too, so don\'t add the differences together. ' : '')
      + (r.failed.some((x) => x.element === 'CLP05') ? 'For a patient share (CLP05), Calculated is the total of the PR adjustments. The payment can add up even when this is off.' : '');
    $('x8-unread').hidden = !r.unread;
  }

  function convert(text) {
    wipe();
    const r = E.read(text), t = r.tables;
    if (r.empty) return say('Paste a file or open one first.', 'is-warn');
    if (r.notEdi) return say('This does not look like an X12 file. It should start with ISA, or with GS or ST if you only have part of one.', 'is-bad');
    if (t.payments.length && r.nothing) return say('There is nothing to put in a spreadsheet. This 835 has no payment amount (BPR), no claims (CLP) and no provider-level adjustments (PLB).', 'is-warn');
    if (!t.payments.length) return say('There is no 835 in this file. This tool reads only 835 payment files.', 'is-bad');
    data = r; tab = t.claims.length ? 'claims' : 'payments';
    $('x8-prod').hidden = !r.production;
    // Amounts that do not balance go in the comparison table. The other problems are listed as cards.
    const wrong = r.issues.filter((x) => x.sev === 'error' && !/does not balance$/.test(x.title)), failed = wrong.length + r.failed.length;
    const bad = wrong.concat(r.issues.filter((x) => x.sev === 'warn' && /was not checked$|too large to check$/.test(x.title)));
    const made = `${C.plural(t.claims.length, 'claim')} and ${C.plural(t.lines.length, 'service line')} read.`;
    say(made + (failed ? ` ${C.plural(failed, 'problem')} found, listed below.` : r.unread ? ' Some amounts could not be checked.' : ' The dollar amounts add up.') + (r.other ? ` ${C.plural(r.other, 'other transaction')} skipped.` : ''), failed ? 'is-bad' : r.unread ? 'is-warn' : 'is-ok');
    bad.slice(0, 5).forEach((x) => { const li = node('li'); li.append(node('b', '', x.title + ' '), x.line ? sourceLink(x.line) : '', node('p', '', x.detail)); $('x8-problems').appendChild(li); });
    if (bad.length > 5) $('x8-problems').appendChild(node('li', '', `And ${bad.length - 5} more. The EDI file checker lists them all.`));
    $('x8-flag').hidden = !failed && !r.unread;
    $('x8-flag').textContent = failed ? C.plural(failed, 'check') + ' failed' : 'Not fully checked';
    $('x8-xlsx').textContent = `Download all ${C.plural(Object.values(t).filter((x) => x.length).length, 'sheet')} (.xlsx)`;
    out.hidden = false;
    drawSummary(); drawCodes(); drawTable();
  }

  function save(name, bytes, type) {
    const a = node('a'), url = URL.createObjectURL(new Blob([bytes], { type }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function offer(name, make, type) {
    const note = $('x8-saved');
    if (/xlsx$/.test(name) && Object.values(data.tables).some((t) => t.length > 1048575)) { note.textContent = 'Too many rows for Excel. Save each tab as .csv instead.'; return; }
    try { save(name, make(), type); note.textContent = 'Downloaded ' + name; } catch (e) { note.textContent = 'This file is too large to convert here.'; }
  }

  function openFile(f) {
    if (!f) return;
    const mine = ++run;
    box.value = ''; mark(''); fresh(); wipe();
    if (f.size > MAX_FILE) { file.value = ''; return say('That file is over 25 MB, which is too large for this page.', 'is-bad'); }
    say('Reading the file on your device…');
    const reader = new FileReader();
    reader.onload = () => { if (mine !== run) return; const text = String(reader.result); if (text.length <= MAX_BOX) box.value = text; file.value = ''; convert(text); };
    reader.onerror = () => { if (mine === run) say('Your browser could not read that file.', 'is-bad'); };
    reader.readAsText(f);
  }

  // ---- Made-up samples ----
  const pad = (s) => (s + ' '.repeat(15)).slice(0, 15);
  function wrap(from, to, no, date, body) {
    const n = String(no).padStart(9, '0');
    return [`ISA*00*${' '.repeat(10)}*00*${' '.repeat(10)}*ZZ*${pad(from)}*ZZ*${pad(to)}*${date.slice(2)}*0900*^*00501*${n}*0*T*:`, `GS*HP*${from}*${to}*${date}*0900*${no}*X*005010X221A1`, 'ST*835*0001*005010X221A1',
      ...body, `SE*${body.length + 2}*0001`, `GE*1*${no}`, `IEA*1*${n}`].join('~\n') + '~\n';
  }
  function mixed(broken) {
    return wrap('TESTPLAN', 'TESTCLINIC', broken ? 202 : 201, '20261222', [
      `BPR*I*${broken ? '244' : '214'}*C*ACH*CCP*01*999999992*DA*0000001*1000000000**01*999999992*DA*0000002*20261222`, 'TRN*1*TESTEFT0001*1000000000', 'DTM*405*20261222',
      'N1*PR*EXAMPLE HEALTH PLAN', 'N3*100 TEST ST', 'N4*AUSTIN*TX*787010000', 'PER*BL*TEST DESK*TE*8005550100', 'N1*PE*EXAMPLE CLINIC*XX*1234567893', 'LX*1',
      'CLP*TESTCLAIM1*1*240*184*6*12*00126356000101*11*1', 'NM1*QC*1*SAMPLE*PAT****MI*TEST00001',
      'SVC*HC:G0439*200*160**1', 'DTM*472*20261203', `CAS*CO*45*${broken ? '45' : '40'}`, 'AMT*B6*160', 'SVC*HC:J3420*40*24**1', 'DTM*472*20261203', 'CAS*CO*45*10', 'CAS*PR*2*6', 'AMT*B6*30',
      'CLP*TESTCLAIM2*1*230*0*120*12*00126356000102*11*1', 'NM1*QC*1*DEMO*LEE****MI*TEST00002',
      'SVC*HC:L1830:RT*180*0**1', 'DTM*472*20261204', 'CAS*CO*45*60', 'CAS*PR*1*120', 'AMT*B6*120', 'SVC*HC:G0283*50*0**0', 'DTM*472*20261204', 'CAS*CO*16*50*1', 'LQ*HE*M76',
      'CLP*TESTCLAIM3*2*300*60*20*12*00126356000103*11*1', 'NM1*QC*1*EXAMPLE*ANA****MI*TEST00003', 'SVC*HC:G0463*300*60**1', 'DTM*472*20261207', 'CAS*OA*23*220', 'CAS*PR*2*20',
      'CLP*TESTCLAIM4*4*75*0*0*12*00126356000104*11*1', 'NM1*QC*1*TESTER*SAM****MI*TEST00004', 'SVC*HC:E0110*75*0**0', 'DTM*472*20251104', 'CAS*CO*29*75*1',
      'PLB*1234567893*20261231*WO:TESTCLAIM0*30']);
  }
  // The book's running case: a denied MRI claim is taken back and paid after an appeal.
  function reversal() {
    return wrap('LONEPEAKHP', 'PRAIRIEGATE', 31207, '20270423', [
      'BPR*I*64.92*C*ACH*CCP*01*999000003*DA*1234500001*1070000002**01*999000002*DA*9876500001*20270423', 'TRN*1*EFT2704230031*1070000002', 'DTM*405*20270423',
      'N1*PR*LONE PEAK HEALTH PLAN', 'N3*PO BOX 4400', 'N4*SALT LAKE CITY*UT*84101', 'PER*BL*EDI SUPPORT*TE*8005550142', 'N1*PE*CAPITOL IMAGING CENTER LLC*XX*1234567836', 'REF*TJ*070000005', 'LX*1',
      'CLP*CIC2703030081*22*-1850*0**12*27068000451*11*1', 'NM1*QC*1*RIVERA*JANE****MI*900000123', 'DTM*050*20270309', 'SVC*HC:73721*-1850*0**1', 'DTM*472*20270303', 'CAS*CO*296*-1850',
      'CLP*CIC2703030081*1*1850*89.92*522.48*12*27106000233*11*1', 'NM1*QC*1*RIVERA*JANE****MI*900000123', 'NM1*82*1*NAIR*PRIYA****XX*1234567844', 'DTM*050*20270309', 'SVC*HC:73721*1850*89.92**1', 'DTM*472*20270303', 'CAS*CO*45*1237.60', 'CAS*PR*1*500**2*22.48', 'AMT*B6*612.40',
      'PLB*1234567836*20271231*WO:CIC2702100044*25']);
  }
  const SAMPLES = { mixed: () => mixed(false), reversal, broken: () => mixed(true) };
  function sample(k) { run++; fresh(); mark(k); box.value = SAMPLES[k](); box.scrollTop = 0; convert(box.value); }

  form.addEventListener('submit', (e) => { e.preventDefault(); run++; convert(box.value); });
  box.addEventListener('input', () => { run++; mark(''); fresh(); if (data) wipe(); say(''); });
  file.addEventListener('change', () => openFile(file.files[0]));
  who.addEventListener('change', () => { if (data) { $('x8-saved').textContent = ''; drawTable(); } });
  $('x8-clear').addEventListener('click', () => { run++; box.value = ''; file.value = ''; mark(''); fresh(); wipe(); say('Cleared.'); box.focus(); });
  $('x8-flag').addEventListener('click', () => status.scrollIntoView({ block: 'start' }));
  $('x8-prev').addEventListener('click', () => { page--; drawTable(); });
  $('x8-next').addEventListener('click', () => { page++; drawTable(); });
  $('x8-unfilter').addEventListener('click', () => { only = null; page = 0; marked = -1; drawTable(); });
  $('x8-xlsx').addEventListener('click', () => offer('835-spreadsheet.xlsx', () => E.xlsx(data.tables, who.checked), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
  $('x8-csv').addEventListener('click', () => offer(`835-${tab}${tab === 'adjustments' && only ? '-' + only.replace(/[^A-Za-z0-9-]/g, '') : ''}.csv`, () => E.csv(tab, rows(), who.checked), 'text/csv'));
  document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => sample(b.dataset.sample)));
  const tabs = [...document.querySelectorAll('[data-tab]')], pick = (k) => { tab = k; page = 0; only = null; marked = -1; drawTable(); };
  tabs.forEach((b) => {
    b.addEventListener('click', () => pick(b.dataset.tab));
    b.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
      e.preventDefault();
      const shown = tabs.filter((x) => !x.hidden), next = shown[(shown.indexOf(b) + step + shown.length) % shown.length];
      pick(next.dataset.tab); next.focus();
    });
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => { const t = e.dataTransfer; if (t && t.files && t.files.length) { e.preventDefault(); openFile(t.files[0]); } else if (e.target !== box) e.preventDefault(); });
  $('x8-controls').disabled = false;
  // Opens on a sample, and never brings back a visitor's own text.
  window.addEventListener('pagehide', () => { run++; box.value = ''; fresh(); wipe(); });
  window.addEventListener('pageshow', () => { file.value = ''; sample('mixed'); });
})();
