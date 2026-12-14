// Grading queue for practice reports (instructor and TA).
// Lists reports oldest first, shows the PDF next to the student's own data and the expected answers, and lets the
// grader pick several feedback buttons from the module's comment bank. A typed comment is saved to the bank and
// becomes a button for the next student. Approve awards Level 2; Return sends the report back for a redo.
window.Grading = (function () {
  const B = window.Backend, U = window.UI, esc = U.esc;
  const $ = s => document.querySelector(s);
  let ctx = null, list = [], current = null, bank = [], picked = new Set(), staff = {}, fileUrl = null, inited = false;

  const nameOf = uid => { const s = ctx.students.find(x => x.id === uid); return s ? (s.full_name || s.email) : "Unknown student"; };
  const days = d => Math.floor((Date.now() - new Date(d)) / 864e5);
  const waitText = d => { const n = days(d); return n < 1 ? "today" : n === 1 ? "1 day" : `${n} days`; };

  async function init(c) {
    ctx = c;
    staff = Object.fromEntries((await B.staff().catch(() => [])).map(p => [p.id, p.full_name || p.email]));
    if (!inited) {
      $("#q-module").onchange = renderList;
      $("#q-status").onchange = load;
      inited = true;
    }
    await load();
  }

  async function load() {
    list = await B.submissions($("#q-status").value);
    const pending = $("#q-status").value === "pending" ? list : await B.submissions("pending");
    $("#queue-count").textContent = pending.length ? pending.length : "";
    const counts = {}; list.forEach(x => (counts[x.skill_id] = (counts[x.skill_id] || 0) + 1));
    const cur = $("#q-module").value;
    $("#q-module").innerHTML = `<option value="">All modules (${list.length})</option>` +
      window.SKILLS.filter(s => counts[s.id]).map(s => `<option value="${s.id}">${s.id} · ${esc(window.Tree.shortName(s))} (${counts[s.id]})</option>`).join("");
    if (cur && counts[cur]) $("#q-module").value = cur;
    renderList();
  }

  function shown() { const m = $("#q-module").value; return list.filter(x => !m || x.skill_id === m); }

  function renderList() {
    const rows = shown(), st = $("#q-status").value;
    const oldest = st === "pending" && rows.length ? rows[0] : null;
    $("#q-summary").textContent = st === "pending"
      ? (rows.length ? `${rows.length} waiting. Oldest: ${waitText(oldest.submitted_at)}.` : "Nothing waiting. Nice work.")
      : `${rows.length} report${rows.length === 1 ? "" : "s"}.`;
    $("#queue-list").innerHTML = rows.length ? rows.map(x => `
      <button class="q-item ${current && current.id === x.id ? "on" : ""}" data-id="${x.id}">
        <strong>${esc(nameOf(x.user_id))}</strong>
        <small>${x.skill_id} · attempt ${x.attempt} · ${st === "pending" ? `<span class="${days(x.submitted_at) >= 7 ? "late" : ""}">waiting ${waitText(x.submitted_at)}</span>` : U.fmtDate(x.reviewed_at || x.submitted_at)}</small>
      </button>`).join("") : `<p class="muted pad">No reports here.</p>`;
    $("#queue-list").querySelectorAll("[data-id]").forEach(b => b.onclick = () => open(list.find(x => x.id === Number(b.dataset.id) || String(x.id) === b.dataset.id)));
  }

  // ---------- PDF details: hints for a conversation, never proof ----------
  function pdfInfo(buf) {
    const txt = new TextDecoder("latin1").decode(new Uint8Array(buf));
    const lit = s => s.replace(/\\([nrtbf()\\])/g, (m, c) => ({ n: "\n", r: "", t: " ", b: "", f: "" }[c] ?? c));
    const hex = h => { const b = h.replace(/\s/g, "").match(/../g) || []; const bytes = b.map(x => parseInt(x, 16)); if (bytes[0] === 0xfe && bytes[1] === 0xff) { let o = ""; for (let i = 2; i + 1 < bytes.length; i += 2) o += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]); return o; } return String.fromCharCode(...bytes); };
    const field = k => {
      const m = txt.match(new RegExp(`/${k}\\s*\\(((?:\\\\.|[^\\\\)])*)\\)`)) || txt.match(new RegExp(`/${k}\\s*<([0-9A-Fa-f\\s]+)>`));
      if (m) return m[0].includes("(") ? lit(m[1]) : hex(m[1]);
      const x = txt.match(new RegExp(`<(?:xmp|pdf|dc):${k}>(?:<rdf:\\w+>\\s*<rdf:li[^>]*>)?([^<]+)<`));
      return x ? x[1].trim() : "";
    };
    const date = d => { const m = (d || "").match(/(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?/); return m ? `${m[1]}-${m[2]}-${m[3]}${m[4] ? ` ${m[4]}:${m[5] || "00"}` : ""}` : d || ""; };
    const pages = (txt.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    return [["Created with", field("Creator") || field("CreatorTool")], ["PDF producer", field("Producer")], ["Author field", field("Author") || field("creator")],
      ["Created", date(field("CreationDate") || field("CreateDate"))], ["Last modified", date(field("ModDate") || field("ModifyDate"))], ["Pages", pages ? String(pages) : ""]].filter(r => r[1]);
  }

  async function open(sub) {
    if (!sub) return;
    current = sub; picked = new Set(); renderList();
    const p = window.Practice.get(sub.skill_id), data = window.Practice.make(sub.skill_id, sub.user_id);
    const sk = window.Tree.byId[sub.skill_id] || { name: sub.skill_id };
    const pending = sub.status === "pending";
    $("#grade-main").innerHTML = `
      <div class="pdf-pane"><div class="pdf-loading muted">Loading the PDF…</div></div>
      <div class="grade-side">
        <h2>${esc(nameOf(sub.user_id))}</h2>
        <p class="muted small">${sub.skill_id} · ${esc(sk.name)}<br>Attempt ${sub.attempt} · submitted ${U.fmtDate(sub.submitted_at)} (${waitText(sub.submitted_at)} ago)</p>
        <div class="g-block"><h4>AI-use statement</h4><p>${esc(sub.ai_note || "(left blank)")}</p></div>
        ${data ? `<div class="g-block"><h4>This student's data and expected answers</h4><table class="given"><tbody>
          ${(data.given || []).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}
          ${data.answers.map(([k, v]) => `<tr class="ans"><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
          ${data.note ? `<p class="small muted">${esc(data.note)}</p>` : ""}</div>` : ""}
        ${p ? `<details class="g-block"><summary>What the report should answer</summary><ol class="small">${p.questions.map(q => `<li>${esc(q)}</li>`).join("")}</ol><p class="small muted">AI guidance given: ${esc(window.Practice.aiNote(p).label)}.</p></details>` : ""}
        <details class="g-block" id="pdf-meta"><summary>PDF details</summary><p class="small muted">Reading…</p></details>
        ${pending ? `
          <div class="g-block"><h4>Feedback <span class="muted small">(pick any number)</span></h4>
            <div class="bank" id="bank"></div>
            <div class="new-comment"><textarea id="new-comment" rows="2" placeholder="Type a new comment. It is saved as a button for this module."></textarea>
              <button class="btn small" id="add-comment">Add and select</button></div>
          </div>
          <div class="g-actions">
            <button class="btn primary" id="approve">Approve · Level 2</button>
            <button class="btn" id="return">Return for redo</button>
            <span class="muted small" id="g-msg"></span>
          </div>` : `
          <div class="g-block"><h4>${sub.status === "approved" ? "Approved" : "Returned"} ${U.fmtDate(sub.reviewed_at)}${staff[sub.reviewed_by] ? ` by ${esc(staff[sub.reviewed_by])}` : ""}</h4>
            <ul class="feedback">${(sub.comments || []).map(c => `<li>${esc(c)}</li>`).join("")}</ul></div>`}
      </div>`;
    if (pending) { await loadBank(); bindActions(); }
    try {
      const blob = await B.practiceFile(sub.file_path);
      if (current !== sub) return;
      if (fileUrl) URL.revokeObjectURL(fileUrl);
      fileUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      $(".pdf-pane").innerHTML = `<iframe src="${fileUrl}" title="Practice report"></iframe><a class="small" href="${fileUrl}" target="_blank" rel="noopener" download="${esc(sub.file_name || "report.pdf")}">Open in a new tab or download</a>`;
      const info = pdfInfo(await blob.arrayBuffer());
      $("#pdf-meta").innerHTML = `<summary>PDF details</summary>${info.length ? `<table class="given small"><tbody>${info.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>` : `<p class="small muted">No details stored in this file.</p>`}
        <p class="small muted">These come from the file itself and are easy to change or strip, so treat them as a reason to ask a question, not as proof.</p>`;
    } catch (err) {
      $(".pdf-pane").innerHTML = `<div class="placeholder">Could not load the PDF: ${esc(err.message)}</div>`;
    }
  }

  async function loadBank() {
    bank = await B.comments(current.skill_id);
    renderBank();
  }
  function renderBank() {
    $("#bank").innerHTML = bank.map(c => `<span class="fb-btn ${picked.has(c.body) ? "on" : ""} ${c.approve ? "approve" : ""}" data-body="${esc(c.body)}">
      <button type="button" class="fb-pick" title="Used ${c.uses} time${c.uses === 1 ? "" : "s"}">${esc(c.body)}</button>${c.skill_id === "*" ? "" : `<button type="button" class="fb-x" data-hide="${c.id}" title="Remove this button">×</button>`}</span>`).join("");
    $("#bank").querySelectorAll(".fb-pick").forEach(b => b.onclick = () => {
      const body = b.parentNode.dataset.body;
      if (picked.has(body)) picked.delete(body); else picked.add(body);
      renderBank();
    });
    $("#bank").querySelectorAll("[data-hide]").forEach(b => b.onclick = async () => {
      await B.hideComment(Number(b.dataset.hide)); bank = bank.filter(c => String(c.id) !== b.dataset.hide); picked.delete(b.parentNode.dataset.body); renderBank();
    });
  }

  function bindActions() {
    $("#add-comment").onclick = async () => {
      const body = $("#new-comment").value.trim(); if (!body) return;
      const c = await B.addComment(current.skill_id, body);
      if (!bank.some(x => x.body === c.body)) bank.push(c);
      picked.add(body); $("#new-comment").value = ""; renderBank();
    };
    const act = async approve => {
      const typed = $("#new-comment").value.trim();
      if (typed) { const c = await B.addComment(current.skill_id, typed); if (!bank.some(x => x.body === c.body)) bank.push(c); picked.add(typed); $("#new-comment").value = ""; }
      let comments = [...picked];
      if (approve && !comments.length) comments = ["Great Work!"];
      if (!approve && !comments.length) { $("#g-msg").textContent = "Pick or type at least one comment so the student knows what to fix."; return; }
      $("#approve").disabled = $("#return").disabled = true; $("#g-msg").textContent = "Saving…";
      try {
        await B.reviewPractice(current.id, approve, comments);
        const done = current, rows = shown(), i = rows.indexOf(done);
        list = list.filter(x => x !== done);
        const next = shown()[Math.min(i, shown().length - 1)];
        $("#queue-count").textContent = list.length && $("#q-status").value === "pending" ? list.length : "";
        current = null;
        if (next) open(next); else { renderList(); $("#grade-main").innerHTML = `<div class="panel-empty"><h2>All caught up</h2><p class="muted">No more reports waiting${$("#q-module").value ? " for this module" : ""}.</p></div>`; }
        ctx.onChange && ctx.onChange();
      } catch (err) { $("#g-msg").textContent = err.message; $("#approve").disabled = $("#return").disabled = false; }
    };
    $("#approve").onclick = () => act(true);
    $("#return").onclick = () => act(false);
  }

  return { init, pdfInfo };
})();
