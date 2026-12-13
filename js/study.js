// Study habits kept in this browser only (no grades): which lesson steps a student ticked off,
// and when each skill was last reviewed, so the tree can prompt spaced review (Cepeda et al., 2006).
window.Study = (function () {
  const REVIEW_DAYS = 7;
  let key = "skilltree-study";
  let mem = {};
  const load = () => { try { return JSON.parse(localStorage.getItem(key) || "null") || mem; } catch (e) { return mem; } };
  const save = d => { mem = d; try { localStorage.setItem(key, JSON.stringify(d)); } catch (e) { /* in-memory only */ } };
  const today = () => new Date().toISOString().slice(0, 10);
  const days = d => (Date.now() - new Date(d + "T00:00:00").getTime()) / 864e5;

  return {
    REVIEW_DAYS,
    // keep each signed-in user's ticks apart on a shared computer
    setUser(id) { key = "skilltree-study-" + (id || "anon"); mem = {}; },
    steps(id) { return (load().steps || {})[id] || {}; },
    toggle(id, step, on) {
      const d = load(); d.steps = d.steps || {}; d.steps[id] = d.steps[id] || {};
      if (on) d.steps[id][step] = today(); else delete d.steps[id][step];
      save(d);
    },
    // Called on every draw: first time a skill is seen at Level 1+, start its review clock.
    // Returns the ids whose level went up since the last call (for the level-up animation).
    sync(progress) {
      const d = load(); d.seen = d.seen || {}; d.lv = d.lv || {};
      const up = new Set(), first = !d.init;
      Object.entries(progress || {}).forEach(([id, L]) => {
        if (L >= 1 && !d.seen[id]) d.seen[id] = today();
        if (!first && L > (d.lv[id] || 0)) { up.add(id); d.seen[id] = today(); }
        d.lv[id] = L;
      });
      d.init = true; save(d);
      return up;
    },
    reviewDue(progress) {
      const d = load(), due = new Set();
      Object.entries(progress || {}).forEach(([id, L]) => { if (L >= 1 && L < 3 && d.seen && d.seen[id] && days(d.seen[id]) >= REVIEW_DAYS) due.add(id); });
      return due;
    },
    markReviewed(id) { const d = load(); d.seen = d.seen || {}; d.seen[id] = today(); save(d); },
    lastReviewed(id) { const d = load(); return d.seen && d.seen[id]; },
  };
})();
