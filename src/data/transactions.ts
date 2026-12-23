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
  layout?: Layout;
  sample?: Sample;
  numbers?: [string, string, string]; // a research page that fits: address, link text, why
}
// A short annotated excerpt. `x12` marks the part each note explains with |bars|. Facts come from the master Jane case file. Own words only.
// The order of a file, loop by loop. `depth` nests a part inside the one above it. Values shown were checked against public companion guides.
export interface Layout {
  title: string; intro: string;
  parts: { kind: 'env' | 'who' | 'what' | 'why' | 'when'; depth: 0 | 1 | 2; id: string; name: string; segs: string; note: string }[];
  note: [string, string];
  modes: { title: string; intro: string; head: string[]; rows: string[][] };
  partners: { title: string; intro: string; items: { who: string; text: string; href: string; link: string }[] };
}
export interface Sample { title?: string; full?: { summary: string; x12: string[] }; intro: string; lines: { kind: 'who' | 'what' | 'why' | 'when'; label: string; x12: string; note: string }[]; after: { title: string; text: string; href: string; link: string } }
export const transactions: Transaction[] = [
  {
    slug: '834', num: '834', name: 'Enrollment', official: 'Benefit Enrollment and Maintenance', version: '005010X220A1', stage: 'Before the visit',
    tag: 'EDI 834 File Format and Layout Explained', description: 'See how an 834 enrollment file is laid out: loops and segments in order, a complete annotated example, and how a full file differs from a change file.',
    lede: 'The 834 tells a health plan who is covered, on which plan and from when. A mistake here can surface later as a failed eligibility check or a denied claim.',
    sender: 'A plan sponsor: an employer or its benefits vendor, a union, a state Medicaid agency or a Marketplace', receiver: 'The health plan or its administrator',
    question: 'Who is covered, on which plan, and from when?', reply: 'A 999 for the file. Members that don\'t load usually show up only in the plan\'s own exception report.',
    proves: 'What the sponsor told the plan about each member.', notProve: 'That the member was loaded. A 999 "accepted" only covers the file\'s format.',
    steps: ['The sponsor sends new members, changes and end dates.', 'The plan checks the format, then matches each person to a group, a plan and a subscriber.', 'Records that match are posted. The rest wait in an exception report until someone fixes them.'],
    mixups: [['834 or 820?', 'The 834 says who is covered. The 820 says which premiums were paid.'], ['Change file or full file?', 'In a change file, a missing member means no change. In a full file, it can mean the member has left.']],
    check: { q: 'A plan gets a full enrollment file, and a member who was in the last one is missing. Should the plan end the coverage?', a: 'Not yet. In a full file, a missing member can mean the person has left, but it can also be a mistake in the sponsor\'s file. Confirm with the sponsor first. In a change file, the same gap would mean no change at all.' },
    chapter: 6, terms: ['834', '820', 'plan-sponsor', 'exception-report', 'retro-termination', 'cobra'], playbooks: ['999-accepted-member-not-loaded', 'retro-termination-after-payment'], videos: [], quiz: ['q-834', 'q-820', 'q-retro-term'], checker: 'an 834',
    layout: {
      title: '834 file format: loops and segments in order',
      intro: 'An 834 file is a list of people. Each person\'s block holds who they are, and inside it sits one coverage block for each benefit they have. A loop is a group of lines that belong together, and a segment is one line. Learn loops 2000 and 2300 first.',
      parts: [
        { kind: 'env', depth: 0, id: 'Envelope', name: 'Who sent the file, and to whom', segs: 'ISA, GS', note: 'The outside wrapper. GS08 names the version, 005010X220A1.' },
        { kind: 'env', depth: 0, id: 'Header', name: 'What kind of file this is', segs: 'ST, BGN, REF, DTP', note: 'BGN08 says whether to apply changes or only compare. REF*38 can carry the group\'s master policy number.' },
        { kind: 'who', depth: 0, id: '1000A', name: 'The sponsor', segs: 'N1*P5', note: 'The employer, state agency or other sponsor.' },
        { kind: 'who', depth: 0, id: '1000B', name: 'The health plan', segs: 'N1*IN', note: 'Who receives the enrollments.' },
        { kind: 'who', depth: 0, id: '1000C', name: 'A broker or administrator', segs: 'N1', note: 'Only when one is involved.' },
        { kind: 'what', depth: 0, id: '2000', name: 'One person', segs: 'INS, REF, DTP', note: 'Repeats for every person. INS says subscriber or dependent, and add, change or end. REF*0F carries the subscriber ID, which ties a family together.' },
        { kind: 'who', depth: 1, id: '2100A', name: 'Name and address', segs: 'NM1, PER, N3, N4, DMG', note: 'DMG holds the birth date and gender. The plan uses these to match the person to its records.' },
        { kind: 'why', depth: 1, id: '2300', name: 'One benefit', segs: 'HD, DTP', note: 'Repeats for each benefit, such as medical and dental. HD names the plan. Each benefit has its own dates.' },
        { kind: 'when', depth: 2, id: '2310', name: 'Chosen doctor', segs: 'NM1', note: 'Only when the plan needs a primary care provider on file.' },
        { kind: 'when', depth: 2, id: '2320', name: 'Other insurance', segs: 'COB', note: 'Only when the person has other coverage. It helps decide which plan pays first.' },
        { kind: 'when', depth: 1, id: '2700', name: 'Extra reporting fields', segs: 'LS, LX, N1, REF, LE', note: 'Only when the sponsor and plan agree on extra data, such as Marketplace premium amounts.' },
        { kind: 'env', depth: 0, id: 'Trailer', name: 'Counts that close the file', segs: 'SE, GE, IEA', note: 'SE01 counts every line from ST to SE. A wrong count can get the file rejected.' },
      ],
      note: ['INS and HD each have their own action code.', 'INS03 acts on the person. HD01 acts on one benefit. When someone drops dental and keeps medical, INS03 is 001 (change) and HD01 on the dental line is 024 (end). A system that ends the person instead would wipe out the medical coverage too.'],
      modes: {
        title: 'Full file or change file?',
        intro: 'Check BGN08 before you load anything. The same missing name means different things.',
        head: ['BGN08', 'Kind of file', 'What the plan does', 'If a member is missing'],
        rows: [
          ['2', 'Change file', 'Applies each add, change or end date.', 'Nothing changes for that member.'],
          ['4', 'Full file to compare', 'Compares the list with its own records and reports the differences.', 'Ask the sponsor. It is a question, not an end date.'],
          ['RX', 'Full file to replace', 'Replaces its list with this one, if both sides agreed to work that way.', 'It can end the coverage, but only if the agreement says so.'],
        ],
      },
      partners: {
        title: 'Same layout, different rules',
        intro: 'The 834 layout is shared, but a sponsor or plan often has a companion guide with its own rules. Read the guide before you build or test a file.',
        items: [
          { who: 'Employer', text: 'Wisconsin\'s public employee plan sends BGN08 as 2 or 4, and uses two coverage levels in HD05: IND and FAM.', href: 'https://etf.wi.gov/sites/default/files/2024-07/Appendix%201%20-%20834%20Companion%20Guide.pdf', link: 'Wisconsin guide (PDF)' },
          { who: 'Medicaid', text: 'Virginia Medicaid puts its benefit package code in HD04, and the monthly payment to the health plan in an AMT line in loop 2300.', href: 'https://vamedicaid.dmas.virginia.gov/sites/default/files/2024-10/MES-EDI-834-Companion-Guide_SEP2024.pdf', link: 'Virginia guide (PDF)' },
          { who: 'Marketplace', text: 'HealthCare.gov files carry the premium and tax credit amounts in loop 2750, inside 2700.', href: 'https://ichraconnect.hioscar.com/CMS_X12_834_Companion_Guide_v7.2.pdf', link: 'CMS guide, version 7.2 (PDF copy)' },
        ],
      },
    },
    sample: {
      title: 'EDI 834 file format example',
      intro: 'Cedar Ridge Logistics adds Jane Rivera and her son Leo to its health plan for January 1, 2027. These are the lines that matter most. Each * starts a new field and each ~ ends a line.',
      lines: [
        { kind: 'why', label: 'The file', x12: 'BGN*|00|*|CR20261215A|*20261215*1030****|2|~', note: '00 means an original file. CR20261215A is the sender\'s reference number. The 2 at the end makes this a change file.' },
        { kind: 'who', label: 'The sponsor', x12: 'N1*|P5|*|CEDAR RIDGE LOGISTICS LLC|*FI*070000001~', note: 'P5 marks the plan sponsor. FI means the number is a federal tax ID.' },
        { kind: 'what', label: 'Person 1: Jane', x12: 'INS*|Y|*|18|*|021|*|28|*A***FT~', note: 'Y and 18 mean Jane is the subscriber herself. 021 adds her. 28 gives the reason: initial enrollment. A means active and FT means full-time.' },
        { kind: 'who', label: 'Her family\'s ID', x12: 'REF*|0F|*|900000123|~', note: '0F marks the subscriber ID. Leo\'s block repeats the same number, which is how the plan links him to Jane.' },
        { kind: 'when', label: 'Eligible from', x12: 'DTP*|356|*D8*|20270101|~', note: '356 marks the day the person becomes eligible. 357 would mark the last day.' },
        { kind: 'who', label: 'Her name', x12: 'NM1*|IL|*1*|RIVERA*JANE|****|34|*999000123~', note: '34 says the last number is a Social Security number. This one is made up: real ones never start with 999.' },
        { kind: 'what', label: 'Her benefit', x12: 'HD*|021|**|HLT|*|PPO GOLD|*|ECH|~', note: '021 adds this benefit. HLT means health. PPO GOLD is the plan, and ECH means employee and children.' },
        { kind: 'when', label: 'Benefit starts', x12: 'DTP*|348|*D8*|20270101|~', note: '348 marks the first day of this benefit. 349 would mark the last covered day.' },
        { kind: 'what', label: 'Person 2: Leo', x12: 'INS*|N|*|19|*|021|*28*A~', note: 'N means a dependent and 19 means a child. Leo gets his own name, benefit and dates below this line.' },
        { kind: 'why', label: 'The count', x12: 'SE*|28|*0001~', note: '28 lines from ST to SE. The 0001 has to match the number in ST.' },
      ],
      full: { summary: 'Show the complete 834 file', x12: [
        'ISA*00*          *00*          *ZZ*CEDARRIDGE     *ZZ*LONEPEAKHP     *261215*1030*^*00501*000000101*1*T*:~',
        'GS*BE*CEDARRIDGE*LONEPEAKHP*20261215*1030*101*X*005010X220A1~', 'ST*834*0001*005010X220A1~', 'BGN*00*CR20261215A*20261215*1030****2~',
        'REF*38*55021~', 'DTP*007*D8*20270101~', 'N1*P5*CEDAR RIDGE LOGISTICS LLC*FI*070000001~', 'N1*IN*LONE PEAK HEALTH PLAN*FI*070000002~',
        'INS*Y*18*021*28*A***FT~', 'REF*0F*900000123~', 'REF*1L*55021~', 'REF*17*AUS-HRLY~', 'DTP*356*D8*20270101~', 'NM1*IL*1*RIVERA*JANE****34*999000123~',
        'PER*IP**TE*5125550123~', 'N3*742 SAGEWREN LOOP~', 'N4*AUSTIN*TX*78701~', 'DMG*D8*19880312*F~', 'HD*021**HLT*PPO GOLD*ECH~', 'DTP*348*D8*20270101~',
        'INS*N*19*021*28*A~', 'REF*0F*900000123~', 'REF*1L*55021~', 'REF*17*AUS-HRLY~', 'DTP*356*D8*20270101~', 'NM1*IL*1*RIVERA*LEO****34*999000456~',
        'DMG*D8*20180905*M~', 'HD*021**HLT*PPO GOLD~', 'DTP*348*D8*20270101~', 'SE*28*0001~', 'GE*1*101~', 'IEA*1*000000101~',
      ] },
      after: { title: 'The file was fine. Jane still didn\'t load.', text: 'The plan accepted the format, but PPO GOLD was not set up for Austin hourly staff (REF*17 AUS-HRLY). Her record and Leo\'s waited in the exception report until the plan fixed its setup.', href: '/playbooks/999-accepted-member-not-loaded/', link: 'See how to trace a member who didn\'t load' },
    },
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
