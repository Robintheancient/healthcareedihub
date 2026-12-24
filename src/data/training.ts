// Content for /corporate-training/: formats, topics, sample agendas and common questions. The inquiry form's topic boxes come from here too.
// No prices, client names, testimonials or results on this page (Mohan, 2026-12-24).
// The PDF brochure has its own shorter wording in scripts/training-brochure-text.mjs. After any change here, check it there too, then run: node scripts/make-training-brochure.mjs
export const intro = 'Help operations, QA and IT teams trace a claim, find where it went wrong and decide who acts next. Practice together in live sessions tailored to your work.';
export const audience = 'For health plans, providers, clearinghouses and vendors. Introductory sessions assume no prior EDI experience.';
export const formatNote = 'Every format is available as live virtual training. The full day includes breaks, and a virtual one can be split over two days. On-site workshops need more notice and are quoted separately, with travel included.';
export const topicNote = 'Start with the business process in plain English. Then open the file that carries it. We tailor the technical depth to the people in the room.';
// Mohan's own specialties, confirmed 2026-12-24. Three at most.
export const specialties = ['Claims, enrollment and payment workflows', 'Requirements analysis and QA/UAT testing', 'Medicare Advantage and Medicaid encounters'];
export const teamLine = 'He teaches with a team of experienced healthcare EDI professionals who do this work, not only teach it.';

export const formats: { name: string; length: string; best: string }[] = [
  { name: 'Briefing', length: '90 min', best: 'New hires or managers' },
  { name: 'Half day', length: '4 hours', best: 'One transaction in depth' },
  { name: 'Full day', length: '7 hours', best: 'The complete workflow' },
  { name: 'Weekly series', length: '6 × 1 hour', best: 'Teams with busy queues' },
];

export interface Topic { name: string; codes?: string; text: string }
export const topicGroups: { name: string; short: string; topics: Topic[] }[] = [
  { name: 'Before the visit', short: 'Enrollment · Eligibility · Prior authorization', topics: [
    { name: 'Enrollment', codes: '834', text: 'New members, changes and end dates, and why an accepted file can still leave a member unloaded.' },
    { name: 'Eligibility', codes: '270/271', text: 'What the answer means, what it doesn\'t promise, and how to handle "not found".' },
    { name: 'Prior authorization', codes: '278', text: 'Requests, decisions and pends, and why an approved service can still be denied.' },
  ] },
  { name: 'Claims and acknowledgments', short: 'Submission · Status · Coordination of benefits', topics: [
    { name: 'Claims and acknowledgments', codes: '837, TA1, 999, 277CA', text: 'Reading a claim file, and what each reply does and doesn\'t prove.' },
    { name: 'Claim status', codes: '276/277', text: 'Asking where a claim stands, and reading the answer without a phone call.' },
    { name: 'Coordination of benefits', text: 'Who pays first, what the second payer needs, and where these claims get stuck.' },
  ] },
  { name: 'Payment and reporting', short: 'Remittance · Encounters · New rules', topics: [
    { name: 'Remittance and denials', codes: '835', text: 'Payments, adjustment codes and take-backs, and matching the file to the deposit.' },
    { name: 'Encounters', text: 'How Medicare Advantage and Medicaid plans report care to CMS and the states, and what happens to rejected records.' },
    { name: 'Attachments and electronic prior authorization', text: 'What the new federal rules ask for, who they cover, and the dates to plan around.' },
  ] },
  { name: 'End-to-end training', short: 'One claim · New hires · QA and UAT', topics: [
    { name: 'One claim, from enrollment to payment', text: 'The same fictional member followed through every file, so each team sees where it fits.' },
    { name: 'New-hire introduction', text: 'How health plans work and what the files do, for people with no EDI background.' },
    { name: 'EDI testing for QA and UAT teams', text: 'Test scenarios, fictional data with planted defects, and tracing a failure to its cause.' },
  ] },
];

export const roles: [string, string][] = [
  ['Claims and member services', 'Read a reply and route the issue to the team that can resolve it.'],
  ['Nurses and utilization management', 'Trace an authorization and spot where it differs from the claim.'],
  ['Billing and revenue cycle', 'Distinguish a rejection from a denial and choose the right fix.'],
  ['EDI and business analysts', 'Trace an issue across files and turn findings into requirements.'],
  ['QA and UAT testers', 'Check that an accepted file actually updated the right record.'],
  ['IT, support and vendors', 'Explain how a data issue affects a member, provider or payment.'],
];

