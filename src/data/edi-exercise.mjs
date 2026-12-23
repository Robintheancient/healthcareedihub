// The two made-up 837P files behind /free/edi-file-exercise/. scripts/test-edi-exercise.mjs runs both through the
// site's own checker and compare, so the answers on the page stay true. Nobody in these files is real.
const pad = (s, n) => s.padEnd(n);
const file = ({ no, day, time, line2, count }) => [
  `ISA*00*${pad('', 10)}*00*${pad('', 10)}*ZZ*${pad('TESTCLINIC', 15)}*ZZ*${pad('TESTPLAN', 15)}*${day.slice(2)}*${time}*^*00501*000000${no}*0*T*:`,
  `GS*HC*TESTCLINIC*TESTPLAN*${day}*${time}*${no}*X*005010X222A1`,
  'ST*837*0001*005010X222A1',
  `BHT*0019*00*CLAIM${no}*${day}*${time}*CH`,
  'NM1*41*2*EXAMPLE CLINIC*****46*TESTCLINIC',
  'PER*IC*TEST DESK*TE*5555550100',
  'NM1*40*2*EXAMPLE HEALTH PLAN*****46*TESTPLAN',
  'HL*1**20*1',
  'NM1*85*2*EXAMPLE CLINIC*****XX*1234567893',
  'N3*100 TEST ST',
  'N4*AUSTIN*TX*787010000',
  'REF*EI*000000000',
  'HL*2*1*22*0',
  'SBR*P*18*******16',
  'NM1*IL*1*SAMPLE*PAT****MI*TEST00001',
  'N3*200 TEST ST',
  'N4*AUSTIN*TX*787010000',
  'DMG*D8*19500101*F',
  'NM1*PR*2*EXAMPLE HEALTH PLAN*****PI*TESTPLAN',
  'CLM*TESTCLAIM1*250***11:B:1*Y*A*Y*Y',
  'HI*ABK:Z0000',
  'LX*1',
  'SV1*HC:G0438*200*UN*1***1',
  'DTP*472*D8*20261215',
  'LX*2',
  `SV1*HC:G0442*${line2}*UN*1***1`,
  'DTP*472*D8*20261215',
  `SE*${count}*0001`,
  `GE*1*${no}`,
  `IEA*1*000000${no}`,
].map((s) => `${s}~`).join('\n');

export const broken = file({ no: '401', day: '20261221', time: '0900', line2: 40, count: 25 });
export const fixed = file({ no: '402', day: '20261222', time: '1015', line2: 50, count: 26 });
