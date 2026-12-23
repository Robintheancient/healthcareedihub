import type { APIRoute } from 'astro';
import { SITE } from '../config';

// Crawlers that collect pages for AI training or bulk datasets. Names checked against each company's own
// documentation in December 2026, except Bytespider (ByteDance publishes no clear page in English).
// robots.txt is a request: honest bots follow it, others can ignore it.
// Left out on purpose, so they stay allowed: search engines, AI search that links back (OAI-SearchBot,
// Claude-SearchBot, PerplexityBot, Applebot, Meta-WebIndexer, Amzn-SearchBot), bots that open one page because a
// person asked, and link previews (LinkedInBot, facebookexternalhit, Slackbot).
const BLOCKED = [
  '__usage_ai-training', // shared "no AI training" signal (IETF draft). Bing applies it from February 1, 2027; Google and OpenAI plan to
  'GPTBot',              // OpenAI
  'ClaudeBot',           // Anthropic
  'Applebot-Extended',   // Apple: training only. Applebot (Siri and Spotlight search) is separate
  'Meta-ExternalAgent',  // Meta
  'Amazonbot',           // Amazon
  'MistralAI-Training',  // Mistral
  'Bytespider',          // ByteDance (TikTok)
  'CCBot',               // Common Crawl: open web archive
  'Diffbot',             // Diffbot: web-wide database
  'Webzio',              // Webz.io: web data feeds
  'Webzio-extended',     // Webz.io: web data feeds for AI
];

// Google has one switch for Gemini training and for Gemini answers. Mohan wants AI answers to be able to recommend
// the site (2026-12-22), so it stays open. It needs its own group: without one, Google plans to read the shared
// __usage_ai-training signal as a Google-Extended block.
const ALLOWED = ['Google-Extended'];

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const sitemap = new URL(`${base}/sitemap.xml`, site).href;
  const terms = new URL(`${base}/terms/`, site).href;
  // While noindex is on, pages carry a robots noindex meta tag. Crawling stays
  // allowed so search engines can see that tag (a Disallow would hide it).
  const body = [
    `# Search engines, AI search and assistants that answer questions, and link previews are welcome.`,
    `# Collecting this site for AI training or bulk datasets is not allowed: ${terms}#automated-access`,
    '',
    'User-agent: *',
    'Allow: /',
    '',
    ...BLOCKED.map((name) => `User-agent: ${name}`),
    'Disallow: /',
    '',
    ...ALLOWED.map((name) => `User-agent: ${name}`),
    'Allow: /',
    ...(SITE.noindex ? [] : ['', `Sitemap: ${sitemap}`]),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain' } });
};
