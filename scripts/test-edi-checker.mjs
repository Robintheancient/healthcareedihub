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
