// Builds the blank worksheet offered on /b/1/practice/ from scripts/trace-worksheet.html (one-page PDF).
// Run by hand after editing the HTML (needs Playwright): node scripts/make-trace-worksheet.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
await page.goto(new URL('./trace-worksheet.html', import.meta.url).href);
await page.pdf({ path: fileURLToPath(new URL('../public/samples/claim-trace-worksheet.pdf', import.meta.url)), format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true });
await browser.close();