export const agendas: { title: string; format: string; rows: [string, string][] }[] = [
  { title: 'New-hire introduction', format: '90-minute briefing', rows: [
    ['0:00', 'Who does what: member, employer, provider, clearinghouse and health plan'],
    ['0:15', 'Follow one claim from enrollment to payment'],
    ['0:45', 'Words that get mixed up: rejected or denied, active or paid, EOB or 835'],
    ['1:05', 'Where your team fits, and who acts before and after it'],
    ['1:20', 'Questions'],
  ] },
  { title: 'Claims and acknowledgments', format: 'Half-day workshop', rows: [
    ['0:00', 'The path of a claim file, from provider to payer'],
    ['0:30', 'Read a professional claim (837P) piece by piece'],
    ['1:15', 'TA1, 999 and 277CA: what each reply proves'],
    ['1:45', 'Break'],
    ['2:00', 'Practice: find and fix the errors in a fictional claim file'],
    ['2:45', 'Rejected or denied: who fixes it, and how'],
    ['3:15', 'Work through situations your team sees, described without real data'],
    ['3:45', 'Recap and questions'],
  ] },
  { title: 'One claim, from enrollment to payment', format: 'Full-day workshop', rows: [
    ['AM 1', 'How the plan learns about a member: enrollment (834) and eligibility (270/271)'],
    ['AM 2', 'Getting approval: prior authorization (278)'],
    ['Midday', 'Sending the claim (837) and reading the replies'],
    ['PM 1', 'Inside the plan: checks, pricing, and the decision to pay, deny or hold'],
    ['PM 2', 'Payment and denials (835), then a group exercise: trace one failure back to its cause'],
  ] },
  { title: 'Core transactions, one a week', format: 'Six-week series', rows: [
    ['Wk 1', 'The big picture, and enrollment (834)'],
    ['Wk 2', 'Eligibility (270/271) and prior authorization (278)'],
    ['Wk 3', 'Claims (837) and acknowledgments'],
    ['Wk 4', 'How a plan decides a claim, and coordination of benefits'],
    ['Wk 5', 'Remittance and denials (835), and claim status (276/277)'],
    ['Wk 6', 'Practice: trace one problem from start to finish'],
  ] },
];

export const steps: [string, string][] = [
  ['Tell us about your team', 'Share your goals and any preferences.'],
  ['Hear back within 2 business days', 'We email a quote, or a few questions if we need them first.'],
  ['Agree on the plan', 'We settle the agenda, the examples and the date with you.'],
  ['Hold the session', 'Live, with practice and time for questions.'],
];

export const faqs: { q: string; a: string }[] = [
  { q: 'What does it cost?', a: 'We quote one price for the group, not per person. It depends on the format, the group size and how much we tailor. Virtual and on-site sessions are priced differently, and on-site quotes include travel.' },
  { q: 'How many people can join?', a: 'Up to 25 in a session, so everyone gets to practice. For a larger team, we can run more than one session.' },
  { q: 'How far ahead should we book?', a: 'Usually at least 2 weeks for a virtual session and 4 weeks for an on-site one.' },
  { q: 'What\'s included?', a: 'Everyone who attends gets PDF handouts to keep and a certificate of attendance. The sessions don\'t carry continuing education credit.' },
  { q: 'Can we record the session?', a: 'Not by default. If some of your team can\'t attend, tell us and we\'ll suggest another way to include them.' },
  { q: 'Can you use our own files or cases?', a: 'We build examples that match your situations, using realistic fictional data. Please don\'t send real member, patient or claim data, on this form or later.' },
  { q: 'Do you teach our claims system?', a: 'No. We teach the standards and the business process, which apply whichever system you use. Your team brings the knowledge of its own screens.' },
  { q: 'Do we need the X12 implementation guides?', a: 'Not for the training. We explain the files in our own words. If your team builds or tests these files, it should have its own licensed copy of the guides.' },
  { q: 'Is it right for people who aren\'t technical?', a: 'Yes. The introduction and the business side of every topic need no technical background. For a mixed group, we cover the process together first and leave file details for the second half.' },
];
