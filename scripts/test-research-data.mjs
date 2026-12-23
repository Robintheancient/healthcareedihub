// Figures behind the /research/data/ pages: they must add up, and sentences typed into the pages must match them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const national = JSON.parse(file('src/data/national-spending.json'));
const denials = JSON.parse(file('src/data/claim-denials.json'));
const map = JSON.parse(file('src/data/us-states-map.json'));

test('national spending: the parts add up to the total, every year', () => {
  const { total, payers, groups } = national, parts = Object.values(groups);
  for (const s of [...Object.values(payers), ...parts.flatMap((g) => Object.values(g))]) assert.equal(s.length, total.length);
  total.forEach((t, i) => {
    const got = parts.reduce((n, g) => n + g.total[i], 0);
    assert.ok(Math.abs(got - t) <= 10, `parts, ${national.firstYear + i}: ${got} vs ${t}`);   // CMS rounds each line
    for (const k of Object.keys(payers)) {
      const paid = parts.reduce((n, g) => n + (g[k]?.[i] ?? 0), 0);
      assert.ok(Math.abs(paid - payers[k][i]) <= 10, `${k}, ${national.firstYear + i}: ${paid} vs ${payers[k][i]}`);
    }
  });
});

test('claim denials: states without current figures are the ones CMS lists as running their own marketplace', () => {
  // https://www.cms.gov/cciio/resources/fact-sheets-and-faqs/state-marketplaces, plan year 2027, updated November 6, 2026
  const own = 'CA CO CT DC GA ID IL KY ME MD MA MN NV NJ NM NY OR PA RI VT VA WA'.split(' ');
  const states = JSON.parse(file('src/data/federal-spending.json')).medicaid.states.map((s) => s[0]);
  const end = denials.years.length - 1, now = new Set(denials.insurers.filter((r) => r[2][end]).map((r) => r[0]));
  assert.deepEqual(states.filter((s) => !now.has(s)).sort(), own.sort());
});

test('claim denials: every row is usable and matches the published 2024 totals', () => {
  const end = denials.years.length - 1;
  for (const [st, name, v] of denials.insurers) {
    assert.ok(map[st] && name && v.length === end + 1, name);
    for (const c of v) if (c) assert.ok(c[0] > denials.minClaims && c[1] >= 0 && c[1] <= 0.8 * c[0], name);   // higher rates are left out as likely errors
  }
  assert.equal(new Set(denials.insurers.map(([st, name]) => st + name)).size, denials.insurers.length);
  const sum = (y, rows = denials.insurers) => rows.reduce((n, r) => (r[2][y] ? [n[0] + r[2][y][0], n[1] + r[2][y][1]] : n), [0, 0]);
  // KFF's 2024 analysis of the same file: 157 insurers, about 451 million claims, 85 million denied, 19%.
  const y = denials.years.indexOf(2024), [got, no] = sum(y);
  assert.equal(denials.insurers.filter((r) => r[2][y]).length, 157 - 1);   // we also leave out one Oregon insurer whose 2024 claims were all dental
  assert.deepEqual([Math.round(got / 1e6), Math.round(no / 1e6), Math.round(100 * no / got)], [451, 85, 19]);
  assert.deepEqual(denials.leftOut, [0, 0, 0, 1]);   // the page says "one insurer's 2025 figure"
  // "Among insurers in both files, the rate still fell", and the states that drop out.
  const both = denials.insurers.filter((r) => r[2][end] && r[2][end - 1]), rate = (y) => { const [a, b] = sum(y, both); return b / a; };
  assert.ok(rate(end) < rate(end - 1));
  const at = (y) => new Set(denials.insurers.filter((r) => r[2][y]).map((r) => r[0]));
  assert.deepEqual([...at(0)].filter((s) => !at(end).has(s)).sort(), ['GA', 'IL', 'OR']);
  assert.ok(denials.reasons.at(-1)[1] / denials.reasons.reduce((n, r) => n + r[1], 0) > 1 / 3);   // "more than a third"
});

const data = (f) => JSON.parse(file(`src/data/${f}.json`));

test('leading causes of death: top ten plus the rest equals all deaths, every year', () => {
  const { causes, years } = data('leading-causes');
  years.forEach((y, i) => {
    assert.equal(y.year, years[0].year + i);
    assert.equal(y.top.length, 10);
    assert.equal(y.top.reduce((n, r) => n + r[1], y.other), y.deaths, String(y.year));
    for (const [k, , rate] of y.top) assert.ok(causes[k] && rate < y.rate, k);
    assert.equal([...y.top].sort((a, b) => b[1] - a[1])[0][0], 'heart');   // "the leading cause every year"
  });
  assert.ok(!years.at(-1).top.some((r) => r[0] === 'covid') && years.at(-2).top.some((r) => r[0] === 'covid'));
  const at = (k) => years.at(-1).top.find((r) => r[0] === k)[1];
  assert.equal(Math.round(at('heart') / at('diab')), 7);   // "about seven times as many deaths"
});

test('improper payments: rate, amount and causes agree', () => {
  const { years, settings2026, causes2026, total2026 } = data('improper-payments');
  for (const [y, paid, rate, amount, ...parts] of years) {
    assert.ok(Math.abs(paid * rate / 100 - amount) < 0.05, `${y} amount`);
    assert.ok(Math.abs(parts.reduce((a, b) => a + b, 0) - rate) < 0.15, `${y} causes`);
  }
  for (const list of [settings2026.map((r) => r[1]), causes2026]) assert.ok(Math.abs(list.reduce((a, b) => a + b, 0) - total2026) < 0.2);
  assert.ok(years.at(-1)[2] > years.at(-2)[2]);   // "rose to"
});

test('state files cover 50 states and D.C. for every period', () => {
  const codes = Object.keys(map).sort(), e = data('medicare-enrollment'), c = data('health-coverage');
  assert.deepEqual(Object.keys(e.states).sort(), codes);
  assert.deepEqual(Object.keys(c.states).sort(), codes);
  for (const rows of [e.us, ...Object.values(e.states)]) {
    assert.equal(rows.length, e.periods.length);
    for (const [all, ma] of rows) assert.ok(ma >= 0 && ma <= all);
  }
  e.us.forEach(([all], i) => {   // the rest is the territories
    const states = Object.values(e.states).reduce((n, r) => n + r[i][0], 0);
    assert.ok(states <= all && states > 0.97 * all, e.periods[i]);
  });
  const now = e.us.at(-1), share = now[1] / now[0];
  assert.ok(share > 0.5 && share < 0.53);   // "just over half"
  for (const rows of [c.us, ...Object.values(c.states)]) {
    assert.equal(rows.length, 7);
    for (const r of rows) c.years.forEach((y, i) => assert.ok(y === 2020 ? r[i] === null : r[i] >= 0 && r[i] <= 100));
  }
});

test('Medicare drugs: Eliquis and Keytruda lead by total in every year shown', () => {
  const d = data('medicare-drugs');
  for (const [k, name] of [['D', 'Eliquis'], ['B', 'Keytruda']]) d.years.forEach((y, i) => {
    const rows = d[k].filter((r) => r[2][i]);
    assert.ok(rows.length >= 15);
    assert.equal(rows.sort((a, b) => b[2][i][0] - a[2][i][0])[0][0], name, String(y));
  });
});
