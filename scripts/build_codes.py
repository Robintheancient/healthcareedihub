#!/usr/bin/env python3
"""Build the data behind /free/code-lookup/ from the official CMS code files.

  python3 scripts/build_codes.py            # check CMS, rebuild if there is a newer release
  python3 scripts/build_codes.py --from DIR # use zips already downloaded into DIR (same file names as on CMS)

Reads the two CMS pages that list the files, keeps the release in effect today plus any
later one already published, and writes:
  public/data/codes/<set>/<release>/*.txt   one line per code (tab separated), split so phones load less
  src/data/code-releases.json               which releases exist and the dates each one covers

The page picks the release by today's date, so a new quarter takes over with no deploy.

Licensing: only ICD-10-CM (US government) and HCPCS Level II (CMS) are built. CMS leaves CPT and
CDT codes out of the HCPCS file; this script also refuses them, so neither can reach this public repo.
Standard library only. Raw downloads are never written into the repo.
"""
import argparse, datetime as dt, io, json, pathlib, re, shutil, sys, urllib.error, urllib.request, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/data/codes'
RELEASES = ROOT / 'src/data/code-releases.json'
CMS = 'https://www.cms.gov'
PAGES = {
    'icd10cm': f'{CMS}/medicare/coding-billing/ICD-10-codes',
    'hcpcs': f'{CMS}/medicare/coding/hcpcsreleasecodesets/hcpcs-quarterly-update',
}
MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
          'september', 'october', 'november', 'december']
ICD = re.compile(r'^[A-Z](?:[0-9][0-9A-Z]|[A-Z][0-9])[0-9A-Z]{0,4}$')   # QA0 (FY 2027) has a letter second
HCPCS = re.compile(r'^[A-CE-V][0-9]{4}$')          # no D codes (CDT) and no all-digit codes (CPT)
MODIFIER = re.compile(r'^[A-Z][A-Z0-9]$')          # all-digit modifiers belong to CPT
MAX_ZIP = 80_000_000


def fetch(url):
    if not url.startswith(CMS + '/'):
        raise SystemExit(f'refusing non-CMS address {url}')
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; code-table-update)'})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read(MAX_ZIP + 1)
    if len(data) > MAX_ZIP:
        raise SystemExit(f'{url} is larger than expected')
    return data


def find_releases(kind, html):
    """[(release id, label, start date, zip url)] for every file listed on the CMS page."""
    found = {}
    if kind == 'hcpcs':
        for m in re.finditer(r'/files/zip/((%s)-(\d{4})-alpha-numeric-hcpcs-file[\w-]*\.zip)' % '|'.join(MONTHS), html):
            start = dt.date(int(m[3]), MONTHS.index(m[2]) + 1, 1)
            found[start] = (f'{m[2].title()} {m[3]}', f'{CMS}/files/zip/{m[1]}')
    else:
        # October file: 2027-code-descriptions-tabular-order.zip = fiscal year 2027, from October 1, 2026.
        for m in re.finditer(r'/files/zip/((\d{4})-code-descriptions-tabular-order[\w-]*\.zip)', html):
            found[dt.date(int(m[2]) - 1, 10, 1)] = (f'FY {m[2]}', f'{CMS}/files/zip/{m[1]}')
        for m in re.finditer(r'/files/zip/(april-1-(\d{4})-code-descriptions-tabular-order[\w-]*\.zip)', html):
            found[dt.date(int(m[2]), 4, 1)] = (f'FY {m[2]}, April update', f'{CMS}/files/zip/{m[1]}')
    return [(s.strftime('%Y-%m'), lab, s, url) for s, (lab, url) in sorted(found.items())]


def member(data, pattern):
    """Text of the one file in the zip whose name matches (looks inside nested zips too)."""
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for info in z.infolist():
            name = info.filename.rsplit('/', 1)[-1]
            if info.file_size > 200_000_000:
                raise SystemExit(f'{name} is larger than expected')
            if re.search(pattern, name, re.I):
                raw = z.read(info)
                try:
                    return raw.decode('utf-8-sig')
                except UnicodeDecodeError:
                    return raw.decode('cp1252')
        for info in z.infolist():
            if info.filename.lower().endswith('.zip'):
                text = member(z.read(info), pattern)
                if text:
                    return text
    return None


def clean(s):
    return re.sub(r'\s+', ' ', s).strip()


def parse_icd(text):
    """Order file, fixed width: code 7-13, billable flag 15, short title 17-76, long title 78 on."""
    rows = []
    for line in text.splitlines():
        if not line.strip():
            continue
        code, flag, title = line[6:13].strip(), line[14:15], clean(line[77:])
        if not ICD.match(code) or flag not in '01' or not title:
            raise SystemExit(f'unexpected ICD-10-CM line: {line[:90]!r}')
        rows.append((code, flag, title))
    return rows


