// The "Next step" block at the bottom of each page. The first rule whose address matches wins.
// Not shown on: home, Learn ("Where do I start?" does this job), the coming-soon pages ("Meanwhile, start free"), training (it has its own free samples),
// search, contact, legal, sign-in and email pages.
import companions from './companions.json';
import { transactions } from './transactions';

export interface Next { text: string; href: string; why: string }
const n = (text: string, href: string, why: string): Next => ({ text, href, why });
const quiz = n('Take the quiz', '/free/quiz/', 'See what stuck. Every answer is explained.');
const books = n('Troubleshooting playbooks', '/playbooks/', 'Start from the problem you can see.');
const exercise = n('Find and fix a claim file', '/free/edi-file-exercise/', 'Practice with the checker and the compare on one sample.');
const checker = n('EDI file checker', '/free/edi-file-checker/', 'Find wrong counts and totals in a test file.');
const tx = (slug: string): Next => { const t = transactions.find((x) => x.slug === slug)!; return n(`The ${t.num} explained`, `/transactions/${slug}/`, t.question); };

const rules: [string, Next[]][] = [
  ['/playbooks/999-accepted-member-not-loaded/', [n('277CA rejected: member not found', '/playbooks/277ca-rejected-member-not-found/', 'What the provider sees when a member never loaded.'), tx('834')]],
  ['/playbooks/277ca-rejected-member-not-found/', [n('Eligibility said active, but the claim denied', '/playbooks/active-271-claim-denied/', 'The next thing that can go wrong.'), tx('837')]],
  ['/playbooks/active-271-claim-denied/', [n('Authorization approved, but the claim denied', '/playbooks/authorization-approved-claim-denied/', 'When the approval is the problem.'), tx('270-271')]],
  ['/playbooks/authorization-approved-claim-denied/', [n('835 received, deposit doesn\'t match', '/playbooks/835-received-deposit-unmatched/', 'Follow the money after the decision.'), tx('278')]],
  ['/playbooks/retro-termination-after-payment/', [n('835 received, deposit doesn\'t match', '/playbooks/835-received-deposit-unmatched/', 'How a recovery shows up in a payment.'), tx('834')]],
  ['/playbooks/835-received-deposit-unmatched/', [n('Practice on the $84 deposit', '/b/1/practice/#trace-short-deposit', 'A short case with an answer key.'), tx('835')]],
  ['/playbooks/', [n('Transactions, one by one', '/transactions/', 'What each file asks, proves and leaves open.'), checker]],
  ...transactions.map((t, i): [string, Next[]] => [`/transactions/${t.slug}/`, [i + 1 < transactions.length ? tx(transactions[i + 1].slug) : n('Practice on three cases', '/b/1/practice/', 'Put the evidence in order and find what failed.'), quiz]]),
  ['/transactions/', [tx('834'), n('Read the free Prologue', '/book/prologue/', 'Follow one claim through all of them.')]],
  ['/glossary/', [quiz, n('Transactions, one by one', '/transactions/', 'See the terms at work, file by file.')]],
  ['/free/interview/', [n('Compare 24 jobs', '/career/', 'What you do all day and what ads ask for.'), n('Practice on three cases', '/b/1/practice/', 'Trace a problem from start to finish.')]],
  ['/career/start/', [n('Compare 24 jobs', '/career/', 'What you do all day and what ads ask for.'), n('Read the free Prologue', '/book/prologue/', 'Follow one claim and see who works on it.')]],
  ['/career/certifications/', [n('Write your résumé', '/career/resume/', 'Lines before and after, and words recruiters search for.'), n('Pay and job outlook', '/career/pay/', 'National medians for nine occupations.')]],
  ['/career/pay/', [n('Compare 24 jobs', '/career/', 'What you do all day and what ads ask for.'), n('Where it can lead', '/career/growth/', 'A ten-year map with three lines.')]],
  ['/career/resume/', [n('Practice ten interview answers', '/career/interview/', 'Answers to adapt in your own words.'), n('Make a practice file', '/free/test-file-maker/', 'Something real to talk about, with invented data.')]],
  ['/career/interview/', [n('Fifteen more, by role', '/free/interview/', 'Five questions for your role, with model answers.'), n('Practice on three cases', '/b/1/practice/', 'Trace a problem from start to finish.')]],
  ['/career/growth/', [n('Compare 24 jobs', '/career/', 'Pick the next one on your path.'), n('Troubleshooting playbooks', '/playbooks/', 'Start from the problem you can see.')]],
  ['/career/', [n('Practice interview questions', '/free/interview/', 'Five questions for your role, with model answers.'), n('Read the free Prologue', '/book/prologue/', 'Follow one claim and see who works on it.')]],
  ['/free/quiz/', [books, n('Transactions, one by one', '/transactions/', 'Brush up on the files you missed.')]],
  ['/free/videos/', [quiz, tx('837')]],
  ['/free/code-lookup/', [checker, tx('837')]],
  ['/free/edi-file-checker/', [n('EDI file compare', '/free/edi-file-compare/', 'See what changed between two test files.'), exercise]],
  ['/free/edi-file-compare/', [checker, exercise]],
  ['/free/who-pays-what/', [tx('835'), n('835 received, deposit doesn\'t match', '/playbooks/835-received-deposit-unmatched/', 'What to do when the payment and the file disagree.')]],
  ['/free/835-to-spreadsheet/', [tx('835'), n('835 received, deposit doesn\'t match', '/playbooks/835-received-deposit-unmatched/', 'What to do when the payment and the file disagree.')]],
  ['/free/rejection-reader/', [n('Trace a rejected claim', '/playbooks/277ca-rejected-member-not-found/', 'What to do when the 277CA says no.'), checker]],
  ['/free/test-file-maker/', [checker, n('Trace a rejected claim', '/playbooks/277ca-rejected-member-not-found/', 'What to do when the 277CA says no.')]],
  ['/free/classroom-kit/', [n('Open the exercise', '/free/edi-file-exercise/', 'Try the four steps yourself before class.'), n('Glossary', '/glossary/', 'Short definitions your students can look up.')]],
  ['/free/edi-file-exercise/', [n('Trace a rejected claim', '/playbooks/277ca-rejected-member-not-found/', 'What to do when the 277CA says no.'), quiz]],
  ['/tools/', [books, n('Transactions, one by one', '/transactions/', 'Know what the file should say before you check it.')]],
  ['/research/medicare-payment-integrity/', [n('Explore the chart', '/research/data/improper-medicare-payments/', 'Improper Medicare payments by year and cause.'), n('One Case, $650 Million', '/research/medicaid-fraud-control-units/', 'What is behind Medicaid fraud recoveries.')]],
  ['/research/us-healthcare-spending-2025/', [n('Who pays for healthcare', '/research/data/who-pays-for-healthcare/', 'Watch the bill move since 1960.'), n('The year before', '/research/us-healthcare-spending-2024/', 'Where the extra $397 billion went in 2024.')]],
  ['/research/us-healthcare-spending-2024/', [n('Explore the chart', '/research/data/where-healthcare-dollar-goes/', 'Where each healthcare dollar goes.'), n('Who pays for healthcare', '/research/data/who-pays-for-healthcare/', 'Watch the bill move since 1960.')]],
  ['/research/medicare-advantage-prior-authorization-paradox/', [n('Explore the chart', '/research/data/medicare-advantage-by-state/', 'Medicare Advantage enrollment in your state.'), tx('278')]],
  ['/research/medicaid-fraud-control-units/', [n('Explore the chart', '/research/data/medicaid-spending-by-state/', 'Medicaid spending in your state.'), n('Missing Paperwork, Billions at Stake', '/research/medicare-payment-integrity/', 'Where Medicare\'s improper payments come from.')]],
  ['/research/economics-of-healthcare-automation/', [tx('270-271'), n('Explore the charts', '/research/data/', 'Ten charts on U.S. healthcare.')]],
  ['/research/data/marketplace-claim-denials/', [n('Denied, Rarely Appealed, Usually Overturned on Appeal', '/research/medicare-advantage-prior-authorization-paradox/', 'What happens to denials in Medicare Advantage.'), books]],
  ['/research/data/', [n('Read the research articles', '/research/#articles', 'What the numbers mean for payers and providers.'), quiz]],
  ['/research/', [n('Explore the charts', '/research/data/', 'Ten charts on U.S. healthcare.'), n('Transactions, one by one', '/transactions/', 'The files behind the numbers.')]],
  ['/b/1/practice/', [quiz, checker]],
  ...companions.map((c, i): [string, Next[]] => {
    const next = companions[i + 1], t = transactions.find((x) => x.chapter === Number(c.ch));
    return [`/b/1/${c.ch}/`, [
      next ? n(`Chapter ${Number(next.ch)} companion`, `/b/1/${next.ch}/`, next.title) : n('Practice on three cases', '/b/1/practice/', 'Put the evidence in order and find what failed.'),
      t ? tx(t.slug) : quiz,
    ]];
  }),
  ['/b/', [n('Read the free Prologue', '/book/prologue/', 'Start with the story the questions follow.'), n('Practice on three cases', '/b/1/practice/', 'Trace a problem from start to finish.')]],
  ['/book/prologue/', [n('Investigate Jane\'s rejected claim', '/playbooks/277ca-rejected-member-not-found/', 'Trace where it stopped, and see the usual causes of "member not found".'), n('See what the book covers', '/book/', 'All 20 chapters at a glance.'), n('Transactions, one by one', '/transactions/', 'The six files behind the story.')]],
  ['/book/', [n('Read the free Prologue', '/book/prologue/', 'Follow one claim through seven hand-offs.'), n('Chapter companions', '/b/', 'Preview questions and answer keys.')]],
  ['/about/', [n('Where do I start?', '/free/#start', 'Pick the path that fits you.'), n('Research', '/research/', 'Articles and interactive charts.')]],
];
export const nextFor = (path: string): Next[] => rules.find(([p]) => path.startsWith(p))?.[1] ?? [];
