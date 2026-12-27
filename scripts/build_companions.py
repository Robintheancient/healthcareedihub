"""Build the chapter companion data for every chapter in one run.

Usage (local, not in CI):
    python3 -I scripts/build_companions.py /mnt/project-files

Reads, for each chapter NN:
  - the newest chapters/chNN-*-vX.Y.html     -> practice question text (x.4.1)
  - online-extras/chNN-online-extras-v*.html -> answer key + interview Q&As
  - src/data/companion-overrides.json        -> answers we wrote or checked, and added questions
Writes src/data/companions.json, rendered by src/pages/b/1/[ch].astro.

Publishing rules applied here, so every rebuild enforces them:
  * Only questions and answers: no chapter text (KDP Select).
  * An answer that still carries a [VERIFY] tag is HELD unless an override exists.
  * X12 element IDs and code values are allowed when explained in our own words
    (decision 2026-12-10); no implementation-guide text is ever copied. Set
    HOLD_X12 = True to hold answers that mention them instead.
  * Editorial tags ([CASE FILE], [... PROPOSED]) are stripped.
  * Practice question count must match the answer key, or the chapter is held.
"""
import json
import re
import sys
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
HOLD_X12 = False

SEGMENTS = (
    "ISA|IEA|GS|GE|ST|SE|BHT|BGN|BPR|TRN|REF|DTP|DTM|NM1|N1|N3|N4|PER|DMG|INS|HD|COB|QTY|AMT|"
    "HL|EQ|EB|AAA|UM|HCR|HI|SV1|SV2|SV3|SV5|CLM|CLP|CAS|SVC|PLB|STC|LX|PRV|SBR|PAT|CN1|K3|NTE|"
    "PWK|LQ|MIA|MOA|RDM|TS3|TS2|ACT|LUI|CR1|CR3|HSD|PRV|BHT|DSB|IDC|LIN|AK1|AK2|AK9|IK3|IK4|IK5|"
    "CTX|TA1\\d\\d"
)
X12_PATTERNS = [
    re.compile(r"\b(?:%s)\d{2}(?:-\d+)?\b" % SEGMENTS),          # element IDs: INS03, CLM05-3
    re.compile(r"\b(?:%s)\*" % SEGMENTS),                         # segment text: REF*0F, AAA*Y
    re.compile(r"\b(?:%s)\s+(?:segment|loop|qualifier)" % SEGMENTS, re.I),
    re.compile(r"\b(?:DTP|REF|NM1|N1|HD|EB|AMT|QTY|HL|CAS|STC|HCR|UM)\s+\d{1,3}\b"),
    re.compile(r"\b(?:an?|the|each|its|one|two)\s+(?:%s)\b" % SEGMENTS),
    re.compile(r"\bloops?\s+\d{4}[A-H]?\b", re.I),
    re.compile(r"\b2[0-4]\d0[A-H]\b"),                             # loop IDs like 2100C, 2010F
    re.compile(r"\b(?:CARC|RARC)s?\s+[A-Z]?\d+", re.I),
    re.compile(r"\b(?:CO|PR|OA|PI)[- ]\d{1,3}\b"),                  # group + reason code
]
CODE_TAG = re.compile(r"<code\b", re.I)


def newest(paths):
    def ver(p):
        m = re.search(r"-v(\d+)\.(\d+)\.html$", p.name)
        return (int(m.group(1)), int(m.group(2))) if m else (0, 0)
    return max(paths, key=ver) if paths else None


def clean(el):
    """Text of an element with editorial tags removed; returns (text, had_verify, had_code)."""
    had_verify = bool(el.select(".verify")) or "[VERIFY" in el.get_text()
    had_code = bool(el.find("code"))
    for t in el.select(".tagw, .verify, .cf, .ed"):
        t.decompose()
    text = re.sub(r"\s+", " ", el.get_text(" ")).strip()
    text = re.sub(r"\s+([.,;:)!?])", r"\1", text).replace("( ", "(")
    return text, had_verify, had_code


def x12_hits(text):
    return [m.group(0) for p in X12_PATTERNS for m in p.finditer(text)]


