// The career guide pages under /career/. The printed Career Guide sends readers to /career/ for this material, so keep every page linked from there.
// Tables, fees and answers live in career-guide.json. When you recheck the fees or the pay figures, change `checked` too.
export const checked = { fees: 'December 31, 2026', pay: 'January 1, 2027', rules: 'January 1, 2027' };
export const guides = [
  { slug: 'start', name: 'Where to start', short: 'Start', text: 'Twelve starting points, what to learn first, and free places to learn it.' },
  { slug: 'certifications', name: 'Certifications and fees', short: 'Certifications', text: 'Fourteen options by career stage: who can take each one and what it costs.' },
  { slug: 'pay', name: 'Pay and job outlook', short: 'Pay', text: 'National medians for nine occupations, and which ones are growing.' },
  { slug: 'resume', name: 'Résumé words and layout', short: 'Résumé', text: 'Lines before and after, a one-page layout, job titles to search and keywords.' },
  { slug: 'interview', name: 'Ten interview answers', short: 'Interview', text: 'Common questions with answers to adapt, and what to ask them.' },
  { slug: 'growth', name: 'Your first 90 days and ten years', short: 'Growth', text: 'What to do in the new job, where it can lead, and how to switch tracks.' },
];
