# EGN 1041C Computational Tools & Data Science

The course's single source of truth for everything students can see. Every fact is edited in exactly one
place; everything else (the skill tree's calendar, the Canvas package, Supabase) is built from it. Nothing
here needs Claude: an instructor can edit the files below and run one command, or let GitHub run it.

The one exception is the question banks: they hold the answers, so they are kept out of this public
repository (see "Question banks" below).

Site setup (GitHub Pages, Supabase, sign-ins) is in [SETUP.md](SETUP.md).

## Where things live

| What | Edit this | Built into |
|---|---|---|
| Meeting dates, module open/due/mastery dates | `course/schedule.json` | `js/calendar.js`, Canvas package |
| Term dates (break, midterm, finals, block deadlines, class time) | `course/term.json` | `js/calendar.js`, deck check |
| Week-page discussion text (hooks, big ideas, cases) | `course/meetings.json` | Canvas package |
| Lecture slides | `decks/*.pptx` (edited directly, see below) | Course site, embedded in Canvas |
| Modules, lessons, checks, videos, practice prompts | `js/skills.js`, `js/lessons.js`, `js/media.js`, `js/practice.js` | Skill tree site |
| Question and mastery banks (with answers) | kept privately by the instructors, not in this repo | Supabase, loaded by hand |

Never edit `js/calendar.js`, `decks/text/` or anything in `build/` by hand: they are generated.

## Lecture decks

The `.pptx` files in `decks/` are the slides themselves, not generated from anything. Instructors (and
Claude) open and edit them directly; no script ever rebuilds them.

- **Take turns on a deck.** Git can't merge two people's edits to the same `.pptx`. Before editing, pull the
  latest copy (GitHub Desktop: Fetch/Pull), edit, then commit and push. Different decks at once are fine.
- **Canvas updates itself.** Each Canvas week page embeds its deck from the course site
  (`https://drdlura.github.io/CompTools_SkillTree/decks/<file>`), so a pushed deck reaches students in a few
  minutes. Don't rename deck files: the Canvas pages point at these names.
- **Slide record.** Every slide's notes end with a record that students can read:
  ```
  SLIDE RECORD
  Revised by Claude: 2026-12-15
  Checked by instructor: not yet
  References: ...
  ```
  Update the instructor line in PowerPoint after checking a slide, or run
  `python3 tools/decks.py checked M05 3-7,9` (deck prefix, slide numbers, or `all`).
- **Accessibility.** Every picture has alt text or is marked decorative (PowerPoint: right-click >
  View Alt Text). New pictures need the same.
- **Checks.** `python3 tools/decks.py check` lists slides whose dates or class times disagree with
  `course/term.json` and `course/schedule.json`, images without alt text, and slides without a record. It
  reports only; it never changes a slide. GitHub runs it on every push (Actions tab, "Course checks").
- **Readable history.** GitHub keeps `decks/text/<deck>.md` (slide text, alt text and notes) up to date, so
  every deck change shows as a readable diff.

## Commands

Run from the repository root. Python 3.9+; the deck tool also needs `pip install python-pptx`.

| Command | What it does |
|---|---|
| `python3 tools/build_calendar.py` | Rewrite `js/calendar.js` after changing `course/schedule.json` or `course/term.json` |
| `python3 tools/decks.py check` | Report deck/calendar mismatches and missing alt text |
| `python3 course/canvas/build_canvas.py` | Build `build/EGN1041C-Spring2027.imscc` for Canvas (Settings > Import Course Content > Common Cartridge) |

GitHub also builds the Canvas package on every push: Actions > Course checks > the latest run >
Artifacts > canvas-package.

## Question banks

The Level 1 check bank and the Level 3 mastery bank are plain text files kept privately by the instructors
(format: `## MODULE LESSON`, then `Q:`, `*` correct option, `-` wrong options, `W:` explanation). Never commit
them here: this repository is public. To load an edited bank into Supabase:

```
python3 tools/build_question_bank.py <check bank folder> > question-bank.sql
python3 tools/build_question_bank.py --mastery <mastery bank folder> > mastery-bank.sql
```

Paste each file into Supabase > SQL Editor and run it. Rerunning is safe: it replaces the bank and never
touches student scores.

## Changing a date

1. Edit `course/schedule.json` (one meeting) or `course/term.json` (term-wide dates).
2. Run `python3 tools/build_calendar.py` and commit both files. (If you forget, the GitHub check fails and says so.)
3. Run `python3 tools/decks.py check` to find slides that still mention the old date, and fix them in PowerPoint.
4. Rebuild and re-import the Canvas package only if Canvas pages or due dates need to change.

Note: a few Canvas pages (syllabus, final exam, capstone) still have term dates written into their text in
`course/canvas/build_canvas.py`. Update those lines too when the term changes.
