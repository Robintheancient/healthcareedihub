// The home page chart figures must add up to CMS's own totals, and every chart title must match the data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'));
const { medicare, medicaid } = read('federal-spending.json');
const map = read('us-states-map.json');
const page = readFileSync(new URL('../src/data/spending.ts', import.meta.url), 'utf8');
const rows = medicaid.states.map(([code, name, s, sf, a, af, pop]) => ({ code, name, total: s + a, per: (s + a) / pop, fed: 100 * (sf + af) / (s + a) }));
const top = (k) => [...rows].sort((x, y) => y[k] - x[k]);

test('states and territories add up to the CMS national totals', () => {
  const all = [...medicaid.states, ...medicaid.territories];
  medicaid.national.forEach((want, i) => {
    const got = all.reduce((n, r) => n + r[i + 2], 0);
    assert.ok(Math.abs(got - want) <= 5, `column ${i}: ${got} vs ${want}`);   // whole-dollar rounding
  });
  assert.equal(medicaid.states.reduce((n, r) => n + r[6], 0), medicaid.nationalPopulation);
});

test('50 states and D.C., each with an outline', () => {
  assert.equal(rows.length, 51);
  assert.deepEqual(rows.map((r) => r.code).sort(), Object.keys(map).sort());
  for (const c of Object.keys(map)) assert.match(map[c].d, /^M[\d.,MLZ-]+Z$/, c);
});

test('Medicare series are the same length and the growth rates fit the amounts', () => {
  const { totalBillions: t, perEnrollee: p, growthTotal: gt, growthPerEnrollee: gp } = medicare;
  assert.ok([p, gt, gp].every((x) => x.length === t.length));
  for (let i = 1; i < t.length; i++) {
    assert.ok(Math.abs(100 * (t[i] / t[i - 1] - 1) - gt[i]) < 0.2, `total ${medicare.firstYear + i}`);
    assert.ok(Math.abs(100 * (p[i] / p[i - 1] - 1) - gp[i]) < 0.2, `per enrollee ${medicare.firstYear + i}`);
  }
});

test('chart titles match the data', () => {
  const usd = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
  const last = medicare.firstYear + medicare.totalBillions.length - 1;
  assert.ok(medicare.totalBillions.at(-1) >= 1200 && medicare.totalBillions.at(-2) < 1200);
  assert.ok(page.includes(`Medicare spending passed $1.2 trillion in ${last}`));
  assert.ok(page.includes(`Medicare spent ${usd(medicare.perEnrollee.at(-1))} per person enrolled in ${last}`));
  assert.deepEqual(rows.filter((r) => r.total > 50e9).map((r) => r.name), ['California', 'New York', 'Texas']);
  const per = top('per'), fed = top('fed');
  assert.equal(per[0].code, 'DC');
  assert.ok(page.includes(`from ${usd(per.at(-1).per)} in ${per.at(-1).name} to ${usd(per[0].per)} in Washington, D.C.`));
  assert.ok(page.includes(`from ${Math.round(fed.at(-1).fed)}% of the bill in ${fed.at(-1).name} to ${Math.round(fed[0].fed)}% in ${fed[0].name}`));
});
