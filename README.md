# healthcareedihub

Source for the book's website and knowledge hub: payer-side U.S. healthcare EDI, in plain English and X12.

Static site built with [Astro](https://astro.build), deployed to GitHub Pages by GitHub Actions. It moves to AWS (private S3 + CloudFront) before anything is sold on it.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:4321/
npm run build && npm run check:links
```

## Where things live

| Path | What |
|---|---|
| `src/config.ts` | Site name and header brand, author, book title, `noindex` and `preview` switches. Change names here only. |
| `src/layouts/Base.astro` | Head (SEO, canonical, CSP meta, JSON-LD), header, footer notices |
| `src/pages/` | One file per page. `b/1/[ch].astro` renders every chapter companion at the permanent `/b/1/NN/` addresses used by the book's QR codes |
| `src/data/transactions.ts` | The six pages under `/transactions/` (one per core transaction) |
| `src/data/training.ts` | Formats, topics, sample agendas, questions and steps on `/corporate-training/`. The inquiry form there posts to the same Formspree form as `/contact/` |
| `src/data/career-jobs.ts` | The job cards on `/career/`. The PDF in `public/career/` has the same words: change both together. The career guide names this address, so never move it |
| `src/data/next-steps.ts` | The "Next step" links at the bottom of each page |
| `scripts/build_companions.py` | Generates `src/data/companions.json` (all chapter companions) from the newest chapter + online-extras drafts, merged with `src/data/companion-overrides.json`. Holds any answer with `[VERIFY]` or a question/answer count mismatch; see `scripts/companions-report.txt` |
| `src/pages/robots.txt.ts` | Asks AI training and bulk-data crawlers to stay out; search engines, AI search and link previews stay allowed. The list is at the top of the file, and `check-dist.mjs` fails the build if Google, Bing or a link preview bot gets blocked |
| `src/data/jane.ts` | Single source for Jane's claim facts (timeline, playbooks). Update from the master case file |
| `src/data/glossary.ts` + `src/components/Term.astro` | Plain-English glossary and tap-to-open definitions (HTML popover, no script) |
| `src/data/playbooks.ts` | Playbook list for the index page |
| `src/content/*.html` + `src/styles/chapters/*.css` | Imported book chapters (generated, see below) |
| `scripts/import_chapter.py` | Imports a reviewed chapter HTML and strips editorial notes, `[VERIFY]` tags and draft sections |
| `scripts/build_codes.py` | Builds the `/free/code-lookup/` tables (`public/data/codes/`, `src/data/code-releases.json`) from the official CMS files. `.github/workflows/code-tables.yml` runs it weekly and opens an issue when CMS posts a new file |
| `scripts/build_sequencing.py` | Builds `public/data/codes/icd10cm/sequencing.json`: which diagnoses may be listed first, from CMS's Medicare Code Editor lists and the official ICD-10-CM guidelines. Update it each October; `check-dist.mjs` fails when a newer ICD-10-CM year is loaded without it |
| `public/data/codes/everyday-terms.json` | Everyday words and the medical wording they search for (ours; add more any time) |
| `public/js/edi-check-core.js` + `edi-checker.js` | `/free/edi-file-checker/`. Pasted files must never leave the browser: the page uses `privatePage` in Base.astro (no analytics, all connections blocked) and `check-dist.mjs` enforces it. Tests: `npm test` |
| `public/js/edi-compare-core.js` + `edi-compare.js` | `/free/edi-file-compare/`. Reads files with `edi-check-core.js`, lines the segments up and lists what differs. Same privacy rules and build checks as the file checker |
| `public/js/who-pays-core.js` + `who-pays-what.js` | `/free/who-pays-what/`. Splits a bill into plan payment, member share and write-off, in whole cents. Same privacy rules and build checks as the file checker |
| `public/js/edi-835-core.js` + `edi-835.js` | `/free/835-to-spreadsheet/`. Reads an 835 with `edi-check-core.js` and writes .xlsx or .csv in the browser, with no library. Code numbers only, no X12 code meanings. Same privacy rules and build checks as the file checker |
| `public/js/edi-ack-core.js` + `edi-ack.js` | `/free/rejection-reader/`. Reads TA1, 999, 997, 277CA, 824, 271 and 278 answers with `edi-check-core.js` and explains each rejection. Code meanings are our own words, for common codes only; others show the number. Same privacy rules and build checks as the file checker |
| `public/js/test-files-core.js` + `test-files.js` | `/free/test-file-maker/`. Builds matched 834, 837P and 835 test files for made-up people. The same settings always give the same files. ISA15 is always T, with no SSNs and no CPT codes. Same privacy rules and build checks as the file checker |
| `src/data/federal-spending.json` + `src/data/spending.ts` | Figures behind the home page charts (`SpendingCharts.astro`, `public/js/spending-charts.js`). CMS posts new Medicare figures each December and new Medicaid state figures each year: update the JSON, then the titles and dates. `npm test` checks the totals and titles. `scripts/build_us_map.cjs` redraws the state outlines |
| `src/data/data-charts.ts` + `src/layouts/DataPage.astro` | The interactive data pages under `/research/data/`: one entry and one page per chart. For a new page, run `npm run build`, then `node scripts/make-og-research.mjs data-<slug>` for its share image. When the data changes, update `years`, `updated` and `dataset` (the label for Google Dataset Search) here |
| `scripts/build_national_spending.py` | Rebuilds `src/data/national-spending.json` (where the dollar goes, who pays) from the CMS file posted each December |
| `scripts/build_claim_denials.py` | Rebuilds `src/data/claim-denials.json` from the CMS Transparency in Coverage files, posted each fall |
| `scripts/build_research_data.py` | Rebuilds the Medicare enrollment, health coverage and Medicare drug files. Download links are at the top of the script |
| `src/data/improper-payments.json` + `src/data/leading-causes.json` | Typed in from the CMS CERT report (December) and the CDC data brief (each year). `npm test` checks that they add up |
| `scripts/check-dist.mjs` | CI gate: one H1, title, description, canonical, no editorial tags, no third-party scripts, every internal link and #anchor resolves |
| `accounts/` | Member accounts service (Google sign-in, member table, private premium files) on AWS. Setup steps in `accounts/README.md` |
| `scripts/requirements.txt` | Python deps for the local chapter import (`pip install -r scripts/requirements.txt`) |

## Secret scan

Every build looks for passwords, keys and tokens in the commits behind it and in the finished site (`.github/workflows/deploy.yml`, using Betterleaks). A hit fails the `build` check, so the change can't be merged or go live. The log names the file and commit but hides the value.

- **It's a real secret:** cancel it at the service that issued it and create a new one first. Deleting it from the file isn't enough, because it stays in git history. Then move the work to a fresh branch without that commit.
- **It's a false alarm:** add its fingerprint to `.github/secret-scan-ignore`, with a comment saying what it is.
- **Updating the scanner:** Dependabot doesn't cover it. Every few months, change the version and digest in `deploy.yml`.

## Content rules (this repo is public)

1. **Never commit manuscripts, drafts, course files or lab packs.** Anything pushed stays in git history even if deleted later.
2. **No X12 implementation-guide text.** Element IDs and code values may appear when explained in our own words (decision 2026-12-10, same rule as the print book). Never copy guide wording, tables or descriptions.
3. **No CPT/CDT descriptors.** Code numbers only, used for illustration.
4. **Synthetic data only.** Every person, organization, ID and file is fictional.
5. **Provider Taxonomy** is © American Medical Association, used under NUCC's permission accepted 2026-12-22. It ends 2029-12-22: renew or remove it. Keep the notices, never edit the text.
6. No open-source licence is granted: all content is © Indusvector LLC (`SITE.owner`), all rights reserved. The author byline stays Mohan Bhupathiraju.

## Decisions

- **System fonts on purpose.** No web fonts ship: zero font downloads and the fastest first paint. The plan's named fonts (Space Grotesk, Inter, JetBrains Mono) are dropped.
- **Google Analytics 4** (since 2026-12-12): `SITE.gaId` in `src/config.ts` (empty string turns it off). Loaded from first-party `public/js/ga.js` (CSP allows only Google's tag and collection hosts); Google signals and ad personalization off; skipped for Global Privacy Control and for the opt-out button on /privacy/. Disclosed on the Privacy page.
- **Companions hold Q&As and answer keys only.** No chapter text (KDP Select exclusivity) and no QA/UAT test tables (paid course material).
- **Rebuild companions in one run** when chapters are frozen: `python3 scripts/build_companions.py <project-files folder>` (default `/mnt/project-files`) then `npm run build`.

- **Member accounts** (December 2026): free pages never need an account. `SITE.accountsApi` in `src/config.ts` is the on/off switch for every sign-in link, the member lists and the matching Privacy and Terms sections.
- **Premium files never go in this repo or in the site build.** Anything here is public. They go in the private S3 bucket.

## Custom domain: healthcareedihub.com

- Registered on Amazon Route 53 (Dec 10, 2026; auto-renew on). DNS lives in the Route 53 hosted zone.
- Apex A/AAAA records point to the GitHub Pages IPs; `www` is a CNAME to `robintheancient.github.io`.
- The domain is set in repo Settings > Pages (`public/CNAME` is kept for reference; an Actions deploy ignores it) and verified in the account's Pages settings to block takeover.
- `astro.config.mjs` defaults to `https://healthcareedihub.com` with base `/`. Old `github.io/edi-knowledge-hub/` links redirect.
- Enforce HTTPS is on (2026-12-11); `noindex: false`, so robots.txt lists the sitemap.
- QR codes must use the custom domain, never `github.io`.
