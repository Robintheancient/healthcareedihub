// Rejection reader, part 1: reads a TA1, 999, 997, 277CA, 824, 271 or 278 and explains each rejection in our own words. Pure functions: text in, findings out.
// No page access, no network, no storage. Files are split with edi-check-core.js.
(function (root) {
  'use strict';
  const C = root.EdiCheck;
  const X12_STATUS = 'https://x12.org/codes/claim-status-codes', X12_CATEGORY = 'https://x12.org/codes/claim-status-category-codes';

  // Who usually fixes it. This is our own sorting, not part of any code list.
  const OWNERS = { front: 'Front desk', coding: 'Coding', provider: 'Provider records', billing: 'Billing', enroll: 'Enrollment', auth: 'Authorization team', edi: 'EDI team' };

  const WHO = { IL: 'subscriber', QC: 'patient', 85: 'billing provider', 82: 'rendering provider', DN: 'referring provider', 77: 'service location', 71: 'attending provider', PR: 'payer', 41: 'submitter', 40: 'receiver' };
  const HOW = { A3: 'was not accepted', A6: 'is missing', A7: 'is not valid', A8: 'conflicts with something else on the claim' };

  // Claim status codes, explained in our own words. head = full sentence, or thing = a noun that the category completes.
  // seg = which segment of the sent claim to show: '@' stands for the party the code names.
  const STATUS = {
    19: { ok: 1 }, 20: { ok: 1 },
    33: { short: 'Member not found', head: 'The payer could not find this member', owner: 'front', seg: 'NM1@', who: 'IL', where: 'Member ID and name (NM1 with IL, loop 2010BA)', mean: 'The member details on the claim did not match anyone in the payer\'s records.', next: 'Compare the ID with the member\'s card, character by character. If it matches, run an eligibility check (270/271) before you resend.' },
    116: { short: 'Wrong payer', head: 'The claim went to the wrong payer', owner: 'front', seg: 'NM1PR', where: 'Payer name and ID (NM1 with PR, loop 2010BB)', mean: 'This payer says the claim is not one it should handle.', next: 'Check which plan covered the member on the service date, then send the claim to that payer.' },
    125: { short: 'Name', thing: 'name', owner: 'front', seg: 'NM1@', where: 'NM103 and NM104', next: 'Match the spelling to the payer\'s record. Look for hyphens, suffixes and swapped first and last names.' },
    126: { short: 'Address', thing: 'address', owner: 'front', seg: 'N3@', where: 'N3 and N4', next: 'Correct the address, and check that a street address was not replaced by a PO box where one is not allowed.' },
    128: { short: 'Tax ID', thing: 'tax ID', owner: 'provider', seg: 'REFEI', where: 'REF with EI, loop 2010AA', next: 'Compare the tax ID with the one the payer has on file for this provider.' },
    145: { short: 'Taxonomy code', thing: 'specialty (taxonomy) code', owner: 'provider', seg: 'PRV@', where: 'PRV03', next: 'Use the taxonomy code the provider registered with this payer.' },
    153: { short: 'ID number', thing: 'ID number', owner: 'provider', seg: 'NM1@', where: 'NM109, or a REF segment', next: 'Check the ID against the payer\'s record.' },
    158: { short: 'Birth date', thing: 'birth date', owner: 'front', seg: 'DMG@', where: 'DMG02', next: 'Check the birth date with the member, and look for a swapped month and day.' },
    164: { short: 'Member ID', thing: 'member ID', owner: 'front', seg: 'NM1@', who: 'IL', where: 'NM109', next: 'Copy the ID from the current card, including any letters at the start.' },
    178: { short: 'Claim charge', thing: 'total charge', plain: 1, owner: 'billing', seg: 'CLM', where: 'CLM02', next: 'Check that the total equals the service lines added together.' },
    187: { short: 'Service date', thing: 'service date', plain: 1, owner: 'billing', seg: 'DTP', where: 'DTP with 472', next: 'Look for a date in the future, a typing error in the year, or an end date before the start date.' },
    249: { short: 'Place of service', thing: 'place of service', plain: 1, owner: 'billing', seg: 'CLM', where: 'CLM05', next: 'Check the place of service code against where the patient was seen.' },
    254: { short: 'Main diagnosis', thing: 'main diagnosis code', plain: 1, owner: 'coding', seg: 'HI', where: 'First code in HI', next: 'Check that the code was active on the service date and is complete to its last character.' },
    255: { short: 'Diagnosis code', thing: 'diagnosis code', plain: 1, owner: 'coding', seg: 'HI', where: 'HI segment', next: 'Check that every diagnosis code was active on the service date and is complete to its last character.' },
    453: { short: 'Procedure modifier', thing: 'procedure modifier', plain: 1, owner: 'coding', seg: 'SV', where: 'SV1 or SV2, after the procedure code', next: 'Check that the modifier exists and may be used with this procedure on this date.' },
    455: { short: 'Revenue code', thing: 'revenue code', plain: 1, owner: 'coding', seg: 'SV', where: 'SV201', next: 'Check the revenue code against the service and the type of bill.' },
    496: { short: 'Sender not set up', head: 'The sender is not set up to submit for this provider', owner: 'edi', seg: 'NM1@', where: 'Submitter (loop 1000A) and billing provider (loop 2010AA)', mean: 'The payer has no agreement on file that lets this sender submit claims for this provider.', next: 'Finish the payer\'s EDI enrollment for this provider and sender, then resend.' },
    500: { short: 'ZIP code', thing: 'ZIP code', owner: 'provider', seg: 'N4@', where: 'N403', next: 'Check the ZIP code. Many payers want all nine digits for the billing provider.' },
    507: { short: 'HCPCS code', thing: 'HCPCS code', plain: 1, owner: 'coding', seg: 'SV', where: 'SV1 or SV2', next: 'Check that the code was active on the service date.' },
    562: { short: 'Provider NPI', thing: 'NPI', owner: 'provider', seg: 'NM1@', where: 'NM109', next: 'Look for a mistyped digit first. If the number is right, ask the payer whether this provider is enrolled with them.' },
  };
  const EXTRA = { 21: '', 511: 'It contains a character that is not allowed.', 512: 'It is too long or too short.' };

  // 999 codes, in our own words.
  const SEGMENT = { 1: 'is not a segment the receiver recognizes', 2: 'was not expected here', 3: 'is required but was not sent', 4: 'is in a loop that repeats too many times', 5: 'repeats too many times', 6: 'does not belong in this kind of file', 7: 'is in the wrong place', I4: 'is marked as not used in the guide', I6: 'is needed in this situation but was not sent', I7: 'is in a loop that does not appear often enough', I8: 'does not appear often enough', I9: 'should not be sent in this situation' };
  const ELEMENT = { 1: 'is missing', 2: 'is missing, and another value in the segment makes it necessary', 3: 'is more than this segment allows', 4: 'is too short', 5: 'is too long', 6: 'contains a character that is not allowed', 7: 'is not an allowed code', 8: 'is not a real date', 9: 'is not a real time', 10: 'cannot be sent together with another value in the segment', 12: 'repeats too many times', 13: 'has too many parts', I6: 'is a code the guide does not use here', I9: 'is needed in this situation but was not sent', I10: 'is marked as not used in the guide', I11: 'does not repeat often enough', I12: 'does not follow the required pattern', I13: 'should not be sent in this situation' };
  const SET = { 1: 'The receiver does not support this kind of transaction.', 2: 'The SE segment is missing.', 3: 'The control numbers in ST and SE do not match.', 4: 'The segment count in SE is wrong.', 6: 'The transaction type in ST is missing or wrong.', 7: 'The control number in ST is missing or wrong.', 18: 'The transaction is outside a group.', 19: 'The guide version in ST is wrong.', 23: 'The control number in ST was already used in this group.', I6: 'The receiver does not support this guide version.' };
  const GROUP = { 1: 'The receiver does not support this kind of group.', 2: 'The receiver does not support this version.', 3: 'The GE segment is missing.', 4: 'The control numbers in GS and GE do not match.', 5: 'The transaction count in GE is wrong.', 6: 'The group control number is not in the right format.', 19: 'The group control number was already used in this interchange.' };
  const NOTE = { '001': 'The control numbers in ISA and IEA do not match.', '004': 'The segment ending character is wrong.', '005': 'The sender ID type (ISA05) is not valid.', '006': 'The sender ID (ISA06) is not valid.', '007': 'The receiver ID type (ISA07) is not valid.', '008': 'The receiver ID (ISA08) is not valid.', '017': 'The version (ISA12) is not valid.', '018': 'The control number (ISA13) is not valid.', '021': 'The group count in IEA is wrong.', '010': 'The authorization type (ISA01) is not valid.', '012': 'The security type (ISA03) is not valid.', '014': 'The date (ISA09) is not valid.', '015': 'The time (ISA10) is not valid.', '019': 'The "send me a TA1" setting (ISA14) is not valid.', '020': 'The test or production setting (ISA15) is not valid.', '024': 'The contents of the envelope could not be read.', '025': 'The control number (ISA13) was already used, so this looks like a duplicate.', '027': 'The separator for parts of an element (ISA16) is not valid.' };
  // 271 and 278 errors (AAA03), in our own words. {who} is the member, the patient or the provider the error sits under.
  // seg = which part of the request to show.
  const ASK = {
    15: ['Details missing', 'The payer needs more details than the request gave', 'billing', '', 'Check the payer\'s guide for the search details it needs, then ask again.'],
    33: ['Input error', 'Something in the request is missing or not valid', 'billing', '', 'Check every ID, name and date in the request, then ask again.'],
    35: ['Out of network', 'The payer says this provider is outside the network', 'provider', '', 'Check the provider and the member\'s plan network before you ask again.'],
    41: ['Not allowed to ask', 'The sender or provider is not set up to ask this payer', 'edi', 'PROV', 'Finish the payer\'s enrollment for these requests, then ask again.'],
    42: ['Payer not available', 'The payer could not answer right now', 'edi', '', 'Try again later. Nothing in the answer says the request itself was wrong.'],
    43: ['Provider ID', 'The provider\'s ID is missing or not valid', 'provider', 'PROV', 'Check the NPI for a mistyped digit, and check that the provider is enrolled with this payer.'],
    44: ['Provider name', 'The provider\'s name is missing or not valid', 'provider', 'PROV', 'Match the name to the payer\'s record for this NPI.'],
    50: ['Not allowed to ask', 'This provider may not ask this question', 'provider', 'PROV', 'Ask the payer which questions this provider may send.'],
    51: ['Provider not on file', 'The payer has no record of this provider', 'provider', 'PROV', 'Check the NPI, then ask the payer whether the provider is enrolled.'],
    52: ['Provider dates', 'The provider was not enrolled in the plan on the service date', 'provider', 'PROV', 'Check the provider\'s enrollment dates with the payer.'],
    56: ['Date', 'A date in the request is wrong', 'billing', '', 'Check the date and its format.'],
    57: ['Service date', 'The service date is missing or not valid', 'billing', 'DTP', 'Check the service date and its format.'],
    58: ['Birth date', '{who} birth date is missing or not valid', 'front', 'DMG', 'Check the birth date with the member.'],
    60: ['Birth date', 'The birth date is later than the service date', 'front', 'DMG', 'One of the two dates is wrong. Check both.'],
    62: ['Date out of range', 'The service date is outside the period the payer answers for', 'billing', 'DTP', 'Ask about a date inside the payer\'s allowed period, or call the payer.'],
    63: ['Future date', 'The payer won\'t answer for a date this far ahead', 'billing', 'DTP', 'Ask again closer to the date, or use today\'s date.'],
    64: ['Member ID', 'The patient\'s ID is missing or not valid', 'front', 'NM1', 'Copy the ID from the current card.'],
    65: ['Name', 'The patient\'s name is missing or does not match', 'front', 'NM1', 'Use the name exactly as it is on the card.'],
    67: ['Patient not found', 'The payer could not find this patient', 'front', 'NM1', 'Check the name, birth date and ID against the card. Then ask the patient whether the plan changed.'],
    68: ['More than one match', 'More than one patient matches', 'front', 'NM1', 'Add details such as the birth date or full name, then ask again.'],
    71: ['Birth date', '{who} birth date does not match the payer\'s record', 'front', 'DMG', 'Check the birth date. If the patient is a child or spouse, send the policyholder as the subscriber and the patient as the dependent.'],
    72: ['Member ID', 'The member ID is missing or not valid', 'front', 'NM1', 'Copy the ID from the current card, including any letters at the start.'],
    73: ['Name', 'The member\'s name is missing or does not match the ID', 'front', 'NM1', 'Use the name exactly as it is on the card. If the patient is a child or spouse, send the policyholder as the subscriber and the patient as the dependent.'],
    75: ['Member not found', 'The payer could not find this member', 'front', 'NM1', 'Check the ID, name and birth date against the card. If they match, this may be the wrong payer, an old card, or a new member the plan has not loaded yet.'],
    76: ['More than one match', 'More than one member matches this ID', 'front', 'NM1', 'Add the birth date and full name, then ask again.'],
    77: ['Patient not found', 'The payer found the policyholder but not this patient', 'front', 'NM1', 'Check the patient\'s name and birth date, and ask whether they are still on the policy.'],
    78: ['Not in this plan', 'The member is not in the group or plan that was named', 'front', 'NM1', 'Check the group number on the card, and ask whether the plan changed.'],
    79: ['ID not accepted', 'An ID in the request was not accepted', 'edi', '', 'Check the payer ID and the provider ID against the payer\'s guide.'],
    80: ['No response', 'The payer\'s system did not answer', 'edi', '', 'Try again later.'],
    95: ['Not eligible', 'The payer says this patient is not eligible', 'front', 'NM1', 'Run an eligibility check for the service date, and ask the patient about other coverage.'],
    97: ['Provider address', 'The provider\'s address is missing or not valid', 'provider', 'PROV', 'Match the address to the payer\'s record.'],
    AA: ['Authorization number', 'The payer could not find that authorization number', 'auth', '', 'Check the number against the payer\'s approval notice or portal.'],
    AF: ['Diagnosis code', 'A diagnosis code is missing or not valid', 'coding', 'HI', 'Check that the code is complete and was active on the service date.'],
    AG: ['Procedure code', 'A procedure code is missing or not valid', 'coding', 'SV', 'Check that the code exists and was active on the service date.'],
    T4: ['Payer ID', 'The payer\'s name or ID is missing', 'edi', '', 'Add the payer ID from the payer\'s guide.'],
    T5: ['Authorization details', 'Details needed to decide are missing', 'auth', '', 'Check the payer\'s documentation list, then send the request again.'],
  };
  // What the payer says about asking again (AAA04).
  const AGAIN = { N: 'Don\'t send this same request again.', P: 'Send the same request again.', R: 'You may send the request again.', S: 'Don\'t send it again. The question has gone to another party.', W: 'Wait 30 days, then send it again.', X: 'Wait 10 days, then send it again.', Y: 'Don\'t send it again. The payer is holding it and will answer later.' };
  // Decisions on a 278 (HCR01). Only A3 is a "no", and it is a decision, not an error.
  const DECISION = { A1: 'Approved', A2: 'Partly approved', A3: 'Not approved', A4: 'Pended, no decision yet', A6: 'Approved with changes', C: 'Canceled', CT: 'Contact the payer', NA: 'No action needed' };
  const PART = { NM1: 'name and ID', N3: 'street address', N4: 'city, state and ZIP', REF: 'reference number', DTP: 'date', DMG: 'birth date and sex', CLM: 'claim details', HI: 'diagnosis codes', SV1: 'service line', SV2: 'service line', SBR: 'subscriber details', PRV: 'provider specialty', HL: 'level marker', PER: 'contact', INS: 'member details', HD: 'coverage details' };
  const FIELD = { N403: 'ZIP code', N402: 'State', NM103: 'Last name or organization', NM104: 'First name', NM109: 'ID', DMG02: 'Birth date', DMG03: 'Sex code', CLM01: 'Claim number', CLM02: 'Total charge', SV102: 'Line charge', SV104: 'Units', DTP03: 'Date', SBR03: 'Group number', REF02: 'Reference number', HD03: 'Type of coverage', HD04: 'Plan', INS04: 'Reason for the change' };
  const LOOPS = {
    HC: { '1000A': 'submitter', '1000B': 'receiver', '2010AA': 'billing provider', '2010BA': 'subscriber', '2010BB': 'payer', '2010CA': 'patient', 2300: 'claim', 2400: 'service line' },
    BE: { 2000: 'member', '2100A': 'member', 2300: 'coverage' },
  };
  const TYPES = { HC: '837 claims', BE: '834 enrollment', HS: '270 eligibility', HR: '276 claim status', HI: '278 authorization', HP: '835 payment', RA: '820 premium payment' };

  // A bad value goes back to whoever enters it. Anything else is a mapping question for the EDI team.
  const fixer = (id, loop, type) => (type === 'BE' && loop ? 'enroll' : /^(2010BA|2010CA|2100A)$/.test(loop) ? 'front' : loop === '2010AA' ? 'provider' : /^(HI|SV[123])$/.test(id) ? 'coding' : id === 'CLM' ? 'billing' : 'edi');
  const at = (s, i) => ((s && s.els[i]) || '').trim();
  const two = (n) => ('0' + n).slice(-2);
  const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const pick = (map, k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : undefined);
  // Without an ISA the file does not say which character separates the parts, so the usual ones are tried.
  const parts = (s, i) => { const v = at(s, i), c = s.d && s.d.comp; return v.split(c || (v.includes(':') ? ':' : /[>^|\\<]/)); };
  // Segments that never describe a person. Values in any other segment stay hidden until the visitor asks.
  const PLAIN = /^(ST|SE|BHT|BGN|HL|CLM|HI|LX|SV[1-7]|DTP|DTM|SBR|PRV|CL1|HD|HCP|AMT|QTY|UM|EQ|CUR|LQ|CAS|SVD)$/;
  const OFFICE = /^(1000[AB]|2010AA|2010AB|2010AC|2010BB)$/;
  const personal = (id, loop, type) => !PLAIN.test(id) && !(type === 'HC' && OFFICE.test(loop) && /^(NM1|N3|N4)$/.test(id));
  const lineText = (s) => s.raw + (s.d.term === '\n' ? '' : s.d.term);
  const day = (v) => { const m = /^(\d{4})(\d\d)(\d\d)/.exec(v); return m ? `${Number(m[2])}/${Number(m[3])}/${m[1]}` : ''; };

  // ---- The file that was sent (optional): used only to show the line a rejection points at ----
  function readSent(text) {
    if (!text || !text.trim()) return null;
    const r = C.check(text), sets = [], claims = new Map();
    if (r.notEdi || r.empty) return { bad: true };
    let gs = null, set = null, last = {}, claim = null, spot = '', other = false;
    const drop = (who) => who.forEach((k) => ['NM1', 'N3', 'N4', 'DMG', 'PRV'].forEach((id) => { delete last[id + k]; }));
    r.segments.forEach((s, i) => {
      const hit = { seg: s, line: i + 1 }, q = at(s, 1);
      if (s.id === 'GS') gs = at(s, 6);
      else if (s.id === 'ST') { set = { group: gs, no: at(s, 2), from: i, claims: 0, type: q }; sets.push(set); last = {}; claim = null; }
      else if (s.id === 'HL') {
        claim = null; spot = '';
        const level = at(s, 3);
        if (level === '20') { drop(['85', '87']); delete last.REFEI; }
        if (level === '20' || level === '22') drop(['IL', 'PR']);
        drop(['QC']);
      } else if (s.id === 'CLM') { claim = { segs: Object.assign({}, last, { CLM: hit }), lines: [] }; claims.set(q, claims.has(q) ? null : claim); other = false; if (set) set.claims++; }
      else if (s.id === 'SBR' && claim) other = true; // Other insurance: those people and payers are not the ones this claim went to.
      else if (s.id === 'LX' && claim) { claim.lines.push({ segs: {} }); other = false; }
      else if (!other) {
        const line = claim && claim.lines[claim.lines.length - 1], to = line ? line.segs : claim ? claim.segs : last;
        const keep = (k) => { if (!to[k] || !claim) to[k] = hit; };
        if (s.id === 'NM1') { spot = q; to['NM1' + q] = hit; }
        else if (/^(N3|N4|DMG)$/.test(s.id)) to[s.id + spot] = hit;
        else if (s.id === 'PRV') { const k = pick({ BI: '85', PE: '82', AT: '71', RF: 'DN' }, q); if (k) to['PRV' + k] = hit; }
        else if (s.id === 'REF' && q === 'EI') { if (!claim && spot === '85') last.REFEI = hit; }
        else if (s.id === 'HI') { keep('HI'); to.manyHI = to.HI !== hit; }
        else if (s.id === 'DTP' && (q === '472' || q === '434')) keep('DTP');
        else if (line && /^SV[123]$/.test(s.id)) line.segs.SV = hit;
        else if (line && s.id === 'REF' && q === '6R') line.control = at(s, 2);
      }
    });
    return { segs: r.segments, sets, claims, asks: readAsks(r.segments), production: r.production };
  }

  // The questions in a 270 or 278 that was sent, by trace number (TRN02).
  function readAsks(segs) {
    const asks = new Map(), fresh = (sub, dep) => ({ sub, dep, own: {}, provs: {}, services: [] });
    let type = '', level = '', one = null, evs = 0;
    segs.forEach((s, i) => {
      const hit = { seg: s, line: i + 1 };
      if (s.id === 'ST') { type = at(s, 1); one = null; level = ''; }
      else if (type !== '270' && type !== '278') return;
      else if (s.id === 'HL') {
        level = at(s, 3);
        if (level === '22') { one = fresh({}, {}); evs = 0; }
        else if (one && level === '23') { one = fresh(one.sub, {}); evs = 0; }
        else if (one && level === 'EV') { if (evs) one = fresh(one.sub, one.dep); evs = 1; }
        else if (one && level === 'SS') one.services.push({ provs: {} });
      } else if (!one) return;
      else if (s.id === 'TRN') { const n = at(s, 2); if (at(s, 1) === '1' && level !== 'SS') asks.set(n, asks.has(n) && asks.get(n) !== one ? null : one); }
      else if (/^(NM1|DMG)$/.test(s.id)) {
        if (level === '22' || level === '23') one[level === '22' ? 'sub' : 'dep'][s.id] = hit;
        else if (s.id === 'NM1') (level === 'SS' ? one.services[one.services.length - 1] : one).provs[at(s, 1)] = hit;
      } else if (/^(HI|SV[123])$/.test(s.id) || (s.id === 'DTP' && /^(472|AAH|435|291|307)$/.test(at(s, 1)))) { const k = s.id.slice(0, 2) === 'SV' ? 'SV' : s.id, to = level === 'SS' ? one.services[one.services.length - 1] : one.own; if (!to[k]) to[k] = hit; }
    });
    return asks;
  }

  // ---- 271 eligibility answers and 278 authorization answers ----
  function readAsk(segs, base, sent) {
    const type = at(segs[0], 1), out = { type, asks: [], whole: [], warnings: [] }, payer = [], provs = [];
    let level = '', one = null, prov = null, spot = '';
    const start = (from, errors) => { one = Object.assign({ id: '', dep: false, name: '', member: '' }, from, { prov, errors: (errors || []).slice(), decisions: [], benefits: 0, marks: new Set(), evs: 0, services: 0 }); out.asks.push(one); };
    segs.forEach((s, i) => {
      const line = base + i;
      if (s.id === 'HL') {
        level = at(s, 3); spot = '';
        if (level === '21') { prov = { name: '', errors: [] }; provs.push(prov); one = null; }
        else if (level === '22') start();
        else if (one && level === '23') {
          // A policyholder with an answer of their own is a separate question from the dependent's.
          if (one.dep || one.id || one.benefits || one.decisions.length || one.evs) { const errors = one.dep ? one.subErrors || [] : []; start({ dep: true, member: one.member }, errors); one.subErrors = errors; }
          else { one.subErrors = one.errors.slice(); one.dep = true; }
        } else if (level === 'EV') { if (!one) start(); if (one.evs) { const from = one.base; start(from, from.errors); one.base = from; } else one.base = { dep: one.dep, name: one.name, member: one.member, errors: one.errors.slice(), subErrors: one.subErrors }; one.evs = 1; }
        else if (level === 'SS' && one) one.services++;
      } else if (s.id === 'NM1') {
        spot = at(s, 1);
        if (level === '21' && prov) prov.name = at(s, 3);
        if (one && (level === '22' || level === '23')) { one.name = [at(s, 4), at(s, 3)].filter(Boolean).join(' '); if (at(s, 9)) one.member = at(s, 9); }
      } else if (s.id === 'TRN') { if (one && level !== 'SS' && at(s, 1) === '2' && !one.id) one.id = at(s, 2); }
      else if (s.id === 'EB' && one) { one.benefits++; if (/^[678VI]$/.test(at(s, 1))) one.marks.add(at(s, 1)); }
      else if (s.id === 'HCR' && one) one.decisions.push({ code: at(s, 1), level, reason: at(s, 3), number: at(s, 2), seg: s, line });
      else if (s.id === 'AAA') (one ? one.errors : level === '21' && prov ? prov.errors : payer).push({ code: at(s, 3), again: at(s, 4), level, spot, service: one && level === 'SS' ? one.services : 0, seg: s, line });
    });
    // A question with nothing under it says nothing new when its provider or the payer already turned everything away.
    out.asks = out.asks.filter((q) => q.errors.length || q.benefits || q.decisions.length || !(payer.length || (q.prov && q.prov.errors.length)));
    const what = type === '271' ? 'eligibility check' : 'authorization request';
    if (payer.length) out.whole.push({ title: `Every ${what} in this answer`, reasons: payer.map((e) => explain(e, null)) });
    provs.filter((p) => p.errors.length).forEach((p) => out.whole.push({ title: provs.length > 1 ? `Every ${what} from ${p.name || 'one provider'}` : `Every ${what} in this answer`, reasons: p.errors.map((e) => explain(e, null)) }));

    const asks = sent && sent.asks;
    out.asks.forEach((q) => {
      const mine = asks && asks.get(q.id);
      q.reasons = q.errors.map((e) => explain(e, mine, q.services));
      q.failed = q.reasons.length > 0;
      const main = q.decisions.find((d) => d.level !== 'SS'), lines = q.decisions.filter((d) => d.level === 'SS');
      const refused = q.decisions.filter((d) => d.code === 'A3'), word = (d) => pick(DECISION, d.code) || 'Decision code ' + (d.code || 'missing');
      q.refused = refused.length > 0;
      q.number = (q.decisions.find((d) => d.number) || { number: '' }).number;
      if (type === '271') {
        const m = [...q.marks], notes = [m.some((c) => /[678]/.test(c)) ? 'a benefit is marked inactive' : '', m.includes('I') ? 'a benefit is marked not covered' : '', m.includes('V') ? 'the payer could not work out a benefit' : ''].filter(Boolean);
        q.answer = !q.benefits ? 'No benefits listed' : notes.length ? 'Answered: ' + notes.join('; ') : 'Answered';
      }
      else if (!q.decisions.length) q.answer = 'No decision listed';
      else {
        // Services can be decided one by one, so each different decision is named.
        const kinds = [...new Set(lines.map(word))], each = kinds.map((k) => `${k.replace(/^./, (c) => c.toLowerCase())} (${C.plural(lines.filter((d) => word(d) === k).length, 'service')})`).join('; ');
        const same = kinds.length === 1 && (!main || word(main) === kinds[0]) && !q.failed;
        q.answer = !lines.length ? word(main) : same ? kinds[0] : main ? `By service: ${each}. Overall: ${word(main).toLowerCase()}` : upper(each);
      }
      // Answered, but not a plain yes: pended, partly approved, inactive and so on.
      q.unsettled = q.marks.size > 0 || q.decisions.some((d) => !/^(A1|A6|NA)$/.test(d.code));
      q.answered = q.benefits > 0 || q.decisions.length > 0;
      // One outcome for each request, so the totals add up to the number of requests.
      const has = (re) => q.decisions.some((d) => re.test(d.code)), only = (re) => q.decisions.every((d) => re.test(d.code));
      const odd = q.decisions.filter((d) => !pick(DECISION, d.code)), odds = odd.length > 0;
      q.outcome = q.failed ? 'error' : !q.decisions.length ? 'other' : only(/^A3$/) ? 'refused' : only(/^A4$/) ? 'pending' : only(/^(A1|A6)$/) ? 'approved' : odds && !has(/^A[234]$/) ? 'unknown' : has(/^A2$/) || has(/^(A1|A6)$/) ? 'partial' : has(/^A3$/) ? 'mixed' : 'other';
      const card = (code, x) => { const d = q.decisions.find((y) => y.code === code); q.reasons.push(Object.assign({ code, seg: d.seg, line: d.line, owner: 'auth', mean: '', where: 'The payer\'s letter or portal' }, x)); };
      if (odds) card(odd[0].code, { short: 'Status not clear', hold: true, head: odd[0].code ? `The decision code ${odd[0].code} is not one this tool knows` : 'The decision code is blank', mean: 'This does not show that the request was approved or refused.', next: 'Don\'t send it again yet. Ask the payer what it decided.' });
      if (has(/^A2$/) && !q.refused) card('A2', { short: 'Partly approved', follow: true, head: 'The payer approved only part of this request', next: 'Compare what was approved with what was asked: services, visits and dates. Treat only that part as approved, and ask the payer about the rest.' });
      if (has(/^A4$/)) card('A4', { short: 'Pending', hold: true, head: q.outcome === 'pending' ? 'The payer has not decided yet' : 'The payer has not decided part of this yet', mean: 'Pended is not approved.', next: 'Don\'t send it again. Check whether the payer still needs records, and wait for its decision.' });
      if (q.refused) {
        const d = refused[0], why = [...new Set(refused.map((x) => x.reason).filter(Boolean))].join(', '), all = q.decisions.every((x) => x.code === 'A3') && !q.errors.some((e) => e.level === 'SS');
        q.reasons.push({ code: d.code, seg: d.seg, line: d.line, owner: 'auth', follow: true, short: 'Not approved', head: all ? 'The payer did not approve this request' : 'The payer did not approve part of this request', mean: 'This is a decision, not an error in the file.', where: why ? `Reason code ${why} (HCR03)` : 'The payer\'s letter or portal', next: 'Don\'t just send it again. Read the payer\'s reason, then ask about a call with its reviewer, a reconsideration or an appeal. Check the deadline.' });
      }
    });
    return out;

    function explain(e, mine, services) {
      const known = pick(ASK, e.code), dep = e.level === '23', party = dep ? 'The patient\'s' : 'The member\'s', loop = { 20: 'payer', 21: 'provider', 22: 'member', 23: 'patient', EV: 'requested care', SS: 'service' }[e.level] || '';
      const wait = /^[SWXY]$/.test(e.again);
      const x = { code: e.code, seg: e.seg, line: e.line, mean: '', where: `The ${loop || 'request'} level` + (loop && known && known[3] && known[3] !== 'PROV' ? `, ${known[3] === 'SV' ? 'SV1 or SV2' : known[3]}` : ''), say: pick(AGAIN, e.again) || '', ask: wait ? 'wait' : 'fix' };
      if (!known) return Object.assign(x, { short: 'Code ' + (e.code || '?'), owner: 'billing', unknown: true, head: `Returned with error code ${e.code || 'missing'}, which this tool does not explain yet`, next: 'Look up the number in the payer\'s guide.' });
      Object.assign(x, { short: known[0], head: known[1].replace('{who}', party), owner: known[2], next: wait ? 'Follow the payer\'s timing above before you do anything else.' : known[4] });
      if (mine) {
        const k = known[3], person = k === 'NM1' || k === 'DMG';
        // A service is matched by its place, so only when both files list the same number of them.
        const own = e.level !== 'SS' ? mine.own : mine.services.length === services ? mine.services[e.service - 1] || {} : {}, provs = (e.level === 'SS' ? own.provs : e.level === 'EV' ? mine.provs : null) || {};
        x.sent = k === 'PROV' ? provs[e.spot] : person ? (e.level === '22' ? mine.sub : dep ? mine.dep : {})[k] : k ? own[k] : undefined;
        x.personal = !!(x.sent && person);
      }
      return x;
    }
  }

  // ---- 277CA ----
  function reasonsOf(stc, line, svc, claimNo, sent) {
    const given = [1, 10, 11].map((i) => parts(stc, i)).filter((p) => p[0]), wrong = given.filter((p) => BAD.test(p[0])), all = wrong.length ? wrong : given;
    const extra = all.map((p) => pick(EXTRA, p[1])).filter(Boolean);
    const main = all.filter((p) => pick(EXTRA, p[1]) === undefined);
    return (main.length ? main : all.slice(0, 1)).map((p) => {
      const known = pick(STATUS, p[1]), who = p[2] || (known && known.who) || '', name = pick(WHO, who), text = at(stc, 12);
      const r = { code: p[1] || '?', category: p[0], entity: p[2] || '', line, seg: stc, svc: svc ? svc.name || 'one service' : '', note: text };
      if (!known || known.ok) {
        const only21 = pick(EXTRA, p[1]) !== undefined;
        r.owner = 'billing'; r.unknown = !only21; r.short = only21 ? 'Detail not given' : 'Code ' + r.code;
        r.head = only21 ? (p[1] === '21' ? 'Something is missing or not valid, but the file does not say what' : 'A value was not accepted, but the file does not say which one') : `Rejected with status code ${r.code}, which this tool does not explain yet`;
        r.mean = p[2] && name ? `The code points at the ${name}.` : '';
        r.where = 'Not known';
        r.next = only21 ? 'Ask the payer or clearinghouse which field failed.' : 'Look up the number on X12\'s own list, or in the payer\'s guide.';
        r.link = only21 ? '' : X12_STATUS;
      } else {
        Object.assign(r, { short: known.short, owner: known.owner, where: known.where, next: known.next });
        r.head = known.head || upper((known.plain ? 'the ' : name ? `the ${name}'s ` : 'the ') + known.thing) + ' ' + (HOW[p[0]] || 'was not accepted');
        r.mean = known.mean || '';
        if (/@$/.test(known.seg) && /^NM10/.test(known.where) && who) r.where += ` (NM1 with ${who})`;
        if (known.short === 'Name' && !/^(IL|QC)$/.test(who)) r.owner = 'provider';
        if (known.short === 'Address' && !/^(IL|QC)$/.test(who)) r.owner = 'provider';
        if (known.short === 'ID number' && /^(IL|QC)$/.test(who)) r.owner = 'front';
        const c = sent && sent.claims && sent.claims.get(claimNo);
        if (c) {
          const one = c.lines.length === 1 ? c.lines[0] : null, l = svc ? c.lines.find((x) => x.control && x.control === svc.control) || one : null;
          const get = (k) => (l && l.segs[k]) || (svc && !l && /^(SV|DTP|NM182|PRV82)$/.test(k) ? undefined : c.segs[k]);
          const k = known.seg.replace('@', who);
          r.sent = (k === 'REFEI' && who && who !== '85') || (p[1] === '255' && c.segs.manyHI) ? undefined : get(k);
          // The patient is the subscriber unless the file has a separate patient, and one line's date is the claim's date.
          if (!r.sent && who === 'QC' && !c.segs.NM1QC) r.sent = get(known.seg.replace('@', 'IL'));
          if (!r.sent && known.seg === 'DMG@' && !who) r.sent = c.segs.DMGQC || c.segs.DMGIL;
          if (!r.sent && k === 'DTP' && !svc && one) r.sent = one.segs.DTP;
        }
      }
      if (extra.length) r.mean = (r.mean + ' ' + extra.join(' ')).trim();
      // Lines about a person are hidden until the visitor asks for them.
      r.personal = !!(r.sent && (/^(NM1|N3|N4)/.test(r.sent.seg.id) ? /^(IL|QC)$/.test(who) : r.sent.seg.id === 'DMG'));
      return r;
    });
  }
  const BAD = /^A[34678]$/;

  function read277(segs, base, sent) {
    const out = { payer: '', batch: '', claims: [], notes: [], refused: [] };
    let level = '', claim = null, svc = null, provider = null, batch = null;
    const add = (name, member) => { claim = { id: '', name, member, amount: null, date: '', payerNo: '', stcs: [] }; svc = null; out.claims.push(claim); if (provider) provider.claims.push(claim); if (batch) batch.claims.push(claim); };
    segs.forEach((s, i) => {
      const line = base + i;
      if (s.id === 'HL') {
        level = at(s, 3); claim = null; svc = null;
        if (level === '21') provider = null;
        if (level === '21') batch = { claims: [], yes: null, no: null, name: 'whole file' };
        if (level === '19') { provider = { claims: [], yes: null, no: null, name: 'provider' }; }
        if (level === 'PT') add('', '');
        if (level === '19') out.notes.push(provider); if (level === '21') out.notes.push(batch);
      } else if (s.id === 'NM1') {
        if (level === '20') out.payer = at(s, 3);
        if (claim) { claim.name = [at(s, 4), at(s, 3)].filter(Boolean).join(' '); claim.member = at(s, 9); }
        if (level === '19' && provider) provider.name = at(s, 3);
      } else if (s.id === 'TRN') { if (claim) { if (claim.id || claim.stcs.length) add(claim.name, claim.member); claim.id = at(s, 2); } else if (level === '21') out.batch = at(s, 2); }
      else if (s.id === 'SVC' && claim) svc = { name: parts(s, 1)[1] || at(s, 4), control: '', stcs: [] };
      else if (s.id === 'REF') { if (svc && at(s, 1) === 'FJ') svc.control = at(s, 2); else if (claim && at(s, 1) === '1K') claim.payerNo = at(s, 2); }
      else if (s.id === 'DTP' && claim && !svc) claim.date = day(at(s, 3));
      else if (s.id === 'STC') {
        if (claim) { claim.stcs.push({ s, line, svc }); if (!svc && claim.amount === null && at(s, 4)) claim.amount = C.money(at(s, 4)); }
        else if (at(s, 3) === 'U' && /^(19|21)$/.test(level)) out.refused.push({ s, line, level, batch: out.batch, name: level === '19' && provider ? provider.name : '', group: level === '19' ? provider : batch });
      } else if (s.id === 'QTY' && !claim) {
        const box = level === '19' ? provider : batch, k = at(s, 1);
        if (box && /^\d+$/.test(at(s, 2))) { if (k === 'QA' || k === '90') box.yes = Number(at(s, 2)); if (k === 'QC' || k === 'AA') box.no = Number(at(s, 2)); }
      }
    });
    out.claims.forEach((c) => {
      const cats = c.stcs.flatMap((x) => [1, 10, 11].map((i) => parts(x.s, i)[0])).filter(Boolean), acts = c.stcs.map((x) => at(x.s, 3));
      const no = cats.some((x) => BAD.test(x)), yes = cats.some((x) => x === 'A2' || x === 'A5');
      const mixed = (no && yes) || (yes && acts.includes('U')) || (no && !acts.includes('U') && acts.includes('WQ')), odd = cats.filter((x) => !/^A[0-8]$/.test(x));
      // "Received" needs a status that says so. Anything unfamiliar stays unclear.
      c.state = mixed ? 'conflict' : no || acts.includes('U') ? 'rejected' : odd.length ? 'unclear' : yes ? 'accepted' : cats.length ? 'received' : 'unclear';
      c.reasons = [];
      if (c.state === 'conflict' || (c.state === 'unclear' && c.stcs.length)) {
        const all = [...new Set(c.stcs.flatMap((x) => [1, 10, 11].map((i) => parts(x.s, i).slice(0, 3).join(':'))).filter(Boolean))].join(', ');
        c.reasons.push(Object.assign({ code: odd[0] || '', seg: c.stcs[0].s, line: c.stcs[0].line, more: c.stcs.slice(1).map((x) => ({ seg: x.s, line: x.line })), owner: 'billing', hold: true, where: `Status codes ${all || 'missing'} (STC)`, note: at(c.stcs[0].s, 12) }, mixed
          ? { short: 'Conflicting status', head: 'The statuses for this claim conflict', mean: 'One part says accepted and another says rejected.', next: 'Don\'t send it again yet. Ask whoever sent this answer which status counts.' }
          : { short: 'Status not clear', head: odd.length ? `The status category ${odd.join(', ')} is not one this tool knows for a 277CA` : 'The status for this claim is missing', mean: 'This does not show that the claim was received, accepted or rejected.', next: 'Don\'t send it again yet. Ask whoever sent this answer what the status means.', link: odd.length ? X12_CATEGORY : '' }));
      }
      if (c.state === 'rejected') {
        c.stcs.forEach((x) => { if ([1, 10, 11].some((i) => BAD.test(parts(x.s, i)[0])) || at(x.s, 3) === 'U') c.reasons.push(...reasonsOf(x.s, x.line, x.svc, c.id, sent)); });
        // "Something is wrong" at the claim adds nothing when a service line says what it is.
        if (c.reasons.some((r) => r.code !== '21')) c.reasons = c.reasons.filter((r) => r.code !== '21' || r.svc || r.entity || r.note);
      }
    });
    out.refused.forEach((x) => { x.reasons = reasonsOf(x.s, x.line, null, '', null); });
    // The payer's own counts against the claims listed.
    out.warnings = [];
    out.notes.forEach((b) => {
      const n = b.claims.filter((c) => c.state === 'rejected').length, y = b.claims.filter((c) => c.state === 'accepted').length;
      // A claim with a conflicting or unclear status could belong to either count.
      if (b.claims.some((c) => /^(conflict|unclear)$/.test(c.state))) return;
      if (b.no !== null && b.no !== n) out.warnings.push(`For the ${b.name === 'whole file' ? 'whole file' : 'provider ' + b.name}, the payer counted ${C.plural(b.no, 'rejected claim')}, but this 277CA lists ${n}. Some claims may be in another 277CA.`);
      else if (b.yes !== null && b.yes !== y) out.warnings.push(`For the ${b.name === 'whole file' ? 'whole file' : 'provider ' + b.name}, the payer counted ${C.plural(b.yes, 'accepted claim')}, but this 277CA lists ${y}. Some claims may be in another 277CA.`);
    });
    if (out.claims.some((c) => c.state === 'conflict')) out.warnings.push('At least one claim is marked both accepted and rejected. Don\'t send it again until the sender of this answer says which one counts.');
    return out;
  }

  // ---- 999, and the older 997, which has the same layout under other segment names ----
  const AS999 = { AK3: 'IK3', AK4: 'IK4', AK5: 'IK5' };
  function read999(segs, base, sent) {
    const out = { name: at(segs[0], 1), type: '', version: '', group: '', sets: [], state: 'unclear', included: 0, received: 0, accepted: 0, groupReasons: [], warnings: [] };
    let set = null, ik3 = null, counted = false, whole = false;
    const where = (loop) => { const l = pick(LOOPS[out.type] || {}, loop); return l ? `${l}, loop ${loop}` : loop ? 'loop ' + loop : ''; };
    segs.forEach((s, i) => {
      const line = base + i, id999 = pick(AS999, s.id) || s.id;
      if (s.id === 'AK1') { out.type = at(s, 1); out.group = at(s, 2); out.version = at(s, 3); }
      else if (s.id === 'AK2') {
        set = { type: at(s, 1), no: at(s, 2), state: 'unclear', status: null, reasons: [], line, seg: s, sent: null };
        ik3 = null; out.sets.push(set);
        if (sent && sent.sets) set.sent = sent.sets.find((x) => x.no === set.no && (x.group === null || x.group === out.group)) || null;
      } else if (id999 === 'IK3' && set) {
        const loop = at(s, 3), code = at(s, 4), pos = Number(at(s, 2)), id = at(s, 1), what = pick(PART, id);
        ik3 = { code, seg: s, line, id, loop, kids: [], owner: 'edi', short: id + ' segment', pos, used: false,
          head: `The ${id} segment${what ? ` (${what})` : ''} ${pick(SEGMENT, code) || (code === '8' ? 'has an error' : `was rejected with error ${code || 'not given'}`)}`,
          mean: '', where: [upper(where(loop)), `Segment ${pos || '?'} of the transaction, counting ST as 1`].filter(Boolean).join('. '), claim: '',
          next: code === '3' || /^I[678]$/.test(code) ? 'Find out why the segment was left out. It is usually a mapping rule or an empty field in the billing system.' : 'Correct the segment in the map or the billing system.' };
        const missing = code === '3' || /^I[678]$/.test(code), hit = set.sent && pos && sent.segs[set.sent.from + pos - 1];
        if (hit && !missing && hit.id === id) ik3.sent = { seg: hit, line: set.sent.from + pos };
        // The sent file may not be the right one, so its own line also decides whether it describes a person.
        let who = ik3.sent && /^(NM1|N3|N4)$/.test(id) ? set.sent.from + pos - 1 : -1;
        while (who > set.sent?.from && sent.segs[who].id !== 'NM1') who--;
        ik3.personal = personal(id, loop, out.type) || (who >= 0 && (at(sent.segs[who], 2) !== '2' || /^(IL|QC)$/.test(at(sent.segs[who], 1))));
        set.reasons.push(ik3);
      } else if (s.id === 'CTX' && ik3) {
        const p = parts(s, 1);
        if (p[0] === 'CLM01' && p[1]) { ik3.claim = p[1]; ik3.kids.forEach((r) => { r.claim = p[1]; }); }
      } else if (id999 === 'IK4' && ik3) {
        const p = parts(s, 1), name = ik3.id + two(p[0]) + (p[1] ? '-' + p[1] : ''), code = at(s, 3), field = pick(FIELD, ik3.id + two(p[0]));
        const r = Object.assign({}, ik3, { kids: null, code, seg: s, line, short: name, value: at(s, 4), part: Number(p[0]), owner: fixer(ik3.id, ik3.loop, out.type),
          head: `${field && !p[1] ? `${field} (${name})` : name} ${pick(ELEMENT, code) || `was rejected with error ${code}`}`,
          next: /^(1|2|I9)$/.test(code) ? 'Fill in the value where it is first entered, then check that the map carries it into the file.' : 'Correct the value where it is first entered, so the next file does not repeat it.' });
        // One card per bad element replaces the segment's own "has an error" card.
        if (!ik3.used) { ik3.used = true; set.reasons.pop(); }
        ik3.kids.push(r); set.reasons.push(r);
      } else if (id999 === 'IK5' && set) {
        const a = at(s, 1);
        set.status = { seg: s, line, code: a };
        set.state = a === 'A' ? 'accepted' : a === 'E' ? 'noted' : /^[RMWX]$/.test(a) ? 'rejected' : 'unclear';
        for (let k = 2; k < s.els.length; k++) { const c = at(s, k), t = pick(SET, c) || (c && !/^I?5$/.test(c) ? `The transaction has error ${c}, which this tool does not explain yet` : ''); if (t) set.reasons.push({ code: c, seg: s, line, owner: 'edi', short: 'Transaction envelope', head: t, mean: '', where: 'ST and SE', next: 'Correct the envelope settings in the system that builds the file.' }); }
        if (set.state === 'rejected' && !set.reasons.length) set.reasons.push({ code: at(s, 2) || a, seg: s, line, owner: 'edi', short: 'No detail', head: 'The transaction was rejected, but the ' + out.name + ' gives no detail', mean: '', where: 'Not known', next: 'Ask the receiver which rule failed.' });
        ik3 = null;
      } else if (s.id === 'AK9') {
        const a = at(s, 1);
        out.state = a === 'A' ? 'accepted' : a === 'E' ? 'noted' : a === 'P' ? 'partial' : /^[RMWX]$/.test(a) ? 'rejected' : 'unclear';
        [out.included, out.received, out.accepted] = [2, 3, 4].map((k) => Number(at(s, k)) || 0);
        counted = /^\d+$/.test(at(s, 3)) && /^\d+$/.test(at(s, 4));
        for (let k = 5; k < s.els.length; k++) { const t = at(s, k); if (t) out.groupReasons.push({ code: t, seg: s, line, owner: 'edi', short: 'Group envelope', head: pick(GROUP, t) || `The group was rejected with error ${t}`, mean: '', where: 'GS and GE', next: 'Correct the envelope settings in the system that builds the file.' }); }
        // A group turned down for a reason of its own takes every transaction with it, whatever each one says.
        whole = out.state === 'rejected' && !out.accepted && out.groupReasons.length > 0;
        if (out.state === 'rejected' && !out.groupReasons.length && !out.sets.some((x) => x.state === 'rejected')) out.groupReasons.push({ code: a, seg: s, line, owner: 'edi', short: 'No detail', head: 'The group was rejected, but the ' + out.name + ' gives no detail', mean: '', where: 'Not known', next: 'Ask the receiver which rule failed.' });
        if (/^\d+$/.test(at(s, 2)) && /^\d+$/.test(at(s, 3)) && out.included !== out.received) out.warnings.push(`The sender's count says ${C.plural(out.included, 'transaction')}, but the receiver got ${out.received}. Part of the file may be missing.`);
      }
    });
    out.label = pick(TYPES, out.type) || out.type;
    // The group's own totals (AK9) against the transactions listed. Some receivers list only the rejected ones.
    const no = out.sets.filter((x) => x.state === 'rejected').length, yes = out.sets.filter((x) => /^(accepted|noted)$/.test(x.state)).length, unnamed = out.received - out.sets.length;
    out.listed = no;
    out.unread = out.state === 'rejected' && !out.accepted ? [] : out.sets.filter((x) => x.state === 'unclear');
    out.off = out.state === 'rejected' && !out.accepted ? Math.max(out.received, out.sets.length, 1) : Math.max(no, counted && out.state !== 'unclear' ? out.received - out.accepted : 0);
    out.total = Math.max(out.received, out.sets.length, out.off);
    out.passed = counted && out.state !== 'unclear' ? Math.max(Math.min(yes, out.total - out.off), Math.min(out.accepted, out.total - out.off) - out.unread.length) : out.off === out.total ? 0 : yes;
    const { state, received, accepted } = out, word = { accepted: 'accepted', noted: 'accepted with errors', partial: 'partly accepted', rejected: 'rejected' }[state], passing = /^(accepted|noted)$/.test(state);
    // The group's status, its counts and the transactions it lists should tell one story. If not, nothing here is certain.
    out.conflict = (passing && no > 0) || (state === 'rejected' && yes > 0 && !whole) || (counted && (accepted > received || (passing && accepted < received) || (state === 'rejected' && accepted > 0) || (state === 'partial' && (!accepted || accepted === received)) || unnamed < 0 || (yes > accepted && !whole) || no > received - accepted));
    if (out.conflict) out.warnings.push(`The ${out.name} for group ${out.group} ${word ? `is marked ${word}` : 'has no clear status'}${counted ? `, with ${received} received and ${accepted} accepted` : ''}.${out.sets.length ? ` It lists ${yes} accepted and ${no} rejected.` : ''} These don't agree.`);
    else if (out.sets.length && unnamed > 0 && (counted || state === 'partial')) out.warnings.push(`The ${out.name} for group ${out.group} says ${received} received and ${counted ? accepted : 'an unknown number'} accepted, but it gives details for only ${out.sets.length}. ${unnamed === 1 ? 'One more transaction is' : `${unnamed} more transactions are`} not named, so check that nothing is missing.`);
    // A status this tool can't read is neither a yes nor a no, whatever the group says.
    out.unread.forEach((x) => { const y = x.status; x.reasons.unshift({ code: y ? y.code : '', seg: y ? y.seg : x.seg, line: y ? y.line : x.line, owner: 'edi', hold: true, short: 'Status not clear', head: !y ? 'No status was given for this transaction' : y.code ? `The status ${y.code} is not one this tool knows` : 'The status for this transaction is blank', mean: 'This does not show that it was accepted or rejected.', where: `${out.name === '997' ? 'AK501' : 'IK501'}, the transaction's own status`, next: 'Don\'t send it again yet. Ask the receiver whether it was accepted.' }); });
    return out;
  }

  // ---- 824: what the receiver's own system did with each record, after the format checks ----
  function read824(segs, base, sent) {
    const out = { items: [], records: [], warnings: [] };
    let item = null, ted = null;
    segs.forEach((s, i) => {
      const line = base + i;
      if (s.id === 'OTI') {
        const a = at(s, 1), how = a[1];
        item = { level: a[0], state: how === 'A' || how === 'C' ? 'accepted' : how === 'E' ? 'noted' : how === 'P' ? 'partial' : how === 'R' ? 'rejected' : 'unclear', id: /^(IX|TN|BT|EJ|1K|D9|F8)$/.test(at(s, 2)) || a[0] !== 'I' ? (at(s, 3) === 'NA' ? '' : at(s, 3)) : '', set: at(s, 9), type: at(s, 10), name: '', member: '', amount: null, reasons: [], seg: s, line };
        item.sent = (sent && sent.sets && sent.sets.find((x) => x.no === item.set && x.type === item.type && (!at(s, 8) || x.group === null || x.group === at(s, 8)))) || null;
        ted = null; out.items.push(item);
      } else if (!item) return;
      else if (s.id === 'REF' && !item.member) item.member = at(s, 2);
      else if (s.id === 'NM1' && /^(IL|QC|74)$/.test(at(s, 1)) && !item.name) { item.name = [at(s, 4), at(s, 3)].filter(Boolean).join(' '); if (at(s, 9)) item.member = at(s, 9); }
      else if (s.id === 'AMT' && item.amount === null) item.amount = C.money(at(s, 2));
      else if (s.id === 'TED') {
        const id = at(s, 3), pos = Number(at(s, 4)), el = parts(s, 5)[0], name = id && el ? id + two(el) : '', field = pick(FIELD, name), what = pick(PART, id);
        const hit = item.sent && pos && sent.segs[item.sent.from + pos - 1];
        ted = { code: '', seg: s, line, short: name || (id ? id + ' segment' : 'Other reason'), note: '', mean: '',
          owner: item.type === '834' ? 'enroll' : fixer(id, ''),
          head: name ? `${field ? `${field} (${name})` : name} was not accepted` : id ? `The ${id} segment${what ? ` (${what})` : ''} was not accepted` : 'The receiver\'s system rejected this',
          where: id ? `${name || id + ' segment'}${pos ? `. Segment ${pos} of the transaction, counting ST as 1` : ''}` : 'Not given',
          next: 'Ask the receiver what failed, correct it, and send it again the way their guide asks.', personal: !id || personal(id, '', '') };
        if (hit && hit.id === id) ted.sent = { seg: hit, line: item.sent.from + pos };
        item.reasons.push(ted);
      } else if (s.id === 'RED' && ted) {
        const text = at(s, 1) === 'NA' ? '' : at(s, 1), code = at(s, 6);
        if (text) ted.note = ted.note ? ted.note + ' ' + text : text;
        if (code) { ted.code = ted.code ? ted.code + ', ' + code : code; ted.next = `Look up code ${ted.code} in the receiver's guide, correct the record, and send it again the way that guide asks.`; }
      }
    });
    out.items.forEach((x) => { if (x.state === 'accepted' && x.reasons.length) x.state = 'noted'; if (x.state === 'rejected' && !x.reasons.length) x.reasons.push({ code: '', seg: x.seg, line: x.line, owner: x.type === '834' ? 'enroll' : 'edi', short: 'No detail', head: 'This was rejected, but the 824 gives no detail', mean: '', where: 'Not known', next: 'Ask the receiver what failed.' }); });
    // Count single records where a transaction lists them, and the transaction itself where it does not.
    const inside = (x, test) => out.items.some((y) => y.level === 'I' && y.set === x.set && test(y));
    out.records = out.items.filter((x) => x.level === 'I' || !inside(x, () => true) || (x.state === 'rejected' && !inside(x, (y) => y.state === 'rejected')));
    const noted = out.items.filter((x) => x.state === 'noted').length;
    if (noted) out.warnings.push(`${C.plural(noted, 'record')} in the 824 ${noted === 1 ? 'was' : 'were'} accepted with errors noted. Fix the cause, because the next one could be rejected.`);
    return out;
  }

  function read(text, sentText) {
    const r = C.check(text), sent = readSent(sentText);
    const out = { empty: r.empty, notEdi: r.notEdi, production: r.production || !!(sent && sent.production), ta1: [], nines: [], cas: [], advice: [], asks: [], other: {}, status277: 0, cut: 0, repeats: 0, sent: sent && !sent.bad ? sent : null, sentBad: !!(sent && sent.bad), warnings: [] };
    if (r.empty || r.notEdi) return out;
    let from = -1, gsVersion = '', envelope = '', group = '';
    const seen = new Set();
    // The same answer pasted or sent twice: same envelope, same group and the same words. It is counted once and reported.
    const again = (segs) => { const k = [envelope, group, ...segs.map((s) => s.els.join('\u0001'))].join('\u0002'); if (seen.has(k)) { out.repeats++; return true; } seen.add(k); return false; };
    r.segments.forEach((s, i) => {
      if (s.id === 'ISA') { envelope = [6, 8, 13].map((k) => at(s, k).trim()).join('|'); group = ''; }
      if (s.id === 'TA1') {
        if (again([s])) return;
        const a = at(s, 4), n = at(s, 5);
        out.ta1.push({ no: at(s, 1), state: a === 'A' ? 'accepted' : a === 'E' ? 'noted' : a === 'R' ? 'rejected' : 'unclear', reason: { code: n, seg: s, line: i + 1, owner: 'edi', short: 'Envelope', head: pick(NOTE, n) || `The envelope was rejected with note ${n || 'not given'}`, mean: '', where: 'ISA and IEA', next: a === 'E' ? 'Correct the trading partner settings before the next file.' : 'Correct the trading partner settings, then send the whole file again.' } });
      } else if (s.id === 'GS') { gsVersion = at(s, 8); group = [2, 3, 6].map((k) => at(s, k)).join('|'); }
      else if (s.id === 'ST') { if (from >= 0) out.cut++; from = i; }
      else if (s.id === 'SE' && from >= 0) { take(r.segments.slice(from, i + 1), from + 1); from = -1; }
    });
    if (from >= 0) { out.cut++; take(r.segments.slice(from), from + 1); }
    function take(segs, base) {
      if (again(segs)) return;
      const t = at(segs[0], 1), v = at(segs[0], 3) || gsVersion, bht = segs.find((s) => s.id === 'BHT');
      if (t === '999' || t === '997') out.nines.push(read999(segs, base, out.sent));
      else if (t === '277' && (/X214/.test(v) || (!/X21[23]/.test(v) && at(bht, 6) === 'TH'))) out.cas.push(read277(segs, base, out.sent));
      else if (t === '824') out.advice.push(read824(segs, base, out.sent));
      else if (t === '271' || (t === '278' && at(bht, 2) === '11')) out.asks.push(readAsk(segs, base, out.sent));
      else if (t === '277') out.status277++;
      else out.other[t || '?'] = (out.other[t || '?'] || 0) + 1;
    }
    if (out.cut) out.warnings.push('A transaction has no SE segment at the end, so this file may be cut off and some answers may be missing.');
    out.nines.concat(out.cas, out.advice, out.asks).forEach((x) => out.warnings.push(...x.warnings));
    if (out.repeats) out.warnings.unshift(`${out.repeats === 1 ? 'One answer in this file is an exact repeat' : `${out.repeats} answers in this file are exact repeats`} of one already counted. Each answer is counted once below.`);
    const recs = out.advice.flatMap((a) => a.records), claims = out.cas.flatMap((c) => c.claims), asks = out.asks.flatMap((a) => a.asks.map((q) => Object.assign(q, { type: a.type }))), sets = out.nines.flatMap((n) => n.sets.map((x) => Object.assign(x, { group: n.group })));
    // The same number in two different answers may be an update, so both stay and the reader is told. `clash` marks answers that disagree.
    const twice = (items, key, word, result) => {
      const m = new Map();
      items.forEach((x) => { const k = key(x); if (k) m.set(k, (m.get(k) || []).concat(x)); });
      const same = [...m.values()].filter((v) => v.length > 1);
      same.filter((v) => new Set(v.map(result)).size > 1).forEach((v) => v.forEach((x) => { x.clash = true; out.clash = true; }));
      if (same.length) out.warnings.push(`${C.plural(same.length, word)} ${same.length === 1 ? 'appears' : 'appear'} more than once here, in answers that are not identical. Each one is counted. Check whether a later answer replaces an earlier one.`);
    };
    const refused = (x) => x.state === 'rejected';
    twice(out.ta1, (x) => x.no, 'interchange number', refused);
    twice(out.nines, (x) => x.group && [x.name, x.type, x.group].join('|'), 'group number', (n) => n.state + '|' + n.sets.map((x) => x.no + x.state).sort().join());
    twice(claims, (x) => x.id, 'claim number', refused);
    twice(recs, (x) => (x.id || x.set) && [x.type, x.group || '', x.set, x.id].join('|'), 'record number', refused);
    twice(asks, (x) => x.id && x.type + '|' + x.id, 'trace number', (x) => x.outcome + x.failed);
    if (out.sent) {
      // How much of this answer was found in the sent file. `link` is shown on each card that has no line to show.
      const mark = (items, map) => items.forEach((x) => { x.link = !map.has(x.id) ? 'no' : map.get(x.id) ? 'yes' : 'twice'; });
      mark(claims, out.sent.claims); mark(asks, out.sent.asks);
      sets.concat(recs).forEach((x) => { x.link = x.sent ? 'yes' : 'no'; });
      const kinds = [[claims, 'claim'], [sets, 'transaction'], [recs, 'record'], [asks.filter((x) => x.type === '271'), 'eligibility check'], [asks.filter((x) => x.type === '278'), 'authorization request']].filter(([x]) => x.length), linked = (x) => x.filter((y) => y.link !== 'no').length;
      if (kinds.length && !kinds.some(([x]) => linked(x))) {
        kinds.forEach(([x]) => x.forEach((y) => { y.link = ''; }));
        out.warnings.push('The file you sent does not match this answer. Its control, claim or trace numbers are different, so the lines you sent can\'t be shown.');
      } else kinds.filter(([x]) => linked(x) < x.length).forEach(([x, word]) => out.warnings.push(`${linked(x)} of ${C.plural(x.length, word)} ${linked(x) === 1 ? 'was' : 'were'} found in the file you sent. ${x.length - linked(x) === 1 ? 'The other one has' : 'The others have'} no line to show.`));
    }
    return out;
  }

  const CONFIRM = 'ask the receiver to confirm this result, because the totals and the list in its answer don\'t agree.', LATEST = 'check which answer is the latest, because another answer here gives a different result for the same number.';
  // Everything that was turned away, one entry per claim, transaction, group or envelope.
  function problems(r) {
    const list = [], hold = [], noted = [], many = new Set(r.nines.map((n) => n.group)).size > 1;
    r.ta1.filter((t) => t.state === 'rejected').forEach((t) => list.push({ kind: 'envelope', id: t.no, title: 'Whole interchange ' + t.no, confirm: t.clash ? LATEST : '', reasons: [t.reason] }));
    r.ta1.filter((t) => t.state === 'noted').forEach((t) => noted.push({ kind: 'envelope', id: t.no, title: `Interchange ${t.no}, accepted with an error`, reasons: [t.reason] }));
    r.nines.forEach((n) => {
      if (n.groupReasons.length && n.state !== 'accepted') (n.state === 'noted' ? noted : list).push({ kind: 'group', id: n.group, title: n.state === 'rejected' ? 'Whole group ' + n.group : `Group ${n.group}, ${n.state === 'noted' ? 'accepted with errors' : 'errors listed'}`, reasons: n.groupReasons });
      const own = many ? ` in group ${n.group}` : '', confirm = n.conflict ? CONFIRM : n.clash ? LATEST : '';
      if (confirm) list.forEach((p) => { if (p.kind === 'group' && p.reasons === n.groupReasons) p.confirm = confirm; });
      n.unread.forEach((s) => hold.push({ kind: 'set', id: s.no, title: `${s.type} transaction ${s.no}${own}, status not clear`, claims: s.sent ? s.sent.claims : null, link: s.link, reasons: s.reasons }));
      n.sets.filter((s) => s.state === 'rejected').forEach((s) => list.push({ kind: 'set', id: s.no, confirm, link: s.link, title: `${s.type} transaction ${s.no}${own}`, claims: s.sent ? s.sent.claims : null, reasons: s.reasons }));
      n.sets.filter((s) => s.state === 'noted' && s.reasons.length).forEach((s) => noted.push({ kind: 'set', id: s.no, title: `${s.type} transaction ${s.no}${own}, accepted with errors`, claims: null, reasons: s.reasons }));
    });
    r.cas.forEach((c) => {
      c.refused.forEach((x) => list.push({ kind: 'all', id: x.name || x.batch, title: x.level === '21' ? 'Whole claim file ' + x.batch : 'All claims from ' + x.name, reasons: x.reasons }));
      c.claims.filter((x) => x.state === 'rejected').forEach((x) => list.push({ kind: 'claim', id: x.id, title: 'Claim ' + (x.id || '(no number)'), claim: x, reasons: x.reasons }));
      c.claims.filter((x) => /^(conflict|unclear)$/.test(x.state) && x.reasons.length).forEach((x) => hold.push({ kind: 'claim', id: x.id, title: `Claim ${x.id || '(no number)'}, ${x.state === 'conflict' ? 'conflicting statuses' : 'status not clear'}`, claim: x, reasons: x.reasons }));
    });
    r.advice.forEach((a) => a.items.filter((x) => x.state === 'rejected' || (x.state !== 'unclear' && x.reasons.length)).forEach((x) => (/^(rejected|partial)$/.test(x.state) ? list : noted).push({ kind: 'record', id: x.id, claim: x, reasons: x.reasons,
      title: (x.level === 'I' ? `${x.type} record ${x.id || '(no number)'}` : x.level === 'B' ? `Whole batch ${x.id}` : `${x.type} transaction ${x.set || x.id}`) + (x.state === 'rejected' ? '' : x.state === 'partial' ? ', partly accepted' : ', accepted with errors') })));
    r.asks.forEach((a) => {
      const what = a.type === '271' ? 'Eligibility check' : 'Authorization request';
      a.whole.forEach((w) => list.push({ kind: 'ask', id: '', title: w.title, reasons: w.reasons }));
      a.asks.filter((x) => x.reasons.length).forEach((x) => (/^(pending|unknown)$/.test(x.outcome) ? hold : list).push({ kind: 'ask', id: x.id, title: `${what} ${x.id || '(no trace number)'}`, claim: { name: x.name, member: x.member, amount: null, date: '' }, confirm: x.clash ? LATEST : '', answer: x.answered ? x.answer : '', link: x.link, reasons: x.reasons }));
    });
    // Errors on something that was accepted come last, because nothing there needs to be sent again.
    noted.forEach((p) => { p.noted = true; });
    hold.forEach((p) => { p.hold = true; });
    list.concat(hold, noted).forEach((p) => { if (!p.claim) return; if (p.link === undefined) p.link = p.claim.link; if (p.claim.clash) p.confirm = LATEST; });
    return list.concat(hold, noted);
  }

  // Rejections grouped by reason, largest first.
  function byReason(list) {
    const m = new Map();
    list.forEach((p) => p.reasons.forEach((r) => { const k = r.owner + '|' + r.short, g = m.get(k) || { key: k, short: r.short, owner: r.owner, count: 0, amount: 0, ids: new Set() }; if (!g.ids.has(p)) { g.ids.add(p); g.count++; g.amount += (p.claim && p.claim.amount) || 0; } m.set(k, g); }));
    return [...m.values()].sort((a, b) => b.count - a.count || b.amount - a.amount);
  }

  // A plain-text list to paste into an email or a ticket. Never holds names, member IDs or values from the file.
  function fixList(list) {
    return list.map((p) => `${p.title}\n` + (p.confirm ? `First: ${p.confirm}\n` : '') + p.reasons.map((r) => `- ${r.head}${r.svc ? ` (service line ${r.svc})` : ''}${r.claim ? ` (claim ${r.claim})` : ''}\n  ${r.hold || r.follow ? 'Usually followed up by' : 'Usually fixed by'}: ${OWNERS[r.owner]}\n  Look at: ${r.where}\n  Next: ${r.next}${r.say ? ' The payer says: ' + r.say : ''}`).join('\n')).join('\n\n');
  }

  root.EdiAck = { read, problems, byReason, fixList, lineText, OWNERS, STATUS, ASK, X12_STATUS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
