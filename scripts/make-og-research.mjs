// Builds one 1200x630 social card per research article: public/og/research/<slug>.png
// Title from src/data/research.ts; the three figures come from the article's first stat row (or tiles row),
// so the card can only show numbers the article already states.
// Interactive data pages (src/data/data-charts.ts) work the same way, but their figures are worked out at build time,
// so they are read from dist/: run `npm run build` first. Their cards are public/og/research/data-<slug>.png.
// Run locally (needs Playwright): node scripts/make-og-research.mjs [part of a slug, to make only those]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const data = readFileSync('src/data/research.ts', 'utf8');
const items = [...data.matchAll(/path: '\/research\/([^']+)\/',\s*title: '([^']+)',\s*kicker: '([^']+)'/g)]
  .map(([, slug, title, kicker]) => ({ slug, title, kicker, file: `src/pages/research/${slug}.astro` }));
const charts = readFileSync('src/data/data-charts.ts', 'utf8');
for (const [, slug, title] of charts.matchAll(/path: '\/research\/data\/([^']+)\/'[\s\S]*?name: '([^']+)'/g))
  items.push({ slug: `data-${slug}`, title, kicker: 'Interactive data', file: `dist/research/data/${slug}/index.html` });
const only = process.argv[2] ?? '';
const logo = readFileSync('public/favicon.svg', 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();

const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const it of items.filter((x) => x.slug.includes(only))) {
  const src = readFileSync(it.file, 'utf8');
  const row = src.match(/<ul class="(?:stat-row|tiles)"[\s\S]*?<\/ul>/);
  const stats = row ? [...row[0].matchAll(/<b>([\s\S]*?)<\/b>\s*<span>([\s\S]*?)<\/span>/g)].slice(0, 3).map(([, b, s]) => [strip(b), strip(s)]) : [];
  const size = it.title.length > 80 ? 46 : it.title.length > 60 ? 52 : 58;
  const html = `<!doctype html><html><head><style>
  *{box-sizing:border-box;margin:0} body{width:1200px;height:630px;background:#0c1b2a;color:#fff;font-family:"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;padding:56px 64px;display:flex;flex-direction:column;position:relative;overflow:hidden}
  .top{display:flex;align-items:center;gap:16px;font-size:30px;font-weight:700;line-height:1} .top svg{width:52px;height:52px} .top b{color:#5fb3a8;font-weight:700} .k{margin-left:auto;font-size:20px;font-weight:600;color:#c9d6e3;letter-spacing:.08em;text-transform:uppercase}
  h1{font-size:${size}px;line-height:1.12;font-weight:800;margin-top:40px;letter-spacing:-.01em;max-width:1060px}
  .stats{display:flex;gap:18px;margin-top:auto} .s{flex:1;background:#13283d;border-top:5px solid #5fb3a8;border-radius:0 0 12px 12px;padding:16px 20px}
  .s:nth-child(2){border-color:#8fa9c4} .s:nth-child(3){border-color:#d08a5c} .s b{display:block;font-size:40px;font-weight:800} .s span{display:block;font-size:19px;color:#c9d6e3;margin-top:4px;line-height:1.25}
  .bar{position:absolute;left:0;bottom:0;height:8px;width:100%;background:linear-gradient(90deg,#5fb3a8 0 50%,#d08a5c 50% 100%)}
  </style></head><body>
  <div class="top">${logo}<span>Healthcare<b>EDI</b>Hub</span><span class="k">${esc(it.kicker)}</span></div>
  <h1>${esc(it.title)}</h1>
  <div class="stats">${stats.map(([b, s]) => `<div class="s"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>
  <div class="bar"></div></body></html>`;
  await page.setContent(html);
  const over = await page.evaluate(() => document.body.scrollHeight > 630);
  writeFileSync(`public/og/research/${it.slug}.png`, await page.screenshot({ type: 'png' }));
  console.log(it.slug, stats.length, 'stats', over ? 'OVERFLOW' : 'ok');
}
await browser.close();
