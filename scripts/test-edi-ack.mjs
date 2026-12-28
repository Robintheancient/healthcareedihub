// Run: node --test scripts/test-edi-ack.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../public/js/edi-check-core.js');
await import('../public/js/edi-ack-core.js');
const A = globalThis.EdiAck;
const ca = (body, qty = '') => `ST*277*0001*005010X214~BHT*0085*08*A*20261214*1115*TH~HL*1**20*1~NM1*PR*2*PLAN~HL*2*1*21*1~TRN*2*B1~STC*A1:19:PR*20261214*WQ*100~${qty}HL*3*2*19*1~NM1*85*2*CLINIC*****XX*1234567893~${body}SE*99*0001~`;
const pt = (id, stc, more = '') => `HL*4*3*PT~NM1*QC*1*SAMPLE*PAT****MI*SECRETID~TRN*2*${id}~${stc}~${more}`;
const heads = (text, sent) => A.problems(A.read(text, sent)).flatMap((p) => p.reasons.map((r) => r.head));

test('sorts claims into accepted, received and rejected', () => {
  const r = A.read(ca(pt('C1', 'STC*A2:20:PR*20261214*WQ*10', 'REF*1K*999~') + pt('C2', 'STC*A1:19:PR*20261214*WQ*10') + pt('C3', 'STC*A3:33:IL*20261214*U*10')));
  assert.deepEqual(r.cas[0].claims.map((c) => c.state), ['accepted', 'received', 'rejected']);
  assert.equal(r.cas[0].claims[0].payerNo, '999');
});
test('reads up to three reasons in one STC and drops the generic 21', () => assert.deepEqual(heads(ca(pt('C1', 'STC*A6:21*20261214*U*10******A6:145:85*A7:562:85'))), ['The billing provider\'s specialty (taxonomy) code is missing', 'The billing provider\'s NPI is not valid']));
test('says so when only 21 is given', () => assert.match(heads(ca(pt('C1', 'STC*A7:21*20261214*U*10')))[0], /does not say what/));
test('never invents a meaning for a code it does not know', () => {
  const x = A.problems(A.read(ca(pt('C1', 'STC*A7:9998:IL*20261214*U*10'))))[0].reasons[0];
  assert.match(x.head, /9998, which this tool does not explain yet/); assert.equal(x.link, A.X12_STATUS);
});
test('a whole file turned away is one problem', () => assert.equal(A.problems(A.read(ca('').replace('STC*A1:19:PR*20261214*WQ', 'STC*A3:496:85*20261214*U')))[0].title, 'Whole claim file B1'));
test('warns when the payer\'s own count differs', () => assert.match(A.read(ca(pt('C1', 'STC*A3:33:IL*20261214*U*10'), 'QTY*AA*2~')).warnings.join(), /counted 2 rejected claims, but this 277CA lists 1/));
test('warns when a claim is both accepted and rejected', () => assert.match(A.read(ca(pt('C1', 'STC*A2:20:PR*20261214*WQ*10~STC*A3:33:IL*20261214*U*10'))).warnings.join(), /both accepted and rejected/));
test('a 277 claim status answer is not read as a 277CA', () => { const r = A.read('ST*277*0001*005010X212~BHT*0010*08*A*20261214*1115*DG~SE*3*0001~'); assert.equal(r.cas.length, 0); assert.equal(r.status277, 1); });
test('the fix list holds no names or member IDs', () => assert.doesNotMatch(A.fixList(A.problems(A.read(ca(pt('C1', 'STC*A3:33:IL*20261214*U*10'))))), /SAMPLE|SECRETID/));

