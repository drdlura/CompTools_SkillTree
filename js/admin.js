// Instructor dashboard.
(function () {
  const B = window.Backend, T = window.Tree, U = window.UI, esc = U.esc;
  const $ = s => document.querySelector(s);
  let students = [], prog = {}, settings = null, gradebook = null, me = null;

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
    if (me.role !== "instructor") {
      $("#auth").hidden = false; $("#admin").hidden = true;
      $("#auth-msg").innerHTML = `Signed in as ${esc(me.email)}, which is not an instructor account. <a href="index.html">Go to the skill tree</a>.`;
      return;
    }
    $("#auth").hidden = true; $("#admin").hidden = false;
    $("#top-right").innerHTML = `<a class="btn ghost" href="index.html">Student view</a><span class="who">${esc(me.full_name || me.email)}</span><button class="btn ghost" id="signout">Sign out</button>`;
    $("#signout").onclick = async () => { await B.signOut(); location.reload(); };
    await reload();
  }

  async function reload() {
    [students, prog, settings] = await Promise.all([B.students(), B.allProgress(), B.settings()]);
    renderAll();
  }

  // ---------- tabs ----------
  document.querySelectorAll(".admin-tabs button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".admin-tabs button").forEach(x => x.classList.toggle("active", x === b));
    document.querySelectorAll("section.view").forEach(v => (v.hidden = v.dataset.view !== b.dataset.view));
  }));

  const pct = x => Math.round(x * 100) + "%";
  const sc = id => T.score(prog[id] || {}, settings);

  function renderAll() { renderOverview(); renderGrid(); renderStudentPick(); renderRoster(); renderGradesForm(); renderTodo(); }

  // ---------- overview ----------
  function renderOverview() {
    const n = students.length || 1;
    const avg = students.reduce((a, s) => a + sc(s.id).pct, 0) / n;
    const lv = i => students.reduce((a, s) => a + Object.values(prog[s.id] || {}).filter(v => v >= i).length, 0);
    $("#stats").innerHTML = [
      ["Students", students.length], ["Average score", pct(avg)],
      ["Skills learned", lv(1)], ["Practiced", lv(2)], ["Mastered", lv(3)],
    ].map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join("");

    const rows = students.map(s => {
      const p = prog[s.id] || {}, r = sc(s.id);
      const c = i => window.SKILLS.filter(sk => (p[sk.id] || 0) >= i).length;
      return `<tr><td><button class="link" data-open="${s.id}">${esc(s.full_name || s.email)}</button></td><td>${esc(s.section || "")}</td>
        <td>${c(1)}</td><td>${c(2)}</td><td>${c(3)}</td>
        <td><div class="minibar"><span style="width:${pct(r.pct)}"></span></div> ${pct(r.pct)}</td></tr>`;
    }).join("");
    $("#overview-table").innerHTML = `<table class="data"><thead><tr><th>Student</th><th>Section</th><th>Learn</th><th>Practice</th><th>Master</th><th>Score (through week ${settings.through_week})</th></tr></thead><tbody>${rows || "<tr><td colspan=6 class='muted'>No students yet. Add them under Roster and accounts.</td></tr>"}</tbody></table>`;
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
    $("#student-score").textContent = `${r.earned} of ${r.possible} points (${pct(r.pct)}) through week ${settings.through_week}`;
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
  function renderGradesForm() {
    $("#p1").value = settings.points[1]; $("#p2").value = settings.points[2]; $("#p3").value = settings.points[3];
    $("#wk").value = settings.through_week;
    ruleText();
  }
  function ruleText() {
    const inScope = window.SKILLS.filter(s => s.week <= Number($("#wk").value || 15)).length;
    $("#rule-text").textContent = `${inScope} modules count. A student earns ${$("#p1").value}/${$("#p2").value}/${$("#p3").value} points for Level 1/2/3 on each; the grade is earned ÷ (${inScope} × ${$("#p3").value}) × ${$("#worth").value}.`;
  }
  ["#p1", "#p2", "#p3", "#wk", "#worth"].forEach(s => $(s).addEventListener("input", ruleText));
  $("#save-rule").onclick = async () => {
    const patch = { points: { 1: Number($("#p1").value), 2: Number($("#p2").value), 3: Number($("#p3").value) }, through_week: Number($("#wk").value) };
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
    $("#export-canvas").disabled = false; $("#preview-import").disabled = false;
  };

  $("#export-canvas").onclick = () => {
    const { idx, matched } = gradebook; const worth = Number($("#worth").value) || 100;
    const name = $("#assign-name").value.trim() || "Skill Tree";
    const out = [["Student", "ID", "SIS User ID", "SIS Login ID", "Section", name]];
    out.push(["    Points Possible", "", "", "", "", worth]);
    matched.forEach(({ r, s }) => out.push([r[idx.name], r[idx.id], idx.sis >= 0 ? r[idx.sis] : "", idx.login >= 0 ? r[idx.login] : "", idx.section >= 0 ? r[idx.section] : "", s ? (sc(s.id).pct * worth).toFixed(1) : ""]));
    U.download("canvas-skilltree-import.csv", U.toCSV(out));
  };
  $("#export-plain").onclick = () => {
    const worth = Number($("#worth").value) || 100;
    const out = [["Name", "Email", "Canvas login", "Section", "Learn", "Practice", "Master", "Points earned", "Points possible", "Score"]];
    students.forEach(s => { const p = prog[s.id] || {}, r = sc(s.id), c = i => Object.values(p).filter(v => v >= i).length; out.push([s.full_name, s.email, s.canvas_login, s.section, c(1), c(2), c(3), r.earned, r.possible, (r.pct * worth).toFixed(1)]); });
    U.download("skilltree-scores.csv", U.toCSV(out));
  };

  $("#preview-import").onclick = () => {
    const { header, ppRow, matched } = gradebook;
    const thresh = Number($("#thresh").value) / 100, allowL3 = $("#allow-l3").checked;
    // map Canvas columns to skills
    const cols = [];
    header.forEach((h, ci) => {
      const base = h.replace(/\s*\(\d+\)\s*$/, "").trim().toLowerCase();
      window.SKILLS.forEach(sk => sk.canvas.forEach(c => {
        if (c.item.trim().toLowerCase() === base && (c.level === 2 || allowL3)) cols.push({ ci, sk, level: c.level, item: c.item });
      }));
    });
    const changes = [];
    matched.forEach(({ r, s }) => {
      if (!s) return;
      cols.forEach(c => {
        const pts = parseFloat(r[c.ci]), poss = ppRow ? parseFloat(ppRow[c.ci]) : NaN;
        if (isNaN(pts) || isNaN(poss) || poss <= 0) return;
        const cur = (prog[s.id] || {})[c.sk.id] || 0;
        if (pts / poss >= thresh && cur < c.level) changes.push({ s, sk: c.sk, from: cur, to: c.level, item: c.item, pct: pts / poss });
      });
    });
    // keep the highest change per student+skill
    const best = {}; changes.forEach(c => { const k = c.s.id + c.sk.id; if (!best[k] || best[k].to < c.to) best[k] = c; });
    const list = Object.values(best);
    $("#import-preview").innerHTML = `<p>${cols.length} Canvas columns matched to skills. ${list.length} level changes.</p>` +
      (list.length ? `<table class="data"><thead><tr><th>Student</th><th>Skill</th><th>From</th><th>To</th><th>Because of</th></tr></thead><tbody>${list.slice(0, 200).map(c => `<tr><td>${esc(c.s.full_name)}</td><td>${c.sk.id}</td><td>${c.from}</td><td>${c.to}</td><td>${esc(c.item)} (${pct(c.pct)})</td></tr>`).join("")}</tbody></table><button class="btn primary" id="apply-import">Apply ${list.length} changes</button>` : "");
    const ap = $("#apply-import");
    if (ap) ap.onclick = async () => {
      ap.disabled = true;
      for (const [i, c] of list.entries()) { ap.textContent = `Applying ${i + 1} of ${list.length}…`; await B.setLevel(c.s.id, c.sk.id, c.to, `Canvas: ${c.item} ${pct(c.pct)}`); }
      ap.textContent = "Done ✓"; await reload();
    };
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
