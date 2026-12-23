#!/usr/bin/env python3
"""Rebuild src/data/national-spending.json from CMS's National Health Expenditure file.

Source: https://www.cms.gov/data-research/statistics-trends-and-reports/national-health-expenditure-data/historical
Download "NHE by type of service and source of funds, CY 1960-<year>" (zip), unzip it, then run:
    python3 scripts/build_national_spending.py <path to NHE<year>.csv>
CMS posts a new year (and revises old ones) each December. Amounts are millions of dollars, as published.
"""
import csv
import json
import pathlib
import sys

# Chart group -> CMS sections that make it up.
GROUPS = {
    "hospital": ["Total Hospital Expenditures"],
    "physician": ["Total Physician and Clinical Expenditures"],
    "professional": ["Total Dental Services Expenditures", "Total Other Professional Services Expenditures"],
    "nursing": ["Total Nursing Care Facilities and Continuing Care Retirement Communities", "Total Home Health Care Expenditures"],
    "residential": ["Total Other Health, Residential, and Personal Care Expenditures"],
    "drugs": ["Total Prescription Drug Expenditures"],
    "products": ["Total Durable Medical Equipment Expenditures", "Other Non-Durable Medical Products Expenditures"],
    "admin": ["Total Administration and Total Non-Medical Insurance Expenditures"],
    "publichealth": ["Public Health Activity"],
    "investment": ["Investment"],
}
PAYERS = {"private": "Private Health Insurance", "medicare": "Medicare", "medicaid": "Medicaid (Title XIX)", "patients": "Out of pocket"}


def main(path):
    rows = [r for r in csv.reader(open(path, encoding="latin1")) if r]
    names = [r[0].strip() for r in rows]
    head = names.index("Expenditure Amount (Millions)")
    years = [int(y) for y in rows[head][1:] if y.strip()]
    num = lambda i: [int(v.replace(",", "").strip().replace("-", "") or 0) for v in rows[i][1:len(years) + 1]]
    first = lambda name, start=head: names.index(name, start)
    add = lambda series: [sum(v) for v in zip(*series)]

    total = num(first("Total National Health Expenditures"))
    payers = {k: num(first(v)) for k, v in PAYERS.items()}
    groups = {}
    for key, sections in GROUPS.items():
        at = [first(s) for s in sections]
        groups[key] = {"total": add([num(i) for i in at])}
        if key not in ("publichealth", "investment"):          # CMS does not split these two by payer
            groups[key].update({k: add([num(first(v, i)) for i in at]) for k, v in PAYERS.items()})

    for i, year in enumerate(years):
        off = sum(g["total"][i] for g in groups.values()) - total[i]
        assert abs(off) <= 10, f"{year}: groups differ from the CMS total by {off} million"
        for k in PAYERS:
            off = sum(g[k][i] for g in groups.values() if k in g) - payers[k][i]
            assert abs(off) <= 10, f"{year} {k}: groups differ from the CMS total by {off} million"

    out = {"source": pathlib.Path(path).name, "unit": "millions of dollars", "firstYear": years[0], "total": total, "payers": payers, "groups": groups}
    target = pathlib.Path(__file__).resolve().parent.parent / "src/data/national-spending.json"
    text = json.dumps(out, separators=(",", ":")).replace('],"', '],\n"').replace('},"', '},\n"')
    target.write_text(text + "\n")
    print(f"{years[0]}-{years[-1]}: {len(groups)} groups, total {total[-1]:,} million")


main(sys.argv[1])
