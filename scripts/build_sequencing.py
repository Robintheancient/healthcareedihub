#!/usr/bin/env python3
"""Builds public/data/codes/icd10cm/sequencing.json: which ICD-10-CM codes may be the main diagnosis.

The code lookup uses it to pick the claim examples it shows. Run it each October, after build_codes.py:

  python3 scripts/build_sequencing.py

Two official sources, both public:
  * Medicare Code Editor definitions (CMS): the lists "Manifestation codes not allowed as principal
    diagnosis" and "Unacceptable principal diagnosis codes". The editor covers inpatient hospital claims.
  * ICD-10-CM Official Guidelines (CMS/NCHS): the groups typed in below, with their section numbers.
    Read the new edition and check each one before changing EDITION.

Codes are stored as prefixes. A prefix is used only when every complete code under it is in the group,
so a code added mid-year inherits the rule of its family.
"""
import argparse, io, json, pathlib, re, urllib.request, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/data/codes/icd10cm/sequencing.json'
EDITION = 'FY 2027'
MCE = 'https://www.cms.gov/files/zip/fy2027-fr-definition-mce-v44.zip'

# Never the main diagnosis, in any setting.
SECOND = {
    'Z16': 'I.C.1.c',                                        # resistance to drugs follows the infection
    'R652': 'I.C.1.d', 'T8112': 'I.C.1.d',                   # severe sepsis, septic shock
    'Z331': 'I.C.21.c.3',                                    # pregnant state, incidental
    'Z37': 'I.C.21.c.11', 'Z3A': 'I.C.21.c.11',              # outcome of delivery, weeks of gestation
    'Z68': 'I.B.14', 'R4021': 'I.B.14', 'R4022': 'I.B.14', 'R4023': 'I.B.14', 'R4024': 'I.B.14', 'R297': 'I.B.14', 'Z283': 'I.B.14',
    **{f'Z{n}': 'I.B.14' for n in (55, 56, 57, 58, 59, 60, 62, 63, 64, 65)},   # social determinants of health
}
UNDERDOSING = 'I.C.19.e.5'                                   # found by their description
# Only the main diagnosis (I.C.21.c.15, and I.C.15.n for O80).
FIRST = ['O80', 'Z00', 'Z01', 'Z02', 'Z04', 'Z332', 'Z3181', 'Z3183', 'Z3184', 'Z34', 'Z38', 'Z39', 'Z40', 'Z42',
         'Z510', 'Z511', 'Z52', 'Z761', 'Z762', 'Z9912']
NOT_FIRST = {'Z006', 'Z529'}                                 # the exceptions that section names
# Status codes that add a fact about the patient (I.C.4.a.3, I.C.21.c.3). Not banned as the main diagnosis.
USUALLY_SECOND = ['Z79']
# The editor accepts this one when another diagnosis is on the claim.
MCE_CONDITIONAL = {'Z5189'}


def section(text, title):
    out = []
    for line in text[text.rindex(title):].splitlines()[1:]:
        m = re.match(r'\*?([A-Z]\d[0-9A-Z]{1,5})\*?\t', line)
        if m:
            out.append(m[1])
        elif re.match(r'(?:\d+|[A-Z])\. ', line):
            break
    return set(out)


def prefixes(group, complete):
    out = set()
    for code in group:
        for n in range(3, len(code) + 1):
            if all(c in group for c in complete if c.startswith(code[:n])):
                out.add(code[:n])
                break
    return sorted(out)


def main():
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument('--src', type=pathlib.Path, help='use this downloaded zip instead of the CMS address')
    a = a.parse_args()
    if a.src:
        data = a.src.read_bytes()
    else:
        req = urllib.request.Request(MCE, headers={'User-Agent': 'Mozilla/5.0 (compatible; code-table-update)'})
        data = urllib.request.urlopen(req, timeout=120).read()
    z = zipfile.ZipFile(io.BytesIO(data))
    text = z.read(next(n for n in z.namelist() if n.endswith('.txt'))).decode('cp1252')

    release = next(r for r in json.loads((ROOT / 'src/data/code-releases.json').read_text())['icd10cm'] if r['label'] == EDITION)
    names = {}
    for f in (ROOT / 'public/data/codes/icd10cm' / release['id']).glob('*.txt'):
        for line in f.read_text().splitlines():
            code, bill, name = line.split('\t')[:3]
            if bill == '1':
                names[code] = name
    complete = sorted(names)
    under = lambda ps: {c for c in complete if c.startswith(tuple(ps))}

    manifestation = section(text, 'Manifestation codes not allowed as principal diagnosis')
    unacceptable = section(text, 'Unacceptable principal diagnosis codes')
    unknown = (manifestation | unacceptable) - set(complete)
    if unknown or len(manifestation) < 300 or len(unacceptable) < 2000:
        raise SystemExit(f'Check the CMS file: {len(manifestation)} + {len(unacceptable)} codes, not in our table: {sorted(unknown)[:9]}')

    second = manifestation | under(SECOND) | {c for c in complete if 'classified elsewhere' in names[c].lower() or 'underdosing' in names[c].lower()}
    first = under(FIRST) - under(NOT_FIRST)
    usually = under(USUALLY_SECOND) - second
    if first & second:
        raise SystemExit(f'In two groups: {sorted(first & second)[:9]}')
    inpatient = unacceptable - second - usually - MCE_CONDITIONAL      # may overlap with first
    groups = {'second': second, 'first': first, 'usually': usually, 'inpatient': inpatient}
    OUT.write_text(json.dumps({'edition': EDITION, 'source': MCE, **{k: prefixes(v, complete) for k, v in groups.items()}}, separators=(',', ':')) + '\n')
    print(', '.join(f'{k} {len(v)}' for k, v in groups.items()), f'({OUT.stat().st_size:,} bytes)')


if __name__ == '__main__':
    main()
