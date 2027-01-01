// The book's practice files must stay test files with right counts. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import '../public/js/edi-check-core.js';

const dir = new URL('../public/samples/practice/', import.meta.url);
const list = JSON.parse(readFileSync(new URL('../src/data/practice-files.json', import.meta.url)));

test('every listed practice file exists, and no other', () => {
  assert.deepEqual(list.map((f) => f.file).sort(), readdirSync(dir).sort());
});
for (const { file } of list) {
  test(`${file} is a test file with right counts and control numbers`, () => {
    const text = readFileSync(new URL(file, dir), 'utf8');
    assert.equal(text.slice(102, 103), 'T');
    assert.deepEqual(globalThis.EdiCheck.check(text).issues.filter((x) => x.sev === 'error').map((x) => `${x.line}: ${x.title}`), []);
  });
}
