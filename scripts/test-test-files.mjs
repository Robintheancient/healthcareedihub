// Tests for /free/test-file-maker/. Run: node --test scripts/test-test-files.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/edi-check-core.js';
import '../public/js/edi-835-core.js';
import '../public/js/test-files-core.js';
const { make, problem, text, key, stem, bundle, manifest, MISTAKES } = globalThis.TestFiles, { check } = globalThis.EdiCheck, { read } = globalThis.Edi835;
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
    for (const k of ['834', '837', '835']) s.files[k].forEach((g, i) => { if (g.t !== clean.files[k][i].t) { changed++; assert.equal(k, def.file); assert.equal(i + 1, s.bad.segment); } });
    assert.equal(changed, 1, m);
    assert.equal(check(text(s.files[def.file])).issues.length, caught[m], m);
    assert.equal(s.bad.now.split('*')[s.bad.el], s.bad.after); assert.notEqual(s.bad.before, s.bad.after);
    assert.equal(s.bad.at, s.bad.now.split('*')[0] + String(s.bad.el).padStart(2, '0'));
    const rows = key(s).trim().split('\r\n').map((r) => r.split(','));
    assert.equal(rows.length, 1 + base.members, 'one row for each person');
    rows.slice(1).forEach((r) => { assert.ok(r[0] && r[5]); assert.equal(r[18], s.bad.at); });
    assert.equal(rows.filter((r) => r[15] === 'Yes').length, s.bad.who === null ? 0 : 1);
    assert.match(manifest(s), new RegExp(`Segment: ${s.bad.segment}, element ${s.bad.at}`));
  }
});
test('bad settings make nothing', () => {
  for (const [k, vals] of Object.entries({ members: [NaN, 0, 1.4, 51, -1], set: [NaN, 0, 2.5, 10000], start: ['', '2019-12-31', '2050-01-01', '2027-02-30', '2027-13-01'] })) for (const v of vals) {
    assert.equal(problem({ ...base, [k]: v }).field, k, k + v);
    assert.throws(() => make({ ...base, [k]: v }));
  }
});
test('the payment mistake needs a paid claim, and moves the total by exactly $10', () => {
  assert.equal(problem({ ...base, outcome: 'denied', mistake: 'payment' }).fix, 'paid');
  for (const members of [1, 2, 3, 50]) for (const outcome of ['paid', 'mix']) {
    const s = make({ ...base, members, outcome, mistake: 'payment' });
    assert.match(s.bad.now, /^BPR\*I\*/);
    assert.equal(Math.round(s.bad.after * 100) - Math.round(s.bad.before * 100), 1000);
  }
});
test('the totals add up, and every setting is in the file names', () => {
  const s = make(base);
  assert.deepEqual([s.billed, s.off, s.owes, s.paid], [83000, 47245, 11857, 23898]);
  const names = [base, { ...base, members: 7 }, { ...base, children: false }, { ...base, outcome: 'paid' }, { ...base, start: '2027-02-01' }, { ...base, set: 5 }].map(stem);
  assert.equal(new Set(names).size, names.length);
});
test('the whole set can be made again from its settings', () => {
  const s = make({ ...base, mistake: 'total' }), all = bundle(s, true);
  assert.equal(all.length, 5);
  assert.deepEqual(bundle(make({ ...s.settings }), true), all);
  const z = globalThis.Edi835.zip(all);
  assert.equal(String.fromCharCode(z[0], z[1]), 'PK');
  for (const l of ['Set number: 1024', 'People: 6', 'Coverage starts: 2027-01-01', 'Include children: Yes', 'Claims: Mix', 'ISA15 = T']) assert.ok(all[4][1].includes(l), l);
});
test('only the 835 leaves the guide name out of its ST line', () => {
  const s = make(base), st = bundle(s, true).map((f) => String(f[1]).match(/ST\*(834|837|835)\*[^~]*~/g) || []).flat();
  assert.deepEqual([...new Set(st)].sort(), ['ST*834*0001*005010X220A1~', 'ST*835*0001~', 'ST*837*0001*005010X222A1~']);
});
