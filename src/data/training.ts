// Content for /corporate-training/: formats, topics, sample agendas and common questions. The inquiry form's topic boxes come from here too.
// No prices, client names, testimonials or results on this page (Mohan, 2026-12-24).
export const formats = [
  { name: 'Briefing', length: '90 minutes', best: 'New hires, managers, or one topic the whole team needs to hear the same way.' },
  { name: 'Half-day workshop', length: 'About 4 hours', best: 'One transaction in depth, with hands-on practice.' },
  { name: 'Full-day workshop', length: 'About 7 hours, with breaks', best: 'The whole path from enrollment to payment. Held remotely, it can be split over two days.' },
  { name: 'Weekly series', length: '60 minutes a week, usually 6 weeks', best: 'Teams that can\'t leave the queue for a day, and new topics that need time to sink in.' },
];

export interface Topic { name: string; codes?: string; text: string }
export const topicGroups: { name: string; topics: Topic[] }[] = [
  { name: 'Before the visit', topics: [
    { name: 'Enrollment', codes: '834', text: 'New members, changes and end dates, and why an accepted file can still leave a member unloaded.' },
    { name: 'Eligibility', codes: '270/271', text: 'What the answer means, what it doesn\'t promise, and how to handle "not found".' },
    { name: 'Prior authorization', codes: '278', text: 'Requests, decisions and pends, and why an approved service can still be denied.' },
  ] },
  { name: 'The claim', topics: [
    { name: 'Claims and acknowledgments', codes: '837, TA1, 999, 277CA', text: 'Reading a claim file, and what each reply does and doesn\'t prove.' },
    { name: 'Claim status', codes: '276/277', text: 'Asking where a claim stands, and reading the answer without a phone call.' },
    { name: 'Coordination of benefits', text: 'Who pays first, what the second payer needs, and where these claims get stuck.' },
  ] },
  { name: 'Payment, reporting and new rules', topics: [
    { name: 'Remittance and denials', codes: '835', text: 'Payments, adjustment codes and take-backs, and matching the file to the deposit.' },
    { name: 'Encounters', text: 'How Medicare Advantage and Medicaid plans report care to CMS and the states, and what happens to rejected records.' },
    { name: 'Attachments and electronic prior authorization', text: 'What the new federal rules ask for, who they cover, and the dates to plan around.' },
  ] },
  { name: 'The whole picture', topics: [
    { name: 'One claim, from enrollment to payment', text: 'The same fictional member followed through every file, so each team sees where it fits.' },
    { name: 'New-hire introduction', text: 'How health plans work and what the files do, for people with no EDI background.' },
    { name: 'EDI testing for QA and UAT teams', text: 'Test scenarios, made-up data with planted defects, and tracing a failure to its cause.' },
  ] },
];

export const roles: [string, string][] = [
  ['Claims, enrollment and member services', 'Read what a file or reply is telling them, and know which team acts next.'],
  ['Nurses and utilization management', 'Follow an authorization from the request to the claim, and see why the two may not match.'],
  ['Provider billing and revenue cycle', 'Tell a rejection from a denial, and fix the right thing the first time.'],
  ['EDI analysts and business analysts', 'Trace a problem across files, and write requirements that hold up.'],
  ['QA and UAT testers', 'Build scenarios that go past "file accepted" to "processed correctly".'],
  ['IT, support and vendor teams', 'Understand the business reason behind the data they move.'],
];

export const agendas: { title: string; format: string; head: [string, string]; rows: [string, string][] }[] = [
  { title: 'New-hire introduction', format: '90-minute briefing', head: ['Time', 'What we cover'], rows: [
    ['0:00', 'Who does what: member, employer, provider, clearinghouse and health plan'],
    ['0:15', 'Follow one claim from enrollment to payment'],
    ['0:45', 'Words that get mixed up: rejected or denied, active or paid, EOB or 835'],
    ['1:05', 'Where your team fits, and who acts before and after it'],
    ['1:20', 'Questions'],
  ] },
  { title: 'Claims and acknowledgments', format: 'Half-day workshop', head: ['Time', 'What we cover'], rows: [
    ['0:00', 'The path of a claim file, from provider to payer'],
    ['0:30', 'Read a professional claim (837P) piece by piece'],
    ['1:15', 'TA1, 999 and 277CA: what each reply proves'],
    ['1:45', 'Break'],
    ['2:00', 'Practice: find and fix the errors in a made-up claim file'],
    ['2:45', 'Rejected or denied: who fixes it, and how'],
    ['3:15', 'Work through situations your team sees, described without real data'],
    ['3:45', 'Recap and questions'],
  ] },
  { title: 'One claim, from enrollment to payment', format: 'Full-day workshop', head: ['Part', 'What we cover'], rows: [
    ['Morning 1', 'How the plan learns about a member: enrollment (834) and eligibility (270/271)'],
    ['Morning 2', 'Getting approval: prior authorization (278)'],
    ['Midday', 'Sending the claim (837) and reading the replies'],
    ['Afternoon 1', 'Inside the plan: checks, pricing, and the decision to pay, deny or hold'],
    ['Afternoon 2', 'Payment and denials (835), then a group exercise: trace one failure back to its cause'],
  ] },
  { title: 'Core transactions, one a week', format: 'Six-week series', head: ['Week', 'What we cover'], rows: [
    ['Week 1', 'The big picture, and enrollment (834)'],
    ['Week 2', 'Eligibility (270/271) and prior authorization (278)'],
    ['Week 3', 'Claims (837) and acknowledgments'],
    ['Week 4', 'How a plan decides a claim, and coordination of benefits'],
    ['Week 5', 'Remittance and denials (835), and claim status (276/277)'],
    ['Week 6', 'Practice: trace one problem from start to finish'],
  ] },
];

export const steps: [string, string][] = [
  ['Tell us what you need', 'Send the short form below. A rough idea is enough.'],
  ['Get a quote', 'We reply by email within 2 business days, with a quote or the few questions we need answered first.'],
  ['Agree on the plan', 'We settle the agenda, the examples and the date with you.'],
  ['Hold the session', 'Live, remote or at your office, with practice and time for questions.'],
];
