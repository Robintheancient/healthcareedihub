// Labels, colors and shares for the two national spending charts under /research/data/.
// Amounts come from national-spending.json (rebuild it with scripts/build_national_spending.py).
import raw from './national-spending.json';

export const first = raw.firstYear;
export const total = raw.total;
export const last = first + total.length - 1;
export const years = total.map((_, i) => first + i);
export const end = total.length - 1;

export const dollars = (millions: number) => {
  const b = millions / 1000;
  return b >= 1000 ? `$${(b / 1000).toFixed(2)} trillion` : `$${b.toFixed(1)} billion`;
};
const rest = (all: number[], parts: number[][]) => all.map((v, i) => Math.max(0, v - parts.reduce((s, p) => s + p[i], 0)));

/* Who pays, bottom of the stack first */
const p = raw.payers;
const g = raw.groups;
const publicHealth = g.publichealth.total.map((v, i) => v + g.investment.total[i]);
export const payers = [
  { key: 'patients', name: 'Patients, out of pocket', color: '#b45a24', values: p.patients, about: 'Deductibles, copayments, coinsurance and care that insurance does not cover. Premiums are not included.' },
  { key: 'private', name: 'Private insurance', color: '#22659c', values: p.private, about: 'Employer plans, Marketplace plans and other private coverage, including what it costs insurers to run them.' },
  { key: 'medicare', name: 'Medicare', color: '#b8862b', values: p.medicare, about: 'The federal program for people 65 and older and some people with disabilities, including Medicare Advantage and Part D.' },
  { key: 'medicaid', name: 'Medicaid', color: '#00897b', values: p.medicaid, about: 'Joint federal and state coverage for people with low incomes. The Children’s Health Insurance Program is counted under other programs.' },
  { key: 'other', name: 'Other programs and payers', color: '#8494a6', values: rest(total, [p.patients, p.private, p.medicare, p.medicaid, publicHealth]), about: 'Veterans Affairs, military health, children’s coverage, workers’ compensation, charity and other public and private sources.' },
  { key: 'system', name: 'Public health, research and buildings', color: '#c3ccd5', values: publicHealth, about: 'Government public health work, noncommercial research, and structures and equipment. CMS does not assign these to a payer.' },
];

/* Where the dollar goes */
export const families = [
  { key: 'care', name: 'Hospitals and clinicians', color: '#00897b' },
  { key: 'long', name: 'Long-term and community care', color: '#22659c' },
  { key: 'drug', name: 'Drugs and supplies', color: '#b45a24' },
  { key: 'run', name: 'Running and building the system', color: '#8494a6' },
];
export const groups = ([
  ['hospital', 'care', 'Hospital care', 'Inpatient and outpatient services billed by hospitals, including drugs given during a hospital visit.'],
  ['physician', 'care', 'Doctors and clinics', 'Doctors’ offices, outpatient care centers and independently billed lab services.'],
  ['professional', 'care', 'Dental and other professionals', 'Dentists, physical therapists, optometrists, podiatrists, chiropractors and similar practices.'],
  ['nursing', 'long', 'Nursing homes and home health', 'Freestanding nursing homes, continuing care retirement communities and home health agencies.'],
  ['residential', 'long', 'Other residential and community care', 'Medicaid home and community-based care, residential mental health and substance use facilities, ambulances and school health.'],
  ['drugs', 'drug', 'Retail prescription drugs', 'Prescriptions filled at pharmacies and by mail. Drugs given in a hospital or doctor’s office are counted there instead.'],
  ['products', 'drug', 'Equipment and over-the-counter products', 'Eyeglasses, hearing aids, medical equipment, over-the-counter medicines and supplies.'],
  ['admin', 'run', 'Insurance and program administration', 'What it costs to run public programs, plus the part of insurance premiums not paid out in benefits, which includes insurers’ administration, taxes and profit.'],
  ['publichealth', 'run', 'Public health', 'Federal, state and local public health work such as disease control and vaccination programs.'],
  ['investment', 'run', 'Research and buildings', 'Noncommercial medical research, plus new buildings and equipment for providers.'],
] as [keyof typeof g, string, string, string][]).map(([key, family, name, about]) => {
  const s = g[key] as { total: number[]; private?: number[]; medicare?: number[]; medicaid?: number[]; patients?: number[] };
  const parts = s.private ? [s.private, s.medicare!, s.medicaid!, s.patients!] : null;
  return { key, family, name, about, color: families.find((f) => f.key === family)!.color, values: s.total, paidBy: parts && [...parts, rest(s.total, parts)] };
});
export const paidByNames = ['Private insurance', 'Medicare', 'Medicaid', 'Patients', 'Other'];
export const share = (values: number[], i: number) => 100 * values[i] / total[i];
