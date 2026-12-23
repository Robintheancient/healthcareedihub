#!/usr/bin/env python3
"""Rebuild src/data/claim-denials.json from CMS's Transparency in Coverage public use files.

Source: https://www.cms.gov/marketplace/resources/data/public-use-files (needs openpyxl)
Each plan year's file reports claims from two years earlier: the PY2027 file holds calendar year 2025.
Download and unzip each year's Transparency in Coverage PUF, then list the workbooks oldest first:
    python3 -I scripts/build_claim_denials.py 2022=<PY2024.xlsx> 2023=<PY2025.xlsx> 2024=<PY2026.xlsx> 2025=<PY2027.xlsx>
CMS posts a new file each fall. Afterwards run `npm test` and update the page's titles and dates.
"""
import json
import pathlib
import sys

MAX_RATE = 0.8      # a higher rate is left out, totals included, as a likely reporting error; the page says how many
MIN_CLAIMS = 1000   # insurers need more than this many in-network claims, the same cut-off KFF uses
REASONS = [         # latest file only: in-network denials by the reason the insurer gave
    ("Administrative reason", "Administrative_Reason"),
    ("Service not covered by the plan", "Services_Excluded"),
    ("No referral or prior authorization", "Referral_Required"),
    ("Member not covered on that date", "Member_Not_Covered"),
    ("Not medically necessary", "Not_Medically_Necessary"),
    ("Benefit limit reached", "Benefit_Limit_Reached"),
    ("Investigational, experimental or cosmetic", "Investigational"),
    ("Other reason, not specified", "Denied_Other"),
]


def number(v):
    """CMS uses *, **, *** and N/A for missing, suppressed and not required; some counts are stored as text."""
    if isinstance(v, (int, float)):
        return int(v)
    s = str(v or "").replace(",", "").strip()
    return int(s) if s.isdigit() else None


def read(path, sheet="Ind QHP"):
    import openpyxl
    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    rows = book[next(n for n in book.sheetnames if n.endswith(sheet))].iter_rows(values_only=True)
    head = next([str(h or "").strip() for h in r] for r in rows if "Issuer_ID" in r)
    return head, [r for r in rows if r[head.index("Issuer_ID")]]


def col(head, *words):
    return next(i for i, h in enumerate(head) if all(w.lower() in h.lower() for w in words))


def dental_claims(path):
    """In-network claims under each insurer's stand-alone dental plans. An insurer's own total covers all its plans, dental included."""
    head, rows = read(path, "Ind SADP")
    st, iid = head.index("State"), head.index("Issuer_ID")
    cols = [i for i, h in enumerate(head) if h.startswith("Plan_Number_Claims_Received") and "in_network" in h.lower()]
    assert cols, path
    n = {}
    for r in rows:
        n[r[st], str(r[iid])] = n.get((r[st], str(r[iid])), 0) + sum(number(r[i]) or 0 for i in cols)
    return n


def main(args):
    files = dict(a.split("=", 1) for a in args)
    years = sorted(int(y) for y in files)
    insurers, out, left_out, dental_only = {}, {}, [0] * len(years), set()
    for n, year in enumerate(years):
        head, rows = read(files[str(year)])
        st, name, iid = head.index("State"), head.index("Issuer_Name"), head.index("Issuer_ID")
        got, no, ogot, ono = (col(head, w) for w in ("Issuer_Claims_Received_In", "Issuer_Claims_Denied_In", "Issuer_Claims_Received_Out", "Issuer_Claims_Denied_Out"))
        seen, dropped, dental = {}, set(), dental_claims(files[str(year)])
        for r in rows:   # insurer totals repeat on every plan row
            key, v = (r[st], str(r[iid])), tuple(number(r[i]) for i in (got, no, ogot, ono))
            assert seen.setdefault(key, v) == v, (year, key)
            label = " ".join(str(r[name]).split())
            if v[0] and dental.get(key, 0) >= v[0]:
                dental_only.add((year, *key))   # sells medical plans too, but every claim it reported was dental
            elif v[0] and v[0] > MIN_CLAIMS and v[1] is not None and v[1] / v[0] > MAX_RATE:
                dropped.add(key)
            elif v[0] and v[0] > MIN_CLAIMS and v[1] is not None:
                insurers.setdefault(key, {"v": [None] * len(years)}).update(name=label.title() if label.isupper() else label)
                insurers[key]["v"][n] = [v[0], v[1]]
        left_out[n] = len(dropped)
        oon = [v for v in seen.values() if v[2] and v[3] is not None]
        out[year] = [sum(v[2] for v in oon), sum(v[3] for v in oon)]
    # Reasons and appeals, latest year.
    reasons = []
    for label, word in REASONS:
        cols = [i for i, h in enumerate(head) if h.startswith("Plan_Number_Claims_Denied") and word in h and h.endswith("In_Network")]
        assert cols, word
        reasons.append([label, sum(number(r[i]) or 0 for r in rows for i in cols)])
    filed, won = head.index("Issuer_Internal_Appeals_Claims_Filed"), head.index("Issuer_Number_Internal_Appeals_Claims_Overturned")
    per = {(r[st], r[iid]): (number(r[filed]), number(r[won])) for r in rows}.values()
    both = [p for p in per if None not in p]
    data = {
        "years": years, "minClaims": MIN_CLAIMS, "leftOut": left_out,
        "insurers": [[k[0], v["name"], v["v"]] for k, v in sorted(insurers.items(), key=lambda x: (x[0][0], x[1]["name"]))],
        "outOfNetwork": [out[y] for y in years], "reasons": reasons,
        "appeals": {"filed": sum(p[0] or 0 for p in per), "decidedFiled": sum(p[0] for p in both), "overturned": sum(p[1] for p in both)},
    }
    target = pathlib.Path(__file__).resolve().parent.parent / "src/data/claim-denials.json"
    target.write_text(json.dumps(data, separators=(",", ":")).replace('],["', '],\n["') + "\n")
    for n, y in enumerate(years):
        v = [i["v"][n] for i in insurers.values() if i["v"][n]]
        print(y, len(v), "insurers", sum(a for a, _ in v), "received", f"{100 * sum(b for _, b in v) / sum(a for a, _ in v):.2f}% denied")
    print("left out, dental claims only:", sorted(dental_only))
    print(data["reasons"], data["appeals"], data["outOfNetwork"])


main(sys.argv[1:])