const nine = (body) => `GS*FA*A*B*20261214*1115*9*X*005010X231A1~ST*999*0001*005010X231A1~AK1*HC*5*005010X222A1~AK2*837*0001~${body}SE*9*0001~GE*1*9~`;
test('999: names the element and the claim, and finds the line that was sent', () => {
  const sent = 'GS*HC*B*A*20261214*0900*5*X*005010X222A1~ST*837*0001*005010X222A1~BHT*0019~CLM*C9*1O~SE*4*0001~GE*1*5~';
  const p = A.problems(A.read(nine('IK3*CLM*3*2300*8~CTX*CLM01:C9~IK4*2*782*6*1O~IK5*R*5~AK9*R*1*1*0~'), sent));
  assert.equal(p.length, 1); assert.equal(p[0].reasons.length, 1);
  const x = p[0].reasons[0];
  assert.equal(x.head, 'Total charge (CLM02) contains a character that is not allowed'); assert.equal(x.claim, 'C9'); assert.equal(x.sent.line, 4); assert.equal(p[0].claims, 1);
});
test('999: a missing segment is not matched to a wrong line', () => { const x = A.problems(A.read(nine('IK3*HI*3*2300*I8~IK5*R*5~AK9*R*1*1*0~'), 'GS*HC*B*A*20261214*0900*5*X*V~ST*837*0001~BHT*1~CLM*C9*10~SE*4*0001~GE*1*5~'))[0].reasons[0]; assert.match(x.head, /HI segment \(diagnosis codes\) does not appear often enough/); assert.equal(x.sent, undefined); });
test('999: errors noted is not a rejection', () => { const r = A.read(nine('IK3*CLM*3*2300*8~IK4*2*782*6~IK5*E~AK9*E*1*1*1~')); assert.ok(A.problems(r).every((p) => p.noted && /accepted with errors/.test(p.title))); assert.equal(r.nines[0].sets[0].state, 'noted'); });
test('999: another file\'s control number gives a warning', () => assert.match(A.read(nine('IK5*R*5~AK9*R*1*1*0~'), 'GS*HC*B*A*20261214*0900*6*X*V~ST*837*0001~SE*2*0001~GE*1*6~').warnings.join(), /does not match this answer/));
test('TA1: a rejected envelope is explained', () => assert.deepEqual(heads('TA1*000000005*261214*0900*R*006~'), ['The sender ID (ISA06) is not valid.']));
test('997: read like a 999, under its own name', () => {
  const r = A.read('ST*997*0001~AK1*HS*801~AK2*270*0002~AK3*DTP*14**8~AK4*2*1250*7*D9~AK5*R*5~AK9*R*1*1*0~SE*8*0001~');
  assert.equal(r.nines[0].name, '997'); assert.deepEqual(A.problems(r)[0].reasons.map((x) => x.head), ['DTP02 is not an allowed code']);
});
const advice = (body) => `ST*824*0001*005010X186A1~BGN*11*A*20261216*1130~${body}SE*9*0001~`, oti = (a, id) => `OTI*${a}*IX*${id}***20261216*0900*901*0001*834*005010X220A1~`;
test('824: rejected records carry the payer\'s message and code, and point at the sent line', () => {
  const r = A.read(advice(oti('IA', '1') + oti('IR', '2') + 'TED*024**HD*3*4**PLANZ~RED*NOT OFFERED**94**IBP*T1~'), 'GS*BE*B*A*20261216*0900*901*X*V~ST*834*0001~BGN*00~HD*021**HLT*PLANZ~SE*4*0001~GE*1*901~');
  const p = A.problems(r); assert.equal(p.length, 1); const x = p[0].reasons[0];
  assert.deepEqual([p[0].title, x.head, x.note, x.code, x.owner, x.sent.line], ['834 record 2', 'Plan (HD04) was not accepted', 'NOT OFFERED', 'T1', 'enroll', 4]);
  assert.doesNotMatch(A.fixList(p), /PLANZ|NOT OFFERED/);
});
test('824: accepted with errors is a warning, not a rejection', () => { const r = A.read(advice(oti('IE', '1') + 'TED*024**HD*3~RED*X**94**IBP*T1~')); assert.ok(A.problems(r).every((p) => p.noted)); assert.match(r.warnings.join(), /errors noted/); });
test('TA1: a duplicate envelope is explained', () => assert.match(heads('TA1*000000005*261214*0900*R*025~')[0], /already used/));

