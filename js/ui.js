// Shared UI helpers: skill detail panel, citations, CSV tools.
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
  const stepHead = (n, title, sub, done, extra = "") => `<div class="step-head"><span class="step-n ${done ? "done" : ""}">${done ? "✓" : n}</span><div><h3>${title}</h3>${sub ? `<p class="muted small">${sub}</p>` : ""}</div>${extra}</div>`;

  function skillDetail(s, progress, opts = {}) {
    const T = window.Tree, L = (progress && progress[s.id]) || 0;
    const open = T.isUnlocked(s, progress) || L > 0;
    const color = T.BRANCH[s.branch].color;
    const M = (window.MEDIA || {})[s.id] || {};
    const live = window.Study && !opts.viewOnly;
    const st = live ? window.Study.steps(s.id) : {};
    const tk = (step, label) => live ? tick(s.id, step, label, st[step]) : "";
    const needs = s.needs.map(n => `<a class="chip link-chip" href="#${n}">${n} ${esc(T.shortName(T.byId[n]))}</a>`).join(" ") || "<span class='muted'>Nothing: start here.</span>";
    const unlocks = window.SKILLS.filter(x => x.needs.includes(s.id) || (x.bridge && T.bridgeSources(x).includes(s.id)));
    const bridge = s.bridge ? `<div class="bridge-note"><strong>Bridge skill.</strong> Opens from Excel (${s.bridge.excel.join(", ")}) or MATLAB (${s.bridge.matlab.join(", ")}). Level 3 needs both sides at Level 2. ${T.bridgeReady(s, progress) ? "✅ Both sides ready." : ""}</div>` : "";
    const canvasAt = lv => s.canvas.filter(c => c.level === lv).map(c => `<li>${esc(c.item)} <span class="chip">Level ${c.level}</span></li>`).join("");
    const todo = s.todo ? (opts.instructor
      ? `<div class="placeholder"><strong>Placeholder to fill in together:</strong> ${esc(s.todo)}</div>`
      : "") : "";
    const review = live && L >= 1 && window.Study.reviewDue(progress).has(s.id);

    const watch = M.watch && M.watch.length ? `
        ${M.watchFor ? `<div class="watch-for"><strong>Watch for</strong><ol>${M.watchFor.map(q => `<li>${esc(q)}</li>`).join("")}</ol></div>` : ""}
        ${M.watch.map(player).join("")}
        ${tk("watch", "I watched it and can answer the two questions above")}`
      : (s.video ? `<div class="video"><iframe src="${esc(s.video)}" allowfullscreen loading="lazy" title="Lesson video"></iframe></div>`
        : `<div class="placeholder soft">🎬 Lesson video coming soon.</div>`);
    const tryIt = M.tryIt ? `
        <div class="activity"><div class="act-top"><strong>${esc(M.tryIt.title)}</strong><span class="chip">⏱ ${M.tryIt.mins} min</span></div>
        <ol>${M.tryIt.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>
        ${tk("try", "I did the activity")}` : `<p class="muted">Activity coming soon.</p>`;
    const P = M.practice;
    const practice = `
        ${P ? `<div class="activity practice"><div class="act-top"><strong>${esc(P.title)}</strong><span class="chip">Practice</span></div><p>${esc(P.task)}</p></div>
          ${P.yt ? `<p class="small muted">Worked examples to watch before you practice:</p>${player(P.yt)}` : ""}
          ${tk("practice", "I finished the practice task")}` : ""}
        ${canvasAt(2) ? `<h4>Canvas work that counts for Level 2</h4><ul class="plain">${canvasAt(2)}</ul>` : ""}`;

    return `
      <div class="detail" style="--bc:${color}">
        <div class="detail-head">
          <span class="branch-tag">${T.BRANCH[s.branch].label}${s.added ? " · NEW" : ""} · Week ${s.week}</span>
          <h2>${s.id} · ${esc(s.name)}</h2>
          <div class="level-row">${[1, 2, 3].map(i => `<span class="lvl-badge ${L >= i ? "on l" + i : ""}">${L >= i ? "★" : "☆"} ${LEVEL_NAMES[i]}</span>`).join("")}</div>
          ${open ? "" : `<p class="locked-note">🔒 Locked. Reach Level 1 on ${s.needs.join(", ") || "the skills above"} first. You can still watch and read ahead.</p>`}
          ${review ? `<div class="review-note"><strong>↻ Time for a quick review.</strong> You learned this over ${window.Study.REVIEW_DAYS} days ago. Spacing out practice is one of the best ways to remember it. Rewatch the video or retake the check, then <button class="link" data-reviewed="${s.id}">mark it reviewed</button>.</div>` : ""}
        </div>
        ${bridge}
        <section class="eng"><h3>Why engineers use it</h3><p>${esc(s.why)}</p></section>
        <section><h3>What it is</h3><p>${esc(s.summary)}</p>
          <details class="goals" open><summary>You will be able to</summary><ul>${s.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul></details></section>

        <nav class="path" aria-label="Steps for this skill">
          <a href="#step-watch" class="${st.watch ? "done" : ""}"><b>1</b>Watch</a>
          <a href="#step-try" class="${st.try ? "done" : ""}"><b>2</b>Try it</a>
          <a href="#step-check" class="${L >= 1 ? "done" : ""}"><b>3</b>Check</a>
          <a href="#step-practice" class="${L >= 2 ? "done" : ""}"><b>4</b>Practice</a>
          <a href="#step-apply" class="${L >= 3 ? "done" : ""}"><b>5</b>Apply</a>
        </nav>

        <section class="step" id="step-watch">${stepHead(1, "Watch", M.watch ? `${M.watch.length > 1 ? "Two short videos" : "One short video"}. Read the questions first.` : "", st.watch)}${watch}</section>
        <section class="step" id="step-try">${stepHead(2, "Try it", "Do it right after the video, while it is fresh.", st.try)}${tryIt}</section>
        <section class="step" id="step-check">${stepHead(3, "Knowledge check · earns Level 1", "", L >= 1)}
          <p class="small levels"><strong>Learn:</strong> pass the 10-question check below (80%, 8 of 10). Each try draws 10 new questions from a bank of 20.</p>
          <div id="check-slot"></div></section>
        <section class="step" id="step-practice">${stepHead(4, "Practice · earns Level 2", "80% or higher on the practice set or the matching Canvas quiz.", L >= 2)}${practice}</section>
        <section class="step" id="step-apply">${stepHead(5, "Apply · earns Level 3", "Use the skill on an engineering problem: homework, an in-class case or the project.", L >= 3)}
          ${canvasAt(3) ? `<ul class="plain">${canvasAt(3)}</ul>` : `<p class="muted">Your instructor awards this from project work.</p>`}</section>
        ${todo}

        <section><h3>Go deeper (cited sources)</h3><ul class="sources">${s.resources.map(sourceHtml).join("")}</ul></section>
        <section class="map"><h3>On the map</h3>
          <p><span class="muted">Unlocks after:</span> ${needs}${s.needLevel ? ` <span class="muted">(at Level ${s.needLevel})</span>` : ""}</p>
          ${unlocks.length ? `<p><span class="muted">Opens up:</span> ${unlocks.map(u => `<a class="chip link-chip" href="#${u.id}">${u.id} ${esc(T.shortName(u))}</a>`).join(" ")}</p>` : ""}
        </section>
      </div>`;
  }

  // Wire up the parts of a rendered skill panel that need JavaScript (players, step ticks, review button, in-panel links).
  function bindDetail(root, onChange) {
    root.querySelectorAll(".player-face").forEach(b => b.addEventListener("click", () => {
      const box = b.closest(".player"), id = box.dataset.yt;
      b.outerHTML = `<div class="video"><iframe src="${ytEmbed(id)}" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
    }));
    root.querySelectorAll(".tick input").forEach(c => c.addEventListener("change", () => {
      window.Study.toggle(c.dataset.skill, c.dataset.step, c.checked);
      const sec = c.closest(".step"); const n = sec && sec.querySelector(".step-n");
      if (n && c.dataset.step !== "practice") { n.classList.toggle("done", c.checked); n.textContent = c.checked ? "✓" : { watch: 1, try: 2 }[c.dataset.step]; }
      const nav = root.querySelector(`.path a[href="#step-${c.dataset.step}"]`); if (nav && c.dataset.step !== "practice") nav.classList.toggle("done", c.checked);
      if (onChange) onChange();
    }));
    root.querySelectorAll("[data-reviewed]").forEach(b => b.addEventListener("click", () => {
      window.Study.markReviewed(b.dataset.reviewed); b.closest(".review-note").remove(); if (onChange) onChange();
    }));
    root.querySelectorAll(".path a").forEach(a => a.addEventListener("click", e => {
      e.preventDefault(); const t = root.querySelector(a.getAttribute("href")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  // submit(choices) sends the chosen option numbers to the server and resolves to { correct: [bool], passed }.
  function checkQuiz(slot, s, level, open, submit) {
    if (!s.check || !s.check.length) { slot.innerHTML = `<div class="placeholder soft">This skill is earned through a project, not a quick check.</div>`; return; }
    if (!open) { slot.innerHTML = `<div class="locked-note">🔒 Reach Level 1 on the skills above to unlock this check.</div>`; return; }
    slot.innerHTML = `
      <section class="quiz"><h3>Level 1 check ${level >= 1 ? "<span class='chip ok'>Passed</span>" : ""}</h3>
      <form>${s.check.map((q, i) => `
        <fieldset><legend>${i + 1}. ${esc(q.q)}</legend>
        ${q.o.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}" required> ${esc(o)}</label>`).join("")}
        <div class="fb" data-q="${i}"></div></fieldset>`).join("")}
        <button type="submit" class="btn primary">Check my answers</button> <span class="quiz-result"></span>
      </form></section>`;
    const form = slot.querySelector("form"), btn = form.querySelector("button"), res = form.querySelector(".quiz-result");
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const choices = s.check.map((q, i) => Number((form.querySelector(`input[name=q${i}]:checked`) || {}).value));
      btn.disabled = true; res.textContent = "Checking…";
      try {
        const r = await submit(choices);
        let right = 0;
        s.check.forEach((q, i) => {
          const fb = form.querySelector(`.fb[data-q="${i}"]`);
          if (r.correct[i]) { right++; fb.textContent = "✓ Correct"; fb.className = "fb ok"; }
          else { fb.textContent = "✗ Not quite. Review the lesson and try again."; fb.className = "fb bad"; }
        });
        res.textContent = r.demo ? "Demo mode: answers are graded only on the live site. Level 1 earned."
          : r.passed ? "All correct! Level 1 earned." : `${right} of ${s.check.length} correct. You need all ${s.check.length}; retakes are unlimited.`;
      } catch (err) { res.textContent = "Could not check your answers: " + err.message; }
      btn.disabled = false;
    });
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
    return `<h2>References</h2><p class="muted">Every resource linked in the skill tree, in one list. Lesson videos (${vids}) are listed on each skill with their channel and a YouTube link.</p><ul class="sources">${keys.map(sourceHtml).join("")}</ul>
      ${ped ? `<h3>Why each skill page is built this way</h3><ul class="sources">${ped}</ul>` : ""}`;
  }

  return { skillDetail, bindDetail, checkQuiz, parseCSV, toCSV, download, referencesHtml, LEVEL_NAMES, esc };
})();
