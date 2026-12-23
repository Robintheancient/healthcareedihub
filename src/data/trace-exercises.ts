// Trace exercises on /b/1/practice/ (the Capstone's QR code). Everything is fictional, and separate from Jane's story.
// If you change an amount, check that the remittance still adds up to the deposit.
export interface TraceExercise {
  id: string; title: string; story: string;
  evidence: { name: string; shows: string; x12?: string[] }[];   // shuffled on purpose
  answer: { order: string; locate: string; route: string; reconcile: string };
}
export const traceExercises: TraceExercise[] = [
  {
    id: 'newborn', title: 'The newborn who was never loaded',
    story: 'A pediatric office calls the health plan. Theo Nolan was born on May 1, 2027, and his mother Priya says she added him at work. His first claim just came back. Is this the office\'s error, the employer\'s or the plan\'s?',
    evidence: [
      { name: 'Claim acknowledgment (277CA), May 14', shows: 'Theo\'s claim for a May 12 visit is rejected: patient not found.' },
      { name: 'Plan\'s member file', shows: 'Priya Nolan, subscriber ID 900000415, active since January 1, 2027. No dependents.' },
      { name: 'Enrollment file (834) from the employer, sent May 10', shows: 'Adds a child to a subscriber.', x12: ['INS*N*19*021*02*A~', 'REF*0F*900000451~', 'NM1*IL*1*NOLAN*THEO~', 'DTP*348*D8*20270501~'] },
      { name: 'Plan\'s enrollment exception report, May 11', shows: 'Theo Nolan, child: held. Subscriber 900000451 not on file.' },
      { name: 'Implementation acknowledgment (999), May 10', shows: 'The enrollment file is accepted.' },
      { name: 'Employer\'s benefits record', shows: 'Priya Nolan, ID 900000415, added newborn Theo from May 1, 2027.' },
    ],
    answer: {
      order: 'Birth and coverage date May 1, enrollment file and 999 on May 10, exception report May 11, visit May 12, claim rejected May 14.',
      locate: 'Processing stopped at the enrollment load on May 11, before the visit. The employer\'s file carried 900000451, but Priya\'s ID is 900000415: two digits are swapped. The 999 was accepted because the file\'s format was fine.',
      route: 'Enrollment operations confirms the ID with the employer, and the employer sends a corrected record. Once Theo is loaded from May 1, the pediatric office sends a new claim. There is nothing to appeal, because the claim never entered adjudication.',
      reconcile: 'No money has moved. The proof is in the records: the member file shows Theo from May 1, an eligibility check for May 12 returns active, and the new claim is accepted on a 277CA.',
    },
  },
  {
    id: 'short-deposit', title: 'The deposit that is $84 short',
    story: 'Silver Oak Physical Therapy expected $299.00 from the health plan on June 11, 2027. The bank shows $215.00. The billing assistant wants to resend all the claims. Should they?',
    evidence: [
      { name: 'Bank record, June 11', shows: 'Deposit of $215.00, trace number EFT2706110088.' },
      { name: 'Remittance (835), trace number EFT2706110088', shows: 'Three claim entries, then one adjustment that belongs to no claim here: code WO, $84.00, pointing to a January claim.', x12: ['CLP*SO1001*1*240*144*36~', 'CAS*CO*45*60~', 'CAS*PR*2*36~', 'CLP*SO1002*1*240*155*25~', 'CAS*CO*45*60~', 'CAS*PR*3*25~', 'CLP*SO1001*4*240*0~', 'CAS*CO*18*240~'] },
      { name: 'Letter from the health plan, April 26', shows: 'The plan overpaid a January claim by $84.00 and will take the amount back from a later payment if it isn\'t disputed.' },
      { name: 'Silver Oak\'s claim log', shows: 'SO1001 sent June 1. SO1002 sent June 1. SO1001 sent again June 3, because nobody had checked the 277CA.' },
    ],
    answer: {
      order: 'Overpayment letter April 26, claims sent June 1, SO1001 sent again June 3, remittance and deposit June 11.',
      locate: 'Nothing failed in payment. Two separate things look like problems: the $84.00 recovery announced in April, and the second copy of SO1001, denied as an exact duplicate (reason code 18).',
      route: 'The payment poster applies the $84.00 to the January claim and closes the duplicate without billing anyone. Nobody resends anything. If Silver Oak disagrees with the recovery, it follows the dispute steps in the April letter.',
      reconcile: '$144.00 + $155.00 + $0.00 is $299.00, and $299.00 minus $84.00 is the $215.00 deposit. Each paid claim also balances: $240.00 is $60.00 written off, plus the patient\'s share ($36.00 coinsurance or $25.00 copay), plus the payment.',
    },
  },
  {
    id: 'lost-records', title: 'The records that were sent, and never seen',
    story: 'A $620.00 claim from Harbor Lane Dermatology was denied on May 31, 2027 because the plan says it never got the records it asked for. The office has a fax receipt. Who is right?',
    evidence: [
      { name: 'Fax log at the office, May 5', shows: '14 pages sent, delivered. The cover sheet says claim 27110007170.' },
      { name: 'Remittance (835), May 31', shows: 'Claim 27110007710: paid $0.00, denied because the requested records were not received. The full $620.00 is assigned to the provider (CO).' },
      { name: 'Claim acknowledgment (277CA), April 20', shows: 'The claim is accepted. Payer claim number 27110007710.' },
      { name: 'Claim status answer (277), May 12', shows: 'Pending: waiting for information from the provider.' },
      { name: 'Letter from the plan, April 28', shows: 'Asks for the visit notes for claim 27110007710 by May 28.' },
    ],
    answer: {
      order: 'Accepted April 20, records requested April 28, fax sent May 5, still pending May 12, deadline May 28, denied May 31.',
      locate: 'Both are right. The fax arrived on time, but its cover sheet said 27110007170 instead of 27110007710, so the plan never matched the records to the claim. The first warning was the May 12 status: a week after the fax, the claim was still waiting for the provider.',
      route: 'The office asks the plan to reconsider, following the steps on the remittance. It sends the records again with the right claim number, plus the May 5 fax receipt. A new claim would probably be denied as a duplicate. At the plan, the mailroom checks its unmatched records.',
      reconcile: 'Billed $620.00, paid $0.00, and the patient owes $0.00 because the denial is assigned to the provider. Don\'t send the patient a bill. If the denial is overturned, expect a reversal of the first result and a new one on a later 835.',
    },
  },
];
