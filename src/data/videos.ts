// Free videos from the HealthcareEDIHub YouTube channel. Newest first.
// id = the 11-character YouTube video ID (from the share link youtu.be/<id>).
export interface Video { id: string; slug: string; title: string; description: string; uploadDate: string; duration: string; durationLabel: string; chapter?: string }
export const videos: Video[] = [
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
export const ytChannel = 'https://www.youtube.com/@HealthcareEDIHub';
export const embedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
export const watchUrl = (id: string) => (id ? `https://www.youtube.com/watch?v=${id}` : ytChannel);
export const videoLd = (v: Video, pageUrl: string) => (v.id ? {
  '@context': 'https://schema.org', '@type': 'VideoObject', name: v.title, description: v.description,
  uploadDate: v.uploadDate, duration: v.duration, thumbnailUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
  embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`, contentUrl: watchUrl(v.id), url: pageUrl,
  publisher: { '@type': 'Organization', name: 'HealthcareEDIHub' },
} : null);