const elig = (body) => `ST*271*0001*005010X279A1~BHT*0022*11*B1*20261217*0900~HL*1**20*1~NM1*PR*2*PLAN~HL*2*1*21*1~NM1*1P*2*CLINIC*****XX*1234567893~${body}SE*99*0001~`;
const sub = (id, rest, hl = '3') => `HL*${hl}*2*22*0~TRN*2*${id}*9~NM1*IL*1*SAMPLE*PAT****MI*SECRETID~${rest}`;
const auth = (body, bht = '11') => `ST*278*0001*005010X217~BHT*0007*${bht}*B2*20261217*0900*18~HL*1**20*1~NM1*X3*2*PLAN~HL*2*1*21*1~NM1*1P*2*CLINIC~HL*3*2*22*1~NM1*IL*1*SAMPLE*PAT****MI*SECRETID~${body}SE*99*0001~`;
const states = (text) => A.read(text).asks[0].asks.map((q) => (q.failed ? 'error' : q.refused ? 'refused' : 'answered'));
test('271: tells answers from errors, and an inactive benefit is an answer', () => {
  const r = A.read(elig(sub('T1', 'EB*1**30~') + sub('T2', 'AAA*N**75*C~', '4') + sub('T3', 'EB*6**30~', '5')));
  assert.deepEqual(r.asks[0].asks.map((q) => q.failed), [false, true, false]);
  assert.match(r.asks[0].asks[2].answer, /inactive/);
  const p = A.problems(r); assert.equal(p.length, 1); assert.equal(p[0].title, 'Eligibility check T2');
  assert.match(p[0].reasons[0].head, /could not find this member/);
});
test('271: points at the line that was sent and marks it as personal', () => {
  const x = A.problems(A.read(elig(sub('T1', 'AAA*N**71*C~')), 'ST*270*0001*005010X279A1~BHT*0022*13*Q~HL*1**20*1~NM1*PR*2*PLAN~HL*2*1*21*1~NM1*1P*2*CLINIC~HL*3*2*22*0~TRN*1*T1*9~NM1*IL*1*SAMPLE*PAT~DMG*D8*20180905~EQ*30~SE*12*0001~'))[0].reasons[0];
  assert.equal(x.sent.line, 10); assert.equal(x.personal, true);
});
test('271: a dependent is one check with its policyholder', () => {
  const r = A.read(elig('HL*3*2*22*1~NM1*IL*1*SAMPLE*PAT~HL*4*3*23*0~TRN*2*T9*9~NM1*03*1*SAMPLE*KID~AAA*N**67*C~'));
  assert.equal(r.asks[0].asks.length, 1); assert.equal(A.problems(r)[0].title, 'Eligibility check T9');
});
test('271: a provider error covers every check in the file', () => { const p = A.problems(A.read('ST*271*0001*005010X279A1~BHT*0022*11*B1~HL*1**20*1~HL*2*1*21*0~NM1*1P*2*CLINIC~AAA*N**51*C~SE*7*0001~')); assert.equal(p[0].title, 'Every eligibility check in this answer'); assert.match(p[0].reasons[0].head, /no record of this provider/); });
test('278: a pended request is not approved and not an error', () => { const r = A.read(auth('HL*4*3*EV*0~TRN*2*R1*9~HCR*A4~')); const p = A.problems(r); assert.equal(p.length, 1); assert.equal(p[0].hold, true); assert.match(p[0].reasons[0].next, /Don't send it again/); assert.match(r.asks[0].asks[0].answer, /Pended/); });
test('278: a refusal is a decision, and one refused service is listed', () => {
  assert.deepEqual(states(auth('HL*4*3*EV*0~TRN*2*R1*9~HCR*A3~')), ['refused']);
  const r = A.read(auth('HL*4*3*EV*1~TRN*2*R1*9~HCR*A2~HL*5*4*SS*0~HCR*A1*N1~HL*6*4*SS*0~HCR*A3~'));
  assert.match(r.asks[0].asks[0].answer, /By service: approved \(1 service\); not approved \(1 service\)/); assert.equal(A.problems(r)[0].reasons[0].owner, 'auth');
});
test('278: an error is not a denial, and a request is not read as an answer', () => {
  assert.deepEqual(states(auth('HL*4*3*EV*0~TRN*2*R1*9~AAA*N**AF*C~')), ['error']);
  assert.equal(A.read(auth('HL*4*3*EV*0~', '13')).asks.length, 0);
});
test('271 and 278: an unknown code shows its number only, and the fix list stays free of personal data', () => {
  const p = A.problems(A.read(elig(sub('T1', 'AAA*N**48*Y~'))));
  assert.match(p[0].reasons[0].head, /48, which this tool does not explain yet/); assert.match(p[0].reasons[0].say, /holding it/);
  assert.doesNotMatch(A.fixList(p), /SAMPLE|SECRETID/);
});

// ---- Cases found in the review before go-live ----
const EV = 'HL*4*3*EV*1~TRN*2*R1*9~', one = (text) => A.read(text).asks[0].asks[0];
test('278: a pended service is never hidden behind an approved one', () => {
  assert.match(one(auth(EV + 'HL*5*4*SS*0~HCR*A1*N~HL*6*4*SS*0~HCR*A4~')).answer, /Approved \(1 service\); pended/);
  assert.match(one(auth(EV + 'HCR*A1*N~HL*5*4*SS*0~HCR*A1~HL*6*4*SS*0~HCR*A4~')).answer, /pended/);
});
test('278: a refusal still shows when another service has an error', () => {
  const p = A.problems(A.read(auth(EV + 'HL*5*4*SS*0~HCR*A3~HL*6*4*SS*0~AAA*N**AG*C~')));
  assert.deepEqual(p[0].reasons.map((x) => x.code), ['AG', 'A3']); assert.match(p[0].reasons[1].head, /part of this request/);
});
test('277CA: two claims under one patient stay two claims', () => {
  const r = A.read(ca(pt('C1', 'STC*A3:33:IL*20261214*U*10', 'TRN*2*C2~STC*A2:20:PR*20261214*WQ*20~')));
  assert.deepEqual(r.cas[0].claims.map((c) => [c.id, c.state]), [['C1', 'rejected'], ['C2', 'accepted']]); assert.equal(r.warnings.length, 0);
});
test('277CA: reads other separators when the ISA is missing', () => assert.equal(A.read(ca(pt('C1', 'STC*A2>20>PR*20261214*WQ*10')).replace('A1:19:PR', 'A1>19>PR')).cas[0].claims[0].state, 'accepted'));
test('values that can identify a person are marked personal in a 999, 997 and 824', () => {
  const p = (text) => A.problems(A.read(text))[0].reasons.map((x) => x.personal);
  assert.deepEqual(p(nine('IK3*NM1*8*2330A*8~IK4*9*67*6*ID1~IK3*DMG*9*2100C*8~IK4*2*1251*8*19751320~IK3*REF*9*2000*8~IK4*2*127*6*999~IK5*R*5~')), [true, true, true]);
  assert.deepEqual(p(nine('IK3*NM1*8*2010AA*8~IK4*9*67*6*NPI~IK3*CLM*9*2300*8~IK4*2*782*6*1O~IK5*R*5~')), [false, false]);
  assert.deepEqual(p('ST*997*0001~AK1*HC*5~AK2*837*0001~AK3*NM1*8**8~AK4*3*1035*6*SMITH~AK5*R*5~AK9*R*1*1*0~SE*8*0001~'), [true]);
  const list = A.problems(A.read(advice('OTI*IR*NA*NA***20261216*0900*901*0001*834*V~REF*SY*999999999~TED*024~'))); assert.doesNotMatch(A.fixList(list) + list[0].title, /999999999/);
});
const sent837 = 'ST*837*0001*005010X222A1~HL*1**20*1~PRV*BI*PXC*111~NM1*85*2*CLINIC~HL*2*1*22*1~NM1*IL*1*REAL*SUB****MI*RIGHTID~DMG*D8*19800101*F~NM1*PR*2*THISPAYER~HL*3*2*23*0~NM1*QC*1*REAL*KID~DMG*D8*20180101*F~CLM*C1*30~NM1*82*1*DOC*A~PRV*PE*PXC*222~SBR*P*18~NM1*IL*1*OTHER*INSURED~NM1*PR*2*OTHERPAYER~LX*1~SV1*HC:G0463*10~DTP*472*D8*20261201~REF*6R*L1~LX*2~SV1*HC:L1830*20~DTP*472*D8*20271202~REF*6R*L2~SE*27*0001~';
test('277CA: the sent line belongs to the right person, payer, provider and service', () => {
  const line = (stc, more) => { const x = A.problems(A.read(ca(pt('C1', stc, more)), sent837))[0].reasons[0]; return x.sent && x.sent.seg.raw; };
  assert.match(line('STC*A3:33:IL*20261214*U*30'), /RIGHTID/); assert.match(line('STC*A3:116*20261214*U*30'), /THISPAYER/);
  assert.match(line('STC*A7:145:82*20261214*U*30'), /222/); assert.match(line('STC*A7:145:85*20261214*U*30'), /111/);
  assert.match(line('STC*A7:158:IL*20261214*U*30'), /1980/); assert.match(line('STC*A7:158:QC*20261214*U*30'), /2018/);
  assert.match(line('STC*A3:21*20261214*U*30', 'SVC*HC:L1830*20~STC*A7:187*20261214*U~REF*FJ*L2~'), /20271202/);
});
test('278: the sent line is the right service and the right provider', () => {
  const ask = 'ST*278*0001*005010X217~BHT*0007*13*B2~HL*1**20*1~HL*2*1*21*1~NM1*1P*2*ASKING~HL*3*2*22*1~NM1*IL*1*SAMPLE*PAT~HL*4*3*EV*1~TRN*1*R1*9~NM1*SJ*2*SERVING~HL*5*4*SS*0~SV1*HC:G0463~HL*6*4*SS*0~SV1*HC:L1830~SE*14*0001~';
  const line = (body) => A.problems(A.read(auth(EV + body), ask))[0].reasons[0].sent.seg.raw;
  assert.match(line('HL*5*4*SS*0~HCR*A1~HL*6*4*SS*0~AAA*N**AG*C~'), /L1830/); assert.match(line('NM1*SJ*2*SERVING~AAA*N**43*C~'), /SERVING/);
});
test('271: a policyholder and a dependent with their own trace numbers are two checks', () => {
  const r = A.read(elig('HL*3*2*22*1~TRN*2*T1*9~NM1*IL*1*A*B~EB*1**30~HL*4*3*23*0~TRN*2*T2*9~NM1*03*1*A*KID~AAA*N**67*C~'));
  assert.deepEqual(r.asks[0].asks.map((q) => [q.id, q.failed]), [['T1', false], ['T2', true]]);
});
test('271: one provider turned away does not hide another provider\'s answer', () => {
  const r = A.read(elig('AAA*N**51*C~HL*3*1*21*1~NM1*1P*2*CLIN2~' + sub('T1', 'EB*1**30~', '4')));
  assert.equal(A.problems(r)[0].title, 'Every eligibility check from CLINIC'); assert.equal(r.asks[0].asks[0].answer, 'Answered');
});
test('TA1 and 999: accepted with errors still lists the errors', () => {
  assert.match(A.problems(A.read('TA1*000000005*261214*0900*E*017~'))[0].title, /accepted with an error/);
  assert.equal(A.problems(A.read(nine('IK3*CLM*3*2300*8~IK4*2*782*6~IK5*E~AK9*E*1*1*1~')))[0].reasons.length, 1);
});
test('999: an unlisted transaction code shows its number', () => assert.match(A.problems(A.read(nine('IK5*R*27~AK9*R*1*1*0~')))[0].reasons[0].head, /error 27/));

// ---- Cases found in the second review ----
test('277CA: "something is wrong" on a service line is kept with the payer\'s message', () => {
  const x = A.problems(A.read(ca(pt('C1', 'STC*A3:21*20261214*U*30', 'SVC*HC:G0463*10~STC*A7:453*20261214*U~SVC*HC:L1830*20~STC*A7:21*20261214*U*********DOCUMENT NEEDED~'))))[0].reasons;
  assert.deepEqual(x.map((r) => r.code), ['453', '21']); assert.equal(x[1].note, 'DOCUMENT NEEDED');
});
test('824: a partly accepted transaction shows its error, and a rejected one is not hidden by another\'s records', () => {
  const p = A.problems(A.read(advice('OTI*TP*TN*F1***20261216*0900*901*0001*834*V~TED*024**HD*12*4**X~RED*NOT OFFERED**94**IBP*T1~')));
  assert.match(p[0].title, /partly accepted/); assert.ok(!p[0].noted); assert.equal(p[0].reasons[0].note, 'NOT OFFERED');
  const r = A.read(advice('OTI*TR*TN*F1***20261216*0900*901*0001*834*V~OTI*TA*TN*F2***20261216*0900*901*0002*834*V~OTI*IA*IX*1***20261216*0900*901*0002*834*V~'));
  assert.deepEqual(r.advice[0].records.map((x) => x.state), ['rejected', 'accepted']);
});
test('sent lines: a claim or trace number used twice shows no line instead of a wrong one', () => {
  const two = 'ST*837*0001~CLM*C1*10~LX*1~SV1*HC:G0463*10~DTP*472*D8*20271201~CLM*C1*10~LX*1~SV1*HC:G0463*10~DTP*472*D8*20261202~SE*10*0001~';
  assert.equal(A.problems(A.read(ca(pt('C1', 'STC*A7:187*20261214*U*10')), two))[0].reasons[0].sent, undefined);
});
test('278: each service keeps its own provider, and an accident date is never shown as the service date', () => {
  const ask = 'ST*278*0001*V~BHT*0007*13*B2~HL*3*2*22*1~NM1*IL*1*A*B~HL*4*3*EV*1~TRN*1*R1*9~DTP*439*D8*20260115~DTP*AAH*D8*20271301~HL*5*4*SS*0~SV1*HC:G0463~NM1*SJ*2*PROVONE~HL*6*4*SS*0~SV1*HC:L1830~NM1*SJ*2*PROVTWO~SE*14*0001~';
  const line = (body) => A.problems(A.read(auth(EV + body), ask))[0].reasons[0].sent.seg.raw;
  assert.match(line('HL*5*4*SS*0~NM1*SJ*2*PROVONE~AAA*N**43*C~HL*6*4*SS*0~HCR*A1~'), /PROVONE/); assert.match(line('AAA*N**57*C~'), /AAH/);
});
test('271: every kind of inactive, uncovered or unprocessed benefit is flagged', () => { for (const c of '678VI') assert.equal(one(elig(sub('T1', `EB*${c}**30~`))).unsettled, true); assert.equal(one(elig(sub('T1', 'EB*1**30~'))).unsettled, false); });
test('a member\'s name in a sent file that does not fit the 999 is still personal', () => {
  const other = 'GS*HC*B*A*20261214*0900*5*X*V~ST*837*0001~BHT*1~NM1*IL*1*LAST*FIRST****MI*SECRETID~SE*4*0001~GE*1*5~';
  assert.equal(A.problems(A.read(nine('IK3*NM1*3*2010AA*8~IK5*R*5~AK9*R*1*1*0~'), other))[0].reasons[0].personal, true);
  assert.equal(A.problems(A.read(advice('OTI*IR*IX*1***20261216*0900*901*0001*834*V~TED*024*****999999999~')))[0].reasons[0].personal, true);
});
test('277CA: a refused batch keeps its own number', () => assert.equal(A.problems(A.read(ca('HL*9*1*21*1~TRN*2*B2~STC*A1:19:PR*20261214*WQ*10~').replace('STC*A1:19:PR*20261214*WQ*100', 'STC*A3:496*20261214*U')))[0].title, 'Whole claim file B1'));

// ---- Cases from the product review of December 27, 2026 ----
test('277CA: conflicting statuses are held, not rejected, and never told to resend', () => {
  const r = A.read(ca(pt('C1', 'STC*A2:20:PR*20270305*WQ*1850******A3:33:IL'))), p = A.problems(r);
  assert.equal(r.cas[0].claims[0].state, 'conflict'); assert.equal(p.length, 1); assert.equal(p[0].hold, true);
  assert.match(p[0].reasons[0].where, /A2:20:PR, A3:33:IL/); assert.match(A.fixList(p), /Don't send it again yet/);
});
test('277CA: an unknown category is unclear, not received', () => {
  const r = A.read(ca(pt('C1', 'STC*ZZ:9999:PR*20270305*WQ*1850') + pt('C2', 'STC*A1:19:PR*20270305*WQ*10')));
  assert.deepEqual(r.cas[0].claims.map((c) => c.state), ['unclear', 'received']);
  const x = A.problems(r)[0].reasons[0]; assert.match(x.head, /ZZ/); assert.match(x.link, /category/);
});
for (const [name, seg] of [['997', 'AK5'], ['999', 'IK5']]) test(`${name}: totals come from AK9 when a transaction is not listed`, () => {
  const file = (ak9, one = '') => `ST*${name}*0001~AK1*HS*801~${one}AK2*270*0002~${seg}*R*1~AK2*270*0003~${seg}*R*1~${ak9}~SE*8*0001~`;
  const n = A.read(file('AK9*P*3*3*1')).nines[0]; assert.deepEqual([n.total, n.off, n.passed], [3, 2, 1]); assert.match(n.warnings.join(), /3 received and 1 accepted, but it gives details for only 2/);
  assert.match(A.read(file('AK9*P*3*3*2')).nines[0].warnings.join(), /don't agree/);
  assert.equal(A.read(file('AK9*P*3*3*1', `AK2*270*0001~${seg}*A~`)).nines[0].warnings.length, 0);
});
test('278: every request has exactly one outcome, and a partial approval gets its own card', () => {
  const ev = (id, rest) => `HL*4*3*EV*0~TRN*2*${id}*9~${rest}`;
  const r = A.read(auth(ev('R1', 'HCR*A2*N1~') + ev('R2', 'AAA*N**AF*C~') + ev('R3', 'HCR*A3~') + ev('R4', 'HCR*A4~') + ev('R5', 'HCR*A1*N5~') + ev('R6', 'HL*9*4*SS*0~HCR*A1*N~HL*10*4*SS*0~HCR*A4~')));
  assert.deepEqual(r.asks[0].asks.map((q) => q.outcome), ['partial', 'error', 'refused', 'pending', 'approved', 'partial']);
  const p = A.problems(r); assert.equal(p.find((x) => x.id === 'R1').reasons[0].short, 'Partly approved'); assert.equal(p.find((x) => x.id === 'R4').hold, true); assert.ok(!p.some((x) => x.id === 'R5'));
});
test('999: AK9 decides how many were rejected, even when fewer are listed', () => {
  const n = (ak9, sets) => { const x = A.read(`ST*999*0001~AK1*HC*7~${sets.map((c, i) => `AK2*837*${i}~IK5*${c}~`).join('')}${ak9}~SE*8*0001~`).nines[0]; return [x.off, x.total, x.passed]; };
  assert.deepEqual(n('AK9*P*3*3*1', ['R*5']), [2, 3, 1]); assert.deepEqual(n('AK9*R*3*3*0', ['R*5']), [3, 3, 0]);
  assert.deepEqual(n('AK9*R*3*3*0*4', ['R*5', 'A', 'A']), [3, 3, 0]); assert.deepEqual(n('AK9*P*5*5*3', []), [2, 5, 3]);
  assert.deepEqual(n('AK9*A*2*2*2', ['R*5', 'A']), [1, 2, 1]); assert.deepEqual(n('AK9*A*2*2*2', ['A', 'A']), [0, 2, 2]);
});
test('278: refused plus pending is never called partly approved', () => assert.equal(one(auth(EV + 'HL*5*4*SS*0~HCR*A3~HL*6*4*SS*0~HCR*A4~')).outcome, 'mixed'));
test('271: an error the payer is holding is marked as wait, not fix', () => assert.equal(A.problems(A.read(elig(sub('T1', 'AAA*N**42*Y~'))))[0].reasons[0].ask, 'wait'));
test('277CA: a rejection in the last status part is explained', () => assert.match(heads(ca(pt('C1', 'STC*A1:19:PR*20261214**10******A3:33:IL'))).join(), /could not find this member/));

// ---- Cases from the QA review of December 27, 2026 ----
const group = (ak9, sets) => A.read(`ST*999*0001~AK1*HC*7~${sets.map((c, i) => `AK2*837*000${i + 1}~IK5*${c}~`).join('')}${ak9 ? ak9 + '~' : ''}SE*8*0001~`);
test('999: an unknown or blank transaction status is held, even when the group was accepted', () => {
  for (const c of ['Z', '']) {
    const r = group('AK9*A*2*2*2', [c, 'A']), p = A.problems(r);
    assert.deepEqual(r.nines[0].unread.map((x) => x.no), ['0001']); assert.equal(p.length, 1); assert.equal(p[0].hold, true); assert.equal(p[0].reasons[0].code, c); assert.equal(p[0].reasons[0].line, 4);
  }
  const r = group('AK9*P*4*4*2', ['', 'E', 'R*5', 'A']); assert.equal(r.nines[0].unread.length, 1); assert.equal(r.nines[0].listed, 1);
});
test('999: totals that disagree with the list are marked as a conflict', () => {
  for (const [ak9, sets] of [['AK9*A*2*2*0', ['A', 'A']], ['AK9*A*2*2*2', ['R*5', 'A']], ['AK9*R*2*2*0', ['A', 'A']], ['AK9*P*2*2*2', ['A', 'A']], ['AK9*R*2*2*1', []], ['AK9*A', ['R*5']], ['AK9*A*1*1', ['R*5']], ['AK9*R*2*2*0', ['R*5', 'A']]]) assert.equal(group(ak9, sets).nines[0].conflict, true, ak9);
  for (const [ak9, sets] of [['AK9*A*2*2*2', ['A', 'A']], ['AK9*E*1*1*1', ['E*5']], ['AK9*P*3*3*1', ['R*5']], ['AK9*R*3*3*0', ['R*5']], ['AK9*R*3*3*0*4', ['R*5', 'A', 'A']], ['AK9*A', ['A']], ['', ['A']]]) assert.ok(!group(ak9, sets).nines[0].conflict, ak9);
  assert.match(A.fixList(A.problems(group('AK9*A*2*2*2', ['R*5', 'A']))), /First: ask the receiver to confirm/);
});
test('the same answer twice is counted once and reported, and a changed answer is kept', () => {
  const env = (body) => `ISA*00*          *00*          *ZZ*A              *ZZ*B              *261214*0900*^*00501*000000001*0*T*:~GS*HN*A*B*20261214*0900*1*X*005010X214~${body}GE*1*1~IEA*1*000000001~`;
  const a = env(ca(pt('C1', 'STC*A3:33:IL*20261214*U*10'))), b = env(ca(pt('C1', 'STC*A2:20:PR*20261215*WQ*10')));
  const r = A.read(a + a + a); assert.equal(r.repeats, 2); assert.equal(r.cas.length, 1); assert.match(r.warnings[0], /2 answers in this file are exact repeats/);
  const c = A.read(a + b); assert.equal(c.repeats, 0); assert.deepEqual(c.cas.map((x) => x.claims[0].state), ['rejected', 'accepted']); assert.match(c.warnings.join(), /1 claim number appears more than once/);
  assert.equal(A.read(a + a.replaceAll('000000001', '000000002')).repeats, 0);
});
test('a partly matching sent file says how many were found, and marks the rest', () => {
  const text = ca(pt('C1', 'STC*A3:33:IL*20261214*U*10') + pt('C2', 'STC*A3:33:IL*20261214*U*10')), sent = 'ST*837*0001~NM1*IL*1*A*B~CLM*C1*10~SE*4*0001~';
  const r = A.read(text, sent); assert.match(r.warnings.join(), /1 of 2 claims was found/); assert.deepEqual(A.problems(r).map((p) => p.link), ['yes', 'no']);
  assert.match(A.read(text, sent.replace('C1', 'C9')).warnings.join(), /does not match this answer/);
});
test('278: an unknown decision code is held', () => { const r = A.read(auth('HL*4*3*EV*0~TRN*2*R1*9~HCR*ZZ~')); assert.equal(r.asks[0].asks[0].outcome, 'unknown'); assert.equal(A.problems(r)[0].hold, true); assert.equal(A.read(auth('HL*4*3*EV*0~TRN*2*R1*9~HL*5*4*SS*0~HCR*ZZ~HL*6*4*SS*0~HCR*A1~')).asks[0].asks[0].outcome, 'unknown'); });
test('999: an unread status is never counted as accepted, and an unknown AK901 rejects nothing by itself', () => {
  const n = group('AK9*P*2*2*1', ['R*5', 'Z']).nines[0]; assert.deepEqual([n.off, n.passed, n.unread.length], [1, 0, 1]);
  const z = group('AK9*Z*2*2*0', ['Z', 'Z']).nines[0]; assert.deepEqual([z.off, z.passed, z.unread.length], [0, 0, 2]);
});
test('999: padded counts still count, a missing count is reported, and a blank AK902 raises no alarm', () => {
  assert.equal(group('AK9*P*3*3*1 ', ['R*5']).nines[0].off, 2);
  assert.match(group('AK9*P*3*3', ['R*5']).warnings.join(), /unknown number accepted, but it gives details for only 1/);
  assert.equal(group('AK9*A**2*2', ['A', 'A']).warnings.length, 0);
});
test('answers that disagree about one number ask for the latest before anything is sent again', () => {
  const g = (ak9) => `ST*999*0001~AK1*HC*7~${ak9}~SE*4*0001~`, r = A.read(g('AK9*R*2*2*0*3') + g('AK9*A*2*2*2'));
  assert.equal(r.clash, true); assert.match(r.warnings.join(), /1 group number appears/); assert.match(A.problems(r)[0].confirm, /latest/);
  const c = A.read(ca(pt('C1', 'STC*A3:33:IL*20261214*U*10')) + ca(pt('C1', 'STC*A2:20:PR*20261215*WQ*10'))); assert.match(A.fixList(A.problems(c)), /First: check which answer is the latest/);
  const t = A.read(['R*020', 'A*000'].map((x) => `ISA*00*          *00*          *ZZ*A              *ZZ*B              *261214*0905*^*00501*000007701*0*T*:~TA1*000000701*261216*0900*${x}~IEA*0*000007701~`).join('')); assert.equal(t.clash, true); assert.ok(A.problems(t)[0].confirm);
  assert.ok(!A.read(g('AK9*A*2*2*2') + g('AK9*A*2*2*2').replace('*7~', '*8~')).clash);
});
test('999: cards name the group when there is more than one', () => { const g = (no, c) => `ST*999*000${no}~AK1*HC*${no}~AK2*837*0001~IK5*${c}~AK9*P*2*2*1~SE*5*000${no}~`; assert.deepEqual(A.problems(A.read(g(7, 'R*5') + g(8, 'Z'))).map((p) => p.title), ['837 transaction 0001 in group 7', '837 transaction 0001 in group 8, status not clear']); });
