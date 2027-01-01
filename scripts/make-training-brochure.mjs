// Builds the two-page training brochure, public/training/healthcare-edi-training-overview.pdf. Wording: training-brochure-text.mjs.
// Run by hand after changing that file, src/data/training.ts or the bio (needs Playwright): node scripts/make-training-brochure.mjs
// "Updated <month year>" moves only when the brochure's words change. npm test fails if the PDF is out of date (test-training-brochure.mjs).
// Fonts: Selawik (scripts/fonts, open license). scripts/training-qr.svg opens the inquiry form; check it with a phone if the address changes.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/config.ts';
import * as page from '../src/data/training.ts';
import { text } from './training-brochure-text.mjs';

const read = (f, enc) => readFileSync(new URL(`../${f}`, import.meta.url), enc);
const stamp = new URL('../src/data/training-brochure.json', import.meta.url);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const each = (list, fn) => list.map(fn).join('');

const web = 'healthcareedihub.com/corporate-training/';
const form = `https://${web}#inquiry`;
const email = 'training@healthcareedihub.com';
const link = (href, words) => `<a href="${href}">${words}</a>`;
const art = read('src/components/TrainingArt.astro', 'utf8').match(/<svg[\s\S]*?<\/svg>/)[0];
const font = (file, weight) => `@font-face { font-family: Selawik; font-weight: ${weight}; src: url(data:font/woff2;base64,${read(`scripts/fonts/${file}.woff2`).toString('base64')}); }`;
const css = font('selawk', 400) + font('selawksb', 600) + font('selawkb', 700) + read('scripts/training-brochure.css', 'utf8');

// A text block: left edge, top of the first line's letters, size and line height in points; then style letters, words, width and tag.
const t = (x, y, size, line, style, words, width = 0, tag = 'p') => `<${tag} class="t ${style}" style="left:${x}pt;top:${(y + 0.35 + 0.346 * size - line / 2).toFixed(2)}pt;font-size:${size}pt;line-height:${line}pt;${width ? `width:${width}pt` : 'white-space:nowrap'}">${words}</${tag}>`;
const box = (x, y, w, h, color, round = 0) => `<div style="left:${x}pt;top:${y}pt;width:${w}pt;height:${h}pt;background:${color};border-radius:${round}pt"></div>`;
const rule = (x, y, w, color = '#c9dbde') => box(x, y, w, 0.5, color);
const eyebrow = (x, y, words) => box(x, y + 1.7, 14, 1.8, '#d56534') + t(x + 20, y, 8.5, 11, 'b g', words);

const head = (label) => `${box(0, 0, 612, 52, '#0b1b2b')}<div class="logo">${read('public/favicon.svg', 'utf8')}</div><p class="word">${link('https://healthcareedihub.com/', 'Healthcare<i>EDI</i>Hub')}</p><p class="tag">${esc(SITE.headerTagline)}</p>${t(376, 22.7, 10, 13, 's w r', label, 200)}`;
const foot = (n) => `${rule(36, 754, 540)}${t(36, 764, 8.2, 11, 'b g u', link(`https://${web}`, web))}${t(221, 764, 8.2, 11, 'b g u', link(`mailto:${email}`, email))}${t(376, 763.8, 8.5, 11, 's m r', `Updated {{updated}} &nbsp;·&nbsp; 2027 training &nbsp;·&nbsp; ${n} of 2`, 200)}`;

const topicCount = page.topicGroups.flatMap((g) => g.topics).length;
const facts = [['Live virtual', 'On-site by request'], [`${page.formats.length} formats`, '90 minutes to 6 weeks'], [`${topicCount} topics`, 'Mix and match'], ['Up to 25 people', 'Per session']];
const expectAt = [429.4, 486.4, 544.4, 612.4];

