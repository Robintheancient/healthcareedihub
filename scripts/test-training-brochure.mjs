// The PDF brochure must be rebuilt when its words change, and reread when the page's facts change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { pageHash, saved, wordsHash } from './make-training-brochure.mjs';

test('the training brochure PDF is up to date', () => {
  assert.equal(saved().words, wordsHash(), 'The brochure text changed. Run: node scripts/make-training-brochure.mjs');
  assert.equal(saved().page, pageHash(), 'The training page changed. Check that scripts/training-brochure-text.mjs still agrees with it, then run: node scripts/make-training-brochure.mjs');
  assert.ok(existsSync(new URL(`../public${saved().file}`, import.meta.url)));
});
