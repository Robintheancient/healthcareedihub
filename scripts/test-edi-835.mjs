// Tests for /free/835-to-spreadsheet/. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/edi-check-core.js';
import '../public/js/edi-835-core.js';

const { read, locate, byCode, csv, xlsx } = globalThis.Edi835;
const file = (body, set = '835') => [`ST*${set}*0001`, ...body, `SE*${body.length + 2}*0001`].join('~') + '~';
const D = 10000; // money is kept in ten-thousandths of a dollar
const paid = [
  'BPR*I*64.92*C*ACH************20270423', 'TRN*1*EFT1*1070000002', 'N1*PR*PLAN', 'N1*PE*CLINIC*XX*1234567836', 'LX*1',
  'CLP*A1*22*-1850*0**12*OLD', 'SVC*HC:73721*-1850*0**1', 'CAS*CO*296*-1850',
  'CLP*A1*1*1850*89.92*522.48*12*0027', 'NM1*QC*1*RIVERA*JANE****MI*M1', 'SVC*HC:73721:26:RT*1850*89.92**1', 'DTM*472*20270303', 'CAS*CO*45*1237.60', 'CAS*PR*1*500**2*22.48', 'AMT*B6*612.40', 'LQ*HE*N1',
  'PLB*1234567836*20271231*WO:REF1*25'];

