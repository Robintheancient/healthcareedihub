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
if (releases.taxonomy && !/American Medical Association/.test(readFileSync(join(root, 'free/code-lookup/index.html'), 'utf8'))) errors.push('code lookup: taxonomy copyright notice is missing');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`check-dist: ${files.length} pages OK, ${linkCount} internal links resolved`);
