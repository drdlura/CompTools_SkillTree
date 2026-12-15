// Pacing: compares a student's progress with the course calendar (js/calendar.js) and says whether they are
// behind, on track or ahead. Everything is worked out in the browser, so there is nothing for staff to maintain.
//
// Rules
// - Learn and Practice are due the Sunday of the module's class week (11:59 pm, the student's local time).
// - A practice report that is submitted and waiting for review counts as on time: grading delay is not the student's fault.
//   A returned report needs a resubmission, so it counts as behind once the due date has passed.
// - Mastery has a soft target two weeks later. It opens only after the practice is approved, so it never counts as
//   behind while the report waits for review, and a late approval gives at least a week after approval (up to the
//   block's hard deadline).
// - "Ahead" means nothing is overdue and some work is already done that is not due until after this week.
// Add ?today=2027-02-10 to the page address to preview the page as of another day (display only).
window.Pace = (function () {
  const C = window.CALENDAR || { modules: {}, BLOCKS: {} };
  const DAY = 864e5, GRACE_DAYS = 7, SOON_DAYS = 7;
  const STAGES = [["learn", "Learn"], ["practice", "Practice"], ["master", "Master"]];

  const startOf = d => new Date(d + "T00:00:00");
  const endOf = d => new Date(d + "T23:59:59");
  const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const addDays = (d, n) => ymd(startOf(d).getTime() + n * DAY + 12 * 36e5);
  const fmt = (d, opts = { weekday: "short", month: "short", day: "numeric" }) => startOf(d).toLocaleDateString(undefined, opts);

  const override = (() => { try { const v = new URLSearchParams(location.search).get("today"); return /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null; } catch (e) { return null; } })();
  // "now" as a Date; with ?today= the preview day at noon
  function now() { return override ? new Date(override + "T12:00:00") : new Date(); }
  // the Sunday that ends the current week (Mon-Sun), as YYYY-MM-DD
  function weekEnd(t) { const d = new Date(t); const add = (7 - d.getDay()) % 7; return ymd(d.getTime() + add * DAY); }

  const newestFirst = subs => (subs || []).slice().sort((a, b) => (b.attempt || 0) - (a.attempt || 0) || String(b.submitted_at).localeCompare(String(a.submitted_at)));

  // One module's dates and the state of each stage.
  // state: done | waiting (report under review) | returned | overdue | soon (due within a week) | upcoming | locked (mastery before approval)
  function moduleStatus(id, level, subs, t) {
    const d = C.modules[id]; if (!d) return null;
    t = t || now(); const L = level || 0;
    const list = newestFirst(subs), last = list[0], approved = list.find(x => x.status === "approved");
    const hard = C.BLOCKS[d.block] || d.master;
    const timeState = due => t > endOf(due) ? "overdue" : (endOf(due) - t) <= SOON_DAYS * DAY ? "soon" : "upcoming";

    const learn = { due: d.due, state: L >= 1 ? "done" : timeState(d.due) };

    let pstate;
    if (L >= 2 || (last && last.status === "approved")) pstate = "done";
    else if (last && last.status === "pending") pstate = "waiting";
    else if (last && last.status === "returned") pstate = t > endOf(d.due) ? "overdue" : "returned";
    else pstate = timeState(d.due);
    const practice = { due: d.due, state: pstate, returned: !!(last && last.status === "returned") };

    // Mastery target: the soft target, or a week after a late approval, but never past the block's hard deadline.
    let mdue = d.master;
    if (approved && approved.reviewed_at) {
      const after = addDays(ymd(approved.reviewed_at), GRACE_DAYS);
      if (after > mdue) mdue = after < hard ? after : hard;
    }
    let mstate;
    if (L >= 3) mstate = "done";
    else if (pstate === "waiting") mstate = t > endOf(hard) ? "overdue" : "locked";
    else mstate = timeState(mdue);
    const master = { due: mdue, state: mstate, hard };

    return { id, opens: d.opens, cls: d.cls, block: d.block, hard, learn, practice, master, isOpen: t >= startOf(d.opens) };
  }

  // The whole picture for one student. progress: { id: level }, subs: all of the student's practice submissions.
  function summary(progress, subs, t) {
    t = t || now();
    const p = progress || {}, bySkill = {};
    (subs || []).forEach(x => (bySkill[x.skill_id] = bySkill[x.skill_id] || []).push(x));
    const ids = window.SKILLS.map(s => s.id).filter(id => C.modules[id]);
    const mods = ids.map(id => moduleStatus(id, p[id], bySkill[id], t));
    const wk = weekEnd(t);
    const items = [];
    mods.forEach(m => STAGES.forEach(([k, label]) => items.push({ id: m.id, stage: k, label, ...m[k] })));
    const overdue = items.filter(i => i.state === "overdue");
    const soon = items.filter(i => i.state === "soon" || (i.state === "returned"));
    const waiting = items.filter(i => i.state === "waiting");
    const ahead = items.filter(i => i.state === "done" && i.due > wk);
    // per stage: how many are due by today, and how many the student has done (a report under review counts)
    const stages = STAGES.map(([k, label]) => {
      const due = mods.filter(m => t > endOf(m[k].due)).length;
      const done = mods.filter(m => m[k].state === "done" || m[k].state === "waiting").length;
      return { key: k, label, due, done, total: mods.length };
    });
    const before = t < startOf(C.start), after = t > endOf(C.end);
    const status = overdue.length ? "behind" : ahead.length ? "ahead" : "on-track";
    // hard deadline coming up within two weeks with unfinished work in that block
    let hardSoon = null;
    Object.entries(C.BLOCKS || {}).forEach(([b, date]) => {
      const left = endOf(date) - t;
      if (left > 0 && left <= 14 * DAY && !hardSoon) {
        const open = mods.filter(m => String(m.block) === b && m.master.state !== "done").map(m => m.id);
        if (open.length) hardSoon = { block: b, date, open };
      }
    });
    const firstDue = mods.map(m => m.learn.due).sort()[0];
    return { status, overdue, soon, waiting, ahead, stages, mods, byId: Object.fromEntries(mods.map(m => [m.id, m])), before, after, hardSoon, weekEnd: wk, today: ymd(t), firstDue, preview: override };
  }

  const LABEL = { behind: "Behind", "on-track": "On track", ahead: "Ahead" };
  return { summary, moduleStatus, fmt, now, LABEL, STAGES, preview: override };
})();
