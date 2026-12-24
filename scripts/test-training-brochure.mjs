// The PDF overview must say the same as the training page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { saved, wordsHash } from './make-training-brochure.mjs';

test('the training overview PDF matches the training page', () => {
  assert.equal(saved().words, wordsHash(), 'The training text changed. Run: node scripts/make-training-brochure.mjs');
  assert.ok(existsSync(new URL(`../public${saved().file}`, import.meta.url)));
});
