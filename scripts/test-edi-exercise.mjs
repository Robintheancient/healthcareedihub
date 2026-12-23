// The answers printed on /free/edi-file-exercise/ must match what the checker and compare really say. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/edi-check-core.js';
import '../public/js/edi-compare-core.js';
import { broken, fixed } from '../src/data/edi-exercise.mjs';

const { check } = globalThis.EdiCheck;

test('the broken file has exactly the two errors the page names', () => {
  const r = check(broken);
  assert.deepEqual(r.issues.map((x) => [x.sev, x.line]), [['error', 20], ['error', 28]]);
  assert.match(r.issues[0].detail, /250\.00.*240\.00/);
  assert.match(r.issues[1].detail, /says 25, but there are 26/);
  assert.equal(broken.split('\n')[25], 'SV1*HC:G0442*40*UN*1***1~');
});
test('the corrected file is clean, and so are the two fixes made by hand', () => {
  assert.deepEqual(check(fixed).issues, []);
  assert.deepEqual(check(broken.replace('G0442*40*', 'G0442*50*').replace('SE*25*', 'SE*26*')).issues, []);
});
test('classroom kit: a 240 total also passes the checker, and a hand-fixed copy has no skipped values', () => {
  assert.deepEqual(check(broken.replace('*250***', '*240***').replace('SE*25*', 'SE*26*')).issues, []);
  const own = broken.replace('G0442*40*', 'G0442*50*').replace('SE*25*', 'SE*26*');
  const diffs = globalThis.EdiCompare.compare(broken, own).rows.flatMap((x) => x.diffs ?? []);
  assert.deepEqual(diffs.map((d) => Boolean(d.skip)), [false, false]);
});
test('the compare shows two changed segments and eleven skipped values', () => {
  const rows = globalThis.EdiCompare.compare(broken, fixed).rows.filter((x) => x.t !== 'same');
  const diffs = rows.flatMap((x) => x.diffs);
  assert.deepEqual(diffs.filter((d) => !d.skip).map((d) => `${d.at} ${d.a}>${d.b}`), ['SV102 40>50', 'SE01 25>26']);
  assert.equal(diffs.filter((d) => d.skip).length, 11);
});
