// Interactive data pages, in the order they are listed. `path` pages use layouts/DataPage.astro.
export interface DataChart {
  path: string; name: string; blurb: string; years: string; source: string; thumb: 'dollar' | 'stack' | 'denials' | 'bars' | 'map';
  tag: string;          // browser title, 41 characters at most
  description: string;  // search description, 160 at most
  lede: string; updated: string;
}
export const dataCharts: DataChart[] = [
  {
    path: '/research/data/where-healthcare-dollar-goes/', thumb: 'dollar', source: 'CMS', years: '1960 to 2025', updated: 'December 16, 2026',
    name: 'Where each healthcare dollar goes', tag: 'Where Each U.S. Healthcare Dollar Goes',
    blurb: 'Pick hospitals, doctors, drugs or insurance overhead to see its share, its growth and who pays for it.',
    description: 'Interactive chart: how each U.S. healthcare dollar splits across hospitals, doctors, drugs and more, 1960 to 2025, and who pays for each part. CMS data.',
    lede: 'Split one dollar of U.S. health spending into its parts. Pick a part to see what it covers, how fast it is growing and who pays for it.',
  },
  {
    path: '/research/data/who-pays-for-healthcare/', thumb: 'stack', source: 'CMS', years: '1960 to 2025', updated: 'December 16, 2026',
    name: 'Who pays for healthcare', tag: 'Who Pays for U.S. Healthcare, 1960–2025',
    blurb: 'Slide from 1960 to today and watch the bill move from patients to private plans, Medicare and Medicaid.',
    description: 'Interactive chart: who pays for U.S. healthcare. See the shares paid by patients, private insurance, Medicare and Medicaid every year from 1960 to 2025.',
    lede: 'Slide through the years and watch the bill move from patients to private insurance, Medicare and Medicaid.',
  },
  {
    path: '/research/data/marketplace-claim-denials/', thumb: 'denials', source: 'CMS', years: '2022 to 2025', updated: 'October 22, 2026',
    name: 'Marketplace claim denial rates', tag: 'Marketplace Claim Denial Rates by State',
    blurb: 'Filter by state or insurer to see the share of in-network claims denied on HealthCare.gov plans.',
    description: 'Interactive chart: how often HealthCare.gov insurers denied in-network claims, by state and insurer, 2022 to 2025, plus the reasons given. CMS data.',
    lede: 'Pick a state or search for an insurer to see how often in-network claims were denied, and why.',
  },
  {
    path: '/research/data/medicare-spending-by-year/', thumb: 'bars', source: 'CMS', years: '1987 to 2025', updated: 'December 16, 2026',
    tag: 'Medicare Spending by Year, 1987–2025',
    description: 'Interactive chart of Medicare spending from 1987 to 2025: total and per enrollee, with the change each year. Official CMS data, with the full table.',
    lede: 'Slide through the years, and switch between total spending and spending per person enrolled.',
    name: 'Medicare spending by year', blurb: 'Slide through the years and switch between total spending and spending per enrollee.',
  },
  {
    path: '/research/data/medicaid-spending-by-state/', thumb: 'map', source: 'CMS', years: 'fiscal year 2025', updated: 'October 26, 2026',
    tag: 'Medicaid Spending by State, 2025',
    description: 'Interactive map of Medicaid spending by state for fiscal year 2025: total, per resident and federal share. Compare any two states. Official CMS data.',
    lede: 'Click a state on the map, or pick two states to compare.',
    name: 'Medicaid spending by state', blurb: 'Click a state on the map and compare two states on total, per resident and federal share.',
  },
];
