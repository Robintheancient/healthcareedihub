// Free videos from the HealthcareEDIHub YouTube channel. Newest first.
// id = the 11-character YouTube video ID (from the share link youtu.be/<id>).
import { SITE } from '../config';
export interface Video { id: string; slug: string; title: string; description: string; uploadDate: string; duration: string; durationLabel: string; chapter?: string; chapters?: [string, string][] }
export const videos: Video[] = [
  {
    id: 'qENAoBLZCac',
    slug: 'edi-999-vs-277ca',
    title: 'EDI 999 vs. 277CA: Why Accepted Files Can Contain Rejected Claims',
    description: 'A 999 says accepted, yet 150 claims are rejected. Follow 1,000 claims through two transaction sets to see exactly what the 999 and 277CA confirm, read a sample AK9 summary, reconcile claim references, and compare a claim acknowledgment with a later 276/277 status exchange.',
    uploadDate: '2026-12-22',
    duration: 'PT6M4S',
    durationLabel: '6:04',
    chapter: '05',
    chapters: [
      ['0:00', 'How many claims got through?'], ['0:30', 'Three layers in one delivery'], ['1:02', 'Our test batch'],
      ['1:31', 'First check the envelope'], ['2:05', 'Read a 999 summary'], ['2:32', 'What can we say so far?'],
      ['2:59', 'Open the 277CA'], ['3:30', 'Reconcile North and South'], ['4:01', 'Count each claim once'],
      ['4:31', "What if the counts don\u2019t match?"], ['4:59', 'Repair only the affected claims'], ['5:29', 'Two kinds of 277'],
    ],
  },
  {
    id: '6XRiUMDnjwc',
    slug: 'claims-837-adjudication',
    title: 'How Health Insurance Claims (837) Adjudication Works',
    description: "A clinic bills $1,000. The insurer pays $320. Where did the other $680 go? Follow a fictional imaging claim through a health plan: eligibility on the service date, an authorization mismatch, contract pricing, deductible and coinsurance, and why the same scan can pay differently.",
    uploadDate: '2026-12-22',
    duration: 'PT7M42S',
    durationLabel: '7:42',
    chapter: '12',
    chapters: [
      ['0:00', 'Where did the other $680 go?'], ['0:23', 'Inside the insurance company'], ['0:55', 'What arrives on the claim?'],
      ['1:22', 'Which coverage applies?'], ['1:51', 'Two different coverage questions'], ['2:22', 'What if the approval looks wrong?'],
      ['2:49', 'Pay, pause or deny?'], ['3:17', 'Is this a duplicate?'], ['3:48', 'Can both lines be paid?'],
      ['4:18', 'Start with the network price'], ['4:47', 'Read the deductible history'], ['5:15', 'Which amount gets split?'],
      ['5:41', 'How much is the coinsurance?'], ['6:11', 'Account for every dollar'], ['6:39', 'Same scan, different payment'],
      ['7:12', 'How to investigate a payment'],
    ],
  },
  {
    id: 'vVQeOHlio5Q',
    slug: 'medical-claims-837-step-by-step',
    title: 'Medical Claims (837) Processing Explained Step by Step',
    description: 'One visit, two claims: why a clinic visit and its lab work can bill separately, and how each 837 claim moves from the provider to the payer and back.',
    uploadDate: '2026-12-12',
    duration: 'PT8M19S',
    durationLabel: '8:19',
    chapter: '11',
  },
];
export const ytChannel = SITE.social.find((s) => s.name === 'YouTube')!.url;
export const embedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
export const watchUrl = (id: string) => (id ? `https://www.youtube.com/watch?v=${id}` : ytChannel);
export const secs = (t: string) => t.split(':').reduce((a, x) => a * 60 + Number(x), 0);
const durSecs = (iso: string) => { const m = iso.match(/PT(?:(\d+)M)?(?:(\d+)S)?/); return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : 0; };
export const chapterUrl = (id: string, t: string) => `https://www.youtube.com/watch?v=${id}&t=${secs(t)}s`;
const clips = (v: Video) => (v.chapters ?? []).map(([t, name], i, all) => ({
  '@type': 'Clip', name, startOffset: secs(t), endOffset: i + 1 < all.length ? secs(all[i + 1][0]) : durSecs(v.duration), url: chapterUrl(v.id, t),
}));
export const videoLd = (v: Video, pageUrl: string) => (v.id ? {
  '@context': 'https://schema.org', '@type': 'VideoObject', name: v.title, description: v.description,
  uploadDate: v.uploadDate, duration: v.duration, thumbnailUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
  embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`, contentUrl: watchUrl(v.id), url: pageUrl,
  publisher: { '@type': 'Organization', name: 'HealthcareEDIHub' },
  ...(v.chapters?.length ? { hasPart: clips(v) } : {}),
} : null);
