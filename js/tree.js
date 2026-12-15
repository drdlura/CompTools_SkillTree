// Skill tree logic and SVG rendering (shared by the student and instructor pages).
window.Tree = (function () {
  const byId = Object.fromEntries(window.SKILLS.map(s => [s.id, s]));
  const BRANCH = {
    excel: { label: "EXCEL", color: "#22a55e" },
    ds: { label: "DATA SCIENCE", color: "#8b5cf6" },
    matlab: { label: "MATLAB", color: "#3b82f6" },
  };
  const lvl = (p, id) => (p && p[id]) || 0;

  function bridgeSources(s) { return s.bridge ? [...(s.bridge.excel || []), ...(s.bridge.matlab || [])] : []; }

  function isUnlocked(s, p) {
    const need = s.needLevel || 1;
    const needsMet = s.needs.every(n => lvl(p, n) >= need);
    const viaBridge = bridgeSources(s).some(n => lvl(p, n) >= 1);
    return needsMet || viaBridge;
  }

  // Level 3 on a bridge needs both tool sides at Level 2 or higher.
  function bridgeReady(s, p) {
    if (!s.bridge) return true;
    const ex = (s.bridge.excel || []).some(n => lvl(p, n) >= 2);
    const ml = (s.bridge.matlab || []).some(n => lvl(p, n) >= 2);
    return ex && ml;
  }

  function shortName(s) {
    let n = s.name.split(" (")[0].split(":")[0];
    return n.length > 30 ? n.slice(0, 29) + "…" : n;
  }
  // wrap a label into at most two lines of ~16 characters
  function wrap(t, max = 18) {
    const words = t.split(" "), lines = [""];
    words.forEach(w => {
      const cur = lines[lines.length - 1];
      if ((cur + " " + w).trim().length <= max || !cur) lines[lines.length - 1] = (cur + " " + w).trim();
      else lines.push(w);
    });
    if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].replace(/.?$/, "…"); }
    return lines;
  }

  const X = gx => 80 + gx * 100, Y = gy => 130 + gy * 100;
  const W = X(12) + 70, H = Y(Math.max(...window.SKILLS.map(s => s.pos[1]))) + 90;

  function curve(a, b) {
    const x1 = X(a.pos[0]), y1 = Y(a.pos[1]), x2 = X(b.pos[0]), y2 = Y(b.pos[1]);
    const my = (y1 + y2) / 2;
    return `M${x1} ${y1} C${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
  }
  // one of three ring segments around a node (level 1, 2, 3), clockwise from the top
  function arc(cx, cy, r, i) {
    const gap = 14, span = 120 - gap, a0 = -90 + i * 120 + gap / 2, a1 = a0 + span;
    const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const ICON = {
    excel: (x, y) => `<g transform="translate(${x - 9} ${y - 9})" class="b-icon"><rect x="0" y="0" width="18" height="18" rx="3"/><path d="M0 6h18M0 12h18M6 0v18M12 0v18"/></g>`,
    ds: (x, y) => `<g transform="translate(${x - 9} ${y - 9})" class="b-icon"><path d="M1 17h17M3 14V9M8 14V4M13 14V7M17 14V1"/></g>`,
    matlab: (x, y) => `<g transform="translate(${x - 10} ${y - 9})" class="b-icon"><path d="M0 12 C4 12 5 2 9 2 S14 16 20 4"/><path d="M0 17h20"/></g>`,
  };

  // opts: selected, onSelect, review (Set of ids due for review), next (Set of suggested ids), leveled (Set of ids that just went up)
  function render(el, progress, opts = {}) {
    const p = progress || {};
    const review = opts.review || new Set(), next = opts.next || new Set(), leveled = opts.leveled || new Set();
    const parts = [];
    parts.push(`<svg viewBox="0 0 ${W} ${H}" class="tree-svg" role="img" aria-label="Skill tree: Excel on the left, Data Science in the center, MATLAB on the right">`);
    parts.push(`<defs>
      <radialGradient id="g-ready" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      ${Object.entries(BRANCH).map(([b, v]) => `<linearGradient id="band-${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v.color}" stop-opacity=".30"/><stop offset=".25" stop-color="${v.color}" stop-opacity=".10"/><stop offset="1" stop-color="${v.color}" stop-opacity=".03"/></linearGradient>
      <radialGradient id="disc-${b}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${v.color}" stop-opacity=".95"/><stop offset="1" stop-color="${v.color}" stop-opacity=".55"/></radialGradient>`).join("")}
    </defs>`);
    // branch bands with progress in the header
    const bands = [["excel", X(-0.55), X(3.15)], ["ds", X(3.95), X(8.35)], ["matlab", X(8.55), X(12.5)]];
    bands.forEach(([b, x0, x1]) => {
      const all = window.SKILLS.filter(s => s.branch === b), done = all.filter(s => lvl(p, s.id) >= 1).length;
      const cx = (x0 + x1) / 2, w = x1 - x0, frac = all.length ? done / all.length : 0;
      parts.push(`<rect x="${x0}" y="14" width="${w}" height="${H - 24}" rx="22" fill="url(#band-${b})" class="band band-${b}"/>`);
      const lw = BRANCH[b].label.length * 11.5;
      parts.push(ICON[b](cx + 10 - lw / 2 - 26, 44));
      parts.push(`<text x="${cx + 8}" y="50" class="band-label" style="fill:${BRANCH[b].color}">${BRANCH[b].label}</text>`);
      parts.push(`<rect x="${cx - 70}" y="64" width="140" height="6" rx="3" class="band-track"/><rect x="${cx - 70}" y="64" width="${(140 * frac).toFixed(1)}" height="6" rx="3" fill="${BRANCH[b].color}" class="band-fill"/>`);
      parts.push(`<text x="${cx}" y="88" class="band-count">${done} of ${all.length} learned</text>`);
    });
    // prerequisite edges
    window.SKILLS.forEach(s => s.needs.forEach(n => {
      const a = byId[n]; if (!a) return;
      const lit = lvl(p, n) >= 1, active = lit && !(lvl(p, s.id) >= 1);
      parts.push(`<path d="${curve(a, s)}" class="edge ${lit ? "lit" : ""} ${active ? "flow" : ""}" style="${lit ? `stroke:${BRANCH[s.branch].color}` : ""}"/>`);
    }));
    // bridge edges
    window.SKILLS.filter(s => s.bridge).forEach(s => bridgeSources(s).forEach(n => {
      const a = byId[n]; if (!a) return;
      const lit = lvl(p, n) >= 1;
      const hl = opts.selected && (opts.selected === s.id || opts.selected === n);
      parts.push(`<path d="${curve(a, s)}" class="edge bridge ${lit ? "lit" : ""} ${hl ? "hl" : ""}"/>`);
    }));
    // nodes
    window.SKILLS.forEach(s => {
      const L = lvl(p, s.id), open = isUnlocked(s, p) || L > 0;
      // pacing (js/pace.js): overdue beats due this week
      const pm = opts.pace && opts.pace[s.id], pst = pm ? [pm.learn, pm.practice, pm.master].map(x => x.state) : [];
      const pace = pst.includes("overdue") ? "overdue" : pst.some(x => x === "soon" || x === "returned") ? "due" : "";
      const state = !open ? "locked" : L === 0 ? "ready" : "done";
      const cls = ["node", `b-${s.branch}`, open ? "open" : "locked", state, `lv${L}`, s.bridge ? "is-bridge" : "", s.id === "CAP" ? "is-cap" : "",
        opts.selected === s.id ? "selected" : "", review.has(s.id) ? "review" : "", next.has(s.id) ? "next" : "", pace ? "pace-" + pace : "", leveled.has(s.id) ? "leveled" : ""].join(" ");
      const x = X(s.pos[0]), y = Y(s.pos[1]);
      const r = s.id === "CAP" ? 27 : 21, R = r + 6;
      const status = !open ? "locked" : L === 0 ? "ready to start" : `level ${L} ${["", "Learn", "Practice", "Master"][L]}`;
      parts.push(`<g class="${cls}" data-id="${s.id}" tabindex="0" role="button" aria-label="${s.id} ${escapeHtml(s.name)}, ${status}${review.has(s.id) ? ", review due" : ""}${pace === "overdue" ? ", overdue" : pace === "due" ? ", due soon" : ""}" style="--bc:${BRANCH[s.branch].color}">`);
      parts.push(`<title>${s.id}: ${escapeHtml(s.name)}</title>`);
      if (state === "ready") parts.push(`<circle cx="${x}" cy="${y}" r="${R + 10}" class="halo"/>`);
      if (L === 3) parts.push(`<circle cx="${x}" cy="${y}" r="${R + 8}" class="aura"/>`);
      if (s.bridge) parts.push(`<circle cx="${x}" cy="${y}" r="${R + 5}" class="bridge-ring"/>`);
      for (let i = 0; i < 3; i++) parts.push(`<path d="${arc(x, y, R, i)}" class="seg ${L > i ? "on l" + (i + 1) : ""}"/>`);
      parts.push(`<circle cx="${x}" cy="${y}" r="${r}" class="disc" ${open ? `fill="url(#disc-${s.branch})"` : ""}/>`);
      if (open) parts.push(`<text x="${x}" y="${y + 4.5}" class="node-id">${s.id}</text>`);
      else parts.push(`<path transform="translate(${x - 6} ${y - 8})" class="lock" d="M2 7V5a4 4 0 0 1 8 0v2M0 7h12v9H0z"/>`);
      if (L === 3) parts.push(`<path transform="translate(${x + r - 6} ${y - r - 6}) scale(.62)" class="star" d="M10 0l3 7 7 .6-5.4 4.6 1.7 7L10 15.4 3.7 19.2l1.7-7L0 7.6 7 7z"/>`);
      if (review.has(s.id)) parts.push(`<g class="badge-review"><circle cx="${x - r + 2}" cy="${y - r + 2}" r="8"/><text x="${x - r + 2}" y="${y - r + 5.5}">↻</text></g>`);
      if (pace === "overdue") parts.push(`<g class="badge-overdue"><circle cx="${x + r - 1}" cy="${y - r + 1}" r="9"/><text x="${x + r - 1}" y="${y - r + 5.5}">!</text></g>`);
      else if (pace === "due") parts.push(`<g class="badge-due"><rect x="${x + r - 12}" y="${y - r - 10}" width="30" height="14" rx="7"/><text x="${x + r + 3}" y="${y - r}">DUE</text></g>`);
      else if (next.has(s.id)) parts.push(`<g class="badge-next"><rect x="${x + r - 12}" y="${y - r - 10}" width="34" height="14" rx="7"/><text x="${x + r + 5}" y="${y - r}">NEXT</text></g>`);
      if (leveled.has(s.id)) parts.push(`<circle cx="${x}" cy="${y}" r="${R}" class="burst"/><circle cx="${x}" cy="${y}" r="${R}" class="burst b2"/>`);
      wrap(s.name.split(" (")[0].split(":")[0]).forEach((ln, i) => parts.push(`<text x="${x}" y="${y + R + 17 + i * 13}" class="node-name">${escapeHtml(ln)}</text>`));
      if (s.added) parts.push(`<text x="${x + r + 2}" y="${y + r + 2}" class="new-tag">NEW</text>`);
      parts.push(`</g>`);
    });
    parts.push(`</svg>`);
    el.innerHTML = parts.join("");
    if (opts.onSelect) {
      el.querySelectorAll(".node").forEach(g => {
        g.addEventListener("click", () => opts.onSelect(g.dataset.id));
        g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opts.onSelect(g.dataset.id); } });
      });
    }
  }

  // Skills a student can start now, earliest course week first.
  function suggestions(progress, n = 3) {
    return window.SKILLS.filter(s => isUnlocked(s, progress) && !(lvl(progress, s.id) >= 1))
      .sort((a, b) => a.week - b.week || a.pos[1] - b.pos[1]).slice(0, n);
  }

  function escapeHtml(t) { return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  // Grade, in two parts (Canvas weights them 20% + 20%): Learn + Master points, and Practice points.
  // points[n] = what a module is worth at Level n (default Learn 1 + Practice 2 + Master 1 = 1, 3, 4).
  // grade_totals = { lm, practice }: what each part is out of (default 48 and 48 for 24 modules). Each part is capped at 100%.
  // Master counts only once the practice is approved (Level 3), so the parts follow from the level.
  function score(progress, settings) {
    const pts = (settings && settings.points) || { 1: 1, 2: 3, 3: 4 };
    const inc = [0, Number(pts[1] || 0), Number(pts[2] || 0) - Number(pts[1] || 0), Number(pts[3] || 0) - Number(pts[2] || 0)];
    const n = window.SKILLS.length, tot = (settings && settings.grade_totals) || {};
    const lmTotal = Number(tot.lm) || n * (inc[1] + inc[3]), prTotal = Number(tot.practice) || n * inc[2];
    let lm = 0, pr = 0;
    window.SKILLS.forEach(s => { const L = lvl(progress, s.id); if (L >= 1) lm += inc[1]; if (L >= 2) pr += inc[2]; if (L >= 3) lm += inc[3]; });
    const lmPct = lmTotal ? Math.min(1, lm / lmTotal) : 0, prPct = prTotal ? Math.min(1, pr / prTotal) : 0;
    return { lm, pr, lmTotal, prTotal, lmPct, prPct, earned: lm + pr, possible: lmTotal + prTotal, pct: (lmPct + prPct) / 2, count: n };
  }
  return { byId, BRANCH, suggestions, isUnlocked, bridgeReady, bridgeSources, render, score, escapeHtml, shortName };
})();
