#!/usr/bin/env python3
"""Write js/calendar.js (the skill tree's pacing calendar) from course/schedule.json and course/term.json.

Usage (from the repository root):  python3 tools/build_calendar.py          rewrite js/calendar.js
                                    python3 tools/build_calendar.py --check  exit 1 if js/calendar.js is out of date

Never edit js/calendar.js by hand: change the dates in course/schedule.json or course/term.json and rerun this.
Rules: a module belongs to block 1 if its class is before the midterm, else block 2. The Mastery target is the
schedule's mastery_target, but never later than the block's hard deadline.
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "js", "calendar.js")

def build():
    rows = json.load(open(os.path.join(ROOT, "course", "schedule.json"), encoding="utf-8"))
    term = json.load(open(os.path.join(ROOT, "course", "term.json"), encoding="utf-8"))
    blocks = term["block_deadlines"]
    lines = []
    for r in rows:
        if not r.get("practice_due"):  # review day, midterm, AI day, talks: no skill tree module
            continue
        b = 1 if r["date"] < term["midterm"] else 2
        master = min(r["mastery_target"], blocks[str(b)])
        key = (r["code"] + ":").ljust(5)
        lines.append(f'    {key} {{ opens: "{r["opens"]}", cls: "{r["date"]}", due: "{r["practice_due"]}", master: "{master}", block: {b} }},')
    return f"""// GENERATED FILE: do not edit. Change course/schedule.json or course/term.json, then run
//   python3 tools/build_calendar.py
// Spring 2027 course calendar for pacing ("on track / behind / ahead"). Nothing here needs upkeep during the semester:
// every student's status is worked out in the browser from these dates and their own progress.
//   opens  : module opens, one week before its class
//   cls    : the class meeting that discusses it
//   due    : Learn and Practice target, Sunday 11:59 pm of the class week (same day as the weekly Canvas check-in)
//   master : Mastery soft target, two weeks after "due" (never later than the block's hard deadline)
//   block  : 1 = before the midterm, 2 = after. Hard deadline for everything in a block is BLOCKS[block].
window.CALENDAR = {{
  start: "{term["start"]}", end: "{term["end"]}",
  BLOCKS: {{ 1: "{blocks["1"]}", 2: "{blocks["2"]}" }},
  modules: {{
{chr(10).join(lines)}
  }},
}};
"""

if __name__ == "__main__":
    text = build()
    if "--check" in sys.argv:
        if open(OUT, encoding="utf-8").read() != text:
            sys.exit("js/calendar.js is out of date: run  python3 tools/build_calendar.py  and commit the result.")
        print("js/calendar.js matches course/schedule.json and course/term.json")
    else:
        open(OUT, "w", encoding="utf-8").write(text)
        print("wrote js/calendar.js")
