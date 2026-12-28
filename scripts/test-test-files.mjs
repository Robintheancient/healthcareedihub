// Tests for /free/test-file-maker/. Run: node --test scripts/test-test-files.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/edi-check-core.js';
import '../public/js/edi-835-core.js';
import '../public/js/test-files-core.js';
const { make, text, key, MISTAKES } = globalThis.TestFiles, { check } = globalThis.EdiCheck, { read } = globalThis.Edi835;
const base = { members: 6, set: 1024, start: '2027-01-01', children: true, outcome: 'mix', mistake: '' };

test('every clean set passes the file checker and the 835 reader agrees with the answer key', () => {
  for (const members of [1, 2, 3, 6, 50]) for (const outcome of ['paid', 'mix', 'denied']) for (const children of [true, false]) for (const set of [1, 77, 1024, 9999]) for (const start of ['2027-01-01', '2028-02-29']) {
    const s = make({ ...base, members, outcome, children, set, start }), at = JSON.stringify({ members, outcome, children, set, start });
    for (const [k, segs] of Object.entries(s.files)) for (const one of [true, false]) {
      const r = check(text(segs, one));
      assert.deepEqual(r.issues, [], k + at); assert.equal(r.production, false);
      if (k !== '834') assert.equal(r.balanced.claims, members);
    }
    const r = read(text(s.files[835]));
    assert.equal(r.balanced, true);
    assert.deepEqual(r.tables.claims.map((c) => [c.billed / 100, c.paid / 100, (c.resp || 0) / 100]), s.people.map((p) => [p.billed, p.paid, p.owes]));
    s.people.forEach((p) => { for (const v of [p.owes, p.paid, p.off]) assert.ok(v >= 0); assert.equal(p.billed, p.denied ? p.off : p.off + p.owes + p.paid); });
    assert.equal(new Set(s.people.map((p) => p.claim)).size, members);
    assert.equal(new Set(s.people.map((p) => p.first + p.last)).size, members, 'names repeat ' + at);
  }
});
test('the 837 levels point to the right parent', () => {
  const hl = make(base).files[837].filter((s) => s.t.startsWith('HL*')).map((s) => s.t.split('*').slice(1));
  hl.forEach(([id, up, level, kids], i) => { assert.equal(id, String(i + 1)); const next = hl[i + 1]; if (level === '23') assert.equal(up, hl[i - 1][0]); if (level === '22') { assert.equal(up, '1'); assert.equal(kids, next && next[2] === '23' ? '1' : '0'); } });
});
test('same settings, same files; another set number, other people', () => {
  assert.deepEqual(make(base), make(base));
  assert.notEqual(text(make(base).files[834]), text(make({ ...base, set: 1025 }).files[834]));
});
test('each mistake changes one segment in one file', () => {
  const clean = make(base), caught = { date: 0, member: 0, count: 1, total: 1, control: 1, payment: 1 };
  for (const [m, def] of Object.entries(MISTAKES)) {
    const s = make({ ...base, mistake: m });
    let changed = 0;
    for (const k of ['834', '837', '835']) s.files[k].forEach((g, i) => { if (g.t !== clean.files[k][i].t) { changed++; assert.equal(k, def.file); assert.equal(i + 1, s.bad.line); } });
    assert.equal(changed, 1, m);
    assert.equal(check(text(s.files[def.file])).issues.length, caught[m], m);
    assert.match(key(s), new RegExp(`${def.file} line ${s.bad.line}`));
  }
});
