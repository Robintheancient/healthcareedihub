// Tests for the line-up behind /free/edi-file-compare/. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/edi-check-core.js';
import '../public/js/edi-compare-core.js';

const { compare } = globalThis.EdiCompare;
const p = (s, n) => s.padEnd(n);
const isa = (no = '000000101', comp = ':', rep = '^') => ['ISA', '00', p('', 10), '00', p('', 10), 'ZZ', p('SENDER', 15), 'ZZ', p('RECEIVER', 15), '261222', '0900', rep, '00501', no, '0', 'T', comp].join('*');
const claim = (n, hl, charge = 100 + n) => [`HL*${hl}*1*22*0`, 'SBR*P*18*******CI', `NM1*IL*1*SAMPLE*PAT****MI*TEST${n}`, 'DMG*D8*19800101*F', `CLM*C${n}*${charge}***11:B:1*Y*A*Y*Y`, 'HI*ABK:Z0000', 'LX*1', `SV1*HC:G0438*${charge}*UN*1***1`, 'DTP*472*D8*20261222'];
const wrap = (body, no = '000000101') => [isa(no), 'GS*HC*A*B*20261222*0900*101*X*005010X222A1', 'ST*837*0001*005010X222A1', 'BHT*0019*00*R1*20261222*0900*CH', 'HL*1**20*1', ...body, `SE*${body.length + 4}*0001`, 'GE*1*101', `IEA*1*${no}`];
const file = (segs, term = '~', nl = '') => segs.map((s) => s + term + nl).join('');
const of = (...ns) => wrap(ns.flatMap((n, i) => claim(n, i + 2)));
const diff = (r) => r.rows.filter((x) => x.t !== 'same').map((x) => {
  const id = (x.a >= 0 ? r.a.segments[x.a] : r.b.segments[x.b]).id;
  return x.t === 'a' ? `-${id}` : x.t === 'b' ? `+${id}` : `${x.t}:` + x.diffs.map((d) => `${d.at} ${d.a}>${d.b}`).join(',');
});
// Every segment of both files appears once and in order.
const whole = (r) => {
  assert.deepEqual(r.rows.filter((x) => x.a >= 0).map((x) => x.a), r.a.segments.map((_, i) => i));
  assert.deepEqual(r.rows.filter((x) => x.b >= 0).map((x) => x.b), r.b.segments.map((_, i) => i));
};

