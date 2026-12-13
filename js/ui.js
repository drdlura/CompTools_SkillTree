// Shared UI helpers: skill detail panel, citations, CSV tools.
window.UI = (function () {
  const esc = window.Tree.escapeHtml;
  const LEVEL_NAMES = ["Not started", "Learn", "Practice", "Master"];

  function sourceHtml(key) {
    const s = window.SOURCES[key];
    if (!s) return `<li class="missing">[missing source: ${esc(key)}]</li>`;
    return `<li><span class="kind">${esc(s.kind)}</span> ${esc(s.cite)} <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\//, "").slice(0, 60))}</a></li>`;
  }

  function skillDetail(s, progress, opts = {}) {
    const T = window.Tree, L = (progress && progress[s.id]) || 0;
    const open = T.isUnlocked(s, progress) || L > 0;
    const color = T.BRANCH[s.branch].color;
    const needs = s.needs.map(n => `<span class="chip">${n} ${esc(T.shortName(T.byId[n]))}</span>`).join(" ") || "<span class='muted'>None</span>";
    const bridge = s.bridge ? `<div class="bridge-note"><strong>Bridge skill.</strong> Opens from Excel (${s.bridge.excel.join(", ")}) or MATLAB (${s.bridge.matlab.join(", ")}). Level 3 needs both sides at Level 2. ${T.bridgeReady(s, progress) ? "✅ Both sides ready." : ""}</div>` : "";
    const canvas = s.canvas.length ? `<ul class="plain">${s.canvas.map(c => `<li>${esc(c.item)} <span class="chip">Level ${c.level}</span></li>`).join("")}</ul>` : `<p class="muted">No Canvas assignment yet.</p>`;
    const todo = s.todo ? (opts.instructor
      ? `<div class="placeholder"><strong>Placeholder to fill in together:</strong> ${esc(s.todo)}</div>`
      : `<div class="placeholder soft">More practice for this skill is coming soon.</div>`) : "";
    const video = s.video
      ? `<div class="video"><iframe src="${esc(s.video)}" allowfullscreen loading="lazy" title="Lesson video"></iframe></div>`
      : `<div class="placeholder ${opts.instructor ? "" : "soft"}">🎬 Lesson video: ${opts.instructor ? "add a link in js/skills.js (video: \"https://…\")." : "coming soon."}</div>`;

    return `
      <div class="detail" style="--bc:${color}">
        <div class="detail-head">
          <span class="branch-tag">${T.BRANCH[s.branch].label}${s.added ? " · NEW" : ""}</span>
          <h2>${s.id} · ${esc(s.name)}</h2>
          <div class="level-row">${[1, 2, 3].map(i => `<span class="lvl-badge ${L >= i ? "on l" + i : ""}">${i} ${LEVEL_NAMES[i]}</span>`).join("")}</div>
          <p class="muted">Course week ${s.week}${open ? "" : " · 🔒 Locked"}</p>
        </div>
        ${bridge}
        <section><h3>What it is</h3><p>${esc(s.summary)}</p></section>
        <section class="eng"><h3>Where engineers use it</h3><p>${esc(s.why)}</p></section>
        <section><h3>You will be able to</h3><ul>${s.objectives.map(o => `<li>${esc(o)}</li>`).join("")}</ul></section>
        <section><h3>Lesson</h3>${video}</section>
        <section><h3>Learn more (cited sources)</h3><ul class="sources">${s.resources.map(sourceHtml).join("")}</ul></section>
        <section><h3>Unlocks after</h3><p>${needs}${s.needLevel ? ` <span class="muted">(at Level ${s.needLevel})</span>` : ""}</p></section>
        <section><h3>How to level up</h3>
          <ol class="plain levels">
            <li><strong>Learn:</strong> pass the 3-question check below.</li>
            <li><strong>Practice:</strong> 80% or higher on the practice set or Canvas quiz.</li>
            <li><strong>Master:</strong> apply it on an engineering problem.</li>
          </ol>
          <h4>Canvas work that counts</h4>${canvas}
        </section>
        ${todo}
        <div id="check-slot"></div>
      </div>`;
  }

  // Level 1 check. api.start() resolves to { session, questions: [{ q, o: [options] }] } (10 questions drawn at
  // random on the server, options shuffled, no answers). api.submit(session, choices) resolves to
  // { results: [{ correct, answer, why }], right, total, passed }. 80% (8 of 10) passes; retakes draw a new set.
  const PASS = 0.8;
  function checkQuiz(slot, s, level, open, api) {
    if (!s.check || !s.check.length) { slot.innerHTML = `<div class="placeholder soft">This skill is earned through a project, not a quick check.</div>`; return; }
    if (!open) { slot.innerHTML = `<div class="locked-note">🔒 Reach Level 1 on the skills above to unlock this check.</div>`; return; }
    let passedBefore = level >= 1, tries = 0;

    function intro(note) {
      slot.innerHTML = `
        <section class="quiz quiz-intro"><h3>Level 1 check ${passedBefore ? "<span class='chip ok'>Passed</span>" : ""}</h3>
          <p>10 questions, drawn at random from a bank of 20 for this skill. Score <strong>8 of 10 (80%)</strong> to earn Level 1.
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
        ${set.demo ? `<p class="muted">Demo preview: shows this skill's sample questions. The live site draws 10 of 20 and grades them.</p>` : ""}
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
    return `<h2>References</h2><p class="muted">Every resource linked in the skill tree, in one list.</p><ul class="sources">${keys.map(sourceHtml).join("")}</ul>`;
  }

  return { skillDetail, checkQuiz, parseCSV, toCSV, download, referencesHtml, LEVEL_NAMES, esc };
})();
