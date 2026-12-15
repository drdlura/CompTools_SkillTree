#!/usr/bin/env python3
"""Upkeep for the lecture decks in decks/. The .pptx files are the source: this tool never rebuilds or
rewrites slide content. It only reads them, adds the slide record to the notes, and reports problems.

Needs Python 3.9+ and python-pptx (pip install python-pptx). Run from the repository root.

  python3 tools/decks.py check                  report slides whose dates disagree with course/schedule.json
                                                and course/term.json, images with no alt text, and slides
                                                with no slide record. Reports only; changes nothing.
  python3 tools/decks.py text                   write decks/text/<deck>.md: each slide's text, alt text and
                                                notes, so every deck change shows up as a readable diff.
  python3 tools/decks.py checked M05 3-7,9      mark slides 3-7 and 9 of the deck starting M05 as checked by
                                                the instructor today ("all" for every slide).
  python3 tools/decks.py revised M05 3-7        mark slides as revised by Claude today (Claude runs this).
  python3 tools/decks.py records                add a blank slide record to any slide that lacks one.

The slide record is the last block of each slide's notes (students who open the notes see it):

  SLIDE RECORD
  Revised by Claude: 2026-12-15
  Checked by instructor: not yet
  References: ...

You can also edit those lines directly in PowerPoint; keep the labels as they are.
"""
import datetime as dt, glob, json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DECKS = os.path.join(ROOT, "decks")
HEAD = "SLIDE RECORD"
KEYS = ["Revised by Claude", "Checked by instructor", "References"]
DECORATIVE_URI = "{C183D7F6-B498-43B3-948B-1728B52AA6E4}"


def pptx():
    try:
        import pptx as mod
        return mod
    except ImportError:
        sys.exit("python-pptx is missing: run  pip install python-pptx")


def deck_files(prefix=None):
    files = sorted(glob.glob(os.path.join(DECKS, "*.pptx")))
    if prefix:
        files = [f for f in files if os.path.basename(f).upper().startswith(prefix.upper())]
        if not files:
            sys.exit(f"No deck in decks/ starts with {prefix}")
    return files


# ---------- slide records ----------
def notes_frame(slide):
    return slide.notes_slide.notes_text_frame  # creates the notes page if the slide has none


def read_record(slide):
    if not slide.has_notes_slide:
        return None
    lines = [p.text for p in slide.notes_slide.notes_text_frame.paragraphs]
    if HEAD not in [l.strip() for l in lines]:
        return None
    start = [l.strip() for l in lines].index(HEAD)
    rec = {}
    for l in lines[start + 1:]:
        if ":" in l:
            k, v = l.split(":", 1)
            if k.strip() in KEYS:
                rec[k.strip()] = v.strip()
    return rec


def write_record(slide, **changes):
    """Set fields of the slide record, adding the record if missing. Other notes text is left alone."""
    tf = notes_frame(slide)
    paras = list(tf.paragraphs)
    texts = [p.text.strip() for p in paras]
    rec = {"Revised by Claude": "", "Checked by instructor": "not yet", "References": ""}
    if HEAD in texts:
        rec.update({k: v for k, v in (read_record(slide) or {}).items()})
        start = texts.index(HEAD)
        for p in paras[start:]:  # drop the old record; it is rewritten below
            p._p.getparent().remove(p._p)
    for k, v in changes.items():
        if v is not None:
            rec[k] = v
    body = tf.text.strip()
    block = [HEAD] + [f"{k}: {rec[k] or 'none listed'}" for k in KEYS]
    if not body:
        tf.text = block[0]
        block = block[1:]
    else:
        tf.add_paragraph().text = ""  # blank line before the record
    for line in block:
        tf.add_paragraph().text = line
    return rec


def parse_slides(spec, n):
    if spec == "all":
        return list(range(1, n + 1))
    out = []
    for part in spec.split(","):
        a, _, b = part.partition("-")
        out += list(range(int(a), int(b or a) + 1))
    bad = [i for i in out if not 1 <= i <= n]
    if bad:
        sys.exit(f"Slide numbers out of range (deck has {n}): {bad}")
    return out


