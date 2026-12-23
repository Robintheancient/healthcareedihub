// One page per core transaction under /transactions/, in the order a claim's life follows.
// Written in our own words; no implementation-guide text. Everything listed here links to pages that already exist.
export interface Transaction {
  slug: string; num: string; name: string; official: string; version: string; stage: string;
  tag: string;            // browser title, 41 characters at most
  description: string;    // search description, 160 at most
  lede: string; sender: string; receiver: string; question: string; reply: string;
  proves: string; notProve: string;
  steps: string[]; mixups: [string, string][];
  check: { q: string; a: string }; // one question a reader can answer from this page
  chapter: number; terms: string[]; playbooks: string[]; videos: string[]; quiz: string[]; checker: string;
  sample?: Sample;
  numbers?: [string, string, string]; // a research page that fits: address, link text, why
}
// A short annotated excerpt. `x12` marks the part each note explains with |bars|. Facts come from the master Jane case file. Own words only.
export interface Sample { intro: string; lines: { kind: 'who' | 'what' | 'why' | 'when'; label: string; x12: string; note: string }[]; after: { title: string; text: string; href: string; link: string } }
export const transactions: Transaction[] = [
  {
    slug: '834', num: '834', name: 'Enrollment', official: 'Benefit Enrollment and Maintenance', version: '005010X220A1', stage: 'Before the visit',
    tag: 'EDI 834: Enrollment File Explained', description: 'The 834 enrollment file in plain English: who sends it, what comes back, common mix-ups, and the playbook, glossary terms and practice that go with it.',
    lede: 'The 834 tells a health plan who is covered, on which plan and from when. A mistake here can surface later as a failed eligibility check or a denied claim.',
    sender: 'A plan sponsor: an employer or its benefits vendor, a union, a state Medicaid agency or a Marketplace', receiver: 'The health plan or its administrator',
    question: 'Who is covered, on which plan, and from when?', reply: 'A 999 for the file. Members that don\'t load usually show up only in the plan\'s own exception report.',
    proves: 'What the sponsor told the plan about each member.', notProve: 'That the member was loaded. A 999 "accepted" only covers the file\'s format.',
    steps: ['The sponsor sends new members, changes and end dates.', 'The plan checks the format, then matches each person to a group, a plan and a subscriber.', 'Records that match are posted. The rest wait in an exception report until someone fixes them.'],
    mixups: [['834 or 820?', 'The 834 says who is covered. The 820 says which premiums were paid.'], ['Change file or full file?', 'In a change file, a missing member means no change. In a full file, it can mean the member has left.']],
    check: { q: 'A plan gets a full enrollment file, and a member who was in the last one is missing. Should the plan end the coverage?', a: 'Not yet. In a full file, a missing member can mean the person has left, but it can also be a mistake in the sponsor\'s file. Confirm with the sponsor first. In a change file, the same gap would mean no change at all.' },
    chapter: 6, terms: ['834', '820', 'plan-sponsor', 'exception-report', 'retro-termination', 'cobra'], playbooks: ['999-accepted-member-not-loaded', 'retro-termination-after-payment'], videos: [], quiz: ['q-834', 'q-820', 'q-retro-term'], checker: 'an 834',
    numbers: ['/research/data/health-insurance-coverage-by-state/', 'How Americans are insured', 'Compare states on employer plans, Medicaid and the uninsured rate.'],
  },
  {
    slug: '270-271', num: '270/271', name: 'Eligibility', official: 'Health Care Eligibility Benefit Inquiry and Response', version: '005010X279A1', stage: 'Before the visit',
    tag: 'EDI 270/271: Eligibility Explained', description: 'The 270/271 eligibility check in plain English: who asks, what the answer means, why active is not a promise to pay, and the playbook that goes with it.',
    lede: 'A provider sends a 270 to ask whether a patient is covered. The health plan answers with a 271, which reflects its records at that moment.',
    sender: 'The provider sends the 270', receiver: 'The health plan, which answers with the 271',
    question: 'Is this person covered on this date, and what will they owe?', reply: 'A 271 with coverage status and benefits, or a reason why the person could not be found.',
    proves: 'What the plan\'s records said when the question was asked.', notProve: 'That a claim will be paid. Coverage, approvals and totals can change before the claim arrives.',
    steps: ['The office sends the member ID, name, birth date and visit date.', 'The plan builds an answer from its member file, benefits and running totals.', 'The office reads status, copay, what is left of the deductible, and any approval needed.'],
    mixups: [['Active or paid?', 'Active means covered today. It says nothing about approvals, contracts or the claim itself.'], ['Subscriber or patient?', 'A child who shares a parent\'s ID is sent as a dependent under the parent.']],
    check: { q: 'The 271 says a patient is active on May 2. The visit is on May 20. Is the claim safe?', a: 'No. The 271 shows what the plan\'s records said on May 2, and coverage can change before the visit. Check again close to May 20. Even then, active does not mean paid: the service may still need an approval.' },
    chapter: 7, terms: ['270-271', 'deductible', 'copay', 'coinsurance', 'oop-max'], playbooks: ['active-271-claim-denied'], videos: [], quiz: ['q-270', 'q-271-active'], checker: 'a 270 or 271',
    numbers: ['/research/economics-of-healthcare-automation/', 'The coverage check still costing billions', 'Eligibility checks hold most of the savings still possible from automation.'],
  },
  {
    slug: '278', num: '278', name: 'Prior authorization', official: 'Health Care Services Review: Request for Review and Response', version: '005010X217', stage: 'Before the visit',
    tag: 'EDI 278: Prior Authorization Explained', description: 'The 278 prior authorization request in plain English: who sends it, what an approval covers, how FHIR fits in, and what to do when an approved claim denies.',
    lede: 'The 278 asks a health plan to approve a service before it happens, and carries the plan\'s decision back.',
    sender: 'The provider who orders or performs the service', receiver: 'The health plan or the company that reviews requests for it',
    question: 'Will the plan approve this service, for this patient, by this provider, on these dates?', reply: 'A 278 response: approved, partly approved, denied or pended for more information, with an approval number when approved.',
    proves: 'What the plan approved: the service, patient, provider and dates.', notProve: 'That the claim will be paid. The claim has to match the approval, and coverage has to be active.',
    steps: ['The provider sends the request with the service, diagnosis, dates and who will do it.', 'The plan approves, denies or asks for clinical notes.', 'The approval number goes on the claim, and the claim is compared with the approval.'],
    mixups: [['Who is approved?', 'An approval often names the provider. If the service moves to another office, ask for it to be updated first.'], ['278 or FHIR?', 'The 278 is still the HIPAA standard. Many plans must also offer a FHIR prior authorization API from 2027.']],
    check: { q: 'A plan approves a scan at one imaging center. The patient has it at a different one. Does the approval still work?', a: 'Don\'t count on it. An approval often names the provider, so the claim may not match it and can be denied. Ask the plan to update the approval before the scan is done.' },
    chapter: 8, terms: ['278', 'prior-authorization', 'prior-auth-api', 'medical-necessity', '275'], playbooks: ['authorization-approved-claim-denied'], videos: [], quiz: ['q-278'], checker: 'a 278',
    numbers: ['/research/medicare-advantage-prior-authorization-paradox/', 'Denied, rarely appealed, usually overturned', 'What happened to prior authorization requests in Medicare Advantage in 2024.'],
  },
  {
    slug: '837', num: '837', name: 'Claim', official: 'Health Care Claim: Professional, Institutional and Dental', version: '005010X222A1 (837P), X223A2 (837I), X224A2 (837D)', stage: 'After the visit',
    tag: 'EDI 837: Electronic Claims Explained', description: 'The 837 claim in plain English: 837P, 837I and 837D, the replies that come back, rejection vs. denial, and the playbooks, video and practice that go with it.',
    lede: 'The 837 is the electronic claim. It has three versions: professional (837P), institutional (837I) and dental (837D).',
    sender: 'The provider, usually through a clearinghouse', receiver: 'The health plan',
    question: 'Who was treated, by whom, for what, why, where and when, and for how much?', reply: 'A 999 for the file, then a 277CA that accepts or rejects each claim. The decision comes later, on an 835.',
    proves: 'What the provider billed.', notProve: 'That the claim got in. Read the 277CA: a claim can be rejected inside a file that was accepted.',
    steps: ['The provider builds the claim and sends it in a batch.', 'The plan checks the file (999), then each claim (277CA).', 'Accepted claims get a payer claim number and go to adjudication.'],
    mixups: [['Rejected or denied?', 'A rejected claim never got in, so fix it and send a new one. A denied claim was reviewed, so correct it or appeal.'], ['New claim or replacement?', 'Once a claim is accepted, change it with a replacement or void that carries the payer\'s claim number.']],
    check: { q: 'The 999 accepts a file, but the 277CA rejects one claim in it. Do you appeal, send a replacement or send a new claim?', a: 'Send a new claim, after fixing the problem the 277CA names. The rejected claim never got in, so there is no decision to appeal and no payer claim number to replace. The other claims in the file are not affected.' },
    chapter: 11, terms: ['837', '837p', '837i', '837d', '999', '277ca', 'claim-frequency-code', 'timely-filing'], playbooks: ['277ca-rejected-member-not-found', 'active-271-claim-denied', 'authorization-approved-claim-denied'], videos: ['medical-claims-837-step-by-step', 'edi-999-vs-277ca', 'claims-837-adjudication'], quiz: ['q-837i', 'q-reject-deny', 'q-277ca'], checker: 'an 837',
    sample: {
      intro: 'Eight lines from a professional claim (837P): Jane Rivera\'s knee scan on March 3, 2027. A real file has more lines around these, such as addresses and the envelope. Each * starts a new field and each ~ ends a line.',
      lines: [
        { kind: 'who', label: 'Who is billing', x12: 'NM1*|85|*2*|CAPITOL IMAGING CENTER LLC|*****XX*|1234567836|~', note: '85 marks the billing provider. The number at the end is its National Provider Identifier (NPI).' },
        { kind: 'who', label: 'Whose coverage', x12: 'SBR*|P|*|18|*|55021|******CI~', note: 'P means this plan pays first. 18 means the patient is the subscriber. 55021 is the employer\'s group number.' },
        { kind: 'who', label: 'The member', x12: 'NM1*|IL|*1*|RIVERA*JANE|****MI*|900000123|~', note: 'IL marks the subscriber. The member ID has to match the plan\'s records. A first try left out one zero, and the claim was rejected.' },
        { kind: 'who', label: 'The health plan', x12: 'NM1*|PR|*2*|LONE PEAK HEALTH PLAN|*****PI*|LPHP1|~', note: 'PR marks the payer. LPHP1 is the ID the plan uses for electronic claims.' },
        { kind: 'what', label: 'The claim', x12: 'CLM*|CIC2703030081|*|1850|***|11:B:1|*Y*A*Y*Y~', note: 'The provider\'s own claim number, then the total charge of $1,850. In 11:B:1, 11 is the place of service (an office) and the last 1 means an original claim.' },
        { kind: 'why', label: 'The diagnosis', x12: 'HI*|ABK|:|M25562|~', note: 'ABK marks the main diagnosis: M25.562, left knee pain. The decimal point is left out in the file.' },
        { kind: 'what', label: 'The service', x12: 'SV1*HC:|73721|*|1850|*UN*|1|***|1|~', note: 'The procedure code for the scan, the $1,850 charge and one unit. The final 1 points back to the first diagnosis.' },
        { kind: 'when', label: 'The date', x12: 'DTP*|472|*D8*|20270303|~', note: '472 marks the date of service: March 3, 2027, written year, month, day.' },
      ],
      after: { title: 'What is missing?', text: 'The plan had approved this scan, but the approval number (REF*G1) was left off. The plan accepted the claim and later denied it, because the approval on file named a different provider.', href: '/playbooks/authorization-approved-claim-denied/', link: 'See how to trace that denial' },
    },
  },
  {
    slug: '276-277', num: '276/277', name: 'Claim status', official: 'Health Care Claim Status Request and Response', version: '005010X212', stage: 'After the visit',
    tag: 'EDI 276/277: Claim Status Explained', description: 'The 276/277 claim status check in plain English: when to ask, what pending and not found mean, how the 277 differs from the 277CA, and what to do next.',
    lede: 'A provider sends a 276 to ask where a claim stands. The health plan answers with a 277.',
    sender: 'The provider sends the 276', receiver: 'The health plan, which answers with the 277',
    question: 'Where is this claim right now?', reply: 'A 277 with a status such as pending, finalized, waiting for information or not found.',
    proves: 'Where the claim stood when the question was asked.', notProve: 'Why a claim was paid or denied in detail. The 835 has the full reason.',
    steps: ['Wait until the plan\'s normal processing time has passed.', 'Send the payer\'s claim number if you have it, plus exact dates and charge.', 'Act on the answer: wait, send what is missing, or look for the 835.'],
    mixups: [['277 or 277CA?', 'The 277CA arrives without asking, right after a claim is sent. The 277 answers a 276 at any later time.'], ['Not found?', 'The claim may never have got in, or the details you sent don\'t match. Check the 277CA first.']],
    check: { q: 'The 277 says a claim was not found. Do you send the claim again right away?', a: 'No. Look at the 277CA first. If the claim was rejected, fix it and send a new one. If it was accepted, ask again with the payer\'s claim number and the exact dates and charge. Sending a second copy of a claim that got in can create a duplicate.' },
    chapter: 15, terms: ['276-277', '277ca', 'pended-claim', 'icn', 'patient-control-number'], playbooks: ['277ca-rejected-member-not-found'], videos: ['edi-999-vs-277ca'], quiz: ['q-pended', 'q-277ca'], checker: 'a 276 or 277',
    numbers: ['/research/economics-of-healthcare-automation/', 'What claim status checks still cost', 'How much the industry could save by automating them, next to other tasks.'],
  },
  {
    slug: '835', num: '835', name: 'Payment', official: 'Health Care Claim Payment/Advice', version: '005010X221A1', stage: 'After the visit',
    tag: 'EDI 835: Remittance Advice Explained', description: 'The 835 remittance in plain English: what was paid and why, how it matches the bank deposit, group and reason codes, and the playbook that goes with it.',
    lede: 'The 835 tells a provider what the health plan paid on each claim, and why any amount was not paid. The money itself usually travels separately.',
    sender: 'The health plan', receiver: 'The provider, often through a clearinghouse',
    question: 'What was paid on each claim, and who owes the rest?', reply: 'Nothing comes back. The provider matches the 835 to the deposit and posts it.',
    proves: 'The plan\'s decision on each claim, in dollars and codes.', notProve: 'That the money arrived. Match the trace number to the bank deposit.',
    steps: ['The plan sends the 835 and usually pays by electronic transfer, both with the same trace number.', 'The provider matches the two and posts each claim.', 'Only the patient\'s share goes on the patient\'s bill. Contract write-offs do not.'],
    mixups: [['835 or EOB?', 'The 835 goes to the provider. The explanation of benefits goes to the member.'], ['Deposit too small?', 'Look for an adjustment that belongs to no claim in the file, such as an earlier overpayment being taken back.']],
    check: { q: 'The claims on an 835 add up to $1,000, but the deposit is $900. Where do you look for the other $100?', a: 'Look on the same 835 for an adjustment that belongs to none of its claims, such as an earlier overpayment being taken back. The claim payments minus those adjustments should equal the deposit.' },
    chapter: 16, terms: ['835', 'era', 'eob', 'eft', 'group-code', 'carc', 'rarc', 'provider-level-adjustment'], playbooks: ['835-received-deposit-unmatched', 'retro-termination-after-payment'], videos: ['claims-837-adjudication'], quiz: ['q-835', 'q-group-pr', 'q-carc-rarc', 'q-reassociation'], checker: 'an 835',
    numbers: ['/research/data/marketplace-claim-denials/', 'Claim denial rates by state and insurer', 'How often HealthCare.gov plans denied in-network claims, and the reasons given.'],
  },
];
