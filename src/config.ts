// One place for names that are not decided yet. Change here, rebuild, done.
export const SITE = {
  name: 'HealthcareEDIHub',          // brand = domain healthcareedihub.com
  // Header logo: three parts, middle one in the accent color.
  brand: ['Healthcare', 'EDI', 'Hub'] as const,
  // Short line under the header logo (hidden on narrow phones).
  headerTagline: 'From enrollment to payment. Healthcare EDI, decoded.',
  tagline: 'Follow one claim from the payer\'s perspective, in plain English and in X12.',
  author: 'Mohan Bhupathiraju',
  // Byline for Research articles (an Organization, not a person). Mohan, 2026-12-12.
  researchByline: 'HealthcareEDIHub Research Team',
  // Author bio, verbatim from Mohan (2026-12-31). Shown on About and Book pages.
  authorBioParas: [
      "Mohan Bhupathiraju has more than 20 years of experience in U.S. healthcare payer technology, spanning solution architecture, software quality, implementation, and delivery of member enrollment, claims adjudication, and payment systems.",
      "His experience spans more than a dozen payers, including national carriers, Blue Cross Blue Shield organizations, Medicare Advantage and Medicaid managed care plans, and dental insurers, as well as payer technology vendors.",
      "A veteran of the HIPAA 5010 and ICD-10 migrations, he holds a bachelor’s degree in engineering, along with PMP, PMI-ACP, and PAHM credentials."
  ],
  get authorBio() { return this.authorBioParas.join(' '); },
  // Copyright holder and site operator (author stays the byline).
  owner: 'Indusvector LLC',
  bookTitle: 'U.S. Healthcare EDI & Payer Operations',
  bookSubtitle: 'A Payer-Side Guide to Enrollment, Claims Adjudication, and Payment',
  // Inbox behind the contact form (not shown on the site; the /contact/ form is the public route).
  contactEmail: 'hello@healthcareedihub.com',
  // Official profiles: footer links on every page, and "sameAs" in the Organization data on About.
  social: [
    { name: 'LinkedIn', url: 'https://www.linkedin.com/company/healthcareedihub' },
    { name: 'X', url: 'https://x.com/Healthcareedi' },
    { name: 'YouTube', url: 'https://www.youtube.com/@HealthcareEDIHub' },
  ],
  // Formspree form ID for /contact/ (the part after formspree.io/f/). '' = form shows but is off.
  contactFormId: 'maejjbrz',
  // false = search engines may index (HTTPS enforced on healthcareedihub.com, 2026-12-11).
  noindex: false,
  lastReviewed: '2026-12-23',
  // Google Analytics 4 measurement ID ('' turns analytics off site-wide).
  gaId: 'G-K5Q6R3XDTB',
  privacyUpdated: '2026-12-25',
  termsUpdated: '2026-12-23',
  // Email sign-ups (Kit free plan). Paste the form's number from Kit, e.g. '1234567'.
  // While empty, sign-up boxes show but the button is off with "opens soon".
  signup: { provider: 'Kit', formId: '10334928' },
  // Member accounts (Google sign-in, see accounts/README.md). Live since 2026-12-22. Set to '' to switch sign-in off:
  // then there are no sign-in links anywhere, and the Privacy page says the site has no accounts.
  // When termsUpdated (above) changes, set TERMS_VERSION in accounts/src/terms.mjs to the same date (check-dist fails if they differ).
  accountsApi: 'https://api.healthcareedihub.com',
  // true = Courses sits inside Premium Library (no top-menu item; /courses/ still works, under Premium Library).
  // false = Courses is its own top-menu item again (Mohan, 2026-12-23: "for now").
  coursesInLibrary: true,
};
