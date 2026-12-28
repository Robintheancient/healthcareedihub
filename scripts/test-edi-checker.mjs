// Tests for the envelope checks behind /free/edi-file-checker/. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/edi-check-core.js';

const { check } = globalThis.EdiCheck;
const p = (s, n) => s.padEnd(n);
const isa = (no = '000000101', use = 'T') => ['ISA', '00', p('', 10), '00', p('', 10), 'ZZ', p('SENDER', 15), 'ZZ', p('RECEIVER', 15), '261222', '0900', '^', '00501', no, '0', use, ':'].join('*');
const good = () => [isa(), 'GS*HS*A*B*20261222*0900*101*X*005010X279A1', 'ST*270*0001*005010X279A1', 'BHT*0022*13*R1*20261222*0900', 'SE*3*0001', 'GE*1*101', 'IEA*1*000000101'];
const file = (segs, term = '~', nl = '') => segs.map((s) => s + term + nl).join('');
const edit = (i, s) => { const g = good(); g[i] = s; return file(g); };
const titles = (r) => r.issues.map((x) => `${x.sev}:${x.line}:${x.title}`);

test('a clean file passes, whatever its layout', () => {
  for (const f of [file(good()), file(good(), '~', '\n'), file(good(), '~', '\r\n'), file(good(), '\n'), file(good(), '\r\n'), file(good(), '\x1c'), '\uFEFF' + file(good()) + '\n\n', file(good()).replaceAll('*', '|')]) {
    const r = check(f);
    assert.deepEqual(titles(r), []);
    assert.equal(r.ok, true);
    assert.equal(r.segments.length, 7);
  }
});
test('counts', () => {
  assert.deepEqual(titles(check(edit(4, 'SE*4*0001'))), ['error:5:SE01 has the wrong count']);
  assert.match(check(edit(4, 'SE*4*0001')).issues[0].detail, /says 4, but there are 3/);
  assert.deepEqual(titles(check(edit(5, 'GE*2*101'))), ['error:6:GE01 has the wrong count']);
  assert.deepEqual(titles(check(edit(6, 'IEA*0*000000101'))), ['error:7:IEA01 has the wrong count']);
  assert.deepEqual(titles(check(edit(4, 'SE**0001'))), ['error:5:SE01 is not a number']);
  assert.equal(check(edit(4, 'SE*0003*0001')).ok, true);
});
test('control numbers', () => {
  assert.deepEqual(titles(check(edit(4, 'SE*3*0002'))), ['error:5:SE02 does not match ST02']);
  assert.deepEqual(titles(check(edit(5, 'GE*1*102'))), ['error:6:GE02 does not match GS06']);
  assert.deepEqual(titles(check(edit(6, 'IEA*1*000000110'))), ['error:7:IEA02 does not match ISA13']);
  assert.deepEqual(titles(check(edit(4, 'SE*3*1'))), ['warn:5:SE02 and ST02 differ only in leading zeros']);
  assert.deepEqual(titles(check(edit(4, 'SE*3'))), ['error:5:SE02 does not match ST02']);
});
test('missing and stray envelopes', () => {
  const without = (i) => file(good().filter((_, k) => k !== i));
  assert.ok(titles(check(without(4))).includes('error:3:ST has no matching SE'));
  assert.ok(titles(check(without(5))).includes('error:2:GS has no matching GE'));
  assert.ok(titles(check(without(6))).includes('error:1:ISA has no matching IEA'));
  assert.ok(titles(check(without(2))).includes('error:4:SE has no ST before it'));
  assert.ok(titles(check(without(1))).includes('error:2:ST is outside a group'));
});
test('repeated control numbers', () => {
  const g = good();
  g.splice(5, 0, ...g.slice(2, 5)); g[8] = 'GE*2*101';
  assert.deepEqual(titles(check(file(g))), ['error:6:ST02 is used twice']);
  assert.deepEqual(titles(check(file(good()) + file(good()))), ['warn:8:ISA13 is used twice']);
});
test('two interchanges with different separators', () => {
  const second = [isa('000000102'), ...good().slice(1, 6), 'IEA*1*000000102'];
  const r = check(file(good()) + '\n' + file(second, '\'').replaceAll('*', '|'));
  assert.deepEqual(titles(r), []);
  assert.equal(r.totals.isa, 2);
});
test('ISA that lost its padding', () => {
  const r = check(file(good()).replace(/ +/g, ' '));
  assert.deepEqual(titles(r), ['error:1:The ISA segment is not 106 characters long']);
  assert.match(r.issues[0].detail, /ISA02 has 1 of 10/);
});
test('file wrapped at 80 characters', () => {
  const r = check(file(good()).replace(/(.{80})/g, '$1\n'));
  assert.equal(r.ok, true);
  assert.equal(r.segments.length, 7);
  assert.match(r.issues[0].title, /Line breaks inside/);
});
test('cut-off file, empty segment, bad segment ID', () => {
  assert.ok(titles(check(file(good()).slice(0, -1))).includes('error:7:The last segment has no ending character'));
  assert.deepEqual(titles(check(edit(3, 'BHT*0022~'))), ['warn:0:1 empty segment']);
  const r = check(edit(3, 'NM1*IL*1*SA~MPLE*PAT'));
  assert.ok(titles(r).includes('error:5:This line does not start with a segment ID'));
});
test('part of a file, no file, other text', () => {
  const r = check(good().slice(2, 5).join('~\n') + '~');
  assert.deepEqual(titles(r), ['warn:1:No ISA segment at the start']);
  assert.equal(check('  \n').empty, true);
  assert.equal(check('hello world').notEdi, true);
  assert.equal(check('{"a":1}').notEdi, true);
  for (const s of ['ISA', 'ISA*', 'ISA*00', 'ST*', 'GS*~', 'ISA' + '*'.repeat(16), 'ISA' + '*'.repeat(17), 'ST*270*constructor~SE*2*constructor~']) check(s);
});
test('TA1 and the production flag', () => {
  const g = good(); g.splice(1, 0, 'TA1*000000101*261222*0900*A*000');
  assert.deepEqual(titles(check(file(g))), []);
  const prod = good(); prod[0] = isa('000000101', 'P');
  assert.equal(check(file(prod)).production, true);
  assert.equal(check(file(good())).production, false);
});
test('a large file is quick', () => {
  const body = Array.from({ length: 300000 }, () => 'REF*0F*TEST00001');
  const h = good();
  const g = h.slice(0, 4).concat(body, `SE*${body.length + 3}*0001`, h.slice(5));
  const t = Date.now();
  assert.equal(check(file(g)).ok, true);
  assert.ok(Date.now() - t < 5000);
});

