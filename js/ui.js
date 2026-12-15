// Shared UI helpers: module detail panel (with its lessons), citations, CSV tools.
window.UI = (function () {
  const esc = window.Tree.escapeHtml;
  const LEVEL_NAMES = ["Not started", "Learn", "Practice", "Master"];

  function sourceHtml(key) {
    const s = window.SOURCES[key];
    if (!s) return `<li class="missing">[missing source: ${esc(key)}]</li>`;
    return `<li><span class="kind">${esc(s.kind)}</span> ${esc(s.cite)} <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\//, "").slice(0, 60))}</a></li>`;
  }

  const ytThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const ytEmbed = id => `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&autoplay=1`;
  // A thumbnail that becomes the player on click: the panel stays fast and nothing loads from YouTube until asked.
  function player(v) {
    return `<div class="player" data-yt="${esc(v.yt)}">
      <button class="player-face" type="button" aria-label="Play video: ${esc(v.title)}">
        <img src="${ytThumb(v.yt)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span class="play" aria-hidden="true"></span>
        <span class="player-len">${esc(v.len)}</span></button>
      <div class="player-meta"><strong>${esc(v.title)}</strong><span>${esc(v.by)} · ${esc(v.len)} · <a href="https://www.youtube.com/watch?v=${esc(v.yt)}" target="_blank" rel="noopener">YouTube</a></span></div>
    </div>`;
  }
  const stepHead = (n, title, sub, done, extra = "") => `<div class="step-head"><span class="step-n ${done ? "done" : ""}" data-n="${n}">${done ? "✓" : n}</span><div><h3>${title}</h3>${sub ? `<p class="muted small">${sub}</p>` : ""}</div>${extra}</div>`;

  // minutes for a "m:ss" or "h:mm:ss" video length
  const mins = len => { const p = String(len || "0").split(":").map(Number); return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p[0] + (p[1] || 0) / 60; };
  // Core out-of-class time for a module: the first video of each lesson plus its Try-it activity.
  function moduleMinutes(s) {
    return Math.round((s.lessons || []).reduce((t, id) => {
      const M = (window.MEDIA || {})[id] || {};
      return t + (M.watch && M.watch[0] ? mins(M.watch[0].len) : 0) + (M.tryIt ? M.tryIt.mins : 0);
    }, 0) / 5) * 5;
  }
  function lessonHtml(id, i, optional) {
    const Ls = (window.LESSONS || {})[id] || { name: id, summary: "", objectives: [] }, M = (window.MEDIA || {})[id] || {};
    const core = M.watch && M.watch[0], more = (M.watch || []).slice(1);
    const time = Math.round((core ? mins(core.len) : 0) + (M.tryIt ? M.tryIt.mins : 0));
    const P = M.practice;
    return `
      <details class="lesson ${optional ? "optional" : ""}" data-lesson="${id}" ${!optional && i === 0 ? "open" : ""}>
        <summary><span class="lesson-n">${optional ? "+" : i + 1}</span>
          <span class="lesson-title"><strong>${esc(Ls.name)}</strong><small>${optional ? "Optional · " : ""}${id}${time ? ` · about ${time} min` : ""}</small></span></summary>
        <div class="lesson-body">
          <p>${esc(Ls.summary)}</p>
          ${Ls.objectives && Ls.objectives.length ? `<ul class="lesson-goals">${Ls.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}
          <h4>Watch <span class="opt-tag">optional</span></h4>
          ${core ? `${M.watchFor ? `<div class="watch-for"><strong>Watch for</strong><ol>${M.watchFor.map(q => `<li>${esc(q)}</li>`).join("")}</ol></div>` : ""}
            ${player(core)}
            ${more.length ? `<details class="more-videos"><summary>Go deeper: ${more.length} more video${more.length > 1 ? "s" : ""}</summary>${more.map(player).join("")}</details>` : ""}`
          : `<div class="placeholder soft">Lesson video coming soon.</div>`}
          ${M.tryIt ? `<h4>Try it <span class="opt-tag">optional</span></h4><div class="activity"><div class="act-top"><strong>${esc(M.tryIt.title)}</strong><span class="chip">⏱ ${M.tryIt.mins} min</span></div>
            <ol>${M.tryIt.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>` : ""}
          ${P ? `<details class="more-videos"><summary>Extra practice: ${esc(P.title)}</summary><p>${esc(P.task)}</p>${P.yt ? player(P.yt) : ""}</details>` : ""}
        </div>
      </details>`;
  }

  function fmtDate(d) { return d ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : ""; }

  function skillDetail(s, progress, opts = {}) {
    const T = window.Tree, L = (progress && progress[s.id]) || 0;
    const open = T.isUnlocked(s, progress) || L > 0;
    const color = T.BRANCH[s.branch].color;
    const lessons = s.lessons || [], optional = s.optional || [];
    const live = window.Study && !opts.viewOnly;
    const needs = s.needs.map(n => `<a class="chip link-chip" href="#${n}">${n} ${esc(T.shortName(T.byId[n]))}</a>`).join(" ") || "<span class='muted'>Nothing: start here.</span>";
    const unlocks = window.SKILLS.filter(x => x.needs.includes(s.id) || (x.bridge && T.bridgeSources(x).includes(s.id)));
    const bridge = s.bridge ? `<div class="bridge-note"><strong>Bridge module.</strong> Opens from Excel (${s.bridge.excel.join(", ")}) or MATLAB (${s.bridge.matlab.join(", ")}). ${T.bridgeReady(s, progress) ? "✅ Both sides at Level 2." : ""}</div>` : "";
    const todo = s.todo && opts.instructor ? `<div class="placeholder"><strong>Placeholder to fill in together:</strong> ${esc(s.todo)}</div>` : "";
    const review = live && L >= 1 && L < 3 && window.Study.reviewDue(progress).has(s.id);
    const minutes = moduleMinutes(s), info = window.CONTENT_INFO || {};
    const pr = window.Practice && window.Practice.get(s.id);

    return `
      <div class="detail" style="--bc:${color}">
        <div class="detail-head">
          <span class="branch-tag">${T.BRANCH[s.branch].label}${s.added ? " · NEW" : ""} · Week ${s.week}${s.meeting ? ` · Class ${s.meeting}` : ""}</span>
          <h2>${s.id} · ${esc(s.name)}</h2>
          <div class="level-row">${[1, 2, 3].map(i => `<span class="lvl-badge ${L >= i ? "on l" + i : ""}">${L >= i ? "★" : "☆"} ${LEVEL_NAMES[i]}</span>`).join("")}</div>
          ${opts.pace ? paceDates(opts.pace) : ""}
          ${open ? "" : `<p class="locked-note">🔒 Locked. Reach Level 1 on ${s.needs.join(", ") || "the modules above"} first. You can still read ahead.</p>`}
          ${review ? `<div class="review-note"><strong>↻ Time for a quick review.</strong> You learned this over ${window.Study.REVIEW_DAYS} days ago. Spacing out practice is one of the best ways to remember it. Skim a lesson or retake the check, then <button class="link" data-reviewed="${s.id}">mark it reviewed</button>.</div>` : ""}
        </div>
        ${bridge}
        <section class="eng"><h3>Why engineers use it</h3><p>${esc(s.why)}</p></section>
        <section><h3>What it is</h3><p>${esc(s.summary)}</p>
          <details class="goals" open><summary>You will be able to</summary><ul>${s.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul></details></section>

        <nav class="path" aria-label="Levels for this module">
          <a href="#step-learn" class="${L >= 1 ? "done" : ""}"><b>1</b>Learn</a>
          <a href="#step-practice" class="${L >= 2 ? "done" : ""}"><b>2</b>Practice</a>
          <a href="#step-master" class="${L >= 3 ? "done" : ""}"><b>3</b>Master</a>
        </nav>

        <section class="step" id="step-learn">${stepHead(1, "Learn · Level 1, 1 point", `${lessons.length} lesson${lessons.length === 1 ? "" : "s"}${minutes ? `, about ${minutes} min with the videos and activities` : ""}, then a 10-question check.`, L >= 1)}
          <p class="small muted">Videos and activities are there to help you learn; use as many as you need. The check is what counts.</p>
          ${lessons.map((id, i) => lessonHtml(id, i, false)).join("")}
          ${optional.map((id, i) => lessonHtml(id, i, true)).join("")}
          <h4 class="check-h">Knowledge check</h4>
          <p class="small levels">Pass with 8 of 10 to earn Level 1. Each try draws a new set${lessons.length > 1 ? `, spread across all ${lessons.length} lessons` : ""}. Retakes are unlimited.</p>
          <div id="check-slot"></div></section>
        <section class="step" id="step-practice">${stepHead(2, "Practice · Level 2, 2 points", pr ? `An engineering problem with your own data. About ${pr.mins} minutes and a one-page PDF report.` : "", L >= 2)}
          <div id="practice-slot">${pr ? practicePrompt(s, pr, opts) : `<p class="muted">The practice for this module is coming soon.</p>`}</div></section>
        <section class="step" id="step-master">${stepHead(3, "Master · Level 3, 1 point", "A harder 10-question test that checks what you kept. Opens after your practice is approved.", L >= 3)}
          <div id="mastery-slot"></div></section>
        ${todo}

        <section><h3>Go deeper (cited sources)</h3><ul class="sources">${s.resources.map(sourceHtml).join("")}</ul></section>
        <section class="map"><h3>On the map</h3>
          <p><span class="muted">Unlocks after:</span> ${needs}${s.needLevel ? ` <span class="muted">(at Level ${s.needLevel})</span>` : ""}</p>
          ${unlocks.length ? `<p><span class="muted">Opens up:</span> ${unlocks.map(u => `<a class="chip link-chip" href="#${u.id}">${u.id} ${esc(T.shortName(u))}</a>`).join(" ")}</p>` : ""}
        </section>
        <footer class="ai-disclosure">${esc(info.note || "")}<br>Last updated: ${esc(fmtDate((info.updated || "") + "T12:00:00"))}.</footer>
      </div>`;
  }

  // ---------- Pacing (js/pace.js) ----------
  const STATE_TEXT = { done: "✓ Done", waiting: "Submitted, under review", returned: "Returned: resubmit", overdue: "Overdue", soon: "Due this week", upcoming: "Upcoming", locked: "Opens after approval" };
  // Dates for one module, shown under its title.
  function paceDates(m) {
    const F = window.Pace.fmt, cell = (label, verb, st) => `<div class="pd st-${st.state}"><span class="pd-k">${label} ${verb}</span><b>${F(st.due)}</b><i>${STATE_TEXT[st.state]}${st.state === "waiting" ? " (counts as on time)" : ""}</i></div>`;
    return `<div class="pace-dates">
      <div class="pd"><span class="pd-k">Class</span><b>${F(m.cls)}</b><i>Opens ${F(m.opens, { month: "short", day: "numeric" })}</i></div>
      ${cell("Learn", "by", m.learn)}${cell("Practice", "by", m.practice)}${cell("Master", "target", m.master)}
    </div>${m.master.state !== "done" ? `<p class="small muted pace-hard">Hard deadline for everything in this module: ${F(m.hard)}, 11:59 pm.</p>` : ""}`;
  }

  // Dashboard card: behind / on track / ahead, what is due, and where the student is against the calendar.
  function paceCard(P) {
    const F = window.Pace.fmt, T = window.Tree;
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    // group stage items by module so each module is one row
    const rows = (items, kind) => {
      const by = {};
      items.forEach(i => (by[i.id] = by[i.id] || []).push(i));
      return Object.entries(by).sort((a, b) => a[1][0].due.localeCompare(b[1][0].due)).map(([id, its]) => {
        const s = T.byId[id], dues = [...new Set(its.map(i => i.due))];
        const what = its.map(i => i.label + (i.state === "returned" || i.returned ? " (returned)" : "")).join(" + ");
        const when = kind === "overdue" ? `was due ${dues.map(d => F(d)).join(" / ")}` : kind === "waiting" ? "under review" : `due ${dues.map(d => F(d)).join(" / ")}`;
        return `<button class="pace-row k-${kind}" data-go="${id}" style="--bc:${T.BRANCH[s.branch].color}"><span class="nc-id">${id}</span><span><strong>${esc(T.shortName(s))}</strong><small>${what} · ${when}</small></span></button>`;
      }).join("");
    };
    let msg;
    if (P.before && !P.overdue.length) msg = `The semester starts ${F(window.CALENDAR.start)}, and your first targets are due ${F(P.firstDue)}. Modules open a week before their class, so you can start early.${P.ahead.length ? ` You've already finished ${plural(P.ahead.length, "item")}.` : ""}`;
    else if (P.after) msg = P.overdue.length ? `The semester's hard deadlines have passed. ${plural(P.overdue.length, "item")} were not finished.` : "The semester is over. Nice work finishing everything!";
    else if (P.status === "behind") msg = `${plural(P.overdue.length, "item")} passed ${P.overdue.length === 1 ? "its" : "their"} target date. Start with the oldest: later modules build on it.`;
    else if (P.status === "ahead") msg = `Nothing is overdue, and you have already finished ${plural(P.ahead.length, "item")} that ${P.ahead.length === 1 ? "is" : "are"} not due until after this week.`;
    else msg = "You're up to date with everything due so far.";
    const bars = P.stages.map(st => {
      const pct = n => (100 * n / st.total).toFixed(1);
      return `<div class="pace-bar-row"><span>${st.label}</span>
        <div class="pace-bar" role="img" aria-label="${st.label}: ${st.done} done, ${st.due} due by today, of ${st.total}">
          <i class="fill ${st.done < st.due ? "short" : ""}" style="width:${pct(st.done)}%"></i>${st.due ? `<b class="mark" style="left:${pct(st.due)}%"></b>` : ""}</div>
        <small>${st.done} done · ${st.due} due</small></div>`;
    }).join("");
    const hard = P.hardSoon ? `<div class="pace-warn"><strong>Hard deadline ${F(P.hardSoon.date)}, 11:59 pm</strong> for block ${P.hardSoon.block}. Still open: ${P.hardSoon.open.join(", ")}.</div>` : "";
    return `<div class="pace pace-${P.status}">
      <div class="pace-head"><span class="pace-pill pace-${P.status}">${window.Pace.LABEL[P.status]}</span><span class="small muted">${P.preview ? "Preview as of " : ""}${F(P.today, { weekday: "long", month: "short", day: "numeric" })}</span></div>
      <p class="pace-msg">${msg}</p>
      <div class="pace-bars">${bars}<p class="tiny muted">Bar: what you've done out of ${P.stages[0].total} modules. Line: what the calendar expects by today.</p></div>
      ${hard}
      ${P.overdue.length ? `<h4>Overdue</h4><div class="pace-list">${rows(P.overdue, "overdue")}</div>` : ""}
      ${P.soon.length ? `<h4>Due soon</h4><div class="pace-list">${rows(P.soon, "soon")}</div>` : ""}
      ${P.waiting.length ? `<h4>Waiting for review</h4><p class="tiny muted">Submitted reports count as on time while they wait. Their Master tests open once they are approved.</p><div class="pace-list">${rows(P.waiting, "waiting")}</div>` : ""}
      <p class="tiny muted">Targets come from the course calendar: Learn and Practice are due the Sunday of each module's class week at 11:59 pm, and Master two weeks later. This page keeps track for you.</p>
    </div>`;
  }

  // ---------- Practice (Level 2) ----------
  // The prompt part of the practice: scenario, the student's data, tasks, questions, report checklist, AI guidance.
  function practicePrompt(s, p, opts) {
    const ai = window.Practice.aiNote(p);
    const uid = opts.userId || "demo";
    const d = window.Practice.make(s.id, uid);
    const given = d && d.given && d.given.length ? `<table class="given"><tbody>${d.given.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>` : "";
    const files = d && d.files.length ? `<div class="dl-row">${d.files.map((f, i) => `<button type="button" class="btn small" data-dl="${i}">⬇ ${esc(f.name)}</button>`).join(" ")}</div>` : "";
    return `
      <div class="practice-card">
        <div class="act-top"><strong>${esc(p.title)}</strong><span class="chip">⏱ about ${p.mins} min</span></div>
        <p>${esc(p.scenario)}</p>
        ${d || p.shared ? `<h4>Your data</h4>${p.shared ? `<p class="muted small">${esc(p.shared)}</p>` : `<p class="small muted">These numbers are generated for your account, so they differ from your classmates'. Download as often as you like: they stay the same.</p>`}${given}${files}` : ""}
        <h4>What to do</h4><ol>${p.tasks.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
        <h4>Answer in your report</h4><ol>${p.questions.map(t => `<li>${esc(t)}</li>`).join("")}</ol>
        <div class="report-guide"><strong>Your report</strong>: about one page as a PDF (5 MB max), with your name and the module, the figure(s) or table(s) asked for, your answers in full sentences, and an AI-use statement ("None" is fine).</div>
        <div class="ai-box ai-${ai.kind}"><strong>AI guidance: ${esc(ai.label)}.</strong> ${esc(ai.text)}</div>
      </div>
      <div id="practice-status"></div>`;
  }
  function bindPracticeDownloads(root, skillId, uid) {
    root.querySelectorAll("[data-dl]").forEach(b => b.addEventListener("click", () => {
      const d = window.Practice.make(skillId, uid || "demo"), f = d.files[Number(b.dataset.dl)];
      download(f.name, f.csv);
    }));
  }

  // Status, feedback and upload form. ctx: { level, subs (this module, newest first), submit(file, aiNote) }
  function practiceStatus(slot, s, ctx) {
    const subs = ctx.subs || [], last = subs[0], L = ctx.level || 0;
    const fb = x => x.comments && x.comments.length ? `<ul class="feedback">${x.comments.map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : "";
    const history = subs.slice(1).map(x => `<li><span class="chip st-${x.status}">${x.status === "approved" ? "Approved" : x.status === "returned" ? "Returned" : "Waiting"}</span> Attempt ${x.attempt} · ${fmtDate(x.submitted_at)}${fb(x)}</li>`).join("");
    let head = "";
    if (last && last.status === "approved") head = `<div class="status-box ok"><strong>✓ Approved${last.reviewed_at ? ` on ${fmtDate(last.reviewed_at)}` : ""}.</strong> Level 2 earned. ${fb(last)}</div>`;
    else if (last && last.status === "pending") head = `<div class="status-box wait"><strong>Submitted ${fmtDate(last.submitted_at)}, waiting for review.</strong> Your instructor or TA reviews reports every week. You can replace the file until then.</div>`;
    else if (last && last.status === "returned") head = `<div class="status-box back"><strong>Returned for a redo${last.reviewed_at ? ` on ${fmtDate(last.reviewed_at)}` : ""}.</strong> Fix the points below and submit again. The mastery test opens once your report is approved.${fb(last)}</div>`;
    const canSubmit = L >= 1 && !(last && last.status === "approved");
    const form = canSubmit ? `
      <form class="upload-form">
        <label>Report (PDF, 5 MB max) <input type="file" name="pdf" accept="application/pdf,.pdf" required></label>
        <label>AI-use statement <textarea name="ai" rows="2" required placeholder="None. Or: model, prompt(s), and how you checked the result."></textarea></label>
        <button class="btn primary" type="submit">${last && last.status === "pending" ? "Replace my file" : last ? "Submit my redo" : "Submit my report"}</button> <span class="upload-msg muted"></span>
      </form>` : L < 1 ? `<p class="locked-note">Pass the knowledge check (Level 1) to submit your report.</p>` : "";
    slot.innerHTML = head + form + (history ? `<details class="history"><summary>Earlier attempts</summary><ul class="plain">${history}</ul></details>` : "");
    const f = slot.querySelector(".upload-form");
    if (f) f.addEventListener("submit", async e => {
      e.preventDefault();
      const file = f.pdf.files[0], msg = f.querySelector(".upload-msg"), btn = f.querySelector("button");
      if (!file) return;
      if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") { msg.textContent = "Please upload a PDF (File > Save As or Export > PDF)."; return; }
      if (file.size > 5 * 1024 * 1024) { msg.textContent = `That file is ${(file.size / 1048576).toFixed(1)} MB. Please keep it under 5 MB (compress the images or export at a lower resolution).`; return; }
      if (!f.ai.value.trim()) { msg.textContent = "Add an AI-use statement (\"None\" is fine)."; return; }
      btn.disabled = true; msg.textContent = "Uploading…";
      try { await ctx.submit(file, f.ai.value.trim()); msg.textContent = "Submitted."; }
      catch (err) { msg.textContent = "Upload failed: " + err.message; btn.disabled = false; }
    });
  }

  // ---------- Mastery test (Level 3) ----------
  // ctx: { level, subs, tests (this module's mastery sessions, newest first), start(), answer(session, choice), onDone(result) }
  function masteryBox(slot, s, ctx) {
    const approved = (ctx.subs || []).some(x => x.status === "approved");
    const tests = ctx.tests || [];
    const lessonName = id => ((window.LESSONS || {})[id] || {}).name || id;
    let timer = null;
    const clock = d => new Date(d).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

    function intro(note) {
      clearInterval(timer);
      const passed = tests.find(t => t.passed), unfinished = tests.find(t => !t.finished_at);
      const wait = tests.map(t => t.cooldown_until).filter(Boolean).sort().pop();
      if (!approved) { slot.innerHTML = `<div class="locked-note">🔒 Opens after your practice report has been approved. This short delay is on purpose: testing yourself a few days after practice is what makes it stick.</div>`; return; }
      const cool = wait && new Date(wait) > new Date();
      slot.innerHTML = `
        <section class="quiz quiz-intro mastery"><h3>Mastery test ${passed ? "<span class='chip ok'>Passed</span>" : ""}</h3>
          <ul class="rules"><li>10 questions, harder than the check, from across the module's lessons.</li>
          <li>One question at a time. You can't go back, so give each one your best answer.</li>
          <li>Pass with <strong>9 of 10</strong>. Retakes are unlimited, but each attempt starts a wait of 10 minutes per wrong answer.</li>
          <li>You'll see your score and which lessons to review, but not the answers.</li></ul>
          ${passed ? `<p class="muted">You passed on ${fmtDate(passed.finished_at)}${ctx.level >= 3 ? "" : ". Level 3 will be added as soon as your practice report is approved"}. Retaking it is good exam review and can't lower your level.</p>` : ""}
          ${note || ""}
          ${cool ? `<p class="cooldown">Next attempt opens at <strong>${clock(wait)}</strong> (<span class="cd-left"></span>).</p>` : ""}
          <button type="button" class="btn primary m-start" ${cool && !unfinished ? "disabled" : ""}>${unfinished ? "Resume my test" : passed ? "Take it again for review" : "Start the mastery test"}</button>
          <span class="quiz-result"></span>
        </section>`;
      const btn = slot.querySelector(".m-start"), res = slot.querySelector(".quiz-result");
      if (cool && !unfinished) {
        const tickDown = () => { const ms = new Date(wait) - new Date(); if (ms <= 0) { clearInterval(timer); intro(note); return; } const m = Math.ceil(ms / 6e4); slot.querySelector(".cd-left").textContent = m > 1 ? `in ${m} minutes` : "in under a minute"; };
        tickDown(); timer = setInterval(tickDown, 15000);
      }
      btn.onclick = async () => {
        btn.disabled = true; res.textContent = "Drawing your questions…";
        try {
          const r = await ctx.start();
          if (r.wait_until) { tests.unshift({ cooldown_until: r.wait_until, finished_at: r.wait_until }); intro(); return; }
          question(r);
        } catch (err) { res.textContent = err.message; btn.disabled = false; }
      };
    }

    function question(r) {
      const q = r.question;
      slot.innerHTML = `
        <section class="quiz mastery"><h3>Mastery test <span class="chip">Question ${r.i + 1} of ${r.n}</span></h3>
          ${r.demo ? `<p class="muted small">Demo preview with this module's sample questions. The live site draws 10 from the harder bank and grades them.</p>` : ""}
          <form class="m-form" novalidate><fieldset class="quiz-q"><legend>${esc(q.q)}</legend>
            ${q.o.map((o, j) => `<label><input type="radio" name="m" value="${j}"> <span>${esc(o)}</span></label>`).join("")}</fieldset>
            <div class="quiz-actions"><button type="submit" class="btn primary">${r.i + 1 < r.n ? "Submit and continue" : "Submit and finish"}</button> <span class="quiz-result"></span></div>
          </form><div class="m-progress"><span style="width:${(100 * r.i / r.n).toFixed(0)}%"></span></div></section>`;
      const form = slot.querySelector("form"), res = form.querySelector(".quiz-result"), btn = form.querySelector("button");
      form.addEventListener("submit", async e => {
        e.preventDefault();
        const el = form.querySelector("input:checked");
        if (!el) { res.textContent = "Pick an answer first."; return; }
        btn.disabled = true; res.textContent = "Saving…";
        try {
          const nx = await ctx.answer(r.session, Number(el.value));
          if (nx.done) done(nx); else question(nx);
        } catch (err) { res.textContent = err.message; btn.disabled = false; }
      });
    }

    function done(r) {
      const missed = (r.missed || []).map(lessonName);
      const until = r.cooldown_until && new Date(r.cooldown_until) > new Date() ? ` Your next attempt opens at ${clock(r.cooldown_until)}.` : "";
      const head = r.passed
        ? `<strong>${r.right} of ${r.total}. Passed!</strong> ${r.level >= 3 ? "Level 3 earned." : "Level 3 will be added as soon as your practice report is approved."}`
        : `<strong>${r.right} of ${r.total}.</strong> You need 9 of ${r.total} to pass.`;
      tests.forEach(t => { if (!t.finished_at) t.finished_at = new Date().toISOString(); });
      tests.unshift({ finished_at: new Date().toISOString(), passed: r.passed, cooldown_until: r.cooldown_until });
      if (r.level >= 3) ctx.level = 3;
      ctx.onDone && ctx.onDone(r);
      intro(`<div class="quiz-score ${r.passed ? "pass" : "fail"}" role="status"><span class="quiz-score-num">${r.right}/${r.total}</span> <span>${head}${until}</span></div>
        ${missed.length ? `<p>Review ${missed.length > 1 ? "these lessons" : "this lesson"} before your next try: <strong>${missed.map(esc).join(", ")}</strong>.</p>` : ""}`);
    }

    intro();
  }

  // Wire up the parts of a rendered module panel that need JavaScript (players, step ticks, review button, in-panel links).
  function bindDetail(root, onChange) {
    root.querySelectorAll(".player-face").forEach(b => b.addEventListener("click", () => {
      const box = b.closest(".player"), id = box.dataset.yt;
      b.outerHTML = `<div class="video"><iframe src="${ytEmbed(id)}" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
    }));
    root.querySelectorAll("[data-reviewed]").forEach(b => b.addEventListener("click", () => {
      window.Study.markReviewed(b.dataset.reviewed); b.closest(".review-note").remove(); if (onChange) onChange();
    }));
    root.querySelectorAll(".path a").forEach(a => a.addEventListener("click", e => {
      e.preventDefault(); const t = root.querySelector(a.getAttribute("href")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  // Level 1 check. api.start() resolves to { session, questions: [{ q, o: [options] }] } (10 questions drawn at
  // random on the server, options shuffled, no answers). api.submit(session, choices) resolves to
  // { results: [{ correct, answer, why }], right, total, passed }. 80% (8 of 10) passes; retakes draw a new set.
  const PASS = 0.8;
  function checkQuiz(slot, s, level, open, api) {
    if (!s.check || !s.check.length) { slot.innerHTML = `<div class="placeholder soft">This module is earned through a project, not a quick check.</div>`; return; }
    if (!open) { slot.innerHTML = `<div class="locked-note">🔒 Reach Level 1 on the modules above to unlock this check.</div>`; return; }
    let passedBefore = level >= 1, tries = 0;

    function intro(note) {
      slot.innerHTML = `
        <section class="quiz quiz-intro"><h3>Level 1 check ${passedBefore ? "<span class='chip ok'>Passed</span>" : ""}</h3>
          <p>10 questions, drawn at random from this module's question bank and spread across its lessons. Score <strong>8 of 10 (80%)</strong> to earn Level 1.
          You see which answers were right, with a short explanation, after you submit. Retakes are unlimited and each one draws a new set.</p>
          ${passedBefore ? `<p class="muted">You've already earned Level 1 here. Retaking is good practice and can't lower your level.</p>` : ""}
          ${note ? `<p class="quiz-note">${esc(note)}</p>` : ""}
          <button type="button" class="btn primary quiz-start">${tries ? "Try a new set of 10" : passedBefore ? "Practice again" : "Start the check"}</button>
          <span class="quiz-result"></span>
        </section>`;
      const btn = slot.querySelector(".quiz-start"), res = slot.querySelector(".quiz-result");
      btn.onclick = async () => {
        btn.disabled = true; res.textContent = "Drawing your questions…";
        try { render(await api.start()); }
        catch (err) { res.textContent = "Could not start the check: " + err.message; btn.disabled = false; }
      };
    }

    function render(set) {
      const qs = set.questions || [], n = qs.length, need = Math.ceil(n * PASS);
      tries++;
      slot.innerHTML = `
        <section class="quiz"><h3>Level 1 check <span class="chip quiz-progress">0 of ${n} answered</span></h3>
        ${set.demo ? `<p class="muted">Demo preview: shows this module's sample questions. The live site draws 10 from the bank and grades them.</p>` : ""}
        <form novalidate>${qs.map((q, i) => `
          <fieldset class="quiz-q" data-q="${i}"><legend>${i + 1}. ${esc(q.q)}</legend>
          ${q.o.map((o, j) => `<label data-opt="${j}"><input type="radio" name="q${i}" value="${j}"> <span>${esc(o)}</span></label>`).join("")}
          <div class="fb" aria-live="polite"></div></fieldset>`).join("")}
          <div class="quiz-actions"><button type="submit" class="btn primary">Check my answers</button>
          <span class="quiz-result" aria-live="polite"></span></div>
        </form></section>`;
      const form = slot.querySelector("form"), btn = form.querySelector("button[type=submit]"),
        res = form.querySelector(".quiz-result"), prog = slot.querySelector(".quiz-progress");
      const chosen = () => qs.map((q, i) => { const el = form.querySelector(`input[name=q${i}]:checked`); return el ? Number(el.value) : null; });
      form.addEventListener("change", () => { prog.textContent = `${chosen().filter(c => c !== null).length} of ${n} answered`; });
      form.addEventListener("submit", async e => {
        e.preventDefault();
        const choices = chosen(), missing = choices.indexOf(null);
        if (missing >= 0) {
          res.textContent = `Answer every question first (question ${missing + 1} is blank).`;
          form.querySelector(`fieldset[data-q="${missing}"]`).scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        btn.disabled = true; res.textContent = "Checking…";
        try {
          const r = await api.submit(set.session, choices);
          showResults(form, qs, choices, r, need);
        } catch (err) { res.textContent = "Could not check your answers: " + err.message; btn.disabled = false; }
      });
    }

    function showResults(form, qs, choices, r, need) {
      const total = r.total || qs.length, right = r.right != null ? r.right : r.results.filter(x => x.correct).length;
      form.querySelectorAll("input").forEach(el => { el.disabled = true; });
      qs.forEach((q, i) => {
        const x = r.results[i] || {}, fs = form.querySelector(`fieldset[data-q="${i}"]`), fb = fs.querySelector(".fb");
        fs.classList.add(x.correct ? "is-right" : "is-wrong");
        if (x.answer != null) { const lab = fs.querySelector(`label[data-opt="${x.answer}"]`); if (lab) lab.classList.add("is-answer"); }
        if (!x.correct) { const lab = fs.querySelector(`label[data-opt="${choices[i]}"]`); if (lab) lab.classList.add("is-chosen-wrong"); }
        fb.className = "fb " + (x.correct ? "ok" : "bad");
        fb.innerHTML = x.correct ? "✓ Correct"
          : `✗ Not quite.${x.answer != null ? ` Correct answer: <strong>${esc(q.o[x.answer])}</strong>.` : ""}${x.why ? `<div class="quiz-why">${esc(x.why)}</div>` : ""}`;
      });
      const pct = Math.round(100 * right / total), first = r.passed && !passedBefore;
      if (r.passed) passedBefore = true;
      const head = r.demo ? "Demo mode: answers are graded only on the live site. Level 1 earned."
        : r.passed ? (first ? `${right} of ${total} (${pct}%). Passed! Level 1 earned.` : `${right} of ${total} (${pct}%). Passed.`)
        : `${right} of ${total} (${pct}%). You need ${need} of ${total} to pass. Review the explanations above, then try a new set.`;
      const actions = form.querySelector(".quiz-actions");
      actions.innerHTML = `
        <div class="quiz-score ${r.passed ? "pass" : "fail"}" role="status"><span class="quiz-score-num">${right}/${total}</span> <span>${esc(head)}</span></div>
        <button type="button" class="btn ${r.passed ? "ghost" : "primary"} quiz-again">Try a new set of 10</button>`;
      actions.querySelector(".quiz-again").onclick = () => intro();
      actions.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    intro();
  }

  // ---------- CSV ----------
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ""));
  }
  function toCSV(rows) {
    return rows.map(r => r.map(v => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(",")).join("\r\n");
  }
  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  function referencesHtml() {
    const keys = Object.keys(window.SOURCES).sort((a, b) => window.SOURCES[a].cite.localeCompare(window.SOURCES[b].cite));
    const ped = (window.PEDAGOGY || []).map(p => `<li>${esc(p.cite)} <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.url.replace(/^https?:\/\//, ""))}</a><br><span class="muted small">How the site uses it: ${esc(p.use)}</span></li>`).join("");
    const vids = Object.values(window.MEDIA || {}).reduce((a, m) => a + (m.watch || []).length + (m.practice && m.practice.yt ? 1 : 0), 0);
    return `<h2>References</h2><p class="muted">Every resource linked in the skill tree, in one list. Lesson videos (${vids}) are listed on each module with their channel and a YouTube link.</p><ul class="sources">${keys.map(sourceHtml).join("")}</ul>
      ${ped ? `<h3>Why each module page is built this way</h3><ul class="sources">${ped}</ul>` : ""}`;
  }

  return { paceCard, paceDates, skillDetail, bindDetail, moduleMinutes, checkQuiz, practiceStatus, masteryBox, bindPracticeDownloads, fmtDate, parseCSV, toCSV, download, referencesHtml, LEVEL_NAMES, esc };
})();
