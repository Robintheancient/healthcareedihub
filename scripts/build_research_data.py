#!/usr/bin/env python3
"""Rebuild the data files behind three pages under /research/data/. Download the file from its official page, then run:

    python3 -I scripts/build_research_data.py enrollment <csv>       Medicare Monthly Enrollment
        https://data.cms.gov/summary-statistics-on-beneficiary-enrollment/medicare-and-medicaid-reports/medicare-monthly-enrollment
    python3 -I scripts/build_research_data.py coverage <xlsx>        Census table HIC-4_ACS (each fall)
        https://www.census.gov/data/tables/time-series/demo/health-insurance/historical-series/hic.html
    python3 -I scripts/build_research_data.py drugs <part D csv> <part B csv>   Medicare spending by drug (each spring)
        https://data.cms.gov/summary-statistics-on-use-and-payments/medicare-medicaid-spending-by-drug

Afterwards run `npm test`, and update the dates in src/data/data-charts.ts and the titles on the page.
"""
import csv
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

DATA = pathlib.Path(__file__).resolve().parent.parent / "src/data"
CODES = set(json.loads((DATA / "us-states-map.json").read_text()))
NAMES = {r[1]: r[0] for r in json.loads((DATA / "federal-spending.json").read_text())["medicaid"]["states"]}


def save(name, data):
    (DATA / name).write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False).replace("],\"", "],\n\"") + "\n")


def enrollment(path):
    """People in Medicare and in Medicare Advantage or other health plans: yearly averages, then the newest month."""
    rows = []
    with open(path, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            if r["BENE_GEO_LVL"] in ("National", "State"):
                rows.append(r)
    months = "January February March April May June July August September October November December".split()
    newest = max((int(r["YEAR"]), months.index(r["MONTH"])) for r in rows if r["MONTH"] in months)
    years = sorted({r["YEAR"] for r in rows if r["MONTH"] == "Year"})
    periods = [(y, "Year") for y in years] + ([(str(newest[0]), months[newest[1]])] if str(newest[0]) not in years else [])
    got = {(r["BENE_STATE_ABRVTN"], r["YEAR"], r["MONTH"]): [int(float(r["TOT_BENES"])), int(float(r["MA_AND_OTH_BENES"]))]
           for r in rows if r["BENE_STATE_ABRVTN"] in CODES | {"US"} and (r["YEAR"], r["MONTH"]) in periods}
    save("medicare-enrollment.json", {
        "periods": [y if m == "Year" else f"{m} {y}" for y, m in periods],
        "us": [got["US", *p] for p in periods],
        "states": {c: [got[(c, *p)] for p in periods] for c in sorted(CODES)}})


def sheet(path):
    """Read the first sheet by hand: openpyxl rejects the colors in the Census file."""
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    book = zipfile.ZipFile(path)
    text = ["".join(t.text or "" for t in s.iter(ns + "t")) for s in ET.fromstring(book.read("xl/sharedStrings.xml"))]
    for row in ET.fromstring(book.read("xl/worksheets/sheet1.xml")).iter(ns + "row"):
        cells = {}
        for c in row:
            v = c.find(ns + "v")
            if v is not None:
                n = 0
                for ch in re.match("[A-Z]+", c.get("r"))[0]:
                    n = n * 26 + ord(ch) - 64
                cells[n - 1] = text[int(v.text)] if c.get("t") == "s" else v.text
        yield cells


def coverage(path):
    """Percent of people with each type of coverage. Z rounds to zero; N is not available (2020)."""
    types = {".Uninsured": 0, "..Employer-based": 1, "..Direct-purchase": 2, "..Medicaid": 3, "..Medicare": 4, "..TRICARE": 5, "..VA Care": 6}
    cols, out = {}, {}
    for r in sheet(path):
        if r.get(0) == "Nation/State":
            cols = {re.match(r"\d{4}", v)[0]: i + 2 for i, v in r.items() if re.match(r"\d{4}", v)}
        kind = types.get((r.get(1) or "").strip())
        code = "US" if r.get(0) == "United States" else NAMES.get(r.get(0))
        if cols and code and kind is not None:
            val = lambda v: None if v in (None, "N") else 0 if v == "Z" else round(float(v), 1)
            out.setdefault(code, [None] * 7)[kind] = [val(r.get(cols[y])) for y in sorted(cols)]
    assert set(out) == CODES | {"US"} and all(all(v) for v in out.values())
    save("health-coverage.json", {"years": [int(y) for y in sorted(cols)], "us": out.pop("US"), "states": dict(sorted(out.items()))})


def drugs(part_d, part_b):
    """Drugs that make the top 15 by total spending, or by spending per patient (1,000+ patients), in any year."""
    top, floor, out = 15, 1000, {"minPatients": 1000}
    for key, path in (("D", part_d), ("B", part_b)):
        with open(path, encoding="utf-8-sig", errors="replace", newline="") as f:
            rows = [r for r in csv.DictReader(f) if r.get("Mftr_Name", "Overall") == "Overall"]
        years = sorted(int(k[-4:]) for k in rows[0] if k.startswith("Tot_Spndng_"))
        table = []
        for r in rows:
            if not r["Gnrc_Name"].strip():
                continue   # Part B skin substitutes: products, not drugs
            v = [[round(float(r[f"Tot_Spndng_{y}"])), int(float(r[f"Tot_Benes_{y}"]))] if r[f"Tot_Spndng_{y}"] and r[f"Tot_Benes_{y}"] else None for y in years]
            table.append([r["Brnd_Name"].rstrip("*").strip(), re.sub(r"\bIV(?=[a-z])", "Iv", r["Gnrc_Name"].rstrip("*").strip()), v])
        keep = set()
        for i in range(len(years)):
            have = [n for n, r in enumerate(table) if r[2][i]]
            keep |= set(sorted(have, key=lambda n: -table[n][2][i][0])[:top])
            keep |= set(sorted((n for n in have if table[n][2][i][1] >= floor), key=lambda n: -table[n][2][i][0] / table[n][2][i][1])[:top])
        out["years"], out[key] = years, [table[n] for n in sorted(keep, key=lambda n: table[n][0].lower())]
    save("medicare-drugs.json", out)


{"enrollment": enrollment, "coverage": coverage, "drugs": drugs}[sys.argv[1]](*sys.argv[2:])
