// Builds the sample worksheet shown on /library/ from scripts/sample-worksheet.html: the one-page PDF and its preview picture.
// Run by hand after editing the HTML (needs Playwright): node scripts/make-sample-worksheet.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = (f) => fileURLToPath(new URL(`../public/samples/${f}`, import.meta.url));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 0.6 });
await page.goto(new URL('./sample-worksheet.html', import.meta.url).href);
await page.pdf({ path: out('coverage-ended-after-payment.pdf'), format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true });
await page.screenshot({ path: out('coverage-ended-after-payment.png') });
await browser.close();
