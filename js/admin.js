// Instructor dashboard.
(function () {
  const B = window.Backend, T = window.Tree, U = window.UI, esc = U.esc;
  const $ = s => document.querySelector(s);
  let students = [], prog = {}, allSubs = [], settings = null, gradebook = null, me = null;

  if (B.mode === "demo") {
    $("#demo-banner").hidden = false;
    $("#reset-demo").onclick = () => { B.resetDemo(); location.reload(); };
  }

  $("#signin-form").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target; $("#auth-msg").textContent = "Signing in…";
    try { await B.signIn(f.email.value, f.password.value); await start(); } catch (err) { $("#auth-msg").textContent = err.message; }
  });

  async function start() {
    const s = await B.session();
    me = s && await B.me();
    if (!me) { $("#auth").hidden = false; $("#admin").hidden = true; return; }
    if (me.role !== "instructor" && me.role !== "ta") {
      $("#auth").hidden = false; $("#admin").hidden = true;
      $("#auth-msg").innerHTML = `Signed in as ${esc(me.email)}, which is not an instructor or TA account. <a href="index.html">Go to the skill tree</a>.`;
      return;
    }
    // TAs grade and see progress; settings, levels by hand, roster and grades are the instructor's.
    if (me.role === "ta") document.querySelectorAll(".admin-tabs button").forEach(b => { if (!["grading", "overview"].includes(b.dataset.view)) b.hidden = true; });
    $("#auth").hidden = true; $("#admin").hidden = false;
    $("#top-right").innerHTML = `<a class="btn ghost" href="index.html">Student view</a><span class="who">${esc(me.full_name || me.email)}</span><button class="btn ghost" id="signout">Sign out</button>`;
    $("#signout").onclick = async () => { await B.signOut(); location.reload(); };
    await reload();
  }

  async function reload() {
    [students, prog, settings, allSubs] = await Promise.all([B.students(), B.allProgress(), me.role === "instructor" ? B.settings() : Promise.resolve(null), B.submissions().catch(() => [])]);
    settings = settings || { points: { 1: 1, 2: 3, 3: 4 }, grade_totals: { lm: 48, practice: 48 }, through_week: 15, join_code: "" };
    settings.grade_totals = settings.grade_totals || { lm: 48, practice: 48 };
    settings.points = settings.points || { 1: 1, 2: 3, 3: 4 };
    renderAll();
    window.Grading.init({ students, me, onChange: async () => { [prog, allSubs] = await Promise.all([B.allProgress(), B.submissions().catch(() => allSubs)]); renderOverview(); renderGrid(); } });
  }

  // ---------- tabs ----------
  document.querySelectorAll(".admin-tabs button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".admin-tabs button").forEach(x => x.classList.toggle("active", x === b));
    document.querySelectorAll("section.view").forEach(v => (v.hidden = v.dataset.view !== b.dataset.view));
  }));

  const pct = x => Math.round(x * 100) + "%";
  const sc = id => T.score(prog[id] || {}, settings);

  function renderAll() { renderOverview(); renderGrid(); renderStudentPick(); if (me.role === "instructor") { renderRoster(); renderGradesForm(); } renderTodo(); }

  // ---------- overview ----------
  function renderOverview() {
    // pacing against the course calendar (js/pace.js); the same status each student sees on their dashboard
    const pace = Object.fromEntries(students.map(s => [s.id, window.Pace.summary(prog[s.id] || {}, allSubs.filter(x => x.user_id === s.id))]));
    const n = students.length || 1;
    const avg = students.reduce((a, s) => a + sc(s.id).pct, 0) / n;
    const lv = i => students.reduce((a, s) => a + Object.values(prog[s.id] || {}).filter(v => v >= i).length, 0);
    $("#stats").innerHTML = [
      ["Students", students.length], ["Average grade", pct(avg)], ["Behind schedule", students.filter(s => pace[s.id].status === "behind").length],
      ["Modules learned", lv(1)], ["Practiced", lv(2)], ["Mastered", lv(3)],
    ].map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join("");

    const rows = students.map(s => {
      const p = prog[s.id] || {}, r = sc(s.id), pc = pace[s.id];
      const c = i => window.SKILLS.filter(sk => (p[sk.id] || 0) >= i).length;
      return `<tr><td><button class="link" data-open="${s.id}">${esc(s.full_name || s.email)}</button></td><td>${esc(s.section || "")}</td>
        <td><span class="pace-pill pace-${pc.status}" title="${pc.overdue.map(i => i.id + " " + i.label).join(", ")}">${window.Pace.LABEL[pc.status]}${pc.overdue.length ? ` · ${pc.overdue.length}` : ""}</span></td>
        <td>${c(1)}</td><td>${c(2)}</td><td>${c(3)}</td>
        <td>${r.lm} / ${r.lmTotal} · ${pct(r.lmPct)}</td><td>${r.pr} / ${r.prTotal} · ${pct(r.prPct)}</td></tr>`;
    }).join("");
    $("#overview-table").innerHTML = `<table class="data"><thead><tr><th>Student</th><th>Section</th><th title="Against the course calendar; the number is overdue items">Pace</th><th>Learn</th><th>Practice</th><th>Master</th><th>Learn + Master</th><th>Practice</th></tr></thead><tbody>${rows || "<tr><td colspan=8 class='muted'>No students yet. Add them under Roster and accounts.</td></tr>"}</tbody></table>`;
    $("#overview-table").querySelectorAll("[data-open]").forEach(b => b.onclick = () => openStudent(b.dataset.open));

    const stuck = window.SKILLS.map(sk => {
      const unlocked = students.filter(s => T.isUnlocked(sk, prog[s.id] || {}) && !((prog[s.id] || {})[sk.id] >= 1)).length;
      return { sk, unlocked };
    }).filter(x => x.unlocked).sort((a, b) => b.unlocked - a.unlocked).slice(0, 8);
    $("#stuck").innerHTML = stuck.length ? `<table class="data"><tbody>${stuck.map(x => `<tr><td>${x.sk.id}</td><td>${esc(x.sk.name)}</td><td>${x.unlocked} of ${students.length}</td></tr>`).join("")}</tbody></table>` : `<p class="muted">Nothing yet.</p>`;
  }

  // ---------- grid ----------
  function renderGrid() {
    const br = $("#grid-branch").value;
    const skills = window.SKILLS.filter(s => br === "all" || s.branch === br);
    const head = `<tr><th class="sticky">Student</th>${skills.map(s => `<th title="${esc(s.name)}" class="b-${s.branch}">${s.id}</th>`).join("")}</tr>`;
    const body = students.map(st => `<tr><td class="sticky">${esc(st.full_name || st.email)}</td>${skills.map(s => {
      const L = (prog[st.id] || {})[s.id] || 0;
      return `<td class="cell lv${L}" data-u="${st.id}" data-s="${s.id}" title="${esc(st.full_name)} · ${s.id} · Level ${L}">${L || ""}</td>`;
    }).join("")}</tr>`).join("");
    $("#grid").innerHTML = `<table class="heat">${head}${body}</table>`;
    $("#grid").querySelectorAll("td.cell").forEach(td => td.onclick = async () => {
      const u = td.dataset.u, s = td.dataset.s, L = (((prog[u] || {})[s] || 0) + 1) % 4;
      if (L === 3 && !T.bridgeReady(T.byId[s], prog[u] || {}) && !confirm(`${s} is a bridge module and this student does not have both sides at Level 2. Award Level 3 anyway?`)) return;
      await B.setLevel(u, s, L, "set in skill grid");
      (prog[u] = prog[u] || {})[s] = L;
      td.className = `cell lv${L}`; td.textContent = L || "";
      renderOverview();
    });
  }
  $("#grid-branch").onchange = renderGrid;

  // ---------- student detail ----------
  function renderStudentPick() {
    const cur = $("#student-pick").value;
    $("#student-pick").innerHTML = students.map(s => `<option value="${s.id}">${esc(s.full_name || s.email)}</option>`).join("");
    if (cur) $("#student-pick").value = cur;
    drawStudent();
  }
  $("#student-pick").onchange = () => drawStudent();
  function openStudent(id) {
    document.querySelector('.admin-tabs button[data-view="student"]').click();
    $("#student-pick").value = id; drawStudent();
  }
  function drawStudent(selected) {
    const id = $("#student-pick").value; if (!id) return;
    const p = prog[id] || {}, r = sc(id);
    $("#student-score").textContent = `Learn + Master ${r.lm} of ${r.lmTotal} (${pct(r.lmPct)}) · Practice ${r.pr} of ${r.prTotal} (${pct(r.prPct)})`;
    T.render($("#student-tree"), p, { selected, onSelect: sid => showSkill(id, sid) });
  }
  function showSkill(uid, sid) {
    drawStudent(sid);
    const s = T.byId[sid], p = prog[uid] || {}, L = p[sid] || 0;
    const panel = $("#student-panel");
    panel.innerHTML = `<div class="card setlevel"><h3>Set level for ${esc((students.find(x => x.id === uid) || {}).full_name || "")}</h3>
      <div class="level-buttons">${[0, 1, 2, 3].map(i => `<button class="btn ${i === L ? "primary" : ""}" data-l="${i}">${i} ${U.LEVEL_NAMES[i]}</button>`).join("")}</div>
      <input id="lvl-note" placeholder="Optional note (e.g. HW 3, pump curve fit)"></div>` + U.skillDetail(s, p, { instructor: true, viewOnly: true });
    panel.querySelector("#check-slot").remove();
    U.bindDetail(panel);
    panel.querySelectorAll("[data-l]").forEach(b => b.onclick = async () => {
      const nl = Number(b.dataset.l);
      if (nl === 3 && !T.bridgeReady(s, p) && !confirm("This bridge module does not have both Excel and MATLAB sides at Level 2. Award Level 3 anyway?")) return;
      await B.setLevel(uid, sid, nl, $("#lvl-note").value);
      (prog[uid] = prog[uid] || {})[sid] = nl;
      showSkill(uid, sid); renderOverview(); renderGrid();
    });
  }

  // ---------- roster ----------
  function renderRoster() {
    renderStaff();
    $("#join-code").value = settings.join_code || "";
    $("#roster").innerHTML = `<table class="data"><thead><tr><th>Name</th><th>Email</th><th>Canvas login</th><th>Section</th><th></th></tr></thead><tbody>${students.map(s => `
      <tr data-id="${s.id}"><td><input class="rn" value="${esc(s.full_name || "")}"></td><td>${esc(s.email)}</td>
      <td><input class="rc" value="${esc(s.canvas_login || "")}"></td><td><input class="rs" value="${esc(s.section || "")}" size="4"></td>
      <td><button class="btn small">Save</button></td></tr>`).join("")}</tbody></table>`;
    $("#roster").querySelectorAll("tr[data-id] button").forEach(b => b.onclick = async () => {
      const tr = b.closest("tr");
      await B.updateStudent(tr.dataset.id, { full_name: tr.querySelector(".rn").value, canvas_login: tr.querySelector(".rc").value, section: tr.querySelector(".rs").value });
      b.textContent = "Saved ✓"; setTimeout(() => (b.textContent = "Save"), 1500);
      students = await B.students();
    });
  }
  async function renderStaff() {
    const staff = await B.staff();
    $("#staff-list").innerHTML = `<table class="data"><tbody>${staff.map(p => `<tr><td>${esc(p.full_name || "")}</td><td>${esc(p.email)}</td><td>${p.role === "ta" ? "TA" : "Instructor"}</td></tr>`).join("")}</tbody></table>`;
  }
  $("#staff-save").onclick = async () => {
    try { await B.setRoleByEmail($("#staff-email").value.trim(), $("#staff-role").value); $("#staff-msg").textContent = "Updated."; renderStaff(); }
    catch (err) { $("#staff-msg").textContent = err.message; }
  };
  $("#save-code").onclick = async () => {
    await B.saveSettings({ join_code: $("#join-code").value.trim() });
    settings.join_code = $("#join-code").value.trim(); $("#code-msg").textContent = "Saved.";
  };
  function tempPassword() {
    const words = ["beam", "truss", "flux", "gear", "valve", "pump", "joule", "volt", "torque", "strain", "weir", "rotor"];
    const a = new Uint32Array(3); crypto.getRandomValues(a);
    return `${words[a[0] % words.length]}-${words[a[1] % words.length]}-${1000 + (a[2] % 9000)}`;
  }
  $("#bulk-create").onclick = async () => {
    const lines = $("#bulk").value.split(/\n/).map(l => l.trim()).filter(Boolean);
    const out = [["Full name", "Email", "Temporary password", "Status"]];
    let ok = 0;
    for (const [i, line] of lines.entries()) {
      const [full_name, email, canvas_login, section] = line.split(",").map(x => (x || "").trim());
      $("#bulk-msg").textContent = `Creating ${i + 1} of ${lines.length}…`;
      if (!email || !email.includes("@")) { out.push([full_name, email, "", "Skipped: no email"]); continue; }
      const password = tempPassword();
      try { await B.createStudent({ email, full_name, password, canvas_login, section }); out.push([full_name, email, password, "Created"]); ok++; }
      catch (err) { out.push([full_name, email, "", "Error: " + err.message]); }
      await new Promise(r => setTimeout(r, B.mode === "live" ? 1200 : 0)); // stay under sign-up rate limits
    }
    $("#bulk-msg").textContent = `${ok} of ${lines.length} created. The credentials file has downloaded. Store it securely.`;
    U.download("skilltree-new-accounts.csv", U.toCSV(out));
    await reload();
  };

  // ---------- grades ----------
  // Points are stored as what a module is worth at each level (1, 3, 4); the form shows what each level adds (1, 2, 1).
  function renderGradesForm() {
    const p = settings.points;
    $("#p1").value = p[1]; $("#p2").value = p[2] - p[1]; $("#p3").value = p[3] - p[2];
    $("#total-lm").value = settings.grade_totals.lm || ""; $("#total-pr").value = settings.grade_totals.practice || "";
    ruleText();
  }
  function ruleText() {
    const per = Number($("#p1").value) + Number($("#p2").value) + Number($("#p3").value), n = window.SKILLS.length;
    const a = Number($("#p1").value), b = Number($("#p2").value), c = Number($("#p3").value);
    $("#rule-text").textContent = `Each module is worth ${per} points (Learn ${a} + Practice ${b} + Master ${c}). Canvas gets two grades: Learn + Master (${n} modules offer ${(a + c) * n} points; graded out of ${$("#total-lm").value || (a + c) * n}) and Practice (${b * n} points offered; graded out of ${$("#total-pr").value || b * n}). Each is capped at 100% and scaled to ${$("#worth").value} points.`;
  }
  ["#p1", "#p2", "#p3", "#total-lm", "#total-pr", "#worth"].forEach(s => $(s).addEventListener("input", ruleText));
  $("#save-rule").onclick = async () => {
    const a = Number($("#p1").value), b = Number($("#p2").value), c = Number($("#p3").value);
    const patch = { points: { 1: a, 2: a + b, 3: a + b + c }, grade_totals: { lm: Number($("#total-lm").value) || (a + c) * window.SKILLS.length, practice: Number($("#total-pr").value) || b * window.SKILLS.length } };
    await B.saveSettings(patch); Object.assign(settings, patch); renderOverview(); $("#save-rule").textContent = "Saved ✓"; setTimeout(() => ($("#save-rule").textContent = "Save rule"), 1500);
  };

  const norm = v => String(v || "").trim().toLowerCase();
  function matchStudent(row, idx) {
    const login = norm(row[idx.login]);
    let s = login && students.find(st => norm(st.canvas_login) === login || norm(st.email) === login || norm(st.email).split("@")[0] === login);
    if (!s && idx.name >= 0) {
      const nm = norm(row[idx.name]); // Canvas uses "Last, First"
      s = students.find(st => { const f = norm(st.full_name).split(" "); return nm === norm(st.full_name) || nm === `${f.slice(1).join(" ")}, ${f[0]}`; });
    }
    return s;
  }

  $("#gb-file").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const rows = U.parseCSV(await f.text());
    const header = rows[0];
    const idx = { name: header.indexOf("Student"), id: header.indexOf("ID"), sis: header.indexOf("SIS User ID"), login: header.indexOf("SIS Login ID"), section: header.indexOf("Section") };
    const ppRow = rows.find(r => (r[0] || "").includes("Points Possible"));
    const data = rows.slice(1).filter(r => r !== ppRow && !(r[0] || "").includes("Points Possible") && !(r[0] || "").includes("Test Student") && r[idx.id]);
    const matched = data.map(r => ({ r, s: matchStudent(r, idx) }));
    gradebook = { header, idx, ppRow, matched };
    const miss = matched.filter(m => !m.s);
    $("#gb-preview").innerHTML = `<p>${matched.length - miss.length} of ${matched.length} Canvas students matched.${miss.length ? ` Not matched: ${miss.slice(0, 10).map(m => esc(m.r[idx.name])).join("; ")}${miss.length > 10 ? "…" : ""}. Fix their Canvas login on the Roster tab.` : ""}</p>`;
    $("#export-canvas").disabled = false;
  };

  // Two Canvas assignments (one per 20% group): Learn + Master, and Practice.
  const colNames = () => { const base = $("#assign-name").value.trim() || "Skill Tree"; return [`${base}: Learn & Mastery`, `${base}: Practice`]; };
  $("#export-canvas").onclick = () => {
    const { idx, matched } = gradebook; const worth = Number($("#worth").value) || 100;
    const out = [["Student", "ID", "SIS User ID", "SIS Login ID", "Section", ...colNames()]];
    out.push(["    Points Possible", "", "", "", "", worth, worth]);
    matched.forEach(({ r, s }) => { const g = s && sc(s.id); out.push([r[idx.name], r[idx.id], idx.sis >= 0 ? r[idx.sis] : "", idx.login >= 0 ? r[idx.login] : "", idx.section >= 0 ? r[idx.section] : "", g ? (g.lmPct * worth).toFixed(1) : "", g ? (g.prPct * worth).toFixed(1) : ""]); });
    U.download("canvas-skilltree-import.csv", U.toCSV(out));
  };
  $("#export-plain").onclick = () => {
    const worth = Number($("#worth").value) || 100;
    const out = [["Name", "Email", "Canvas login", "Section", "Learn", "Practice", "Master", "Learn+Master points", "Learn+Master out of", "Practice points", "Practice out of", ...colNames()]];
    students.forEach(s => { const p = prog[s.id] || {}, r = sc(s.id), c = i => Object.values(p).filter(v => v >= i).length; out.push([s.full_name, s.email, s.canvas_login, s.section, c(1), c(2), c(3), r.lm, r.lmTotal, r.pr, r.prTotal, (r.lmPct * worth).toFixed(1), (r.prPct * worth).toFixed(1)]); });
    U.download("skilltree-scores.csv", U.toCSV(out));
  };

  // ---------- content to-do ----------
  function renderTodo() {
    const hasVideos = s => s.lessons.every(id => window.MEDIA && window.MEDIA[id] && window.MEDIA[id].watch && window.MEDIA[id].watch.length);
    const rows = window.SKILLS.filter(s => s.todo || !hasVideos(s) || s.added).map(s => `<tr><td>${s.id}${s.added ? " <span class='chip'>NEW</span>" : ""}</td><td>${esc(s.name)}</td><td>${hasVideos(s) ? "✓" : "Needs video"}</td><td>${esc(s.todo || "")}</td></tr>`).join("");
    $("#todo").innerHTML = `<table class="data"><thead><tr><th>Module</th><th>Name</th><th>Video</th><th>Open item</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  const as = new URLSearchParams(location.search).get("as");
  const boot = (B.mode === "demo" && as) ? B.signIn(as + "@demo", "demo").catch(() => {}) : Promise.resolve();
  boot.then(start).catch(err => { $("#auth").hidden = false; $("#auth-msg").textContent = err.message; });
})();
