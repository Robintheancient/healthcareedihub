// Starter interview sets by role, on /free/interview/. Questions and answers come from the chapter companions
// (chapter, question number), so there is one copy of each answer. `q` repeats the opening words of the question:
// the build stops if the numbering ever shifts. `evidence` is what an interviewer hopes to hear named.
export interface Pick { ch: string; n: number; q: string; evidence: string }
export interface RoleSet { id: string; name: string; who: string; picks: Pick[] }
export const roleSets: RoleSet[] = [
  { id: 'operations', name: 'Operations', who: 'Claims, billing, enrollment and provider service roles', picks: [
    { ch: '11', n: 2, q: 'What is the difference between a rejection', evidence: 'Name the reply that proves each one: the 277CA for a rejection, the 835 for a denial.' },
    { ch: '12', n: 4, q: 'What are common pend reasons', evidence: 'Pick one reason and say who works it and what clears it.' },
    { ch: '08', n: 5, q: 'Why might an approved service still deny', evidence: 'Compare the approval with the claim, field by field, and say which field usually differs.' },
    { ch: '16', n: 4, q: 'Explain the four group codes', evidence: 'Say which code can go on the patient\'s bill (PR) and which is a write-off (CO).' },
    { ch: '17', n: 1, q: 'What is the difference between a corrected claim', evidence: 'Start from the denial reason, then choose: wrong data means correct it, a disputed decision means appeal.' },
  ] },
  { id: 'analyst', name: 'EDI analyst', who: 'EDI, business analyst and integration roles', picks: [
    { ch: '04', n: 1, q: 'What are the three X12 envelopes', evidence: 'Match one control number pair, such as ISA13 with IEA02, and one count, such as SE01.' },
    { ch: '05', n: 2, q: 'What is a 277CA', evidence: 'Give an example of a file accepted on the 999 with a claim rejected on the 277CA.' },
    { ch: '06', n: 7, q: 'The 999 was accepted, but the member', evidence: 'Go to the load or exception report before you ask anyone to resend the file.' },
    { ch: '11', n: 4, q: 'Describe the 837P hierarchy', evidence: 'Say when the patient level is left out: when the patient is the subscriber.' },
    { ch: '16', n: 6, q: 'How does an 835 balance', evidence: 'Work one line out loud: charge, minus adjustments, equals paid.' },
  ] },
  { id: 'testing', name: 'Testing', who: 'QA, UAT and test lead roles', picks: [
    { ch: '03', n: 8, q: 'How do you handle PHI in testing', evidence: 'Say where your test data comes from and who approves any exception.' },
    { ch: '04', n: 10, q: 'How would you test a new trading partner', evidence: 'Name the exit point: which replies and volumes you must see before production.' },
    { ch: '05', n: 10, q: 'How would you test front-end acknowledgments', evidence: 'Pair each bad file with the reply you expect, before you send it.' },
    { ch: '12', n: 10, q: 'How would you test an adjudication change', evidence: 'Show one boundary case, such as a service on the last day of coverage, with the result you expect.' },
    { ch: '16', n: 10, q: 'How would you test 835 posting', evidence: 'Prove it with the three balancing checks: line, claim and whole payment.' },
  ] },
];
