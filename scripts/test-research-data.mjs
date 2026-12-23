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
  assert.equal(denials.insurers.filter((r) => r[2][y]).length, 157);
  assert.deepEqual([Math.round(got / 1e6), Math.round(no / 1e6), Math.round(100 * no / got)], [451, 85, 19]);
  assert.deepEqual(denials.leftOut, [0, 0, 0, 1]);   // the page says "one insurer's 2025 figure"
  // "Among insurers in both files, the rate still fell", and the states that drop out.
  const both = denials.insurers.filter((r) => r[2][end] && r[2][end - 1]), rate = (y) => { const [a, b] = sum(y, both); return b / a; };
  assert.ok(rate(end) < rate(end - 1));
  const at = (y) => new Set(denials.insurers.filter((r) => r[2][y]).map((r) => r[0]));
  assert.deepEqual([...at(0)].filter((s) => !at(end).has(s)).sort(), ['GA', 'IL', 'OR']);
  assert.ok(denials.reasons.at(-1)[1] / denials.reasons.reduce((n, r) => n + r[1], 0) > 1 / 3);   // "more than a third"
});
