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
  function tick(id, step, label, on) {
    return `<label class="tick"><input type="checkbox" data-step="${step}" data-skill="${id}" ${on ? "checked" : ""}> ${label}</label>`;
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
  // A lesson counts as done when its Watch and Try-it ticks are both on (study habits only, never graded).
  function lessonDone(id) { const st = window.Study ? window.Study.steps(id) : {}; return !!(st.watch && st.try); }

  function lessonHtml(id, i, live, optional) {
    const Ls = (window.LESSONS || {})[id] || { name: id, summary: "", objectives: [] }, M = (window.MEDIA || {})[id] || {};
    const st = live ? window.Study.steps(id) : {}, done = live && st.watch && st.try;
    const tk = (step, label) => live ? tick(id, step, label, st[step]) : "";
    const core = M.watch && M.watch[0], more = (M.watch || []).slice(1);
    const time = Math.round((core ? mins(core.len) : 0) + (M.tryIt ? M.tryIt.mins : 0));
    return `
      <details class="lesson ${done ? "done" : ""} ${optional ? "optional" : ""}" data-lesson="${id}" ${!optional && !done && i === 0 ? "open" : ""}>
        <summary><span class="lesson-n">${done ? "✓" : optional ? "+" : i + 1}</span>
          <span class="lesson-title"><strong>${esc(Ls.name)}</strong><small>${optional ? "Optional · " : ""}${id}${time ? ` · about ${time} min` : ""}</small></span></summary>
        <div class="lesson-body">
          <p>${esc(Ls.summary)}</p>
          ${Ls.objectives && Ls.objectives.length ? `<ul class="lesson-goals">${Ls.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}
          <h4>Watch</h4>
          ${core ? `${M.watchFor ? `<div class="watch-for"><strong>Watch for</strong><ol>${M.watchFor.map(q => `<li>${esc(q)}</li>`).join("")}</ol></div>` : ""}
            ${player(core)}
            ${more.length ? `<details class="more-videos"><summary>Go deeper: ${more.length} more video${more.length > 1 ? "s" : ""} (optional)</summary>${more.map(player).join("")}</details>` : ""}
            ${tk("watch", "I watched it and can answer the questions above")}`
          : `<div class="placeholder soft">🎬 Lesson video coming soon.</div>`}
          <h4>Try it</h4>
          ${M.tryIt ? `<div class="activity"><div class="act-top"><strong>${esc(M.tryIt.title)}</strong><span class="chip">⏱ ${M.tryIt.mins} min</span></div>
            <ol>${M.tryIt.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>
            ${tk("try", "I did the activity")}` : `<p class="muted">Activity coming soon.</p>`}
        </div>
      </details>`;
  }

  function skillDetail(s, progress, opts = {}) {
    const T = window.Tree, L = (progress && progress[s.id]) || 0;
    const open = T.isUnlocked(s, progress) || L > 0;
    const color = T.BRANCH[s.branch].color;
    const lessons = s.lessons || [], optional = s.optional || [];
    const live = window.Study && !opts.viewOnly;
    const st = live ? window.Study.steps(s.id) : {};
    const allDone = live && lessons.length && lessons.every(lessonDone);
    const needs = s.needs.map(n => `<a class="chip link-chip" href="#${n}">${n} ${esc(T.shortName(T.byId[n]))}</a>`).join(" ") || "<span class='muted'>Nothing: start here.</span>";
    const unlocks = window.SKILLS.filter(x => x.needs.includes(s.id) || (x.bridge && T.bridgeSources(x).includes(s.id)));
    const bridge = s.bridge ? `<div class="bridge-note"><strong>Bridge module.</strong> Opens from Excel (${s.bridge.excel.join(", ")}) or MATLAB (${s.bridge.matlab.join(", ")}). Level 3 needs both sides at Level 2. ${T.bridgeReady(s, progress) ? "✅ Both sides ready." : ""}</div>` : "";
    const canvasAt = lv => s.canvas.filter(c => c.level === lv).map(c => `<li>${esc(c.item)} <span class="chip">Level ${c.level}</span></li>`).join("");
    const todo = s.todo ? (opts.instructor
      ? `<div class="placeholder"><strong>Placeholder to fill in together:</strong> ${esc(s.todo)}</div>`
      : "") : "";
    const review = live && L >= 1 && window.Study.reviewDue(progress).has(s.id);
    const minutes = moduleMinutes(s);

    const tasks = lessons.map(id => ({ id, P: ((window.MEDIA || {})[id] || {}).practice })).filter(x => x.P);
    const practice = `
        ${tasks.length ? `<p class="small muted">Pick ${tasks.length > 1 ? "at least one task" : "the task"} below to get ready for the Level 2 quiz.</p>
          ${tasks.map(({ id, P }) => `<div class="activity practice"><div class="act-top"><strong>${esc(P.title)}</strong><span class="chip">${id}</span></div><p>${esc(P.task)}</p>
            ${P.yt ? `<details class="more-videos"><summary>Worked example video</summary>${player(P.yt)}</details>` : ""}</div>`).join("")}
          ${live ? tick(s.id, "practice", "I finished a practice task", st.practice) : ""}` : ""}
        ${canvasAt(2) ? `<h4>Canvas work that counts for Level 2</h4><ul class="plain">${canvasAt(2)}</ul>` : ""}`;

    return `
      <div class="detail" style="--bc:${color}">
        <div class="detail-head">
          <span class="branch-tag">${T.BRANCH[s.branch].label}${s.added ? " · NEW" : ""} · Week ${s.week}${s.meeting ? ` · Class ${s.meeting}` : ""}</span>
          <h2>${s.id} · ${esc(s.name)}</h2>
          <div class="level-row">${[1, 2, 3].map(i => `<span class="lvl-badge ${L >= i ? "on l" + i : ""}">${L >= i ? "★" : "☆"} ${LEVEL_NAMES[i]}</span>`).join("")}</div>
          ${open ? "" : `<p class="locked-note">🔒 Locked. Reach Level 1 on ${s.needs.join(", ") || "the modules above"} first. You can still watch and read ahead.</p>`}
          ${review ? `<div class="review-note"><strong>↻ Time for a quick review.</strong> You learned this over ${window.Study.REVIEW_DAYS} days ago. Spacing out practice is one of the best ways to remember it. Rewatch a video or retake the check, then <button class="link" data-reviewed="${s.id}">mark it reviewed</button>.</div>` : ""}
        </div>
        ${bridge}
        <section class="eng"><h3>Why engineers use it</h3><p>${esc(s.why)}</p></section>
        <section><h3>What it is</h3><p>${esc(s.summary)}</p>
          <details class="goals" open><summary>You will be able to</summary><ul>${s.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul></details></section>

        <nav class="path" aria-label="Steps for this module">
          <a href="#step-learn" class="${allDone ? "done" : ""}"><b>1</b>Lessons</a>
          <a href="#step-check" class="${L >= 1 ? "done" : ""}"><b>2</b>Check</a>
          <a href="#step-practice" class="${L >= 2 ? "done" : ""}"><b>3</b>Practice</a>
          <a href="#step-apply" class="${L >= 3 ? "done" : ""}"><b>4</b>Apply</a>
        </nav>

        <section class="step" id="step-learn">${stepHead(1, `Lessons · ${lessons.length} ${lessons.length === 1 ? "part" : "parts"}${minutes ? `, about ${minutes} min` : ""}`, "Each lesson: one short video, then a hands-on activity right after, while it is fresh.", allDone)}
          ${lessons.map((id, i) => lessonHtml(id, i, live, false)).join("")}
          ${optional.map((id, i) => lessonHtml(id, i, live, true)).join("")}</section>
        <section class="step" id="step-check">${stepHead(2, "Knowledge check · earns Level 1", "", L >= 1)}
          <p class="small levels"><strong>Learn:</strong> pass the 10-question check below (80%, 8 of 10). Each try draws a new set${lessons.length > 1 ? `, spread across all ${lessons.length} lessons` : ""}.</p>
          <div id="check-slot"></div></section>
        <section class="step" id="step-practice">${stepHead(3, "Practice · earns Level 2", "80% or higher on the practice set or the matching Canvas quiz.", L >= 2)}${practice}</section>
        <section class="step" id="step-apply">${stepHead(4, "Apply · earns Level 3", "Use the skills on an engineering problem: homework, an in-class case or the project.", L >= 3)}
          ${canvasAt(3) ? `<ul class="plain">${canvasAt(3)}</ul>` : `<p class="muted">Your instructor awards this from project work.</p>`}</section>
        ${todo}

        <section><h3>Go deeper (cited sources)</h3><ul class="sources">${s.resources.map(sourceHtml).join("")}</ul></section>
        <section class="map"><h3>On the map</h3>
          <p><span class="muted">Unlocks after:</span> ${needs}${s.needLevel ? ` <span class="muted">(at Level ${s.needLevel})</span>` : ""}</p>
          ${unlocks.length ? `<p><span class="muted">Opens up:</span> ${unlocks.map(u => `<a class="chip link-chip" href="#${u.id}">${u.id} ${esc(T.shortName(u))}</a>`).join(" ")}</p>` : ""}
        </section>
      </div>`;
  }

  // Wire up the parts of a rendered module panel that need JavaScript (players, step ticks, review button, in-panel links).
  function bindDetail(root, onChange) {
    root.querySelectorAll(".player-face").forEach(b => b.addEventListener("click", () => {
      const box = b.closest(".player"), id = box.dataset.yt;
      b.outerHTML = `<div class="video"><iframe src="${ytEmbed(id)}" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
    }));
    root.querySelectorAll(".tick input").forEach(c => c.addEventListener("change", () => {
      window.Study.toggle(c.dataset.skill, c.dataset.step, c.checked);
      const box = c.closest(".lesson");
      if (box) {
        const done = lessonDone(box.dataset.lesson), n = box.querySelector(".lesson-n");
        box.classList.toggle("done", done);
        n.textContent = done ? "✓" : box.classList.contains("optional") ? "+" : [...box.parentNode.querySelectorAll(".lesson:not(.optional)")].indexOf(box) + 1;
        const all = [...root.querySelectorAll(".lesson:not(.optional)")].every(l => l.classList.contains("done"));
        const head = root.querySelector("#step-learn .step-n"); if (head) { head.classList.toggle("done", all); head.textContent = all ? "✓" : "1"; }
        const nav = root.querySelector('.path a[href="#step-learn"]'); if (nav) nav.classList.toggle("done", all);
      }
      if (onChange) onChange();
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

  return { skillDetail, bindDetail, moduleMinutes, checkQuiz, parseCSV, toCSV, download, referencesHtml, LEVEL_NAMES, esc };
})();