def cmd_mark(args, field):
    if len(args) != 2:
        sys.exit(__doc__)
    P = pptx()
    today = dt.date.today().isoformat()
    for f in deck_files(args[0]):
        prs = P.Presentation(f)
        for i in parse_slides(args[1], len(prs.slides)):
            write_record(prs.slides[i - 1], **{field: today})
        prs.save(f)
        print(f"{os.path.basename(f)}: {field} = {today} on slides {args[1]}")


def cmd_records(args):
    P = pptx()
    for f in deck_files(args[0] if args else None):
        prs = P.Presentation(f)
        added = 0
        for s in prs.slides:
            if read_record(s) is None:
                write_record(s)
                added += 1
        if added:
            prs.save(f)
        print(f"{os.path.basename(f)}: added {added} slide records")


# ---------- images ----------
def pictures(shapes):
    """Every picture on a slide, including pictures inside groups."""
    for sh in shapes:
        if sh.shape_type == 6:  # group
            yield from pictures(sh.shapes)
        elif sh._element.tag.endswith("}pic"):
            yield sh


def cnvpr(sh):
    return sh._element.xpath("./*[1]/p:cNvPr")[0]


def is_decorative(sh):
    return any(DECORATIVE_URI in (e.get("uri") or "") for e in cnvpr(sh).iter() if e.tag.endswith("}ext"))


def alt_text(sh):
    return (cnvpr(sh).get("descr") or "").strip()


# ---------- text export ----------
def slide_text(slide):
    out = []
    def walk(shapes):
        for sh in shapes:
            if sh.shape_type == 6:
                walk(sh.shapes)
            elif sh.has_text_frame and sh.text_frame.text.strip():
                out.append(sh.text_frame.text.strip())
            elif getattr(sh, "has_table", False) and sh.has_table:
                for r in sh.table.rows:
                    out.append(" | ".join(c.text.strip() for c in r.cells))
    walk(slide.shapes)
    return out


def cmd_text(args):
    P = pptx()
    os.makedirs(os.path.join(DECKS, "text"), exist_ok=True)
    for f in deck_files(args[0] if args else None):
        prs = P.Presentation(f)
        name = os.path.basename(f)
        md = [f"# {name}", "", "_Generated by `python3 tools/decks.py text`. Do not edit; edit the .pptx._", ""]
        for i, s in enumerate(prs.slides, 1):
            md.append(f"## Slide {i}")
            md += [t.replace("\n", "  \n") for t in slide_text(s)]
            for pic in pictures(s.shapes):
                md.append("[Image: decorative]" if is_decorative(pic) else f"[Image: {alt_text(pic) or 'NO ALT TEXT'}]")
            if s.has_notes_slide and s.notes_slide.notes_text_frame.text.strip():
                md += ["", "Notes:", "", s.notes_slide.notes_text_frame.text.strip().replace("\n", "  \n")]
            md.append("")
        open(os.path.join(DECKS, "text", name[:-5] + ".md"), "w", encoding="utf-8").write("\n".join(md))
    print("wrote decks/text/*.md")


# ---------- calendar check ----------
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
DATE_RE = re.compile(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})\b(?!\s*(?:,\s*)?(?:19|20)\d\d(?!-))(?:\s*[-–]\s*(\d{1,2})\b)?|\b(2027)-(\d\d)-(\d\d)\b", re.I)
TIME_RE = re.compile(r"\b(\d{1,2}:\d\d)\s*(?:[-–]|to)\s*(\d{1,2}:\d\d)\b")


