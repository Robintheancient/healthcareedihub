import type { APIRoute } from 'astro';
import { SITE } from '../config';
import companions from '../data/companions.json';

// Every static .astro page except 404 and the noindex pages (email thank-yous, sign-in, account) becomes a sitemap entry automatically;
// dynamic routes ([param].astro) are added from their data source.
const files = Object.keys(import.meta.glob('./**/*.astro'));
const pages = files
  .filter((f) => !f.endsWith('404.astro') && !f.includes('[') && !/\/(subscribed|confirmed|sign-in|account)\.astro$/.test(f))
  .map((f) => f.replace(/^\./, '').replace(/\.astro$/, '').replace(/\/index$/, '/').replace(/([^/])$/, '$1/'))
  .concat(companions.map((c) => `/b/1/${c.ch}/`))
  .sort();

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const urls = pages
    .map((p) => `  <url><loc>${new URL(base + p, site).href}</loc><lastmod>${SITE.lastReviewed}</lastmod></url>`)
    .join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};