// ---- Balancing ----
const wrap = (type, body) => file([isa(), 'GS*HC*A*B*20261222*0900*101*X*V', `ST*${type}*0001`, ...body, `SE*${body.length + 2}*0001`, 'GE*1*101', 'IEA*1*000000101']);
const run = (type, ...body) => check(wrap(type, body));

test('837: claim total against line charges', () => {
  for (const [a, b] of [['SV1*HC:X*0.1', 'SV1*HC:X*.2'], ['SV2*0300*HC:X*0.10', 'SV2*0301*HC:X*0.20'], ['SV3*AD:X*0.1', 'SV3*AD:X*0.20']]) {
    const r = run('837', 'HL*1**20*1', 'CLM*A*0.3', 'LX*1', a, 'LX*2', b);
    assert.deepEqual(titles(r), []);
    assert.equal(r.balanced.claims, 1);
  }
  const r = run('837', 'CLM*A*250', 'LX*1', 'SV1*HC:X*200', 'LX*2', 'SV1*HC:X*40', 'CLM*B*0', 'LX*1', 'SV1*HC:X*0');
  assert.deepEqual(titles(r), ['error:4:The claim total does not match its line charges']);
  assert.match(r.issues[0].detail, /250\.00.*2 service lines add up to 240\.00.*difference is 10\.00/);
  assert.equal(r.balanced.claims, 2);
});
test('837: other-payer amounts and adjustments do not count as charges', () => {
  assert.deepEqual(titles(run('837', 'CLM*A*100', 'SBR*P*18', 'CAS*CO*45*10', 'AMT*D*80', 'LX*1', 'SV1*HC:X*100', 'SVD*P*80*HC:X**1', 'CAS*CO*45*20', 'HL*2*1*22*0', 'CLM*B*5', 'LX*1', 'SV1*HC:X*5')), []);
});
test('837: no lines, or an amount that is not a number', () => {
  assert.deepEqual(titles(run('837', 'CLM*A*100')), ['warn:4:This claim has no service lines']);
  assert.deepEqual(titles(run('837', 'CLM*A*$100', 'LX*1', 'SV1*HC:X*5')), ['error:4:CLM02 is not a dollar amount']);
  assert.deepEqual(titles(run('837', 'CLM*A*100', 'LX*1', 'SV1*HC:X')), ['error:6:SV102 is not a dollar amount']);
});
test('835: balanced payments of every shape', () => {
  // Line and claim adjustments, a claim without lines, a reversal, and provider-level adjustments both ways.
  assert.deepEqual(titles(run('835', 'BPR*I*175*C*ACH', 'LX*1',
    'CLP*A*1*200*120*20*12*X', 'CAS*PR*1*10', 'SVC*HC:X*150*100', 'CAS*CO*45*30**253*10', 'CAS*PR*2*10', 'SVC*HC:X*50*30', 'CAS*CO*45*20',
    'CLP*B*1*1000*100*0*12*Y', 'CAS*CO*45*900', 'CLP*C*22*-100*-60', 'CAS*CO*45*-40', 'PLB*1*20261231*WO:Z*5*L6*-20')), []);
  // Notice with no payment: the balance is carried forward.
  assert.deepEqual(titles(run('835', 'BPR*H*0*C*NON', 'LX*1', 'CLP*A*22*-100*-60', 'CAS*CO*45*-40', 'PLB*1*20261231*FB:Z*-60')), []);
  assert.deepEqual(titles(run('835', 'BPR*H*0*C*NON', 'LX*1', 'CLP*A*4*100*0', 'SVC*HC:X*100*0', 'CAS*CO*197*100')), []);
});
test('835: each level that is off', () => {
  assert.deepEqual(titles(run('835', 'BPR*I*80*C*ACH', 'CLP*A*1*100*80', 'SVC*HC:X*100*80', 'CAS*CO*45*10')), ['error:5:This claim payment does not balance', 'error:6:This service line does not balance']);
  assert.deepEqual(titles(run('835', 'BPR*I*80*C*ACH', 'CLP*A*1*100*80', 'CAS*CO*45*10')), ['error:5:This claim payment does not balance']);
  const r = run('835', 'BPR*I*80*C*ACH', 'CLP*A*1*100*80', 'CAS*CO*45*20', 'PLB*1*20261231*WO*5');
  assert.deepEqual(titles(r), ['error:4:The payment total does not balance']);
  assert.match(r.issues[0].detail, /80\.00 minus provider-level adjustments 5\.00 is 75\.00/);
});
test('balancing is skipped where it does not apply', () => {
  const cut = check(good()[0] + '~GS*HP*A*B*20261222*0900*101*X*V~ST*835*0001~BPR*I*80*C*ACH~CLP*A*1*100*80~');
  assert.ok(!titles(cut).some((t) => /balance/.test(t)));
  assert.deepEqual(titles(run('278', 'SV1*HC:X*5', 'CLM*A*100')), []);
});

