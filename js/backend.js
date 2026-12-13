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
    const KEY = "egn1041c-demo-v1";
    let mem = null; // fallback when the browser blocks localStorage
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null") || mem || seed(); } catch (e) { return mem || seed(); } };
    const save = db => { mem = db; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* in-memory only */ } };
    function seed() {
      const names = ["Avery Diaz", "Jordan Lee", "Sam Patel", "Riley Chen", "Morgan Brooks", "Casey Nguyen", "Taylor Reed", "Jamie Ortiz", "Drew Kim", "Quinn Foster", "Rowan Hall", "Skyler Ward"];
      const db = { users: {}, progress: {}, session: null, settings: { join_code: "DEMO-1041", points: { 1: 1, 2: 2, 3: 3 }, through_week: 15 } };
      db.users["instructor"] = { id: "instructor", email: "instructor@demo", password: "demo", full_name: "Demo Instructor", role: "instructor", enrolled: true };
      db.users["student"] = { id: "student", email: "student@demo", password: "demo", full_name: "Demo Student", role: "student", enrolled: true, canvas_login: "student@demo", section: "01" };
      // deterministic pseudo-random progress so the admin view has something to show
      let x = 7; const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
      names.forEach((n, i) => {
        const id = "s" + i, email = n.toLowerCase().replace(" ", ".") + "@demo";
        db.users[id] = { id, email, password: "demo", full_name: n, role: "student", enrolled: true, canvas_login: email, section: i % 2 ? "02" : "01" };
        const p = {}; const reach = 3 + Math.floor(rnd() * 11);
        window.SKILLS.forEach(s => { if (s.week <= reach && rnd() > 0.2) p[s.id] = 1 + Math.floor(rnd() * 3); });
        db.progress[id] = p;
      });
      db.progress["student"] = { E1: 3, E2: 2, E3: 2, E4: 1, E6: 1, D1: 2, D3: 1 };
      save(db); return db;
    }
    const tick = () => new Promise(r => setTimeout(r, 60));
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
      async students() { const db = load(); return Object.values(db.users).filter(u => u.role === "student").sort((a, b) => a.full_name.localeCompare(b.full_name)); },
      async allProgress() { return load().progress; },
      async setLevel(userId, skillId, level) { const db = load(); (db.progress[userId] = db.progress[userId] || {})[skillId] = level; save(db); },
      async updateStudent(id, patch) { const db = load(); Object.assign(db.users[id], patch); save(db); },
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
