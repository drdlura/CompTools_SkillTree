// Student page.
(function () {
  const B = window.Backend, T = window.Tree, U = window.UI;
  const $ = s => document.querySelector(s);
  let progress = {}, selected = null, me = null, subs = [], tests = [];

  $("#course-name").textContent = (window.APP_CONFIG || {}).COURSE_NAME || "Skill Tree";
  if (B.mode === "demo") $("#demo-banner").hidden = false;

  // ---------- auth ----------
  const msg = t => ($("#auth-msg").textContent = t || "");
  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("active", x === b));
    $("#signin-form").hidden = b.dataset.tab !== "signin";
    $("#signup-form").hidden = b.dataset.tab !== "signup";
    msg("");
  }));
  $("#signin-form").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target; msg("Signing in…");
    try { await B.signIn(f.email.value, f.password.value); await start(); } catch (err) { msg(err.message); }
  });
  $("#signup-form").addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target; msg("Creating account…");
    try { await B.signUp(f.email.value, f.password.value, f.name.value, f.code.value.trim()); await start(); } catch (err) { msg(err.message); }
  });
  $("#join-form").addEventListener("submit", async e => {
    e.preventDefault();
    try { if (await B.joinCourse(e.target.code.value.trim())) await start(); else msg("That code was not recognized."); } catch (err) { msg(err.message); }
  });
  $("#forgot").addEventListener("click", async () => {
    const email = $("#signin-form").email.value;
    if (!email) return msg("Type your email above first.");
    try { await B.resetPassword(email); msg("Check your email for a reset link."); } catch (err) { msg(err.message); }
  });

  function showAuth(mode) {
    $("#app").hidden = true; $("#auth").hidden = false; $("#top-right").innerHTML = "";
    $("#join-form").hidden = mode !== "join";
    $("#signin-form").hidden = mode === "join";
    document.querySelector(".tabs").hidden = mode === "join";
  }

  // ---------- main ----------
  async function start() {
    // password-recovery links land here with a session; offer to set a new password
    if (location.hash.includes("type=recovery")) {
      const pw = prompt("Choose a new password (8+ characters):");
      if (pw) { try { await B.updatePassword(pw); } catch (err) { alert(err.message); } }
      history.replaceState(null, "", location.pathname);
    }
    const s = await B.session();
    if (!s) return showAuth("signin");
    me = await B.me();
    if (!me) return showAuth("signin");
    if (me.role === "student" && !me.enrolled) return showAuth("join");
    [progress, subs, tests] = await Promise.all([B.myProgress(), B.myPractice().catch(() => []), B.myMastery().catch(() => [])]);
    window.Study.setUser(me.id || me.email);
    $("#auth").hidden = true; $("#app").hidden = false;
    renderTop(); home();
    // deep link: index.html#X3 opens that module (handy for links from Canvas modules). Old skill links such as #E11
    // still work: they open the module that now holds that lesson.
    const h = moduleFor(decodeURIComponent(location.hash.slice(1)));
    if (h) select(h);
  }
  function moduleFor(h) {
    if (T.byId[h]) return h;
    const m = window.SKILLS.find(s => s.lessons.includes(h) || (s.optional || []).includes(h));
    return m && m.id;
  }
  window.addEventListener("hashchange", () => { const h = moduleFor(decodeURIComponent(location.hash.slice(1))); if (me && h) select(h); });

  const pace = () => window.Pace.summary(progress, subs);

  function renderTop() {
    const pc = pace(), pcN = pc.overdue.length;
    const sc = T.score(progress, { through_week: 15 });
    const counts = [1, 2, 3].map(i => window.SKILLS.filter(s => (progress[s.id] || 0) >= i).length);
    const inFrame = window.self !== window.top;
    $("#top-right").innerHTML = `
      <div class="xp"><div class="xp-bar"><span style="width:${Math.round(sc.pct * 100)}%"></span></div>
      <small>${counts[0]} learned · ${counts[1]} practiced · ${counts[2]} mastered of ${window.SKILLS.length} modules</small></div>
      <button class="pace-pill pace-${pc.status}" id="pace-btn" title="Pacing against the course calendar">${window.Pace.LABEL[pc.status]}${pcN ? ` · ${pcN} overdue` : ""}</button>
      <button class="btn ghost" id="refs-btn">References</button>
      ${inFrame ? `<a class="btn ghost" href="${location.href}" target="_blank" rel="noopener">Open in new tab</a>` : ""}
      ${me.role === "instructor" || me.role === "ta" ? `<a class="btn ghost" href="admin.html">${me.role === "ta" ? "Grading" : "Instructor"}</a>` : ""}
      <span class="who">${U.esc(me.full_name || me.email)}</span>
      <button class="btn ghost" id="signout">Sign out</button>`;
    $("#signout").onclick = async () => { await B.signOut(); showAuth("signin"); };
    $("#pace-btn").onclick = () => { history.replaceState(null, "", location.pathname + location.search); home(); };
    $("#refs-btn").onclick = () => { $("#refs-body").innerHTML = U.referencesHtml(); $("#refs").showModal(); };
  }

  function draw() {
    const leveled = window.Study.sync(progress);
    T.render($("#tree"), progress, { pace: pace().byId, selected, onSelect: select, review: window.Study.reviewDue(progress), next: new Set(T.suggestions(progress).map(s => s.id)), leveled });
    leveled.forEach(id => toast(`Level up! ${id} · ${U.LEVEL_NAMES[progress[id]]}`));
  }

  // zoom: scale the tree beyond the panel width and scroll it
  let zoom = 1;
  document.querySelectorAll(".zbtn").forEach(b => b.addEventListener("click", () => {
    const z = Number(b.dataset.z); zoom = z === 0 ? 1 : Math.min(2.2, Math.max(1, zoom + z * 0.3));
    $("#tree").style.width = (zoom * 100) + "%";
  }));

  // collapse the tree to a slim rail so the open module gets the page; the choice is remembered in this browser
  const TREE_KEY = "skilltree.treeCollapsed";
  function setTreeCollapsed(on, focus) {
    $("#app").classList.toggle("tree-collapsed", on);
    $("#tree-show").setAttribute("aria-expanded", String(!on));
    $("#tree-hide").setAttribute("aria-expanded", String(!on));
    try { localStorage.setItem(TREE_KEY, on ? "1" : "0"); } catch (e) { /* private mode: just don't remember */ }
    if (focus) $(on ? "#tree-show" : "#tree-hide").focus();
  }
  let collapsedPref = false;
  try { collapsedPref = localStorage.getItem(TREE_KEY) === "1"; } catch (e) { /* ignore */ }
  setTreeCollapsed(collapsedPref);
  $("#tree-hide").addEventListener("click", () => setTreeCollapsed(true, true));
  $("#tree-show").addEventListener("click", () => setTreeCollapsed(false, true));

  function toast(text) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = text;
    document.body.appendChild(t); setTimeout(() => t.classList.add("show"), 20);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 400); }, 3200);
  }

  // Panel when no module is open: what to do next, what to review, and progress by branch.
  function home() {
    selected = null; draw();
    const nxt = T.suggestions(progress, 4), due = [...window.Study.reviewDue(progress)].map(id => T.byId[id]).filter(Boolean);
    const card = s => `<button class="next-card" data-go="${s.id}" style="--bc:${T.BRANCH[s.branch].color}"><span class="nc-id">${s.id}</span><span><strong>${U.esc(T.shortName(s))}</strong><small>${T.BRANCH[s.branch].label} · Week ${s.week} · ${s.lessons.length} lesson${s.lessons.length > 1 ? "s" : ""}, ~${U.moduleMinutes(s)} min</small></span></button>`;
    const br = Object.entries(T.BRANCH).map(([b, v]) => {
      const all = window.SKILLS.filter(s => s.branch === b), c = i => all.filter(s => (progress[s.id] || 0) >= i).length;
      return `<div class="br-row"><span style="color:${v.color}">${v.label}</span><div class="br-bar">${[1, 2, 3].map(i => `<i class="l${i}" style="width:${(100 * c(i) / all.length).toFixed(1)}%"></i>`).join("")}</div><small>${c(1)}/${all.length}</small></div>`;
    }).join("");
    const name = (me.full_name || "").split(" ")[0];
    $("#panel").innerHTML = `<div class="home">
      <h2>${name ? `Welcome back, ${U.esc(name)}` : "Welcome"}</h2>
      ${U.paceCard(pace())}
      ${due.length ? `<h3>↻ Review these</h3><p class="muted small">You learned these more than a week ago. A quick review now helps them stick.</p><div class="next-list">${due.slice(0, 3).map(card).join("")}</div>` : ""}
      <h3>Up next</h3>
      ${nxt.length ? `<div class="next-list">${nxt.map(card).join("")}</div>` : `<p class="muted">Every open module is at Level 1 or higher. Work toward Practice and Master next.</p>`}
      <h3>Your progress</h3><div class="branches">${br}</div>
      <h3>How each module works</h3>
      <ol class="how"><li><b>Learn</b> (1 point): work through the lessons (videos and activities are optional help), then pass the 10-question check with 8 of 10.</li><li><b>Practice</b> (2 points): solve an engineering problem with your own data and submit a one-page PDF report. Your instructor or TA approves it or returns it with feedback.</li><li><b>Master</b> (1 point): once your report is approved, pass a harder 10-question test with 9 of 10.</li></ol>
      <p class="muted small">Bridge modules (dashed gold ring) join the Excel and MATLAB sides. Click any module on the tree, even a locked one, to read ahead.</p>
    </div>`;
    $("#panel").querySelectorAll("[data-go]").forEach(b => b.onclick = () => select(b.dataset.go));
  }

  function select(id) {
    selected = id; draw();
    const s = T.byId[id], L = progress[id] || 0;
    const panel = $("#panel"), uid = me.id || me.email;
    panel.innerHTML = `<button class="back link" id="home-btn">← Dashboard</button>` + U.skillDetail(s, progress, { pace: pace().byId[id], instructor: me && me.role === "instructor", userId: uid });
    panel.scrollTop = 0;
    panel.querySelector("#home-btn").onclick = () => { history.replaceState(null, "", location.pathname + location.search); home(); };
    U.bindDetail(panel, draw);
    U.bindPracticeDownloads(panel, id, uid);
    const levelUp = n => {
      if ((progress[id] || 0) >= n) return;
      progress[id] = n; renderTop(); draw();
      panel.querySelectorAll(".lvl-badge").forEach((b, i) => { if (i < n) { b.classList.add("on", "l" + (i + 1)); b.textContent = "★ " + U.LEVEL_NAMES[i + 1]; } });
    };
    U.checkQuiz(panel.querySelector("#check-slot"), s, L, T.isUnlocked(s, progress) || L > 0, {
      start: () => B.startCheck(id),
      submit: async (session, choices) => {
        const r = await B.submitCheck(session, choices);
        if (r.passed) { levelUp(1); practice(); }
        return r;
      },
    });
    const mine = () => subs.filter(x => x.skill_id === id);
    function practice() {
      const slot = panel.querySelector("#practice-status");
      if (slot) U.practiceStatus(slot, s, { level: progress[id] || 0, subs: mine(), submit: async (file, ai) => { await B.submitPractice(id, file, ai); subs = await B.myPractice(); practice(); renderTop(); draw(); } });
    }
    practice();
    U.masteryBox(panel.querySelector("#mastery-slot"), s, {
      level: progress[id] || 0, subs: mine(), tests: tests.filter(t => t.skill_id === id),
      start: () => B.startMastery(id),
      answer: (session, choice) => B.answerMastery(session, choice),
      onDone: async r => { if (r.level >= 3) levelUp(3); tests = await B.myMastery().catch(() => tests); },
    });
    if (window.innerWidth < 900) panel.scrollIntoView({ behavior: "smooth" });
  }

  // Demo shortcut for previews: index.html?as=student signs in to the demo student account.
  const as = new URLSearchParams(location.search).get("as");
  const boot = (B.mode === "demo" && as) ? B.signIn(as + "@demo", "demo").catch(() => {}) : Promise.resolve();
  boot.then(start).catch(err => { showAuth("signin"); msg(err.message); });
})();
