// Skill tree logic and SVG rendering (shared by the student and instructor pages).
window.Tree = (function () {
  const byId = Object.fromEntries(window.SKILLS.map(s => [s.id, s]));
  const BRANCH = {
    excel: { label: "EXCEL", color: "#1f8a4c" },
    ds: { label: "DATA SCIENCE", color: "#7b4fd6" },
    matlab: { label: "MATLAB", color: "#1f6fd1" },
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

  const X = gx => 80 + gx * 100, Y = gy => 110 + gy * 100;
  const W = X(12) + 70, H = Y(11) + 80;

  function curve(a, b) {
    const x1 = X(a.pos[0]), y1 = Y(a.pos[1]), x2 = X(b.pos[0]), y2 = Y(b.pos[1]);
    const my = (y1 + y2) / 2;
    return `M${x1} ${y1} C${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
  }

  function render(el, progress, opts = {}) {
    const p = progress || {};
    const parts = [];
    parts.push(`<svg viewBox="0 0 ${W} ${H}" class="tree-svg" role="img" aria-label="Skill tree: Excel on the left, Data Science in the center, MATLAB on the right">`);
    // branch bands
    const bands = [["excel", X(-0.5), X(3.2)], ["ds", X(3.9), X(8.3)], ["matlab", X(8.5), X(12.5)]];
    bands.forEach(([b, x0, x1]) => {
      parts.push(`<rect x="${x0}" y="20" width="${x1 - x0}" height="${H - 30}" rx="18" class="band band-${b}"/>`);
      parts.push(`<text x="${(x0 + x1) / 2}" y="54" class="band-label" fill="${BRANCH[b].color}">${BRANCH[b].label}</text>`);
    });
    // prerequisite edges
    window.SKILLS.forEach(s => s.needs.forEach(n => {
      const a = byId[n]; if (!a) return;
      const lit = lvl(p, n) >= 1;
      parts.push(`<path d="${curve(a, s)}" class="edge ${lit ? "lit" : ""}" stroke="${lit ? BRANCH[s.branch].color : ""}"/>`);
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
      const cls = ["node", `b-${s.branch}`, open ? "open" : "locked", `lv${L}`, s.bridge ? "is-bridge" : "", s.id === "CAP" ? "is-cap" : "", opts.selected === s.id ? "selected" : ""].join(" ");
      const x = X(s.pos[0]), y = Y(s.pos[1]);
      const r = s.id === "CAP" ? 30 : 24;
      parts.push(`<g class="${cls}" data-id="${s.id}" tabindex="0" role="button" aria-label="${s.id} ${s.name}, level ${L}${open ? "" : ", locked"}">`);
      parts.push(`<title>${s.id}: ${s.name}</title>`);
      if (s.bridge) parts.push(`<circle cx="${x}" cy="${y}" r="${r + 6}" class="bridge-ring"/>`);
      parts.push(`<circle cx="${x}" cy="${y}" r="${r}" class="disc" style="--bc:${BRANCH[s.branch].color}"/>`);
      parts.push(`<text x="${x}" y="${y + 4}" class="node-id">${open ? s.id : "🔒"}</text>`);
      for (let i = 1; i <= 3; i++) parts.push(`<circle cx="${x - 12 + (i - 1) * 12}" cy="${y + r + 9}" r="4" class="pip ${L >= i ? "on l" + i : ""}"/>`);
      wrap(s.name.split(" (")[0].split(":")[0]).forEach((ln, i) => parts.push(`<text x="${x}" y="${y + r + 27 + i * 13}" class="node-name">${escapeHtml(ln)}</text>`));
      if (s.added) parts.push(`<text x="${x + r - 2}" y="${y - r + 4}" class="new-tag">NEW</text>`);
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

  function escapeHtml(t) { return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  function score(progress, settings) {
    const pts = (settings && settings.points) || { 1: 1, 2: 2, 3: 3 };
    const wk = (settings && settings.through_week) || 15;
    const inScope = window.SKILLS.filter(s => s.week <= wk);
    const possible = inScope.reduce((a) => a + Number(pts[3] || 0), 0);
    const earned = inScope.reduce((a, s) => a + (lvl(progress, s.id) ? Number(pts[lvl(progress, s.id)] || 0) : 0), 0);
    return { earned, possible, pct: possible ? earned / possible : 0, count: inScope.length };
  }

  return { byId, BRANCH, isUnlocked, bridgeReady, bridgeSources, render, score, escapeHtml, shortName };
})();
