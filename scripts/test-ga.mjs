// public/js/ga.js: clicks on links to the EDI file tools and sent forms are counted, and the opt-outs stop everything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../public/js/ga.js', import.meta.url), 'utf8');
function page({ optout = null, gpc = false, pathname = '/' } = {}) {
  const on = {}, store = { 'ga-optout': optout }, added = [];
  const window = {};
  vm.runInNewContext(code, {
    window, location: { origin: 'https://site.test', pathname }, navigator: { globalPrivacyControl: gpc },
    localStorage: { getItem: (k) => store[k] },
    document: {
      currentScript: { getAttribute: () => 'G-TEST' }, createElement: () => ({}), head: { appendChild: (s) => added.push(s) },
      addEventListener: (type, fn) => { on[type] = fn; },
    },
  });
  const click = (href, type = 'click', button = 0) => {
    const url = new URL(href, 'https://site.test');
    on[type]?.({ type, button, target: { closest: () => ({ origin: url.origin, pathname: url.pathname }) } });
  };
  const sent = () => on['form-sent']?.();
  const events = () => Array.from(window.dataLayer ?? [])
    .map((a) => [...a]).filter((a) => a[0] === 'event');
  return { click, sent, events, store, added };
}

test('counts a click on a link to each tool, with nothing but the event name', () => {
  const p = page();
  p.click('/free/edi-file-checker/');
  p.click('/free/edi-file-compare/#how', 'auxclick', 1);
  assert.deepEqual(p.events(), [['event', 'open_file_checker'], ['event', 'open_file_compare']]);
});

test('ignores other links, other sites and right clicks', () => {
  const p = page();
  p.click('/free/edi-file-exercise/');
  p.click('/free/code-lookup/');
  p.click('https://other.test/free/edi-file-checker/');
  p.click('/free/edi-file-checker/', 'auxclick', 2);
  assert.deepEqual(p.events(), []);
});

test('the opt-out and Global Privacy Control stop the count and the Google script', () => {
  for (const o of [{ optout: '1' }, { gpc: true }]) {
    const p = page(o);
    p.click('/free/edi-file-checker/');
    assert.deepEqual([p.events(), p.added], [[], []]);
  }
});

test('opting out stops the count at once, before the next page', () => {
  const p = page();
  p.store['ga-optout'] = '1';
  p.click('/free/edi-file-checker/');
  assert.deepEqual(p.events(), []);
});

test('counts a sent form by page, with nothing but the event name', () => {
  for (const [pathname, name] of [['/corporate-training/', 'send_training_inquiry'], ['/contact/', 'send_contact_form']]) {
    const p = page({ pathname });
    p.sent();
    assert.deepEqual(p.events(), [['event', name]]);
  }
});

test('the opt-outs stop the sent-form count too', () => {
  for (const o of [{ optout: '1' }, { gpc: true }]) {
    const p = page(o);
    p.sent();
    assert.deepEqual(p.events(), []);
  }
  const p = page();
  p.store['ga-optout'] = '1';
  p.sent();
  assert.deepEqual(p.events(), []);
});
