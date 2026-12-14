// Data layer. Uses Supabase when js/config.js has a URL and key; otherwise runs a local demo
// that stores everything in this browser (good for previewing, not for real students).

window.Backend = (function () {
  const cfg = window.APP_CONFIG || {};
  const live = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);

  // ------------------------------------------------------------------ Supabase
  function supabaseBackend() {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

    return {
      mode: "live",
      async session() { const { data } = await sb.auth.getSession(); return data.session; },
      async signIn(email, password) { must(await sb.auth.signInWithPassword({ email, password })); },
      async signUp(email, password, fullName, joinCode) {
        // join_code lets the sign-up hook (supabase/schema.sql) admit only students with the class code.
        const res = must(await sb.auth.signUp({ email, password, options: { data: { full_name: fullName, join_code: joinCode } } }));
        if (!res.session) throw new Error("Account created. Check your email to confirm it, then sign in and enter the class code.");
        const ok = must(await sb.rpc("join_course", { code: joinCode }));
        if (!ok) throw new Error("Account created, but the class code was not recognized. Sign in and try the code again.");
      },
      async joinCourse(code) { return must(await sb.rpc("join_course", { code })); },
      async resetPassword(email) { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href })); },
      async updatePassword(pw) { must(await sb.auth.updateUser({ password: pw })); },
      async signOut() { await sb.auth.signOut(); },
      async me() {
        const s = await this.session(); if (!s) return null;
        return must(await sb.from("profiles").select("*").eq("id", s.user.id).single());
      },
      async myProgress() {
        const s = await this.session();
        const rows = must(await sb.from("progress").select("skill_id, level").eq("user_id", s.user.id));
        return Object.fromEntries(rows.map(r => [r.skill_id, r.level]));
      },
      // Level 1 checks run on the server (supabase/schema.sql: start_check, grade_check) so the answer bank
      // never reaches the browser. startCheck draws 10 random questions (options shuffled) without answers.
      async startCheck(skillId) {
        const r = must(await sb.rpc("start_check", { p_skill: skillId }));
        return { session: r.session, questions: r.questions || [] };
      },
      // Returns { results: [{ correct, answer, why }], right, total, passed }. 8 of 10 passes and records Level 1.
      async submitCheck(session, choices) {
        const r = must(await sb.rpc("grade_check", { p_session: session, p_answers: choices }));
        return { results: r.results || [], right: r.right, total: r.total, passed: !!r.passed };
      },

      // ---- practice reports (Level 2) ----
      async myPractice() {
        const s = await this.session();
        return must(await sb.from("practice_submissions").select("*").eq("user_id", s.user.id).order("submitted_at", { ascending: false }));
      },
      // Uploads the PDF to the private "practice" bucket in the student's own folder, then records it.
      async submitPractice(skillId, file, aiNote) {
        const s = await this.session();
        const path = `${s.user.id}/${skillId}/${Date.now()}.pdf`;
        must(await sb.storage.from("practice").upload(path, file, { contentType: "application/pdf", upsert: false }));
        return must(await sb.rpc("submit_practice", { p_skill: skillId, p_path: path, p_name: file.name, p_size: file.size, p_ai_note: aiNote || "" }));
      },
      async practiceFile(path) { return must(await sb.storage.from("practice").download(path)); },
      // ---- mastery tests (Level 3) ----
      async myMastery() {
        const s = await this.session();
        return must(await sb.from("mastery_sessions").select("id, skill_id, created_at, finished_at, passed, right_n, cooldown_until, q_nums").eq("user_id", s.user.id).order("created_at", { ascending: false }));
      },
      async startMastery(skillId) { return must(await sb.rpc("start_mastery", { p_skill: skillId })); },
      async answerMastery(session, choice) { return must(await sb.rpc("answer_mastery", { p_session: session, p_choice: choice })); },
      // ---- staff: grading queue ----
      async staff() { return must(await sb.from("profiles").select("id, full_name, email, role").in("role", ["instructor", "ta"])); },
      async submissions(status) {
        let q = sb.from("practice_submissions").select("*").order("submitted_at", { ascending: true });
        if (status) q = q.eq("status", status);
        return must(await q);
      },
      async comments(skillId) {
        return must(await sb.from("feedback_comments").select("*").in("skill_id", [skillId, "*"]).eq("hidden", false).order("uses", { ascending: false }));
      },
      async addComment(skillId, body) {
        const s = await this.session();
        return must(await sb.from("feedback_comments").upsert({ skill_id: skillId, body, created_by: s.user.id, hidden: false }, { onConflict: "skill_id,body" }).select().single());
      },
      async hideComment(id) { must(await sb.from("feedback_comments").update({ hidden: true }).eq("id", id)); },
      async reviewPractice(id, approve, comments) { must(await sb.rpc("review_practice", { p_id: id, p_approve: approve, p_comments: comments })); },
      async allMastery() { return must(await sb.from("mastery_sessions").select("user_id, skill_id, passed, finished_at, right_n")); },
      // ---- instructor ----
      async students() { return must(await sb.from("profiles").select("*").eq("role", "student").order("full_name")); },
      async allProgress() {
        const rows = must(await sb.from("progress").select("user_id, skill_id, level, note, updated_at"));
        const map = {};
        rows.forEach(r => { (map[r.user_id] = map[r.user_id] || {})[r.skill_id] = r.level; });
        return map;
      },
      async setLevel(userId, skillId, level, note) {
        const s = await this.session();
        must(await sb.from("progress").upsert({ user_id: userId, skill_id: skillId, level, note: note || null, updated_by: s.user.id, updated_at: new Date().toISOString() }));
      },
      async updateStudent(id, patch) { must(await sb.from("profiles").update(patch).eq("id", id)); },
      async setRoleByEmail(email, role) {
        const rows = must(await sb.from("profiles").update({ role, enrolled: true }).ilike("email", email).select("id"));
        if (!rows.length) throw new Error("No account with that email yet. Ask them to create one first.");
      },
      async settings() { return must(await sb.from("settings").select("*").eq("id", 1).single()); },
      async saveSettings(patch) { must(await sb.from("settings").update(patch).eq("id", 1)); },
      // Creates accounts with a temporary password using a second client so the instructor stays signed in.
      // Requires "Confirm email" to be OFF in Supabase > Authentication > Providers > Email.
      async createStudent({ email, full_name, password, canvas_login, section }) {
        // Put the email on the allowed list first so the sign-up hook lets this account through.
        must(await sb.from("allowed_emails").upsert({ email: email.trim().toLowerCase() }));
        const tmp = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "tmp-create" } });
        const res = must(await tmp.auth.signUp({ email, password, options: { data: { full_name } } }));
        const id = res.user && res.user.id;
        if (!id) throw new Error("No user id returned");
        must(await sb.from("profiles").update({ full_name, enrolled: true, canvas_login: canvas_login || email, section: section || null }).eq("id", id));
        return id;
      },
    };
  }

  // ------------------------------------------------------------------ Local demo
  function demoBackend() {
    const KEY = "egn1041c-demo-v2";
    let mem = null; // fallback when the browser blocks localStorage
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null") || mem || seed(); } catch (e) { return mem || seed(); } };
    const save = db => { mem = db; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* in-memory only */ } };
    function seed() {
      const names = ["Avery Diaz", "Jordan Lee", "Sam Patel", "Riley Chen", "Morgan Brooks", "Casey Nguyen", "Taylor Reed", "Jamie Ortiz", "Drew Kim", "Quinn Foster", "Rowan Hall", "Skyler Ward"];
      const db = { users: {}, progress: {}, session: null, subs: [], comments: [], mastery: [], nextId: 1, settings: { join_code: "DEMO-1041", points: { 1: 1, 2: 3, 3: 4 }, grade_totals: { lm: 48, practice: 48 }, through_week: 15 } };
      db.users["instructor"] = { id: "instructor", email: "instructor@demo", password: "demo", full_name: "Demo Instructor", role: "instructor", enrolled: true };
      db.users["student"] = { id: "student", email: "student@demo", password: "demo", full_name: "Demo Student", role: "student", enrolled: true, canvas_login: "student@demo", section: "01" };
      db.users["ta"] = { id: "ta", email: "ta@demo", password: "demo", full_name: "Demo TA", role: "ta", enrolled: true };
      // deterministic pseudo-random progress so the admin view has something to show
      let x = 7; const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
      names.forEach((n, i) => {
        const id = "s" + i, email = n.toLowerCase().replace(" ", ".") + "@demo";
        db.users[id] = { id, email, password: "demo", full_name: n, role: "student", enrolled: true, canvas_login: email, section: i % 2 ? "02" : "01" };
        const p = {}; const reach = 3 + Math.floor(rnd() * 11);
        window.SKILLS.forEach(s => { if (s.week <= reach && rnd() > 0.2) p[s.id] = 1 + Math.floor(rnd() * 3); });
        db.progress[id] = p;
      });
      db.progress["student"] = { X1: 3, X2: 2, X3: 1, X4: 1, C1: 2, C2: 1 };
      // a few practice reports waiting in the grading queue, and some history for the demo student
      const day = 864e5, now = Date.now(), iso = t => new Date(t).toISOString();
      const sub = (user_id, skill_id, status, ago, extra = {}) => db.subs.push({ id: db.nextId++, user_id, skill_id, attempt: 1, file_path: `${user_id}/${skill_id}/demo.pdf`, file_name: `${skill_id}_report.pdf`, file_size: 180000, ai_note: "", status, comments: [], submitted_at: iso(now - ago * day), reviewed_at: null, reviewed_by: null, ...extra });
      sub("student", "X1", "approved", 20, { comments: ["Great Work!"], reviewed_at: iso(now - 18 * day), reviewed_by: "instructor" });
      sub("student", "X2", "approved", 12, { comments: ["Great Work!"], reviewed_at: iso(now - 10 * day), reviewed_by: "ta" });
      sub("student", "C1", "approved", 9, { comments: ["Great Work!", "Nice data dictionary: clear units and allowed values."], reviewed_at: iso(now - 7 * day), reviewed_by: "instructor", ai_note: "Used Claude to suggest a table layout for the data dictionary. Prompt: \"What columns should a data dictionary have?\" I checked it against Lesson D19." });
      sub("student", "X3", "returned", 6, { comments: ["The lookup for the misspelled part code returns #N/A. Explain how you found and fixed it."], reviewed_at: iso(now - 4 * day), reviewed_by: "ta" });
      sub("student", "X4", "pending", 1, { ai_note: "None" });
      ["s0", "s1", "s2", "s4", "s5", "s7", "s8"].forEach((u, i) => { if (!(db.progress[u] || {}).X4) (db.progress[u] = db.progress[u] || {}).X4 = 1; sub(u, "X4", "pending", 6 - i * 0.7, { ai_note: i % 3 ? "None" : "" }); });
      ["s3", "s6"].forEach((u, i) => { if (!(db.progress[u] || {}).C2) (db.progress[u] = db.progress[u] || {}).C2 = 1; sub(u, "C2", "pending", 3 - i); });
      db.comments = [
        { id: 1, skill_id: "*", body: "Great Work!", approve: true, uses: 41, hidden: false },
        { id: 2, skill_id: "X4", body: "Your plot is missing axis labels. Please include all labels, with units on both axes.", approve: false, uses: 6, hidden: false },
        { id: 3, skill_id: "X4", body: "Identify the element and give its value with units (for example, a 470 Ω resistor).", approve: false, uses: 3, hidden: false },
        { id: 4, skill_id: "X4", body: "Add your AI-use statement, even if it is \"None\".", approve: false, uses: 2, hidden: false },
      ];
      db.mastery.push({ id: "m1", user_id: "student", skill_id: "X1", created_at: iso(now - 15 * day), finished_at: iso(now - 15 * day), passed: true, right_n: 10, cooldown_until: iso(now - 15 * day), q_nums: [] });
      // C1: failed 10 minutes ago with 3 wrong, so a 30-minute cooldown has 20 minutes left
      db.mastery.push({ id: "m2", user_id: "student", skill_id: "C1", created_at: iso(now - 14 * 6e4), finished_at: iso(now - 10 * 6e4), passed: false, right_n: 7, cooldown_until: iso(now + 20 * 6e4), q_nums: [] });
      save(db); return db;
    }
    const tick = () => new Promise(r => setTimeout(r, 60));
    const files = {}; let demoTest = null;
    // A small one-page PDF so the grading view has something to show in demo mode.
    function demoPdf(path) {
      const [user, skill] = String(path).split("/"), text = `Demo practice report: ${skill} (${user})`;
      const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>", null,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", "<< /Producer (Microsoft® Word for Microsoft 365) /Creator (Microsoft® Word for Microsoft 365) /Author (Demo Student) /CreationDate (D:20270203101500-05'00') /ModDate (D:20270203103000-05'00') >>"];
      const body = `BT /F1 18 Tf 72 720 Td (${text}) Tj 0 -28 Td /F1 12 Tf (This is a placeholder PDF for the demo grading queue.) Tj ET`;
      objs[3] = `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
      let out = "%PDF-1.4\n"; const offs = [];
      objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
      const x = out.length;
      out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF`;
      return new Blob([out], { type: "application/pdf" });
    }
    return {
      mode: "demo",
      async session() { const db = load(); return db.session ? { user: { id: db.session } } : null; },
      async signIn(email, password) {
        await tick(); const db = load();
        const u = Object.values(db.users).find(u => u.email.toLowerCase() === email.toLowerCase().trim());
        if (!u || u.password !== password) throw new Error("Demo accounts: student@demo or instructor@demo, password demo.");
        db.session = u.id; save(db);
      },
      async signUp(email, password, full_name, code) {
        await tick(); const db = load();
        if (code !== db.settings.join_code) throw new Error("Class code not recognized (demo code: DEMO-1041).");
        const id = "u" + Date.now(); db.users[id] = { id, email, password, full_name, role: "student", enrolled: true, canvas_login: email };
        db.progress[id] = {}; db.session = id; save(db);
      },
      async joinCourse() { return true; },
      async resetPassword() { throw new Error("Password reset is not available in demo mode."); },
      async updatePassword() {},
      async signOut() { const db = load(); db.session = null; save(db); },
      async me() { const db = load(); return db.session ? db.users[db.session] : null; },
      async myProgress() { const db = load(); return { ...(db.progress[db.session] || {}) }; },
      // Demo mode has no question bank (it lives only in Supabase), so it previews the sample questions
      // from js/skills.js and any complete set of answers passes.
      async startCheck(skillId) {
        const s = window.SKILLS.find(x => x.id === skillId) || {};
        return { session: "demo-" + skillId, questions: (s.check || []).map(q => ({ q: q.q, o: q.o.slice() })), demo: true };
      },
      async submitCheck(session, choices) {
        const skillId = String(session).replace(/^demo-/, "");
        const db = load(); const p = db.progress[db.session] = db.progress[db.session] || {};
        if (!(p[skillId] >= 1)) p[skillId] = 1; save(db);
        return { results: choices.map(() => ({ correct: true, answer: null, why: "" })), right: choices.length, total: choices.length, passed: true, demo: true };
      },

      // ---- practice reports (demo: files live only in this tab's memory) ----
      async myPractice() { const db = load(); return (db.subs || []).filter(x => x.user_id === db.session).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)); },
      async submitPractice(skillId, file, aiNote) {
        await tick(); const db = load(); const uid = db.session;
        if (!((db.progress[uid] || {})[skillId] >= 1)) throw new Error("Pass the knowledge check (Level 1) before submitting the practice.");
        const path = `${uid}/${skillId}/${Date.now()}.pdf`; files[path] = file;
        const cur = db.subs.find(x => x.user_id === uid && x.skill_id === skillId && x.status === "pending");
        if (cur) Object.assign(cur, { file_path: path, file_name: file.name, file_size: file.size, ai_note: aiNote || "", submitted_at: new Date().toISOString() });
        else db.subs.push({ id: db.nextId++, user_id: uid, skill_id: skillId, attempt: db.subs.filter(x => x.user_id === uid && x.skill_id === skillId).length + 1, file_path: path, file_name: file.name, file_size: file.size, ai_note: aiNote || "", status: "pending", comments: [], submitted_at: new Date().toISOString(), reviewed_at: null, reviewed_by: null });
        save(db); return { replaced: !!cur };
      },
      async practiceFile(path) { return files[path] || demoPdf(path); },
      async myMastery() { const db = load(); return (db.mastery || []).filter(x => x.user_id === db.session).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
      // Demo mastery test: the module's sample questions, one at a time. Every answer counts as right.
      async startMastery(skillId) {
        const db = load(), uid = db.session;
        if (!db.subs.some(x => x.user_id === uid && x.skill_id === skillId && x.status === "approved")) throw new Error("The mastery test opens after your practice report has been approved.");
        const wait = db.mastery.filter(x => x.user_id === uid && x.skill_id === skillId).map(x => x.cooldown_until).filter(Boolean).sort().pop();
        if (wait && new Date(wait) > new Date()) return { wait_until: wait };
        const s = window.SKILLS.find(x => x.id === skillId) || {}, qs = s.check || [];
        demoTest = { id: "demo-m-" + Date.now(), skillId, qs, i: 0 };
        return { session: demoTest.id, i: 0, n: qs.length, question: { q: qs[0].q, o: qs[0].o }, demo: true };
      },
      async answerMastery(session) {
        const t = demoTest; t.i++;
        if (t.i < t.qs.length) return { session, i: t.i, n: t.qs.length, question: { q: t.qs[t.i].q, o: t.qs[t.i].o }, demo: true };
        const db = load(), uid = db.session, now = new Date().toISOString();
        db.mastery.push({ id: session, user_id: uid, skill_id: t.skillId, created_at: now, finished_at: now, passed: true, right_n: t.qs.length, cooldown_until: now, q_nums: [] });
        let level = (db.progress[uid] || {})[t.skillId] || 0;
        if (db.subs.some(x => x.user_id === uid && x.skill_id === t.skillId && x.status === "approved")) { db.progress[uid][t.skillId] = level = 3; }
        save(db);
        return { done: true, right: t.qs.length, total: t.qs.length, passed: true, cooldown_until: now, missed: [], level, demo: true };
      },
      async staff() { return Object.values(load().users).filter(u => u.role !== "student"); },
      async submissions(status) { return load().subs.filter(x => !status || x.status === status).sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)); },
      async comments(skillId) { return load().comments.filter(c => (c.skill_id === skillId || c.skill_id === "*") && !c.hidden).sort((a, b) => b.uses - a.uses); },
      async addComment(skillId, body) {
        const db = load(); let c = db.comments.find(x => x.skill_id === skillId && x.body === body);
        if (c) c.hidden = false; else db.comments.push(c = { id: db.nextId++, skill_id: skillId, body, approve: false, uses: 0, hidden: false });
        save(db); return c;
      },
      async hideComment(id) { const db = load(); const c = db.comments.find(x => x.id === id); if (c) c.hidden = true; save(db); },
      async reviewPractice(id, approve, comments) {
        const db = load(), s = db.subs.find(x => x.id === id);
        if (!s || s.status !== "pending") throw new Error("This report was already reviewed.");
        if (!approve && !comments.length) throw new Error("Pick or type at least one comment so the student knows what to fix.");
        Object.assign(s, { status: approve ? "approved" : "returned", comments, reviewed_at: new Date().toISOString(), reviewed_by: db.session });
        db.comments.forEach(c => { if ((c.skill_id === s.skill_id || c.skill_id === "*") && comments.includes(c.body)) c.uses++; });
        if (approve) { const p = db.progress[s.user_id] = db.progress[s.user_id] || {}; const m = db.mastery.some(x => x.user_id === s.user_id && x.skill_id === s.skill_id && x.passed); p[s.skill_id] = Math.max(p[s.skill_id] || 0, m ? 3 : 2); }
        save(db);
      },
      async allMastery() { return load().mastery; },
      async students() { const db = load(); return Object.values(db.users).filter(u => u.role === "student").sort((a, b) => a.full_name.localeCompare(b.full_name)); },
      async allProgress() { return load().progress; },
      async setLevel(userId, skillId, level) { const db = load(); (db.progress[userId] = db.progress[userId] || {})[skillId] = level; save(db); },
      async updateStudent(id, patch) { const db = load(); Object.assign(db.users[id], patch); save(db); },
      async setRoleByEmail(email, role) { const db = load(); const u = Object.values(db.users).find(x => x.email.toLowerCase() === email.toLowerCase()); if (!u) throw new Error("No account with that email yet."); u.role = role; save(db); },
      async settings() { return load().settings; },
      async saveSettings(patch) { const db = load(); Object.assign(db.settings, patch); save(db); },
      async createStudent({ email, full_name, password, canvas_login, section }) {
        const db = load(); const id = "u" + Date.now() + Math.floor(Math.random() * 1000);
        db.users[id] = { id, email, password, full_name, role: "student", enrolled: true, canvas_login: canvas_login || email, section };
        db.progress[id] = {}; save(db); return id;
      },
      resetDemo() { mem = null; try { localStorage.removeItem(KEY); } catch (e) {} },
    };
  }

  return live ? supabaseBackend() : demoBackend();
})();
