// Finds glossary terms in plain text so a page can turn them into tap-to-open definitions.
// Each term is linked once per text. Basic words (payer, provider, segment...) are left alone on purpose.
import { glossary } from '../data/glossary';

const skip = new Set(['payer', 'provider', 'segment', 'loop', 'element', 'edi', 'x12', 'denial', 'rejection', 'adjudication', 'appeal']);
const phrases = new Map<string, string>();   // what the text says -> glossary slug
for (const t of glossary) {
  if (skip.has(t.slug)) continue;
  for (const name of t.term.split(' / ')) phrases.set(name.toLowerCase().replace(/ \(.*\)$/, ''), t.slug);
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = [...phrases.keys()].sort((a, b) => b.length - a.length).map(esc).join('|');
// Not inside X12 data such as REF*F8 or an ID such as 999000003.
const pattern = new RegExp(`(?<![\\w*#/.-])(?:${words})(?:s|es)?(?![\\w*/-]|\\.\\d)`, 'gi');

export interface Part { text: string; slug?: string }
export function splitTerms(text: string): Part[] {
  const parts: Part[] = [], seen = new Set<string>();
  let at = 0;
  for (const m of text.matchAll(pattern)) {
    const word = m[0].toLowerCase();
    const slug = phrases.get(word) ?? phrases.get(word.replace(/s$/, '')) ?? phrases.get(word.replace(/es$/, ''));
    const term = glossary.find((t) => t.slug === slug);
    if (!slug || !term || seen.has(slug)) continue;
    if (/^[A-Z0-9 ]+$/.test(term.term) && m[0].replace(/s$/, '') !== term.term) continue;   // acronyms must match in capitals
    seen.add(slug);
    if (m.index > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ text: m[0], slug });
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}