export const html = (updated) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Healthcare EDI training for your team | ${SITE.name}</title><style>${css}</style></head><body>
<section class="sheet">${head('Training overview')}
${t(36, 77.3, 23, 27, 'b', 'Healthcare EDI training<br><span class="g">for your team</span>', 280, 'h1')}
${t(36, 137, 11, 15, '', esc(text.intro), 266)}<div class="art">${art}</div>
${t(36, 211.3, 10.6, 14, 's', `<span class="b g">Led by ${esc(SITE.author)},</span> ${esc(text.led)}`)}
${box(36, 235, 540, 50, '#e9f6f3', 6)}${each(facts, ([big, small], i) => `${i ? box(36 + 135 * i, 246, 0.6, 28, '#c7e1de') : ''}${t(48 + 135 * i, 247.8, 11.3, 15, 'b', big)}${t(48 + 135 * i, 265.4, 9, 12, 'm', small)}`)}
${eyebrow(36, 304.8, 'TEAM OUTCOMES')}${t(36, 321.6, 17, 21, 'b', 'What your team will learn to do', 0, 'h2')}${t(36, 345.7, 10, 13, 'm', esc(text.audience))}
${each(text.roles, ([who, can], i) => { const x = i % 2 ? 312 : 36; const y = 371 + 55 * Math.floor(i / 2); return box(x, y, 2, 43, '#43a79d') + t(x + 10, y + 2.4, 10.5, 14, 'b', esc(who), 0, 'h3') + t(x + 10, y + 17.7, 10, 13, '', esc(can), 245); })}
${eyebrow(36, 542.8, 'DELIVERY OPTIONS')}${t(36, 558.6, 17, 21, 'b', 'Choose a format', 0, 'h2')}
${box(36, 582, 540, 22, '#deedee')}${each([['Format', 'Duration', 'Best for'], ...text.formats], (row, i) => `${each(row, (cell, c) => t([45, 179, 304][c], 589.9 + 22 * i, 9.8, 13, i === 0 ? 'b' : c === 0 ? 's' : '', esc(cell)))}${rule(36, 604 + 22 * i, 540)}`)}
${t(36, 701.9, 9.7, 13, 'm', esc(text.formatNote))}
${t(36, 728.4, 10.5, 14, 'b g u', link('https://healthcareedihub.com/free/edi-file-exercise/', 'Try a free claim file exercise'))}${t(189, 728.7, 10, 13, 'm', 'Find and fix errors in a fictional claim. No sign-up required.')}
${foot(1)}</section>
<section class="sheet">${head('Instructor and sample workshop')}
${box(36, 68, 540, 135, '#e9f6f3', 6)}<img class="photo" style="left:46.5pt;top:78.7pt;width:84.5pt;height:112.4pt" src="data:image/webp;base64,${read('public/mohan-bhupathiraju.webp').toString('base64')}" alt="${esc(SITE.author)}">
${eyebrow(146, 81.8, 'MEET YOUR LEAD INSTRUCTOR')}${t(146, 98.4, 16, 20, 'b', esc(SITE.author), 0, 'h2')}${t(333, 102.3, 9.2, 12, 's g', esc(text.credentials).replaceAll('®', '<sup style="font-size:.65em;line-height:0;vertical-align:.5em">®</sup>'))}
${t(146, 122.7, 10, 13, '', esc(text.bio), 420)}${t(146, 170.2, 9.4, 12, 'b g', 'Specialties')}${t(202, 170.2, 9.4, 12, '', esc(text.specialties), 360)}
${eyebrow(36, 221.8, 'BUILD YOUR PROGRAM')}${t(36, 237.4, 16, 20, 'b', `Choose from ${topicCount} topics`, 0, 'h2')}
${each(text.topics, ([group, list], i) => `${t(36, 263.9 + 27 * i, 9.8, 13, 'b g', esc(group), 0, 'h3')}${t(165, 263.9 + 27 * i, 9.8, 13, '', esc(list))}${rule(36, 281 + 27 * i, 540)}`)}
${eyebrow(36, 386.8, 'SAMPLE AGENDA IN HOURS AND MINUTES')}${t(36, 404.4, 14.5, 18, 'b', 'Claims and acknowledgments', 0, 'h2')}
${each(text.agenda, ([at, what], i) => `${t(36, 429.7 + 19 * i, 10, 13, 'b g', at)}${t(72, 429.9 + 19 * i, 9.8, 13, '', esc(what))}${rule(36, 443 + 19 * i, 258)}`)}
${box(36, 590, 258, 61, '#e9f6f3', 5)}${t(46, 598.7, 10, 13, 'b g', 'After this half-day workshop', 0, 'h3')}${t(46, 612.7, 10, 13, '', esc(text.after), 226)}
${eyebrow(315, 386.8, 'PLANNING A SESSION')}${t(315, 404.4, 14.5, 18, 'b', 'What to expect', 0, 'h2')}
${each(text.expect, ([h, words], i) => t(315, expectAt[i], 10.4, 14, 'b g', esc(h), 0, 'h3') + t(315, expectAt[i] + 14.4, 9.9, 13, '', esc(words), 261))}
${box(36, 665, 540, 81, '#0b1b2b', 6)}${t(49, 675.8, 14, 18, 'b w', 'Request a training quote', 0, 'h2')}${t(49, 695.1, 9.5, 12, 'w', esc(text.ask), 440)}
${t(49, 726.7, 10, 13, 'b l u', link(form, 'Open the inquiry form'))}${t(188, 726.7, 10, 13, 'b l u', link(`mailto:${email}`, email))}
${box(501, 671, 69, 69, '#fff')}<a href="${form}" style="left:507.8pt;top:677.8pt;width:55.4pt;height:55.4pt">${read('scripts/training-qr.svg', 'utf8')}</a>
${foot(2)}${t(36, 779.5, 7.6, 10, 'm', `Share within your organization. © 2026 ${esc(SITE.owner)}. ${esc(text.independence)}`)}
</section></body></html>`.replaceAll('{{updated}}', updated);

// The words only: a color or spacing change doesn't move the date.
export const wordsHash = () => createHash('sha256').update(html('').replace(/<(style|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).digest('hex').slice(0, 16);
// The facts on the page. If they change, read the brochure's shorter wording again before rebuilding it.
export const pageHash = () => createHash('sha256').update(JSON.stringify({ ...page, bio: SITE.authorBioParas })).digest('hex').slice(0, 16);
export const saved = () => JSON.parse(readFileSync(stamp, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const old = saved();
  const words = wordsHash();
  const updated = old.words === words ? old.updated : new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'America/Los_Angeles' });
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 816, height: 1056 } });
  await tab.setContent(html(updated));
  await tab.evaluate(() => document.fonts.ready);
  const clash = await tab.$$eval('.sheet', (sheets) => sheets.flatMap((sheet) => {
    const page = sheet.getBoundingClientRect();
    const all = [...sheet.querySelectorAll(':scope > .t')].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return { words: el.textContent, r: r.getBoundingClientRect() }; });
    return all.flatMap((a, i) => [
      ...(a.r.right > page.right - 47 || a.r.bottom > page.bottom ? [`Runs off the page: ${a.words}`] : []),
      ...all.slice(i + 1).filter((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom - 5 && b.r.top < a.r.bottom - 5).map((b) => `Overlaps: ${a.words} / ${b.words}`),
    ]);
  }));
  if (clash.length) throw new Error(clash.join('\n'));
  await tab.pdf({ path: fileURLToPath(new URL(`../public${old.file}`, import.meta.url)), format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true });
  await browser.close();
  writeFileSync(stamp, `${JSON.stringify({ ...old, updated, words, page: pageHash() }, null, 2)}\n`);
  console.log(`Updated ${updated}`);
}
