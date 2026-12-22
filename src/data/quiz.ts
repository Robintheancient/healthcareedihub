// Free quiz on /free/quiz/. Each question: four choices (A-D), the index of the right one,
// a short explanation in our own words, and a link to learn more. Add questions here.
export interface QuizQuestion { id: string; q: string; choices: [string, string, string, string]; answer: 0 | 1 | 2 | 3; explain: string; learn: { href: string; text: string } }

export const quiz: QuizQuestion[] = [
  {
    id: 'q-834',
    q: 'An employer needs to add a new hire to its group health plan. Which X12 transaction carries that change to the health plan?',
    choices: ['837', '834', '270', '820'],
    answer: 1,
    explain: 'The 834 (Benefit Enrollment and Maintenance) adds, changes or ends members’ coverage. The 820 pays premiums, the 270 asks about eligibility and the 837 is a claim.',
    learn: { href: '/glossary/#834', text: 'Glossary: 834' },
  },
  {
    id: 'q-999',
    q: 'A trading partner gets back a 999 that says “accepted.” What does that tell them?',
    choices: [
      'Every claim in the file will be paid',
      'Every member in the file was loaded',
      'The transaction set passed format and implementation-guide checks',
      'The claims were adjudicated',
    ],
    answer: 2,
    explain: 'A 999 checks the file’s structure and implementation-guide rules. It does not mean any member was loaded or any claim accepted into adjudication.',
    learn: { href: '/playbooks/999-accepted-member-not-loaded/', text: 'Playbook: 999 accepted, member not loaded' },
  },
  {
    id: 'q-277ca',
    q: 'Which transaction tells a provider, claim by claim, whether each claim was accepted into adjudication or returned before review?',
    choices: ['TA1', '999', '277CA', '835'],
    answer: 2,
    explain: 'The 277CA (claim acknowledgment) reports on each claim. The TA1 covers the outer envelope and the 999 the transaction set; the 835 comes later, after adjudication.',
    learn: { href: '/glossary/#277ca', text: 'Glossary: 277CA' },
  },
  {
    id: 'q-reject-deny',
    q: 'What is the difference between a rejected claim and a denied claim?',
    choices: [
      'They mean the same thing',
      'A rejected claim was returned before adjudication; a denied claim was reviewed and not paid',
      'A denied claim was returned before adjudication; a rejected claim was reviewed and not paid',
      'A rejection comes only on paper; a denial comes only by EDI',
    ],
    answer: 1,
    explain: 'A rejection never entered adjudication, so it is corrected and sent again. A denial is a decision after review, so it is challenged through the plan’s reconsideration or appeal route.',
    learn: { href: '/book/prologue/', text: 'Free Prologue: Follow One Claim' },
  },
  {
    id: 'q-835',
    q: 'A provider’s billing office wants to know what the payer paid on each claim and why any amount was not paid. Which transaction answers that?',
    choices: ['835', '276', '278', '834'],
    answer: 0,
    explain: 'The 835 (health care claim payment/advice) is the electronic remittance. The 276 asks about claim status, the 278 handles prior authorization and the 834 is enrollment.',
    learn: { href: '/glossary/#835', text: 'Glossary: 835' },
  },
];
