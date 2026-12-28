import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../public/js/who-pays-core.js';
const { read, split, excerpt } = globalThis.WhoPays;
const run = (o) => { const r = split({ copay: 0, deductibleLeft: 0, ...o }); assert.equal(r.plan + r.member + r.writeOff + r.balance, r.billed); assert.equal(r.share.deductible + r.share.copay + r.share.coinsurance, r.member); return [r.plan, r.member, r.writeOff, r.balance]; };

test('reads amounts', () => {
  for (const [t, c] of [['$1,850.00', 185000], ['1,234.56', 123456], ['1234.56', 123456], ['98.5', 9850], ['12.', 1200], ['.05', 5], [' 0 ', 0], ['', null], ['$', null], ['10,000,000', 1000000000]]) assert.deepEqual(read(t), { cents: c }, t);
});
test('never guesses at an unclear amount, and says what is wrong', () => {
  const bad = { grouping: ['12,50', '1,2,3', '12 34', '1,234,56', '1.234,56', '1234,567', ',5', '1,'], decimals: ['1.234', '1,234.567'], negative: ['-5', '-$5', '(5.00)'], high: ['10,000,000.01'], text: ['abc', '1e3', '1.2.3', '12USD'] };
  for (const [problem, list] of Object.entries(bad)) for (const t of list) assert.deepEqual(read(t), { problem }, t);
});
test('case file: office visit with a $30 copay', () => assert.deepEqual(run({ billed: 16500, allowed: 9850, rule: 'copay', copay: 3000 }), [6850, 3000, 6650, 0]));
test('case file: MRI, deductible then 20%', () => assert.deepEqual(run({ billed: 185000, allowed: 61240, rule: 'deductible', deductibleLeft: 50000, coinsurance: 20 }), [8992, 52248, 123760, 0]));
test('yearly limit caps the member share', () => assert.deepEqual(run({ billed: 185000, allowed: 61240, rule: 'deductible', coinsurance: 20, limitLeft: 5000 }), [56240, 5000, 123760, 0]));
test('limit already reached: member owes nothing', () => assert.deepEqual(run({ billed: 1000, allowed: 800, rule: 'copay', copay: 300, limitLeft: 0 }), [800, 0, 200, 0]));
test('out of network leaves a balance, not a write-off', () => assert.deepEqual(run({ billed: 90000, allowed: 40000, network: 'out', rule: 'deductible', coinsurance: 40 }), [24000, 16000, 0, 50000]));
test('deductible, copay, then coinsurance', () => assert.deepEqual(run({ billed: 100000, allowed: 100000, rule: 'both', deductibleLeft: 20000, copay: 10000, coinsurance: 10 }), [63000, 37000, 0, 0]));
test('member never pays more than the allowed amount, and allowed never tops the bill', () => {
  assert.deepEqual(run({ billed: 5000, allowed: 2000, rule: 'copay', copay: 3000 }), [0, 2000, 3000, 0]);
  assert.deepEqual(run({ billed: 5000, allowed: 9000, rule: 'copay', copay: 1000 }), [4000, 1000, 0, 0]);
});

const mri = { billed: 185000, allowed: 61240, rule: 'deductible', coinsurance: 20 };
test('the comparison on the page matches the math', () => {
  const page = readFileSync('src/pages/free/who-pays-what.astro', 'utf8');
  for (const [key, o] of [['mri', { deductibleLeft: 50000 }], ['met', {}], ['limit', { limitLeft: 5000 }]]) {
    const r = split({ ...mri, ...o });
    const [, member, plan] = page.match(new RegExp(`\\['${key}', '[^']+', ([\\d.]+), ([\\d.]+)\\]`));
    assert.deepEqual([Math.round(member * 100), Math.round(plan * 100)], [r.member, r.plan], key);
  }
});
const text = (r) => excerpt(r).map((s) => s.map((e) => e.text ?? e).join('*') + '~');
test('yearly limit keeps the deductible first, then part of the copay', () => {
  const r = split({ billed: 10000, allowed: 8000, rule: 'both', deductibleLeft: 1000, copay: 500, coinsurance: 20, limitLeft: 1200 });
  assert.deepEqual([r.plan, r.member, r.limitCut, r.share], [6800, 1200, 1600, { deductible: 1000, copay: 200, coinsurance: 0 }]);
});
test('835 excerpt matches the case file and leaves out zero adjustments', () => {
  assert.deepEqual(text(split({ ...mri, deductibleLeft: 50000 })), ['CLP*CLAIM001*1*1850*89.92*522.48*12*ABC123~', 'CAS*CO*45*1237.60~', 'CAS*PR*1*500**2*22.48~']);
  assert.deepEqual(text(split(mri)).slice(1), ['CAS*CO*45*1237.60~', 'CAS*PR*2*122.48~']);
  assert.deepEqual(text(split({ billed: 10000, allowed: 10000, rule: 'copay' })), ['CLP*CLAIM001*1*100*100**12*ABC123~']);
});
