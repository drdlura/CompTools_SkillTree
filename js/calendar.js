// Spring 2027 course calendar for pacing ("on track / behind / ahead"). Nothing here needs upkeep during the semester:
// every student's status is worked out in the browser from these dates and their own progress.
// Dates follow the approved semester schedule (project files semester-plan/schedule.json):
//   opens  : module opens, one week before its class
//   cls    : the class meeting that discusses it
//   due    : Learn and Practice target, Sunday 11:59 pm of the class week (same day as the weekly Canvas check-in)
//   master : Mastery soft target, two weeks after "due" (never later than the block's hard deadline)
//   block  : 1 = before the midterm, 2 = after. Hard deadline for everything in a block is BLOCKS[block].
// To move a date, edit it here and push; students see the change on their next page load.
window.CALENDAR = {
  start: "2027-01-11", end: "2027-04-25",
  BLOCKS: { 1: "2027-03-21", 2: "2027-04-25" },
  modules: {
    C1:   { opens: "2027-01-05", cls: "2027-01-12", due: "2027-01-17", master: "2027-01-31", block: 1 },
    X1:   { opens: "2027-01-07", cls: "2027-01-14", due: "2027-01-17", master: "2027-01-31", block: 1 },
    C2:   { opens: "2027-01-12", cls: "2027-01-19", due: "2027-01-24", master: "2027-02-07", block: 1 },
    X2:   { opens: "2027-01-14", cls: "2027-01-21", due: "2027-01-24", master: "2027-02-07", block: 1 },
    X3:   { opens: "2027-01-19", cls: "2027-01-26", due: "2027-01-31", master: "2027-02-14", block: 1 },
    X4:   { opens: "2027-01-21", cls: "2027-01-28", due: "2027-01-31", master: "2027-02-14", block: 1 },
    C3:   { opens: "2027-01-26", cls: "2027-02-02", due: "2027-02-07", master: "2027-02-21", block: 1 },
    X5:   { opens: "2027-01-28", cls: "2027-02-04", due: "2027-02-07", master: "2027-02-21", block: 1 },
    C4:   { opens: "2027-02-02", cls: "2027-02-09", due: "2027-02-14", master: "2027-02-28", block: 1 },
    X6:   { opens: "2027-02-04", cls: "2027-02-11", due: "2027-02-14", master: "2027-02-28", block: 1 },
    C5:   { opens: "2027-02-09", cls: "2027-02-16", due: "2027-02-21", master: "2027-03-07", block: 1 },
    P1:   { opens: "2027-02-11", cls: "2027-02-18", due: "2027-02-21", master: "2027-03-07", block: 1 },
    P2:   { opens: "2027-02-16", cls: "2027-02-23", due: "2027-02-28", master: "2027-03-14", block: 1 },
    P3:   { opens: "2027-02-18", cls: "2027-02-25", due: "2027-02-28", master: "2027-03-14", block: 1 },
    P4:   { opens: "2027-03-09", cls: "2027-03-16", due: "2027-03-21", master: "2027-04-04", block: 2 },
    P5:   { opens: "2027-03-11", cls: "2027-03-18", due: "2027-03-21", master: "2027-04-04", block: 2 },
    C6:   { opens: "2027-03-16", cls: "2027-03-23", due: "2027-03-28", master: "2027-04-11", block: 2 },
    P6:   { opens: "2027-03-18", cls: "2027-03-25", due: "2027-03-28", master: "2027-04-11", block: 2 },
    C7:   { opens: "2027-03-23", cls: "2027-03-30", due: "2027-04-04", master: "2027-04-18", block: 2 },
    C8:   { opens: "2027-03-25", cls: "2027-04-01", due: "2027-04-04", master: "2027-04-18", block: 2 },
    P7:   { opens: "2027-03-30", cls: "2027-04-06", due: "2027-04-11", master: "2027-04-25", block: 2 },
    C9:   { opens: "2027-04-01", cls: "2027-04-08", due: "2027-04-11", master: "2027-04-25", block: 2 },
    C10:  { opens: "2027-04-06", cls: "2027-04-13", due: "2027-04-18", master: "2027-04-25", block: 2 },
    CAP:  { opens: "2027-04-08", cls: "2027-04-15", due: "2027-04-18", master: "2027-04-25", block: 2 },
  },
};