def iso(s):
    return f'{s[:4]}-{s[4:6]}-{s[6:8]}' if re.match(r'^\d{8}$', s) else ''


def parse_hcpcs(text):
    """Fixed width: code 1-5, sequence 6-10, record type 11 (3 code, 4 more text, 7 modifier, 8 more text),
    long text 12-91, code added 269-276, last change in effect 277-284, ended 285-292."""
    rows, skipped = [], 0
    for line in text.splitlines():
        if not line.strip():
            continue
        code, rec, part = line[:5].strip(), line[10:11], line[11:91]
        if rec in '37':
            ok = (HCPCS if rec == '3' else MODIFIER).match(code)
            if not ok:
                skipped += 1
                rows.append(None)
                continue
            rows.append([code, 'm' if rec == '7' else 'c', part, iso(line[268:276]), iso(line[284:292])])
        elif rec in '48' and rows:
            if rows[-1] is not None:
                if rows[-1][0] != code:
                    raise SystemExit(f'text line for {code} follows {rows[-1][0]}')
                rows[-1][2] += ' ' + part
        else:
            raise SystemExit(f'unexpected HCPCS line: {line[:60]!r}')
    if skipped:
        print(f'  left out {skipped} records that are not HCPCS Level II')
    return [(c, k, clean(t), a, e) for c, k, t, a, e in (r for r in rows if r)]


def write(kind, rid, rows):
    folder = OUT / kind / rid
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    groups = {}
    for r in rows:
        groups.setdefault(r[0][0].lower() if kind == 'icd10cm' else 'all', []).append(r)
    for name, rs in groups.items():
        (folder / f'{name}.txt').write_text('\n'.join('\t'.join(r).rstrip('\t') for r in rs) + '\n', encoding='utf-8')
    return sorted(groups)


def build(kind, rid, label, start, url, data):
    if kind == 'icd10cm':
        text = member(data, r'^icd10cm[-_]order[-_].*\.txt$')
        rows = parse_icd(text) if text else []
        counts = {'codes': len(rows), 'billable': sum(r[1] == '1' for r in rows)}
        floor = 90_000
    else:
        text = member(data, r'^HCPC\d{4}.*ANWEB.*\.txt$')
        rows = parse_hcpcs(text) if text else []
        counts = {'codes': sum(r[1] == 'c' for r in rows), 'modifiers': sum(r[1] == 'm' for r in rows)}
        floor = 7_000
    if len(rows) < floor or len({(r[0], r[1]) for r in rows}) != len(rows):
        raise SystemExit(f'{url}: {len(rows)} rows, some missing or repeated. The file layout may have changed.')
    parts = write(kind, rid, rows)
    print(f'  {kind} {rid} ({label}): {counts}')
    return {'id': rid, 'label': label, 'from': start.isoformat(), 'source': url, **counts, 'parts': parts}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from', dest='src', type=pathlib.Path)
    ap.add_argument('--today', type=dt.date.fromisoformat, default=dt.date.today())
    a = ap.parse_args()
    old = json.loads(RELEASES.read_text()) if RELEASES.exists() else {}
    new = {}
    for kind, page in PAGES.items():
        listed = find_releases(kind, fetch(page).decode('utf-8', 'replace'))
        current = [r for r in listed if r[2] <= a.today][-1:]
        if not current:
            raise SystemExit(f'no current {kind} release found on {page}. The page may have changed.')
        have = {r['id']: r for r in old.get(kind, [])}
        new[kind] = []
        for rid, label, start, url in current + [r for r in listed if r[2] > a.today]:
            known = have.get(rid)
            if known and known['source'] == url and (OUT / kind / rid).is_dir() and not a.src:
                new[kind].append(known)
                continue
            try:
                data = (a.src / url.rsplit('/', 1)[-1]).read_bytes() if a.src else fetch(url)
            except (OSError, urllib.error.URLError) as e:
                if start > a.today:      # CMS lists some files before they are posted
                    print(f'  {kind} {rid}: listed but not posted yet ({e})')
                    continue
                raise
            new[kind].append(build(kind, rid, label, start, url, data))
        keep = {r['id'] for r in new[kind]}
        for d in (OUT / kind).iterdir():
            if d.name not in keep:
                shutil.rmtree(d)
    if new == old:
        print('Already up to date.')
        return
    RELEASES.write_text(json.dumps(new, indent=2) + '\n')
    print('Updated. Review the changes, then open a pull request.')


if __name__ == '__main__':
    sys.exit(main())
