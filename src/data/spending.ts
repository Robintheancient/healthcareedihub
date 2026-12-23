// Figures behind the home page charts ("U.S. healthcare by the numbers").
// Raw federal numbers live in federal-spending.json; everything shown is worked out here.
// New data year: update the JSON, then the titles, dates and bands below. `npm test` checks the titles against the data.
import raw from './federal-spending.json';
import outlines from './us-states-map.json';

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const sum = (rows: number[]) => rows.reduce((a, b) => a + b, 0);

/* Medicare */
const m = raw.medicare;
export const medicare = {
  first: m.firstYear,
  last: m.firstYear + m.totalBillions.length - 1,
  views: [
    { key: 'total', label: 'Total', title: 'Medicare spending passed $1.2 trillion in 2025', unit: 'total Medicare spending',
      values: m.totalBillions, growth: m.growthTotal, top: 1300, grid: [[0, '$0'], [300, '$300B'], [600, '$600B'], [900, '$900B'], [1200, '$1.2T']] },
    { key: 'per', label: 'Per enrollee', title: 'Medicare spent $17,912 per person enrolled in 2025', unit: 'spent per enrollee',
      values: m.perEnrollee, growth: m.growthPerEnrollee, top: 20000, grid: [[0, '$0'], [5000, '$5K'], [10000, '$10K'], [15000, '$15K'], [20000, '$20K']] },
  ] as { key: string; label: string; title: string; unit: string; values: number[]; growth: (number | null)[]; top: number; grid: [number, string][] }[],
};

/* Medicaid: services + administration, federal + state shares */
export const states = raw.medicaid.states.map((r) => {
  const [code, name, services, servicesFederal, admin, adminFederal, population] = r as [string, string, number, number, number, number, number];
  const total = services + admin;
  const shape = (outlines as Record<string, { x: number; y: number; d: string }>)[code];
  return { code, name, ...shape, values: [total / 1e9, total / population, 100 * (servicesFederal + adminFederal) / total] };
});
const col = (i: number) => sum(raw.medicaid.states.map((r) => r[i] as number));
export const us = { perResident: (col(2) + col(4)) / col(6), federalShare: 100 * (col(3) + col(5)) / (col(2) + col(4)) };

export const measures = [
  { label: 'Total', heading: 'Total spending', cuts: [5, 10, 20, 50], bands: ['Under $5B', '$5B to $10B', '$10B to $20B', '$20B to $50B', '$50B or more'],
    title: 'California, New York and Texas each spend more than $50 billion a year', show: (v: number) => `$${v.toFixed(1)}B` },
  { label: 'Per resident', heading: 'Spending per resident', cuts: [2000, 2500, 3000, 4000], bands: ['Under $2,000', '$2,000 to $2,499', '$2,500 to $2,999', '$3,000 to $3,999', '$4,000 or more'],
    title: 'Spending per resident runs from $1,438 in Wyoming to $6,186 in Washington, D.C.', show: (v: number) => `$${n0(v)}` },
  { label: 'Federal share', heading: 'Paid by the federal government', cuts: [60, 65, 70, 75], bands: ['Under 60%', '60% to 64.9%', '65% to 69.9%', '70% to 74.9%', '75% or more'],
    title: 'Federal dollars cover from 55% of the bill in Massachusetts to 78% in New Mexico', show: (v: number) => `${v.toFixed(1)}%` },
];
export const band = (v: number, i: number) => measures[i].cuts.filter((c) => v >= c).length;
export const rank = (code: string, i: number) => {
  const own = states.find((s) => s.code === code)!.values[i];
  return 1 + states.filter((s) => s.values[i] > own).length;
};
// Too small to click on the map: these also get a button.
export const smallStates = ['CT', 'DC', 'DE', 'MA', 'MD', 'NH', 'NJ', 'RI', 'VT'];
