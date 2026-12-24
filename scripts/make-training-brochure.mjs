// Builds the two-page training overview, public/training/healthcare-edi-training-overview.pdf, from src/data/training.ts and the bio in src/config.ts.
// Run by hand after changing either (needs Playwright): node scripts/make-training-brochure.mjs
// "Updated <month year>" moves only when the words change. npm test fails if the PDF is behind the page (test-training-brochure.mjs).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/config.ts';
import * as t from '../src/data/training.ts';

const read = (f, enc) => readFileSync(new URL(`../${f}`, import.meta.url), enc);
const stamp = new URL('../src/data/training-brochure.json', import.meta.url);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const each = (list, fn) => list.map(fn).join('');
const answer = (q) => {
  const f = t.faqs.find((x) => x.q === q);
  if (!f) throw new Error(`The brochure uses the question "${q}", which is no longer in training.ts`);
  return esc(f.a);
};

const web = 'healthcareedihub.com/corporate-training/';
const email = 'training@healthcareedihub.com';
const day = t.agendas.find((a) => a.format === 'Half-day workshop');
const art = read('src/components/TrainingArt.astro', 'utf8').match(/<svg[\s\S]*?<\/svg>/)[0];
const logo = read('public/favicon.svg', 'utf8');
const css = read('scripts/training-brochure.css', 'utf8');

const head = (small) => `<header>${logo}<div><b>Healthcare<i>EDI</i>Hub</b><small>${esc(SITE.headerTagline)}</small></div><span>${small}</span></header>`;
const foot = (n) => `<footer><span><a href="https://${web}">${web}</a> · <a href="mailto:${email}">${email}</a></span><span>Updated {{updated}} · Page ${n} of 2</span></footer>`;

export const html = (updated) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Healthcare EDI training for teams: overview</title><style>${css}</style></head><body>
<section class="sheet">${head('Training overview')}<main>
<div class="top"><div><h1>Healthcare EDI training <em>for your team</em></h1><p class="lead">${esc(t.intro)}</p></div>${art}</div>
<ul class="facts"><li><b>Live virtual</b>On-site by request</li><li><b>${t.formats.length} formats</b>90 minutes to six weeks</li><li><b>${t.topicGroups.flatMap((g) => g.topics).length} topics</b>Choose one or combine several</li><li><b>Up to 25 people</b>In each session</li></ul>
<h2><small>Who we train</small>What your team will learn to do</h2><p>${esc(t.audience)}</p>
<ul class="roles">${each(t.roles, ([who, can]) => `<li><h3>${esc(who)}</h3>${esc(can)}</li>`)}</ul>
<h2><small>Delivery options</small>Choose a format</h2>
<table><tr><th>Format</th><th>Duration</th><th>Best for</th></tr>${each(t.formats, (f) => `<tr><td>${esc(f.name)}</td><td>${esc(f.length)}</td><td>${esc(f.best)}</td></tr>`)}</table>
<p class="note">${esc(t.formatNote)}</p>
</main>${foot(1)}</section>
<section class="sheet">${head('Training overview')}<main>
<h2><small>Build your program</small>Topics</h2>
<div class="groups">${each(t.topicGroups, (g) => `<div><h3>${esc(g.name)}</h3><ul>${each(g.topics, (x) => `<li>${esc(x.name)}${x.codes ? ` <code>${esc(x.codes)}</code>` : ''}</li>`)}</ul></div>`)}</div>
<div class="cols"><div>
<h2><small>Sample agenda: ${esc(day.format.toLowerCase())}</small>${esc(day.title)}</h2>
<ol class="agenda">${each(day.rows, ([at, what]) => `<li><b>${esc(at)}</b><span>${esc(what)}</span></li>`)}</ol>
</div><div>
<h2><small>Get started</small>How it works</h2>
<ol class="steps">${each(t.steps, ([h, x]) => `<li><b>${esc(h)}</b>${esc(x)}</li>`)}</ol>
</div></div>
<div class="bio"><img src="data:image/webp;base64,${read('public/mohan-bhupathiraju.webp').toString('base64')}" alt="${esc(SITE.author)}"><div><h2><small>Your training team</small>${esc(SITE.author)} and team</h2><p>${esc(SITE.authorBioParas[0])} ${esc(SITE.authorBioParas[2])} ${esc(t.teamLine)}</p><p><b>Mohan's specialties:</b> ${t.specialties.map(esc).join(' · ')}</p></div></div>
<dl><div><dt>Price</dt><dd>Quote on request. ${answer('What does it cost?')}</dd></div><div><dt>Notice</dt><dd>${answer('How far ahead should we book?')}</dd></div><div><dt>Included</dt><dd>${answer("What's included?")}</dd></div></dl>
<div class="cta"><div><b>Request a training quote</b>Please don't send patient, member or claim data.</div><div><a href="https://${web}#inquiry">${web}</a><a href="mailto:${email}">${email}</a></div></div>
<p class="legal">Share this overview freely inside your organization. © 2026 ${esc(SITE.owner)}. Not affiliated with or endorsed by X12, CMS or any health plan.</p>
</main>${foot(2)}</section></body></html>`.replaceAll('{{updated}}', updated);

// The words only: a color or spacing change doesn't move the date.
export const wordsHash = () => createHash('sha256').update(html('').replace(/<(style|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).digest('hex').slice(0, 16);
export const saved = () => JSON.parse(readFileSync(stamp, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const old = saved();
  const words = wordsHash();
  const updated = old.words === words ? old.updated : new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'America/Los_Angeles' });
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
  await page.setContent(html(updated));
  const room = await page.$$eval('.sheet main', (all) => all.map((m) => Math.round(m.getBoundingClientRect().bottom - parseFloat(getComputedStyle(m).paddingBottom) - m.lastElementChild.getBoundingClientRect().bottom)));
  console.log('Room left on each page, px:', room.join(', '));
  if (room.some((n) => n < 0)) throw new Error('Too long for two pages');
  await page.pdf({ path: fileURLToPath(new URL(`../public${old.file}`, import.meta.url)), format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true });
  await browser.close();
  writeFileSync(stamp, `${JSON.stringify({ ...old, updated, words }, null, 2)}\n`);
  console.log(`Updated ${updated}`);
}
