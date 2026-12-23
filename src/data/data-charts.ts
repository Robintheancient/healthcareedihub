// Interactive data pages, in the order they are listed. `path` pages use layouts/DataPage.astro.
export interface DataChart {
  path: string; name: string; blurb: string; years: string; source: string; thumb: 'dollar' | 'stack' | 'denials' | 'bars' | 'map' | 'causes' | 'lines' | 'cover' | 'drugs' | 'deaths';
  tag: string;          // browser title, 41 characters at most
  description: string;  // search description, 160 at most
  lede: string; updated: string;
  related: string[];    // three other charts, by the last part of their address
}
export const dataCharts: DataChart[] = [
  {
    path: '/research/data/where-healthcare-dollar-goes/', related: ['who-pays-for-healthcare', 'medicare-spending-by-year', 'highest-cost-medicare-drugs'], thumb: 'dollar', source: 'CMS', years: '1960 to 2025', updated: 'December 16, 2026',
    name: 'Where each healthcare dollar goes', tag: 'Where Each U.S. Healthcare Dollar Goes',
    blurb: 'Pick hospitals, doctors, drugs or insurance overhead to see its share, its growth and who pays for it.',
    description: 'Interactive chart: how each U.S. healthcare dollar splits across hospitals, doctors, drugs and more, 1960 to 2025, and who pays for each part. CMS data.',
    lede: 'Split one dollar of U.S. health spending into its parts. Pick a part to see what it covers, how fast it is growing and who pays for it.',
  },
  {
    path: '/research/data/who-pays-for-healthcare/', related: ['where-healthcare-dollar-goes', 'health-insurance-coverage-by-state', 'medicaid-spending-by-state'], thumb: 'stack', source: 'CMS', years: '1960 to 2025', updated: 'December 16, 2026',
    name: 'Who pays for healthcare', tag: 'Who Pays for U.S. Healthcare, 1960–2025',
    blurb: 'Slide from 1960 to today and watch the bill move from patients to private plans, Medicare and Medicaid.',
    description: 'Interactive chart: who pays for U.S. healthcare. See the shares paid by patients, private insurance, Medicare and Medicaid every year from 1960 to 2025.',
    lede: 'Slide through the years and watch the bill move from patients to private insurance, Medicare and Medicaid.',
  },
  {
    path: '/research/data/marketplace-claim-denials/', related: ['health-insurance-coverage-by-state', 'improper-medicare-payments', 'medicare-advantage-by-state'], thumb: 'denials', source: 'CMS', years: '2022 to 2025', updated: 'October 22, 2026',
    name: 'Marketplace claim denial rates', tag: 'Marketplace Claim Denial Rates by State',
    blurb: 'Filter by state or insurer to see the share of in-network claims denied on HealthCare.gov plans.',
    description: 'Interactive chart: how often HealthCare.gov insurers denied in-network claims, by state and insurer, 2022 to 2025, plus the reasons given. CMS data.',
    lede: 'Pick a state or search for an insurer to see how often in-network claims were denied, and why.',
  },
  {
    path: '/research/data/medicare-spending-by-year/', related: ['medicare-advantage-by-state', 'improper-medicare-payments', 'highest-cost-medicare-drugs'], thumb: 'bars', source: 'CMS', years: '1987 to 2025', updated: 'December 16, 2026',
    tag: 'Medicare Spending by Year, 1987–2025',
    description: 'Interactive chart of Medicare spending from 1987 to 2025: total and per enrollee, with the change each year. Official CMS data, with the full table.',
    lede: 'Slide through the years, and switch between total spending and spending per person enrolled.',
    name: 'Medicare spending by year', blurb: 'Slide through the years and switch between total spending and spending per enrollee.',
  },
  {
    path: '/research/data/medicaid-spending-by-state/', related: ['health-insurance-coverage-by-state', 'who-pays-for-healthcare', 'medicare-spending-by-year'], thumb: 'map', source: 'CMS', years: 'fiscal year 2025', updated: 'October 26, 2026',
    tag: 'Medicaid Spending by State, 2025',
    description: 'Interactive map of Medicaid spending by state for fiscal year 2025: total, per resident and federal share. Compare any two states. Official CMS data.',
    lede: 'Click a state on the map, or pick two states to compare.',
    name: 'Medicaid spending by state', blurb: 'Click a state on the map and compare two states on total, per resident and federal share.',
  },
  {
    path: '/research/data/improper-medicare-payments/', related: ['marketplace-claim-denials', 'medicare-spending-by-year', 'medicare-advantage-by-state'], thumb: 'causes', source: 'CMS', years: '2016 to 2026', updated: 'December 1, 2026',
    name: 'Improper Medicare payments', tag: 'Improper Medicare Payments by Year',
    blurb: 'Switch years to see how much of Original Medicare’s spending didn’t meet the rules, and why.',
    description: 'Interactive chart: improper Medicare payment rate and causes by year, 2016 to 2026, plus the settings with the most errors. Official CMS data.',
    lede: 'Slide through the years to see the improper payment rate and what caused it.',
  },
  {
    path: '/research/data/medicare-advantage-by-state/', related: ['medicare-spending-by-year', 'health-insurance-coverage-by-state', 'improper-medicare-payments'], thumb: 'lines', source: 'CMS', years: '2013 to 2026', updated: 'November 24, 2026',
    name: 'Medicare Advantage vs. Original Medicare', tag: 'Medicare Advantage Enrollment by State',
    blurb: 'Compare how many people chose a private plan in any two states, year by year.',
    description: 'Interactive map: Medicare Advantage vs. Original Medicare enrollment by state, 2013 to 2026. Compare any two states and see the trend. CMS data.',
    lede: 'Slide through the years on the map, or pick two states to compare their enrollment.',
  },
  {
    path: '/research/data/health-insurance-coverage-by-state/', related: ['marketplace-claim-denials', 'medicare-advantage-by-state', 'medicaid-spending-by-state'], thumb: 'cover', source: 'Census Bureau', years: '2008 to 2025', updated: 'October 29, 2026',
    name: 'How Americans are insured', tag: 'Uninsured Rate and Coverage by State',
    blurb: 'Compare states on the uninsured rate, employer plans, Medicaid, Medicare and more.',
    description: 'Interactive map: uninsured rate and health insurance coverage by state, 2008 to 2025. Compare employer plans, Medicaid and Medicare. Census data.',
    lede: 'See the uninsured rate for every state, and compare any two on the type of coverage people have.',
  },
  {
    path: '/research/data/highest-cost-medicare-drugs/', related: ['medicare-spending-by-year', 'where-healthcare-dollar-goes', 'leading-causes-of-death'], thumb: 'drugs', source: 'CMS', years: '2020 to 2024', updated: 'June 25, 2026',
    name: 'Highest-cost Medicare drugs', tag: 'Highest-Cost Medicare Drugs, 2020–2024',
    blurb: 'Sort the top drugs by total cost or by cost per patient, in Part D and Part B.',
    description: 'Interactive ranking: the highest-cost Medicare drugs by total spending or cost per patient, Part D and Part B, 2020 to 2024. Official CMS data.',
    lede: 'Sort by total cost or cost per patient. Switch between pharmacy drugs and drugs given in a doctor’s office.',
  },
  {
    path: '/research/data/leading-causes-of-death/', related: ['highest-cost-medicare-drugs', 'where-healthcare-dollar-goes', 'health-insurance-coverage-by-state'], thumb: 'deaths', source: 'CDC', years: '2011 to 2024', updated: 'September 29, 2026',
    name: 'Leading causes of death', tag: 'Leading Causes of Death by Year',
    blurb: 'Slide through the years to see the top ten change, including COVID-19’s rise and fall.',
    description: 'Interactive chart: the ten leading causes of death in the United States each year, 2011 to 2024, by number of deaths and death rate. CDC data.',
    lede: 'See what two of the biggest causes cost to treat, then slide through the years to watch the top ten change.',
  },
];