test('a reversal, a corrected claim and a provider-level take-back', () => {
  const r = read(file(paid)), t = r.tables;
  assert.deepEqual([t.claims.length, t.lines.length, t.adjustments.length, t.payments.length, t.provider.length], [2, 2, 4, 1, 1]);
  assert.equal(r.balanced, true);
  assert.deepEqual(r.reversed, { count: 1, billed: -1850 * D });
  const c = t.claims[1], l = t.lines[1];
  assert.deepEqual([c.billed, c.CO, c.PR, c.paid, c.resp, c.payerClaim, c.patient, c.member, c.service], [1850 * D, 12376000, 5224800, 899200, 5224800, '0027', 'RIVERA, JANE', 'M1', '20270303']);
  assert.equal(t.claims[0].resp, null); // CLP05 left out is blank, not zero
  assert.deepEqual([l.code, l.mods, l.allowed, l.remarks], ['73721', '26 RT', 6124000, 'N1']);
  assert.deepEqual(t.adjustments.slice(2).map((a) => [a.group, a.reason, a.amount, a.line]), [['PR', '1', 500 * D, 1], ['PR', '2', 224800, 1]]);
  assert.deepEqual([t.payments[0].trace, t.payments[0].npi, t.payments[0].provider, t.provider[0].ref], ['EFT1', '1234567836', 25 * D, 'REF1']);
});
test('claim-level adjustments count once, and lines do not leak into the next claim', () => {
  const t = read(file(['BPR*I*150*C', 'CLP*A*1*100*70', 'CAS*CO*45*30', 'CLP*B*1*100*80', 'SVC*NU:0450*60*50', 'CAS*CO*45*10', 'SVC*HC:G0463*40*30*0510*2', 'CAS*PR*2*10'])).tables;
  assert.deepEqual(t.claims.map((c) => [c.adj, c.off]), [[30 * D, 0], [20 * D, 0]]);
  assert.deepEqual(t.adjustments.map((a) => [a.claim, a.level, a.line]), [['A', 'Claim', ''], ['B', 'Line', 1], ['B', 'Line', 2]]);
  assert.deepEqual(t.lines.map((l) => [l.code, l.rev, l.units]), [['', '0450', '1'], ['G0463', '0510', '2']]);
});
test('amounts that do not add up are marked', () => {
  const r = read(file(['BPR*I*90*C', 'CLP*A*1*100*70', 'SVC*HC:G0463*100*70', 'CAS*CO*45*25']));
  assert.equal(r.balanced, false);
  assert.deepEqual(r.failed.map((x) => [x.table, x.edi, x.calculated / D, x.reported / D, x.difference / D]), [['payments', 2, 70, 90, 20], ['claims', 3, 75, 70, 5], ['lines', 4, 75, 70, 5]]);
  // The page shows these in its table and hides the checker's own cards for them, so the two must agree.
  assert.equal(r.issues.filter((x) => /does not balance$/.test(x.title)).length, r.failed.length);
  assert.match(csv('claims', r.tables.claims, false), /Off by 5\.00/);
});
test('only 835 transactions are read', () => {
  const r = read(file(['CLM*A*100'], '837') + file(['BPR*I*0*H', 'CLP*A*4*10*0', 'CAS*CO*29*10']).replaceAll('0001', '0002'));
  assert.equal(r.other, 1);
  assert.equal(r.tables.claims.length, 1);
  assert.equal(read('').empty, true);
  assert.equal(read('hello').notEdi, true);
});
test('codes are added up, largest first', () => {
  assert.deepEqual(byCode(read(file(paid)).tables.adjustments).map((x) => x.group + '-' + x.reason), ['CO-296', 'CO-45', 'PR-1', 'PR-2']);
});
test('.csv: names left out unless asked for, quotes and formulas made safe', () => {
  const t = read(file(paid)).tables;
  assert.doesNotMatch(csv('claims', t.claims, false), /RIVERA|M1|Member/);
  assert.match(csv('claims', t.claims, true), /"RIVERA, JANE",M1/);
  assert.match(csv('claims', [{ claim: '=1+1', billed: -D }], false), /\n,'=1\+1,.*,-1\.00,/);
});
test('.xlsx: names left out unless asked for, text escaped, leading zeros kept', () => {
  const t = read(file(paid)).tables, text = (who) => new TextDecoder().decode(xlsx(t, who));
  assert.equal(text(false).slice(0, 2), 'PK');
  assert.doesNotMatch(text(false), /RIVERA/);
  assert.match(text(true), /RIVERA, JANE/);
  assert.match(text(false), /t="inlineStr"><is><t xml:space="preserve">0027</);
  t.claims[0].claim = 'A<&\x01B';
  assert.match(text(false), /A&lt;&amp;B/);
});
test('every line and adjustment points to one claim row, even when a claim ID repeats', () => {
  const t = read(file(paid)).tables;
  assert.deepEqual(t.claims.map((x) => [x.row, x.claim]), [['C1', 'A1'], ['C2', 'A1']]);
  assert.deepEqual(t.lines.map((x) => x.row), ['C1', 'C2']);
  assert.deepEqual(t.adjustments.map((x) => x.row), ['C1', 'C2', 'C2', 'C2']);
  for (const k of ['claims', 'lines', 'adjustments']) assert.match(csv(k, t[k], false), /^\uFEFFClaim row ID,/);
});
test('an amount that cannot be read is marked as not checked, not as zero', () => {
  const r = read(file(['BPR*I*70*C', 'CLP*A*1*1OO*70', 'SVC*HC:G0463*100*70', 'CAS*CO*45*30']));
  assert.deepEqual([r.failed.length, r.unread, r.balanced], [0, true, false]);
  assert.deepEqual([r.tables.claims[0].off, r.tables.lines[0].off, r.tables.payments[0].off], [null, 0, 0]);
  assert.match(csv('claims', r.tables.claims, false), /Not checked/);
});
test('a segment is found in the pasted text, wrapped or not', () => {
  for (const nl of ['', '\n', '\r\n']) {
    const text = file(paid).replaceAll('~', '~' + nl), r = read(text), at = locate(text, r.segments, 7);
    assert.equal(text.slice(...at), 'CLP*A1*22*-1850*0**12*OLD');
  }
  const wrapped = file(paid).replace('CLP*A1*22', 'CLP*A\n1*22'), at = locate(wrapped, read(wrapped).segments, 7);
  assert.equal(wrapped.slice(...at), 'CLP*A\n1*22*-1850*0**12*OLD');
});
const claim = (...segs) => read(file(['BPR*I*70*C', ...segs]));
test('patient share (CLP05) is checked against PR adjustments, apart from the payment math', () => {
  const at = { claim: ['CAS*CO*45*20', 'CAS*PR*1*10'], line: ['SVC*HC:G0463*100*70', 'CAS*CO*45*20', 'CAS*PR*1*10'], both: ['CAS*PR*1*4', 'SVC*HC:G0463*96*70', 'CAS*CO*45*20', 'CAS*PR*2*6'] };
  for (const [name, cas] of Object.entries(at)) {
    const good = claim('CLP*A*1*100*70*10', ...cas), bad = claim('CLP*A*1*100*70*20', ...cas), none = claim('CLP*A*1*100*70', ...cas);
    assert.deepEqual([good.tables.claims[0].share, good.failed.length, good.balanced], [0, 0, true], name);
    assert.deepEqual([bad.tables.claims[0].off, bad.tables.claims[0].share, bad.balanced], [0, 10 * D, true], name);
    assert.deepEqual(bad.failed.map((x) => [x.element, x.calculated / D, x.reported / D]), [['CLP05', 10, 20]], name);
    assert.equal(none.failed.length, 1, name);
    assert.equal(bad.issues.filter((x) => /^Patient responsibility/.test(x.title)).length, 1, name); // agrees with the file checker
  }
  assert.equal(read(file(paid)).tables.claims[0].share, 'Reversal');
});
test('no payment amount is blank and not checked, and a true zero is kept', () => {
  const none = read(file(['CLP*A*1*70*70*0'])), zero = read(file(['BPR*H*0*C', 'CLP*A*4*10*0', 'CAS*CO*29*10'])), empty = read(file([]));
  assert.deepEqual([none.tables.payments[0].paid, none.tables.payments[0].off, none.unread, none.balanced, none.nothing], [null, null, true, false, false]);
  assert.deepEqual([zero.tables.payments[0].paid, zero.tables.payments[0].off, zero.balanced], [0, 0, true]);
  assert.deepEqual([empty.nothing, empty.balanced], [true, false]);
});
test('amounts that cannot be read stay blank, and so do the sums that need them', () => {
  const t = read(file(['BPR*I*7O*C', 'CLP*A*1*100*7O*1O', 'CAS*CO*45*3O', 'PLB*1*20261231*WO*X'])).tables, c = t.claims[0], p = t.payments[0];
  assert.deepEqual([c.billed, c.paid, c.CO, c.PR, c.resp, c.off, c.share], [100 * D, null, null, 0, null, null, null]);
  assert.deepEqual([p.paid, p.claimsPaid, p.provider, p.off, t.adjustments[0].amount], [null, null, null, null, null]);
});
test('.xlsx has a default style, which some spreadsheet readers ask for', () => {
  assert.match(new TextDecoder().decode(xlsx(read(file(paid)).tables, false)), /<cellStyle name="Normal" xfId="0" builtinId="0"\/>/);
});
