import type { APIRoute } from 'astro';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import companions from '../data/companions.json';
import { transactions } from '../data/transactions';

// Every static .astro page except 404 and the noindex pages (email thank-yous, sign-in, account) becomes a sitemap entry automatically;
// dynamic routes ([param].astro) are added from their data source.
// <lastmod> = date of the last commit that touched the page file or a src/data file it imports
// (layout/CSS-only changes don't count). Left out when git history is not available (shallow clone).
const files = Object.keys(import.meta.glob('./**/*.astro'));
const toPath = (f: string) => f.replace(/^\./, '').replace(/\.astro$/, '').replace(/\/index$/, '/').replace(/([^/])$/, '$1/');

const git = (args: string[]) => {
  try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
};
const hasHistory = git(['rev-parse', '--is-shallow-repository']) === 'false';
const dataImports = (src: string) => {
  let text = '';
  try { text = readFileSync(src, 'utf8'); } catch { return []; }
  return [...text.matchAll(/from\s+['"](?:\.\.\/)+data\/([\w-]+(?:\.json)?)['"]/g)].map((m) => `src/data/${m[1].endsWith('.json') ? m[1] : `${m[1]}.ts`}`);
};
const lastmod = (srcFiles: string[]) => (hasHistory ? git(['log', '-1', '--format=%cs', '--', ...srcFiles]) : '');
const withData = (src: string) => [src, ...dataImports(src)];

const entries: { path: string; mod: string }[] = files
  .filter((f) => !f.endsWith('404.astro') && !f.includes('[') && !/\/(subscribed|confirmed|sign-in|account)\.astro$/.test(f))
  .map((f) => ({ path: toPath(f), mod: lastmod(withData(`src/pages/${f.slice(2)}`)) }));
const chSrc = 'src/pages/b/1/[ch].astro';
const chMod = lastmod([chSrc, ...dataImports(chSrc), 'src/data/companion-overrides.json']);
entries.push(...companions.map((c) => ({ path: `/b/1/${c.ch}/`, mod: chMod })));
const txMod = lastmod(['src/pages/transactions/[tx].astro', 'src/data/transactions.ts']);
entries.push(...transactions.map((t) => ({ path: `/transactions/${t.slug}/`, mod: txMod })));
entries.sort((a, b) => a.path.localeCompare(b.path));

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const urls = entries
    .map((e) => `  <url><loc>${new URL(base + e.path, site).href}</loc>${e.mod ? `<lastmod>${e.mod}</lastmod>` : ''}</url>`)
    .join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};