// ---- Points from the December 2026 QA review ----
test('two empty control numbers are not a match', () => {
  const blank = (at, v) => { const g = good(); at.forEach(([i, s]) => { g[i] = s; }); return check(file(g)); };
  for (const v of ['', '  ']) {
    const r = blank([[2, `ST*270*${v}*005010X279A1`], [4, `SE*3*${v}`]]);
    assert.deepEqual(titles(r), ['error:5:SE02 and ST02 are both empty']);
    assert.equal(r.issues[0].also, 3);
  }
  assert.deepEqual(titles(blank([[1, 'GS*HS*A*B*20261222*0900**X*V'], [5, 'GE*1*']])), ['error:6:GE02 and GS06 are both empty']);
  assert.deepEqual(titles(blank([[0, isa(p('', 9))], [6, 'IEA*1*' + p('', 9)]])), ['error:7:IEA02 and ISA13 are both empty']);
  assert.deepEqual(titles(blank([[2, 'ST*270**005010X279A1']])), ['error:5:SE02 does not match ST02']);
  // Two empty numbers are not "used twice" either.
  const g = good(); g.splice(2, 3, 'ST*270*', 'SE*2*', 'ST*270*', 'SE*2*'); g[6] = 'GE*2*101';
  assert.deepEqual(titles(check(file(g))), ['error:4:SE02 and ST02 are both empty', 'error:6:SE02 and ST02 are both empty']);
});
test('835: patient responsibility against PR adjustments', () => {
  const pr = 'warn:5:Patient responsibility does not match the PR adjustments';
  const one = (clp, ...cas) => run('835', 'BPR*I*70*C*ACH', clp, ...cas);
  const r = one('CLP*A*1*100*70*20', 'SVC*HC:X*100*70', 'CAS*CO*45*20', 'CAS*PR*1*10');
  assert.deepEqual(titles(r), [pr]);
  assert.match(r.issues[0].detail, /CLP05 is 20\.00.*add up to 10\.00.*difference is 10\.00/);
  assert.deepEqual([r.ok, r.balanced.patient, r.balanced.claims], [true, 1, 1]);
  assert.deepEqual(titles(one('CLP*A*1*100*70*15', 'CAS*PR*1*4', 'SVC*HC:X*96*70', 'CAS*CO*45*20', 'CAS*PR*2*3**3*3')), [pr]);
  assert.deepEqual(titles(one('CLP*A*1*100*70*10', 'CAS*PR*1*4', 'SVC*HC:X*96*70', 'CAS*CO*45*20', 'CAS*PR*2*3**3*3')), []);
  assert.match(one('CLP*A*1*100*70', 'CAS*CO*45*20', 'CAS*PR*1*10').issues[0].detail, /CLP05 is empty/);
  assert.deepEqual(titles(one('CLP*A*1*100*70', 'CAS*OA*23*30')), []);
  assert.deepEqual(titles(run('835', 'BPR*H*0*C*NON', 'CLP*A*22*-100*-70*0', 'CAS*PR*1*-30', 'PLB*1*20261231*FB*-70')), []);
});
test('835: no BPR means the payment was not checked', () => {
  const r = run('835', 'CLP*A*1*100*80', 'CAS*CO*45*20');
  assert.deepEqual(titles(r), ['warn:3:The payment total was not checked']);
  assert.deepEqual([r.balanced.claims, r.balanced.payments, r.balanced.skippedPayments], [1, 0, 1]);
  assert.equal(run('837', 'CLM*A*100').balanced.skipped, 1);
});
test('separators that share a character', () => {
  const swap = (from, to) => check(file(good()).replace(from, to));
  const same = 'error:1:Two separators use the same character';
  assert.deepEqual(titles(swap('*T*:~', '*T**~')), [same]);
  assert.match(swap('*T*:~', '*T**~').issues[0].detail, /element separator and the component separator \(ISA16\) are both \*/);
  assert.match(swap('*^*', '*:*').issues[0].detail, /repetition separator \(ISA11\) and the component separator/);
  assert.deepEqual(titles(swap('*^*', '*:*')), [same]);
  assert.deepEqual(titles(swap('*^*', '***')), [same]);
  assert.deepEqual(titles(swap('*T*:~', '*T*~~')), [same]);
  assert.deepEqual(titles(swap('*^*00501', '*U*00401')), []);
  assert.deepEqual(titles(check(file(good()).replaceAll('*', '|').replace('|:~', '|^~').replace('|^|', '|!|'))), []);
});
test('each interchange keeps its own separators', () => {
  const second = file([isa('000000102'), ...good().slice(1, 6), 'IEA*1*000000102'], '!').replaceAll('*', '|');
  assert.deepEqual(check(file(good()) + second).separators.map((d) => [d.line, d.sep, d.term]), [[1, '*', '~'], [8, '|', '!']]);
});
test('ISA of the right length with a space in the wrong element', () => {
  const r = check(file(good()).replace(p('SENDER', 15) + '*ZZ*' + p('RECEIVER', 15), p('SENDER', 14) + '*ZZ*' + p('RECEIVER', 16)));
  assert.deepEqual(titles(r), ['error:1:ISA elements have the wrong length']);
  assert.match(r.issues[0].detail, /ISA06 has 14 of 15, ISA08 has 16 of 15/);
});
test('an amount too large to add exactly is not checked', () => {
  const r = run('837', 'CLM*A*999999999999999.99', 'LX*1', 'SV1*HC:X*999999999999999.98', 'LX*2', 'SV1*HC:X*0');
  assert.deepEqual(titles(r), ['warn:4:CLM02 is too large to check', 'warn:6:SV102 is too large to check']);
  assert.deepEqual([r.balanced.claims, r.balanced.skipped], [0, 1]);
  assert.deepEqual(titles(run('837', 'CLM*A*9999999999.99', 'LX*1', 'SV1*HC:X*9999999999.98')), ['error:4:The claim total does not match its line charges']);
});
