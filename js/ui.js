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
    return `<h2>References</h2><p class="muted">Every resource linked in the skill tree, in one list.</p><ul class="sources">${keys.map(sourceHtml).join("")}</ul>`;
  }

  return { skillDetail, checkQuiz, parseCSV, toCSV, download, referencesHtml, LEVEL_NAMES, esc };
})();