def allowed_dates():
    rows = json.load(open(os.path.join(ROOT, "course", "schedule.json"), encoding="utf-8"))
    term = json.load(open(os.path.join(ROOT, "course", "term.json"), encoding="utf-8"))
    ok = set()
    for r in rows:
        ok |= {r[k] for k in ("date", "opens", "practice_due", "mastery_target") if r.get(k)}
    def collect(v):
        if isinstance(v, str) and re.fullmatch(r"\d{4}-\d\d-\d\d", v):
            ok.add(v)
        elif isinstance(v, dict):
            for x in v.values(): collect(x)
        elif isinstance(v, list):
            for x in v: collect(x)
    collect(term)
    b0, b1 = (dt.date.fromisoformat(x) for x in term["spring_break"])
    ok |= {str(b0 + dt.timedelta(days=i)) for i in range((b1 - b0).days + 1)}
    first = dt.date.fromisoformat(term["start"]) - dt.timedelta(days=14)
    last = dt.date.fromisoformat(term["end"]) + dt.timedelta(days=14)
    return ok, term, first, last


def cmd_check(args):
    P = pptx()
    ok, term, first, last = allowed_dates()
    year = dt.date.fromisoformat(term["start"]).year
    class_times = {t.strip() for t in re.findall(r"\d{1,2}:\d\d", term["class_time"])}
    problems = 0
    for f in deck_files(args[0] if args else None):
        prs = P.Presentation(f)
        name = os.path.basename(f)
        for i, s in enumerate(prs.slides, 1):
            issues = []
            text = "\n".join(slide_text(s))
            notes = s.notes_slide.notes_text_frame.text if s.has_notes_slide else ""
            notes = notes.split(HEAD)[0]
            for where, t in (("slide", text), ("notes", notes)):
                for m in DATE_RE.finditer(t):
                    if m.group(4):
                        d = [dt.date(int(m.group(4)), int(m.group(5)), int(m.group(6)))]
                    else:
                        mon = MONTHS[m.group(1)[:3].lower()]
                        try:
                            d = [dt.date(year, mon, int(m.group(2)))]
                            if m.group(3):
                                d.append(dt.date(year, mon, int(m.group(3))))
                        except ValueError:
                            continue
                    # Only dates inside the semester can be course dates; others are examples (e.g. history).
                    if all(first <= x <= last for x in d) and any(str(x) not in ok for x in d):
                        issues.append(f'{where} says "{m.group(0)}", which is not a date in the course calendar')
                for m in TIME_RE.finditer(t):
                    if {m.group(1), m.group(2)} != class_times and re.search(r"class|exam|midterm|final|lecture", t, re.I):
                        issues.append(f'{where} says "{m.group(0)}"; class time is {term["class_time"]}')
                if where == "slide":  # another term named on a slide (but "from the Fall 2026 decks" is fine)
                    for m in re.finditer(r"(?<!from the )\b(Fall|Spring|Summer) 20\d\d\b", t):
                        if m.group(0) != term["term"]:
                            issues.append(f'slide mentions "{m.group(0)}" (this term is {term["term"]})')
            for pic in pictures(s.shapes):
                if not is_decorative(pic) and not alt_text(pic):
                    issues.append(f'image "{cnvpr(pic).get("name")}" has no alt text and is not marked decorative')
            if read_record(s) is None:
                issues.append("no slide record in the notes")
            for msg in issues:
                problems += 1
                print(f"{name} slide {i}: {msg}")
                if os.environ.get("GITHUB_ACTIONS"):
                    print(f"::warning file=decks/{name},title=Slide {i}::{msg}")
    print(f"{problems} item(s) to look at." if problems else "All decks agree with the calendar; every image has alt text.")


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help"):
        print(__doc__)
    elif a[0] == "check":
        cmd_check(a[1:])
    elif a[0] == "text":
        cmd_text(a[1:])
    elif a[0] == "records":
        cmd_records(a[1:])
    elif a[0] == "checked":
        cmd_mark(a[1:], "Checked by instructor")
    elif a[0] == "revised":
        cmd_mark(a[1:], "Revised by Claude")
    else:
        sys.exit(__doc__)