test('layout and separators do not count as differences', () => {
  const base = of(1, 2);
  const other = [isa('000000101', '>', '!').replaceAll('*', '|'), ...base.slice(1).map((s) => s.replaceAll(':', '>').replaceAll('*', '|'))];
  for (const f of [file(base), file(base, '~', '\r\n'), file(base, '\n'), file(other, "'")]) assert.deepEqual(diff(compare(file(base), f)), []);
});
test('a file without its ISA uses the separators of the other one', () => {
  const base = of(1);
  assert.deepEqual(diff(compare(file(base), file(base.slice(1, -1)))), ['-ISA', '-IEA']);
});
test('a changed element is named, down to its part', () => {
  const b = of(1, 2).map((s) => s.replace('CLM*C2*102***11:B:1', 'CLM*C2*150***22:B:1'));
  const r = compare(file(of(1, 2)), file(b));
  assert.deepEqual(diff(r), ['change:CLM02 102>150,CLM05-1 11>22']);
  assert.equal(r.place(r.rows.find((x) => x.t === 'change')), 'Claim C2 · 837 transaction 0001');
});
test('run values are marked and never hide a real change', () => {
  const b = wrap(claim(1, 2), '000000202').map((s) => s.replace('*20261222*0900*CH', '*20261223*1000*RP'));
  const r = compare(file(of(1)), file(b));
  assert.deepEqual(diff(r), ['run:ISA13 000000101>000000202', 'change:BHT04 20261222>20261223,BHT05 0900>1000,BHT06 CH>RP', 'run:IEA02 000000101>000000202']);
  assert.deepEqual(r.rows.find((x) => x.t === 'change').diffs.map((d) => d.skip), [true, true, false]);
});
test('a removed or added claim stays one block', () => {
  const block = ['HL', 'SBR', 'NM1', 'DMG', 'CLM', 'HI', 'LX', 'SV1', 'DTP'];
  for (const gone of [1, 2, 3]) {
    const some = of(...[1, 2, 3].filter((n) => n !== gone));
    const r = compare(file(of(1, 2, 3)), file(some));
    whole(r);
    assert.deepEqual(diff(r).filter((x) => x[0] === '-'), block.map((x) => '-' + x));
    assert.deepEqual(diff(r).filter((x) => x[0] !== '-').map((x) => x.slice(0, 11)), [...Array(3 - gone).fill('change:HL01'), 'change:SE01']);
    assert.deepEqual(diff(compare(file(some), file(of(1, 2, 3)))).filter((x) => x[0] === '+'), block.map((x) => '+' + x));
  }
});
test('segments with another qualifier are not paired', () => {
  const add = (s) => wrap([...claim(1, 2), s]);
  assert.deepEqual(diff(compare(file(add('REF*EI*111')), file(add('REF*0F*222')))), ['-REF', '+REF']);
  assert.deepEqual(diff(compare(file(add('REF*EI*111')), file(add('REF*EI*222')))), ['change:REF02 111>222']);
});
test('empty elements at the end are counted, not listed', () => {
  const r = compare(file(of(1)), file(of(1).map((s) => (s.startsWith('HI') ? s + '**' : s))));
  assert.deepEqual(diff(r), []);
  assert.equal(r.trailing, 1);
});
test('a moved claim is reported as moved', () => {
  const r = compare(file(of(1, 2, 3)), file(of(2, 3, 1)));
  whole(r);
  assert.equal(r.rows.filter((x) => x.t === 'a').length, 9);
  assert.equal(r.moved, 8);   // all but HL, which was renumbered
});
test('claims are matched by their claim number', () => {
  // Claim 1 went away and claim 4 came in: two whole claims, never a mix of claim 1 and claim 2.
  const r = compare(file(of(1, 2, 3)), file(of(2, 3, 4)));
  whole(r);
  assert.deepEqual([r.rows.filter((x) => x.t === 'a').length, r.rows.filter((x) => x.t === 'b').length], [9, 9]);
  // The same claim with a new claim number still lines up, because neither number is in the other file.
  assert.deepEqual(diff(compare(file(of(1)), file(of(1).map((x) => x.replace('CLM*C1*', 'CLM*C1A*'))))), ['change:CLM01 C1>C1A']);
});
test('members and 835 claims are named', () => {
  const m = 'ST*834*0001~INS*Y*18*021~REF*0F*M1~INS*Y*18*021~REF*0F*M2~HD*021**HLT~SE*7*0001~', c = 'ST*835*0001~LX*1~CLP*P9*1*10*10~SE*4*0001~';
  assert.equal(compare(m, m).place({ a: 5, b: 5 }), 'Member M2 · 834 transaction 0001');
  assert.equal(compare(c, c).place({ a: 2, b: 2 }), 'Claim P9 · 835 transaction 0001');
});
// One subscriber with several claims.
const family = (id, ...ns) => wrap([...claim(1, 2).slice(0, 4).map((s) => s.replace('TEST1', id)), ...ns.flatMap((n) => claim(n, 2).slice(4))]);
test('claims of one subscriber: a lost claim leaves the subscriber alone', () => {
  const all = file(family('S1', 1, 2, 3)), five = ['CLM', 'HI', 'LX', 'SV1', 'DTP'];
  for (const some of [[2, 3], [1, 3], [1, 2]]) {
    const cut = file(family('S1', ...some));
    assert.deepEqual(diff(compare(all, cut)), [...five.map((x) => '-' + x), 'change:SE01 23>18']);
    assert.deepEqual(diff(compare(cut, all)), [...five.map((x) => '+' + x), 'change:SE01 18>23']);
    assert.equal(compare(all, cut).moved, 0);
  }
  const r = compare(all, file(family('S2', 1, 2, 3)));
  assert.deepEqual(diff(r), ['change:NM109 S1>S2']);
  assert.equal(r.place(r.rows.find((x) => x.t === 'change')), 'Subscriber of claim C1 and 2 more · 837 transaction 0001');
});
const bit = (charge, end) => ['ST*837*0001', `CLM*A*${charge}***11:B:1`, 'HI*ABK:I10*ABF:E11', 'SV1*HC:G0438*100*UN*1', 'SE*5*0001'].map((s) => s + end).join('');
test('part of a file: the segment ending is found, whatever it is', () => {
  for (const end of ['~', '!', '|', ';', '\n', '~\n', '!\r\n', '^', '\x1c']) {
    assert.deepEqual(diff(compare(bit(100, end), bit(110, end))), ['change:CLM02 100>110'], JSON.stringify(end));
    assert.deepEqual(diff(compare(bit(100, '~'), bit(100, end))), []);
  }
  assert.deepEqual(compare(bit(100, '~'), bit(100, 'X')).unsure, [false, true]);
  assert.deepEqual(compare(bit(100, 'X'), bit(100, '~')).rows, []);
  assert.deepEqual(compare('ST*270*1', 'ST*270*2~').unsure, [false, false]);
});
test('ignored layout is reported', () => {
  const base = of(1, 2);
  const spaced = compare(file(base, '~', '\n'), base.join('~\n  ') + '~');
  assert.deepEqual(diff(spaced), []);
  assert.equal(spaced.b.layout.indented, base.length - 1);
  const empty = compare(file(base), file(base).replace('~GS', '~~GS'));
  assert.deepEqual(diff(empty), []);
  assert.deepEqual([empty.a.layout.empty, empty.b.layout.empty], [0, 1]);
  assert.equal(globalThis.EdiCheck.check(base.join('~\n  ') + '~').ok, false, 'the checker still reports the spaces');
});
test('a renumbered transaction is named by both numbers', () => {
  const b = of(1, 2).map((s) => s.replace(/^ST\*837\*0001/, 'ST*837*0030').replace(/^(SE\*\d+)\*0001/, '$1*0030').replace('CLM*C2*102', 'CLM*C2*103'));
  const r = compare(file(of(1, 2)), file(b));
  assert.equal(r.place(r.rows.find((x) => x.t === 'change')), 'Claim C2 · 837 transaction 0001 in File A, 0030 in File B');
});
const people = (...names) => ['ST*834*0001', ...names.flatMap(([name, plan]) => ['INS*N*19*021', 'REF*0F*FAMILY', `NM1*IL*1*DOE*${name}`, `HD*021**HLT*${plan}`]), `SE*${names.length * 4 + 2}*0001`].map((s) => s + '~').join('');
test('members who share an ID are told apart', () => {
  const [a, b, c] = [['ANN', 'P1'], ['BOB', 'P1'], ['CAL', 'P1']];
  const plan = compare(people(a, b, c), people(a, b, ['CAL', 'P2']));
  assert.deepEqual(diff(plan), ['change:HD04 P1>P2']);
  assert.equal(plan.place(plan.rows.find((x) => x.t === 'change')), 'Member FAMILY (INS 3 of 3 on line 10) · 834 transaction 0001');
  // Swapped: one person moved. Never a name change.
  assert.deepEqual(diff(compare(people(a, b, c), people(a, c, b))).filter((x) => x.startsWith('change')), []);
  const name = compare(people(a, b, c), people(a, ['ROB', 'P1'], c));
  assert.deepEqual([diff(name), name.byPosition], [['change:NM104 BOB>ROB'], 1]);
});
test('a run value that was emptied is not skipped', () => {
  const r = compare(file(of(1)), file(of(1).map((s) => s.replace('*R1*', '**'))));
  assert.deepEqual([diff(r), r.rows.find((x) => x.t === 'change').diffs[0].skip], [['change:BHT03 R1>'], false]);
});
test('empty input and text that is not X12', () => {
  assert.equal(compare('', file(of(1))).a.empty, true);
  assert.equal(compare(file(of(1)), 'hello').b.notEdi, true);
});
test('large files', () => {
  const ns = Array.from({ length: 12000 }, (_, i) => i + 1);
  const a = file(of(...ns)), b = file(of(...ns.filter((n) => n !== 6000)).map((s) => s.replace('CLM*C9000*9100*', 'CLM*C9000*1*')));
  let t = performance.now(), r = compare(a, b);
  whole(r);
  assert.equal(r.rows.filter((x) => x.t === 'a').length, 9);
  assert.equal(r.rows.filter((x) => x.t === 'change' && x.diffs[0].at === 'CLM02').length, 1);
  assert.equal(r.rough, false);
  assert.ok(performance.now() - t < 15000, `took ${Math.round(performance.now() - t)} ms`);
  // Every claim changed and nothing but the claim numbers is unique.
  const plain = (n, amount) => file(wrap(Array.from({ length: n }, (_, i) => [`CLM*P${i}*${amount}`, 'HI*A', 'LX*1', 'DTP*472*D8*1', 'DTP*472*D8*1']).flat()));
  r = compare(plain(3000, 5), plain(3000, 6));
  assert.deepEqual([r.rough, r.rows.filter((x) => x.t === 'change').length], [false, 3000]);
  // Nothing unique to hold on to: slower and rougher, but it must finish.
  const dull = (n, x) => file(wrap(Array.from({ length: n }, (_, i) => `DTP*${(i * x) % 7}*D8*2026`)));
  t = performance.now(); r = compare(dull(60000, 3), dull(50000, 5));
  whole(r);
  assert.equal(r.rough, true);
  assert.ok(performance.now() - t < 30000, `took ${Math.round(performance.now() - t)} ms`);
});