def main(project):
    project = Path(project)
    overrides = json.loads((ROOT / "src/data/companion-overrides.json").read_text())
    out, report = [], []
    for n in range(1, 21):
        nn = f"{n:02d}"
        chap = newest(list((project / "chapters").glob(f"ch{nn}-*-v*.html")))
        extra = newest(list((project / "online-extras").glob(f"ch{nn}-online-extras-v*.html")))
        if not chap or not extra:
            report.append(f"ch{nn}: missing source")
            continue
        cs = BeautifulSoup(chap.read_text(encoding="utf-8"), "html.parser")
        es = BeautifulSoup(extra.read_text(encoding="utf-8"), "html.parser")
        title = re.sub(r":\s*Online Extras$", "", es.find("h1").get_text(" ").strip())
        title = re.sub(r"\s+", " ", title)

        ph = cs.find(id="practice") or cs.find(lambda t: t.name in ("h3", "h2") and "Practice" in t.get_text())
        qlist = ph.find_next("ol") if ph else None
        questions = []
        for li in qlist.find_all("li", recursive=False) if qlist else []:
            b = li.find("b")
            track = "B" if b and "(B)" in b.get_text() else "A"
            if b:
                b.decompose()
            q, qv, qc = clean(li)
            questions.append({"q": q, "track": track, "qcode": qc or bool(x12_hits(q))})

        key = es.find("ol", class_="key")
        answers = [clean(li) for li in key.find_all("li", recursive=False)] if key else []
        count_ok = len(answers) == len(questions)

        practice = []
        for i, qd in enumerate(questions):
            k = f"{nn}-p{i + 1}"
            a, av, ac = answers[i] if i < len(answers) else ("", True, False)
            hits = x12_hits(a)
            o = overrides.get(k, {})
            item = {"track": qd["track"], "q": o.get("q", qd["q"])}
            if "a" in o:
                item["a"] = o["a"]
            elif not count_ok or av or (HOLD_X12 and (ac or hits)):
                item["held"] = True
                report.append(f"{k}: held ({'count mismatch' if not count_ok else 'verify' if av else 'X12: ' + ', '.join(sorted(set(hits)))[:80] or 'code'})")
            else:
                item["a"] = a
            practice.append(item)

        # Practice questions that exist only as overrides (NN-pK past the last one in the extras file).
        while (extra_p := overrides.get(f"{nn}-p{len(practice) + 1}")):
            practice.append({"track": extra_p["track"], "q": extra_p["q"], "a": extra_p["a"]})

        interview = []
        for i, qd in enumerate(es.select("div.q")):
            k = f"{nn}-q{i + 1}"
            head = qd.select_one(".qh")
            if head.span:
                head.span.decompose()
            q, _, _ = clean(head)
            p = qd.find("p")
            a, av, ac = clean(p) if p else ("", True, False)
            hits = x12_hits(a)
            o = overrides.get(k, {})
            item = {"q": o.get("q", q)}
            if "a" in o:
                item["a"] = o["a"]
            elif av or (HOLD_X12 and (ac or hits)):
                item["held"] = True
                report.append(f"{k}: held ({'verify' if av else 'X12: ' + ', '.join(sorted(set(hits)))[:80] or 'code'})")
            else:
                item["a"] = a
            interview.append(item)
        # Questions that exist only as overrides (NN-qK past the last one in the extras file).
        while (extra_q := overrides.get(f"{nn}-q{len(interview) + 1}")):
            interview.append({"q": extra_q["q"], "a": extra_q["a"]})

        out.append({
            "ch": nn, "title": title, "summary": overrides.get(f"{nn}-summary"),
            "sources": {"chapter": chap.name, "extras": extra.name},
            "practice": practice, "interview": interview,
        })
    (ROOT / "src/data/companions.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(len(c["practice"]) + len(c["interview"]) for c in out)
    held = sum(1 for c in out for x in c["practice"] + c["interview"] if x.get("held"))
    print(f"{len(out)} chapters, {total} answers, {total - held} published, {held} held")
    (ROOT / "scripts/companions-report.txt").write_text("\n".join(report) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files")
