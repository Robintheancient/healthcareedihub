import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/who-pays-core.js';
const { cents, split } = globalThis.WhoPays;
const run = (o) => { const r = split({ copay: 0, deductibleLeft: 0, ...o }); assert.equal(r.plan + r.member + r.writeOff + r.balance, r.billed); assert.equal(r.share.deductible + r.share.copay + r.share.coinsurance, r.member); return [r.plan, r.member, r.writeOff, r.balance]; };

test('reads amounts', () => {
  assert.equal(cents('$1,850.00'), 185000); assert.equal(cents('98.5'), 9850); assert.equal(cents(''), null);
  for (const x of ['-5', 'abc', '1.234', '1e3']) assert.ok(Number.isNaN(cents(x)), x);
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
