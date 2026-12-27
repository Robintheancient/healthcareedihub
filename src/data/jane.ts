// Single source for Jane's MRI claim facts used on the site.
// Source of truth: the master Jane case file (book project). Change a fact
// there first, then here. Everything is fictional and synthetic.

export type Outcome = 'ok' | 'bad' | 'neutral';

export interface ClaimEvent {
  id: string;
  date: string;          // short display date
  label: string;         // one line for the summary card
  key?: string;          // word in the label that carries the outcome color
  outcome: Outcome;
  happened: string;
  impact: string;
  evidence: string;
  next: string;
  chapters: string;
  link?: { href: string; text: string };
}

export const jane = {
  member: 'Jane Rivera',
  plan: 'Lone Peak Health Plan',
  provider: 'Capitol Imaging',
  biller: 'Dana',
  orderingProvider: 'Bluebonnet Orthopedics',
  billed: 1850.0,
  allowed: 612.4,
  deductible: 500.0,
  coinsurance: 22.48,
  paid: 89.92,
  memberOwes: 522.48,
  deposit: 64.92,
  recovery: 25.0,
  approval: 'LPA270417',
  wrongId: '9000_0123',
  rightId: '900000123',
};

export const events: ClaimEvent[] = [
  {
    id: 'mar-3', date: 'Mar 3', label: 'Knee MRI at Capitol Imaging, $1,850 billed', outcome: 'neutral',
    happened: 'Capitol Imaging scans Jane\'s knee and bills $1,850. Three weeks earlier, the approval for the scan was issued for Bluebonnet Orthopedics, not Capitol.',
    impact: 'Nothing is wrong yet, but the approval no longer matches who did the scan.',
    evidence: 'Capitol\'s own claim number, kept for every later step.',
    next: 'Dana, Capitol\'s biller, sends the claim.',
    chapters: 'Chapter 9 (what a claim carries), Chapter 8 (prior authorization)',
  },
  {
    id: 'mar-5', key: 'Rejected', date: 'Mar 5', label: 'Rejected at the front door: member not found', outcome: 'bad',
    happened: 'The claim carries Jane\'s member ID with one zero missing. Lone Peak cannot find the member and returns the claim before any review.',
    impact: 'A rejection: the claim never entered adjudication, so there is no payer claim number and nothing to appeal.',
    evidence: 'The claim acknowledgment (277CA) listing this claim as rejected, with the reason.',
    next: 'Dana fixes the ID and sends a new claim.',
    chapters: 'Chapters 5 and 11',
    link: { href: '/playbooks/277ca-rejected-member-not-found/', text: 'Playbook: 277CA rejected, member not found' },
  },
  {
    id: 'mar-9', key: 'accepted', date: 'Mar 9', label: 'ID fixed, resent, accepted', outcome: 'ok',
    happened: 'The new claim, with the correct ID, is accepted into adjudication and gets a payer claim number.',
    impact: 'The claim is now inside the payer. Acceptance is not payment.',
    evidence: 'The claim acknowledgment showing acceptance, and the payer claim number.',
    next: 'Lone Peak\'s claims system reviews the claim.',
    chapters: 'Chapters 5 and 11',
  },
  {
    id: 'mar-23', key: 'Denied', date: 'Mar 23', label: 'Denied: the approval named another provider', outcome: 'bad',
    happened: 'Lone Peak finds the approval for Jane\'s MRI, but it names Bluebonnet Orthopedics. At Lone Peak, an approval covers only the provider named on it.',
    impact: 'A denial: the payer reviewed the claim and decided not to pay. The remittance on March 26 shows $0 with a reason code.',
    evidence: 'Claim status, then the remittance (835) with the denial reason.',
    next: 'Dana gathers the approval, the order and the scheduling note.',
    chapters: 'Chapters 8, 12, 15 and 16',
    link: { href: '/playbooks/authorization-approved-claim-denied/', text: 'Playbook: authorization approved, claim denied' },
  },
  {
    id: 'apr-2', date: 'Apr 2', label: 'Appeal filed', outcome: 'neutral',
    happened: 'Capitol files a provider appeal with three documents: the approval letter, the surgeon\'s order and Capitol\'s scheduling note.',
    impact: 'The decision is being reviewed. The appeal deadline counts from the denial, not from when staff noticed it.',
    evidence: 'An appeal acknowledgment with an appeal number linked to the claim.',
    next: 'Lone Peak\'s appeals team decides.',
    chapters: 'Chapter 17',
  },
  {
    id: 'apr-16', key: 'Overturned', date: 'Apr 16', label: 'Overturned, reprocessed', outcome: 'ok',
    happened: 'The appeal is granted and the denial is overturned. The approval is updated to Capitol and the claim is reprocessed under a new claim number; the old one is reversed.',
    impact: 'Some payers adjust the original claim instead. Either way, the history is kept.',
    evidence: 'The appeal decision letter and the new claim number.',
    next: 'Lone Peak pays.',
    chapters: 'Chapters 12 and 17',
  },
  {
    id: 'apr-23', key: 'Paid', date: 'Apr 23', label: 'Paid $89.92; Jane owes $522.48', outcome: 'ok',
    happened: 'Lone Peak allows $612.40. Jane owes her $500 deductible plus 20% of the rest ($22.48); the plan pays $89.92. Capitol\'s deposit that day is $64.92, because the same payment also recovers $25 from another patient\'s claim.',
    impact: 'The claim is paid, but the deposit does not match the claim. The remittance explains the difference.',
    evidence: 'The 835 and the bank deposit, matched by the same trace number.',
    next: 'Dana matches the 835 to the deposit, then bills Jane.',
    chapters: 'Chapters 13 and 16',
    link: { href: '/playbooks/835-received-deposit-unmatched/', text: 'Playbook: 835 received, deposit doesn\'t match' },
  },
];
