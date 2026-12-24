// Builds the printable files on /free/classroom-kit/ from scripts/classroom-kit/*.html: two PDFs and their preview pictures.
// Run by hand after editing the HTML (needs Playwright): node scripts/make-classroom-kit.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = (f) => fileURLToPath(new URL(`../public/classroom-kit/${f}`, import.meta.url));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 0.6 });
for (const name of ['worksheet', 'instructor-guide']) {
  await page.goto(new URL(`./classroom-kit/${name}.html`, import.meta.url).href);
  const cut = await page.$$eval('.sheet', (all) => all.map((s) => s.scrollHeight - s.clientHeight).filter((n) => n > 0));
  if (cut.length) throw new Error(`${name}: too long for one sheet by ${cut} px`);
  await page.pdf({ path: out(`${name}.pdf`), format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true });
  await page.screenshot({ path: out(`${name}.png`) });
}
await browser.close();
