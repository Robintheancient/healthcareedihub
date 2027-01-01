// Post-build gate: fail CI if the built site breaks a content or SEO rule.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'dist';
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.html')) files.push(p);
  }
})(root);

const banned = [
  /\[VERIFY/i, /\[CASE FILE/i, /Draft notes/i, /remove before publication/i,
];
const errors = [];
const seenTitles = new Map();
for (const f of files) {
  const html = readFileSync(f, 'utf8');
  for (const re of banned) if (re.test(html)) errors.push(`${f}: contains ${re}`);
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${f}: expected exactly one <h1>, found ${h1}`);
  if (!/<title>[^<]+<\/title>/.test(html)) errors.push(`${f}: missing <title>`);
  if (!/<meta name="description" content="[^"]{50,}"/.test(html)) errors.push(`${f}: missing or short meta description`);
  // SEO lengths: titles <= 60 and descriptions <= 160 characters (entities decoded), and no duplicate titles.
  const dec = (x) => x.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const tt = dec((html.match(/<title>([^<]*)<\/title>/) || [, ''])[1]);
  const dd = dec((html.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1]);
  if ([...tt].length > 60) errors.push(`${f}: title over 60 characters (${[...tt].length}): ${tt}`);
  if ([...dd].length > 160) errors.push(`${f}: meta description over 160 characters (${[...dd].length})`);
  if (seenTitles.has(tt)) errors.push(`${f}: duplicate title (also ${seenTitles.get(tt)}): ${tt}`); else seenTitles.set(tt, f);
  if (!f.endsWith('404.html') && !/<link rel="canonical"/.test(html)) errors.push(`${f}: missing canonical`);
  // Third-party scripts are banned; Google Analytics loads only through first-party /js/ga.js.
  if (/<script(?![^>]*type="application\/ld\+json")[^>]*src="https?:/i.test(html)) errors.push(`${f}: third-party script`);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) errors.push(`${f}: <img> without alt`);
}
// Internal links: every href/src under the base path must resolve to a built
// file, and every #fragment must match an id on the target page.
const base = (process.env.BASE_PATH ?? '/').replace(/\/$/, '');
const ids = new Map();
const idsOf = (file) => {
  if (!ids.has(file)) {
    const html = readFileSync(file, 'utf8');
    ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return ids.get(file);
};
let linkCount = 0;
for (const f of files) {
  const html = readFileSync(f, 'utf8');
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(raw)) continue;
    linkCount++;
    const [pathQ, frag] = raw.split('#');
    const pathPart = pathQ.split('?')[0];   // query strings (e.g. /search/?q=) don't change the target file
    let target = f;
    if (pathPart) {
      if (!pathPart.startsWith(base + '/')) { errors.push(`${f}: link outside base path: ${raw}`); continue; }
      const rel = pathPart.slice(base.length);
      target = rel.endsWith('/') ? join(root, rel, 'index.html') : join(root, rel);
      if (!existsSync(target)) { errors.push(`${f}: broken link ${raw}`); continue; }
    }
    if (frag && target.endsWith('.html') && !idsOf(target).has(frag)) errors.push(`${f}: missing anchor #${frag} in ${raw}`);
  }
}

// Labels for Google: every chart page carries one complete Dataset, every tool page one WebApplication. No made-up ratings.
const labels = (f) => [...readFileSync(f, 'utf8').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const setNames = new Set();
for (const slug of readdirSync(join(root, 'research/data'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
  const f = join(root, 'research/data', slug, 'index.html');
  const sets = labels(f).filter((x) => x['@type'] === 'Dataset');
  if (sets.length !== 1) { errors.push(`${f}: expected one Dataset label, found ${sets.length}`); continue; }
  const [d] = sets;
  if (!d.name || setNames.has(d.name)) errors.push(`${f}: Dataset name missing or used twice`);
  setNames.add(d.name);
  if (!(d.description?.length >= 50 && d.description.length <= 5000)) errors.push(`${f}: Dataset description must be 50 to 5000 characters`);
  if (!/^\d{4}(-\d\d){0,2}\/\d{4}(-\d\d){0,2}$/.test(d.temporalCoverage)) errors.push(`${f}: Dataset dates are not ISO 8601: ${d.temporalCoverage}`);
  if (!d.isBasedOn?.length || !d.variableMeasured?.length) errors.push(`${f}: Dataset needs its sources and measures`);
}
for (const tool of ['code-lookup', 'edi-file-checker', 'edi-file-compare', 'who-pays-what', '835-to-spreadsheet', 'test-file-maker', 'rejection-reader']) {
  const f = join(root, 'free', tool, 'index.html');
  const apps = labels(f).filter((x) => x['@type'] === 'WebApplication');
  if (apps.length !== 1 || !apps[0].description) errors.push(`${f}: expected one WebApplication label with a description`);
  else if (apps[0].aggregateRating || apps[0].review) errors.push(`${f}: no ratings or reviews unless real ones show on the page`);
}

// Code lookup tables: every listed file is there, and no CPT (all digits) or CDT (D + 4 digits) code slipped in.
const releases = JSON.parse(readFileSync('src/data/code-releases.json', 'utf8'));
for (const [set, list] of Object.entries(releases)) for (const r of list) {
  let rows = 0;
  for (const part of r.parts) {
    const p = join(root, 'data/codes', set, r.id, `${part}.txt`);
    if (!existsSync(p)) { errors.push(`${p}: missing code table`); continue; }
    for (const line of readFileSync(p, 'utf8').trim().split('\n')) {
      rows++;
      const [code, kind, text] = line.split('\t');
      const ok = set === 'icd10cm' ? /^[A-Z](?:[0-9][0-9A-Z]|[A-Z][0-9])[0-9A-Z]{0,4}$/ : set === 'taxonomy' ? /^[0-9]{3}[0-9A-Z]{6}X$/ : set === 'pos' ? /^[0-9]{2}$/ : set === 'icd10pcs' ? /^[0-9A-HJ-NP-Z]{3}([0-9A-HJ-NP-Z]{4})?$/ : kind === 'm' ? /^[A-Z][A-Z0-9]$/ : /^[A-CE-V][0-9]{4}$/;
      if (!ok.test(code) || !text) errors.push(`${p}: unexpected line ${line.slice(0, 60)}`);
    }
  }
  if (rows !== r.codes + (r.modifiers ?? 0)) errors.push(`${set} ${r.id}: ${rows} rows, expected ${r.codes + (r.modifiers ?? 0)}`);
}

// The taxonomy may only be shown with its copyright notice.
// Which diagnoses may come first: rebuilt each October with scripts/build_sequencing.py.
const seq = JSON.parse(readFileSync(join(root, 'data/codes/icd10cm/sequencing.json'), 'utf8'));
const inSeq = (group, code) => seq[group].some((p) => code.startsWith(p));
for (const [group, code, want] of [['second', 'Z1612', true], ['second', 'Z370', true], ['second', 'Z3A20', true], ['second', 'F0280', true], ['first', 'Z3800', true], ['first', 'Z006', false], ['usually', 'Z794', true], ['second', 'J45909', false], ['inpatient', 'J45909', false]]) {
  if (inSeq(group, code) !== want) errors.push(`code lookup: ${code} should ${want ? '' : 'not '}be in the "${group}" list of sequencing.json`);
}
for (const r of releases.icd10cm) if (!r.label.startsWith(seq.edition)) errors.push(`code lookup: ICD-10-CM ${r.label} is loaded but sequencing.json is for ${seq.edition}. Update scripts/build_sequencing.py from the new guidelines and claim editor lists`);
if (releases.taxonomy && !/American Medical Association/.test(readFileSync(join(root, 'free/code-lookup/index.html'), 'utf8'))) errors.push('code lookup: taxonomy copyright notice is missing');

// EDI file checker, EDI file compare, Who pays what?, 835 to spreadsheet and Test file maker: pasted files and typed amounts must stay in the browser. No analytics, no connections, no storage, no logging.
for (const [page, own] of [['edi-file-checker', ['edi-check-core.js', 'edi-checker.js']], ['edi-file-compare', ['edi-check-core.js', 'edi-compare-core.js', 'edi-compare.js']], ['who-pays-what', ['who-pays-core.js', 'who-pays-what.js']], ['835-to-spreadsheet', ['edi-check-core.js', 'edi-835-core.js', 'edi-835.js']], ['test-file-maker', ['edi-check-core.js', 'edi-835-core.js', 'test-files-core.js', 'test-files.js']], ['rejection-reader', ['edi-check-core.js', 'edi-ack-core.js', 'edi-ack.js']]]) {
  const f = join(root, 'free', page, 'index.html');
  const html = readFileSync(f, 'utf8');
  const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [, ''])[1].replace(/&#39;|&#x27;/g, "'");
  for (const rule of ["default-src 'none'", "script-src 'self'", "connect-src 'none'", "form-action 'none'"]) if (!csp.split('; ').includes(rule)) errors.push(`${f}: security policy must have ${rule}`);
  const scripts = [...html.matchAll(/<script\b(?![^>]*application\/ld\+json)([^>]*)>/g)].map((m) => (m[1].match(/src="[^"]*\/js\/([^"]+)"/) || [, 'inline'])[1]);
  for (const s of scripts) if (!own.includes(s)) errors.push(`${f}: script not allowed here: ${s}`);
  for (const s of own) {
    const code = readFileSync(join(root, 'js', s), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const hit = code.match(/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|RTCPeerConnection|localStorage|sessionStorage|indexedDB|caches|cookie|serviceWorker|location|history|console|gtag|dataLayer|Image|innerHTML|import|open)\s*[.(=]|document\.title|window\.name/);
    if (hit) errors.push(`js/${s}: "${hit[0]}" is not allowed, pasted files must stay in the browser`);
  }
}

// The date on the Terms page and the version saved on each member's record must be the same.
const termsUpdated = readFileSync('src/config.ts', 'utf8').match(/^\s*termsUpdated: '([\d-]+)'/m)?.[1];
const termsVersion = readFileSync('accounts/src/terms.mjs', 'utf8').match(/^export const TERMS_VERSION = '([\d-]+)'/m)?.[1];
if (!termsUpdated || termsUpdated !== termsVersion) errors.push(`terms dates differ: termsUpdated ${termsUpdated} in src/config.ts, TERMS_VERSION ${termsVersion} in accounts/src/terms.mjs`);

// robots.txt: AI training crawlers are asked to stay out; search engines, AI search and link previews must stay welcome.
{
  const groups = [];
  let g = null;
  const robots = readFileSync(join(root, 'robots.txt'), 'utf8');
  for (const line of robots.split('\n')) {
    const [, key, value] = line.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) || [];
    if (!key) continue;
    if (/^user-agent$/i.test(key)) { if (!g || g.rules.length) groups.push(g = { agents: [], rules: [] }); g.agents.push(value.toLowerCase()); }
    else if (/^(dis)?allow$/i.test(key)) g.rules.push(`${key.toLowerCase()}:${value}`);
  }
  const blocked = (bot) => (groups.find((x) => x.agents.includes(bot.toLowerCase())) ?? groups.find((x) => x.agents.includes('*')))?.rules.includes('disallow:/');
  for (const bot of ['Googlebot', 'Googlebot-Image', 'Bingbot', 'DuckDuckBot', 'Applebot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'ChatGPT-User', 'Claude-User', 'Perplexity-User', 'Meta-WebIndexer', 'Amzn-SearchBot', 'MistralAI-Index', 'LinkedInBot', 'facebookexternalhit', 'Slackbot']) if (blocked(bot)) errors.push(`robots.txt: ${bot} must not be blocked`);
  for (const bot of ['__usage_ai-training', 'GPTBot', 'ClaudeBot', 'CCBot']) if (!blocked(bot)) errors.push(`robots.txt: ${bot} should be blocked`);
  if (!/^Sitemap: https:\/\/\S+\/sitemap\.xml$/m.test(robots) && !/content="noindex, nofollow"/.test(readFileSync(join(root, 'index.html'), 'utf8'))) errors.push('robots.txt: sitemap line is missing');
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`check-dist: ${files.length} pages OK, ${linkCount} internal links resolved`);
