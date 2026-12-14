// Practice problems (Level 2), one per module, and the generator that builds each student's own data.
//
// Each practice is a short engineering or physics problem that should take under an hour and produce a report of
// about one page, submitted as a PDF. Students get their own numbers: data.make(rng) builds the CSV file(s) from a
// random generator seeded by the student's account id and the module id, so a student always gets the same file,
// and the grading view rebuilds the same numbers to show the grader the student's values and the expected answers.
//
//   title, mins          shown on the module page
//   scenario             the engineering context (one paragraph)
//   tasks                what to do, in order
//   questions            reasoning questions to answer in the report
//   ai                   "no" | "yes" | "partial"  (+ aiText for a practice-specific note)
//   data.make(rng)       returns { files: [{ name, header, rows }], given: [[label, value]], answers: [[label, value]] }
//                        given = values printed on the student's page; answers = shown to graders only.
//   shared               a note when every student gets the same file (no data.make)
//
// AI-use note for the content itself: see window.CONTENT_INFO below (shown on every module page).

window.CONTENT_INFO = {
  updated: "2026-12-14",
  note: "AI use: Drafted with help from Claude (Anthropic), model Claude Opus 5.5, then reviewed and edited by the course instructors, who are responsible for the content.",
};

window.AI_GUIDANCE = {
  no: { label: "Please don't use AI here", text: "The point of this practice is to build the skill yourself, so the steps become familiar and you can judge AI answers later. Use the lessons, your notes and the software's help instead." },
  yes: { label: "AI allowed, with disclosure", text: "You may use AI on this practice. In your report, name the model you used, give your prompt(s), and explain how you checked that the result is correct (a hand calculation, a second method, a plot, a units check). You are responsible for any errors the AI makes." },
  partial: { label: "Limited AI use, with disclosure", text: "" },
};

window.Practice = (function () {
  // ---------- seeded random numbers ----------
  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
  function rngFor(userId, skillId) {
    let a = hash(`${userId}|${skillId}|v1`);
    const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r = () => next();
    r.uni = (lo, hi) => lo + (hi - lo) * next();
    r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * next());
    r.norm = (mu = 0, sd = 1) => { const u = Math.max(next(), 1e-12), v = next(); return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    r.pick = arr => arr[Math.floor(next() * arr.length)];
    r.step = (lo, hi, step) => lo + step * Math.floor(next() * (Math.floor((hi - lo) / step) + 1));
    return r;
  }
  const rd = (x, d = 2) => { const f = 10 ** d; return Math.round(x * f) / f; };
  const sig = (x, n = 3) => Number(Number(x).toPrecision(n));
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const median = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
  function linfit(x, y) {
    const mx = mean(x), my = mean(y);
    let sxy = 0, sxx = 0, syy = 0;
    x.forEach((xi, i) => { sxy += (xi - mx) * (y[i] - my); sxx += (xi - mx) ** 2; syy += (y[i] - my) ** 2; });
    const m = sxy / sxx, b = my - m * mx;
    return { m, b, r2: (sxy * sxy) / (sxx * syy) };
  }
  // slope of a line forced through the origin
  const originSlope = (x, y) => x.reduce((s, xi, i) => s + xi * y[i], 0) / x.reduce((s, xi) => s + xi * xi, 0);
  // two-sided Student t critical value at 95% (small table, then normal)
  const T95 = { 5: 2.571, 8: 2.306, 9: 2.262, 10: 2.228, 11: 2.201, 12: 2.179, 14: 2.145, 15: 2.131, 18: 2.101, 20: 2.086, 22: 2.074, 24: 2.064, 30: 2.042 };
  const t95 = df => T95[df] || (df > 30 ? 1.96 + 2.4 / df : 2.2);
  // two-sided p-value for a t statistic (numerical integration of the t density; fine for a grader's check)
  function tPvalue(t, df) {
    const lg = z => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let x = z, y = z, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp); let ser = 1.000000000190015; for (const cj of c) ser += cj / ++y; return -tmp + Math.log(2.5066282746310005 * ser / x); };
    const k = Math.exp(lg((df + 1) / 2) - lg(df / 2)) / Math.sqrt(df * Math.PI), f = u => k * (1 + u * u / df) ** (-(df + 1) / 2);
    const a = Math.abs(t), n = 2000, h = a / n; let s = f(0) + f(a);
    for (let i = 1; i < n; i++) s += f(i * h) * (i % 2 ? 4 : 2);
    return Math.max(0, 1 - 2 * (s * h / 3));
  }
  const binomCdfAtLeast = (k, n, p) => { let c = 1, tot = 0; for (let i = 0; i <= n; i++) { if (i >= k) tot += c * p ** i * (1 - p) ** (n - i); c = c * (n - i) / (i + 1); } return tot; };

  // ---------- the 24 practices ----------
  const P = {};

  P.X1 = {
    title: "Pump test log: flow velocity and Reynolds number", mins: 45, ai: "no",
    scenario: "A test loop logs the volumetric flow of water through a smooth pipe in gallons per minute (gpm). The lab wants the mean flow velocity in m/s and the Reynolds number for every reading, so they can see where the flow becomes turbulent.",
    tasks: [
      "Open the CSV, save an .xlsx working copy, and keep the raw data sheet untouched.",
      "Put every constant (1 gal = 0.0037854 m³, 1 in = 0.0254 m, your pipe diameter, the water's kinematic viscosity ν) in its own labeled cell with units.",
      "Write one formula for flow in m³/s, one for velocity v = Q / (π D² / 4) and one for Re = v D / ν, using absolute references to the constants, and fill them down.",
      "Check one row by hand (show the arithmetic in the report).",
    ],
    questions: [
      "What are the velocity and Reynolds number at the highest flow? Is that reading laminar (Re < 2300), transitional or turbulent (Re > 4000)?",
      "If the pipe diameter were doubled at the same flow rate, by what factor would the velocity change? Explain using the formula, not a new calculation.",
      "Which of your formulas would break if you had typed the diameter into each formula instead of referencing one cell? Why does that matter for a lab log?",
    ],
    data: {
      make(r) {
        const Din = r.pick([0.5, 0.75, 1, 1.25]), T = r.pick([15, 20, 25, 30]), nu = { 15: 1.139e-6, 20: 1.004e-6, 25: 0.893e-6, 30: 0.801e-6 }[T];
        const qmax = { 0.5: 4, 0.75: 8, 1: 14, 1.25: 22 }[Din];
        const rows = []; for (let i = 0; i < 20; i++) rows.push([`T${String(i + 1).padStart(2, "0")}`, rd(r.uni(0.03, 1) * qmax, 2)]);
        const qm = Math.max(...rows.map(x => x[1])), D = Din * 0.0254, v = qm * 0.0037854 / 60 / (Math.PI * D * D / 4), Re = v * D / nu;
        return {
          files: [{ name: "pump_test_log.csv", header: ["reading", "flow_gpm"], rows }],
          given: [["Pipe inside diameter", `${Din} in`], ["Water temperature", `${T} °C`], ["Kinematic viscosity ν", `${nu.toExponential(3)} m²/s`]],
          answers: [["Highest flow", `${qm} gpm`], ["Velocity at highest flow", `${sig(v)} m/s`], ["Re at highest flow", `${Math.round(Re).toLocaleString()} (${Re > 4000 ? "turbulent" : Re < 2300 ? "laminar" : "transitional"})`], ["Doubling D", "velocity drops to 1/4"]],
        };
      },
    },
  };

  P.X2 = {
    title: "Quality control on machined shafts", mins: 45, ai: "no",
    scenario: "A CNC lathe turns steel shafts to a target diameter with a tolerance band. You have 40 diameter measurements from today's run. Production wants a pass/fail flag on every part and a one-line summary of how the process is doing.",
    tasks: [
      "Put the target diameter and tolerance in labeled cells. Compute the lower and upper limits from them.",
      "Summarize the run with AVERAGE, STDEV.S, MIN, MAX and COUNT.",
      "Add a column that says PASS or FAIL for each part using IF with AND (or OR).",
      "Use COUNTIF to count passing parts and compute the yield (% passing).",
    ],
    questions: [
      "Is the process centered on the target? Compare the mean to the target and say which side of the band the failures fall on.",
      "If the tolerance were cut in half, how many parts would fail? (Change one cell and report what happens.)",
      "Write the one-line summary you would send to the production lead.",
    ],
    data: {
      make(r) {
        const target = r.pick([12, 16, 20, 25, 30]), tol = r.pick([0.02, 0.025, 0.03]), shift = r.uni(-0.6, 0.6) * tol, s = r.uni(0.35, 0.6) * tol;
        const d = []; for (let i = 0; i < 40; i++) d.push(rd(target + shift + r.norm(0, s), 3));
        const fails = d.filter(x => x < target - tol || x > target + tol).length, fails2 = d.filter(x => x < target - tol / 2 || x > target + tol / 2).length;
        return {
          files: [{ name: "shaft_diameters.csv", header: ["part", "diameter_mm"], rows: d.map((x, i) => [i + 1, x]) }],
          given: [["Target diameter", `${target} mm`], ["Tolerance", `± ${tol} mm`]],
          answers: [["Mean / SD", `${rd(mean(d), 4)} mm / ${rd(sd(d), 4)} mm`], ["Failing parts", `${fails} of 40 (yield ${rd(100 * (40 - fails) / 40, 1)}%)`], ["Failing at half tolerance", `${fails2} of 40`], ["Process offset", `${rd(mean(d) - target, 4)} mm (${mean(d) > target ? "runs large" : "runs small"})`]],
        };
      },
    },
  };

  const MATERIALS = [
    ["AL6061", "Aluminum 6061-T6", 276, 2700, 69], ["AL7075", "Aluminum 7075-T6", 503, 2810, 72], ["S1018", "Steel 1018 cold drawn", 370, 7870, 205],
    ["S4140", "Steel 4140 Q&T", 655, 7850, 205], ["SS304", "Stainless 304 annealed", 215, 8000, 193], ["SS316", "Stainless 316 annealed", 205, 8000, 193],
    ["TI64", "Titanium Ti-6Al-4V", 880, 4430, 114], ["BR360", "Brass C360", 310, 8500, 97], ["CU110", "Copper C110 half hard", 250, 8890, 115],
    ["MG31", "Magnesium AZ31B", 200, 1770, 45], ["NYL66", "Nylon 6/6", 70, 1140, 3], ["PEEK", "PEEK unfilled", 95, 1300, 4],
  ];
  P.X3 = {
    title: "Material lookup and factor of safety", mins: 50, ai: "no",
    scenario: "A design team has a parts list with the material code of each bracket and the peak stress from their analysis. You have the company's materials table. They want every part's yield strength, its factor of safety (yield ÷ stress), and a list of parts that need attention.",
    tasks: [
      "Load both CSV files into one workbook and turn each into an Excel Table.",
      "Use XLOOKUP (or INDEX-MATCH) to bring the yield strength and density of each part's material into the parts table.",
      "Compute the factor of safety for each part.",
      "Sort or filter to list the parts with a factor of safety below 2.0.",
    ],
    questions: [
      "Which parts have a factor of safety below 2.0, and which one is the most critical?",
      "One part code is misspelled in the parts list. What does your lookup return for it, and how did you handle it?",
      "For the most critical part, name one material from the table that would raise its factor of safety above 2 and say what you would trade away (weight, cost, corrosion).",
    ],
    data: {
      make(r) {
        const rows = [], codes = MATERIALS.map(m => m[0]);
        for (let i = 0; i < 15; i++) {
          const m = r.pick(MATERIALS), sfac = r.uni(1.2, 4.5);
          rows.push([`BRK-${100 + i * 7}`, m[0], rd(m[2] / sfac, 0)]);
        }
        // one misspelled code (a letter O for a zero, or a trailing letter) so the lookup has to be handled
        const bad = r.int(0, 14), good = rows[bad][1];
        rows[bad][1] = /0/.test(good) ? good.replace("0", "O") : good + "X";
        const fos = rows.map((p, i) => { const m = MATERIALS.find(x => x[0] === (i === bad ? good : p[1])); return { id: p[0], fos: m[2] / p[2] }; });
        const low = fos.filter(f => f.fos < 2).sort((a, b) => a.fos - b.fos);
        return {
          files: [{ name: "parts_list.csv", header: ["part", "material_code", "peak_stress_MPa"], rows },
                  { name: "materials.csv", header: ["code", "name", "yield_MPa", "density_kg_m3", "modulus_GPa"], rows: MATERIALS }],
          given: [],
          answers: [["Misspelled code", `${rows[bad][0]}: "${rows[bad][1]}" (should be ${good})`], ["FoS below 2", low.length ? low.map(f => `${f.id} ${rd(f.fos, 2)}`).join(", ") : "none"], ["Most critical", low.length ? low[0].id : fos.sort((a, b) => a.fos - b.fos)[0].id]],
        };
      },
    },
  };

  P.X4 = {
    title: "Data logger: what is the mystery element?", mins: 45, ai: "no",
    scenario: "A data logger recorded the current through and the voltage across an unknown element in a DC circuit while the supply was stepped up. The first column is current in milliamps (mA) and the second is voltage in volts (V).",
    tasks: [
      "Make an XY scatter chart of voltage against current, with axis titles that include units and a descriptive chart title.",
      "Add a linear trendline and show its equation and R² on the chart.",
      "Decide whether the trendline should pass through the origin, and justify your choice.",
    ],
    questions: [
      "Based on your analysis, what kind of element is this? Give its value with units.",
      "What does the slope mean physically, and why is V/mA the same as kΩ?",
      "Why don't the points fall exactly on the line? Name two possible sources of the scatter.",
    ],
    data: {
      make(r) {
        const R = r.step(150, 900, 10), n = 20, x = [], y = [];
        for (let i = 0; i < n; i++) { const I = rd(1 + i * 19 / (n - 1) + r.uni(-0.25, 0.25), 2); x.push(I); y.push(rd(I * R / 1000 * (1 + r.norm(0, 0.03)), 3)); }
        const f = linfit(x, y), k = originSlope(x, y);
        return {
          files: [{ name: "iv_logger.csv", header: ["current_mA", "voltage_V"], rows: x.map((xi, i) => [xi, y[i]]) }],
          given: [],
          answers: [["Element", "Resistor (linear, through the origin: Ohm's law)"], ["True resistance", `${R} Ω`], ["Fitted slope", `${rd(f.m, 4)} V/mA (≈ ${Math.round(f.m * 1000)} Ω), intercept ${rd(f.b, 3)} V, R² ${rd(f.r2, 4)}`], ["Slope forced through 0", `${rd(k, 4)} V/mA (≈ ${Math.round(k * 1000)} Ω)`]],
        };
      },
    },
  };

  P.X5 = {
    title: "Campus energy meters: import, clean and pivot", mins: 55, ai: "partial",
    aiText: "Do the import and the pivot table yourself: that is the skill. You may use AI to help interpret the patterns you find, if you say which model you used, give your prompt, and explain how you checked its claims against your pivot table.",
    scenario: "Facilities exported two weeks of hourly electricity readings from three campus buildings into one long CSV. The timestamps came out as text and a few meter IDs have stray spaces. They want to know which building uses the most energy and when each one peaks during the day.",
    tasks: [
      "Import the CSV with Power Query (Data > From Text/CSV > Transform). Set the column types, trim the building names, and add an Hour column from the timestamp.",
      "Load the result to a sheet and build a pivot table of average kWh by hour of day (rows) and building (columns).",
      "Add a second pivot (or field) with the total kWh per building for the two weeks.",
      "Make one chart from the pivot that shows the daily profile of each building.",
    ],
    questions: [
      "Which building used the most energy in total? How much?",
      "At what hour does each building peak, and what might explain the difference (offices, labs, dorms)?",
      "If facilities can shift one building's load by two hours to cut the campus peak, which one would you pick and why?",
    ],
    data: {
      make(r) {
        const names = ["Engineering Hall", "Library", "North Dorm"], kinds = [0, 1, 2];
        const prof = [{ base: r.uni(35, 60), amp: r.uni(70, 120), peak: r.int(13, 15), w: 4 }, { base: r.uni(30, 50), amp: r.uni(40, 70), peak: r.int(11, 13), w: 5 }, { base: r.uni(35, 55), amp: r.uni(60, 110), peak: r.int(19, 21), w: 3 }];
        const rows = [], tot = [0, 0, 0];
        for (let d = 0; d < 14; d++) for (let h = 0; h < 24; h++) names.forEach((nm, b) => {
          const p = prof[kinds[b]], wk = (d % 7) >= 5 ? 0.6 : 1, dh = Math.min(Math.abs(h - p.peak), 24 - Math.abs(h - p.peak));
          const kwh = Math.max(5, p.base + p.amp * wk * Math.exp(-(dh * dh) / (2 * p.w * p.w)) + r.norm(0, 4));
          tot[b] += rd(kwh, 1);
          const ts = `2027-01-${String(4 + d).padStart(2, "0")} ${String(h).padStart(2, "0")}:00`;
          rows.push([ts, r() < 0.04 ? ` ${nm}  ` : nm, rd(kwh, 1)]);
        });
        const top = tot.indexOf(Math.max(...tot));
        return {
          files: [{ name: "energy_meters.csv", header: ["timestamp", "building", "kWh"], rows }],
          given: [],
          answers: [["Highest total", `${names[top]} (${Math.round(tot[top]).toLocaleString()} kWh)`], ["Peak hours (built in)", names.map((nm, b) => `${nm} ~${prof[kinds[b]].peak}:00`).join(", ")], ["Totals", names.map((nm, b) => `${nm} ${Math.round(tot[b]).toLocaleString()}`).join(", ")]],
        };
      },
    },
  };

  P.X6 = {
    title: "Launch design with Goal Seek, a Data Table and Solver", mins: 55, ai: "no",
    scenario: "A test rig launches small projectiles. Ignoring air resistance, the range on level ground is R = v² sin(2θ) / g. Your numbers are below. Build one sheet with the inputs in labeled cells and use Excel's what-if tools to answer three design questions.",
    tasks: [
      "Goal Seek: launched from the ground at your angle, find the launch speed that lands exactly on your target distance.",
      "Data Table: at that speed, tabulate range for angles from 10° to 80° in 5° steps, and chart it.",
      "Solver: now launch from your platform height h (range = horizontal distance until y = 0). Find the angle that gives the longest range at the same speed.",
    ],
    questions: [
      "What launch speed did Goal Seek find? Check it with the formula solved for v.",
      "From your data table, which two angles give the same range? Why does that happen?",
      "Why is the best angle from the platform less than 45°?",
    ],
    data: {
      make(r) {
        const th = r.step(25, 60, 5), d = r.step(20, 60, 2), h = r.step(1, 5, 0.5), g = 9.81;
        const v = Math.sqrt(g * d / Math.sin(2 * th * Math.PI / 180));
        const range = a => { const t = a * Math.PI / 180, vx = v * Math.cos(t), vy = v * Math.sin(t); return vx * (vy + Math.sqrt(vy * vy + 2 * g * h)) / g; };
        let best = 0, bestR = 0; for (let a = 0; a <= 90; a += 0.01) { const R = range(a); if (R > bestR) { bestR = R; best = a; } }
        return {
          files: [{ name: "launch_inputs.csv", header: ["quantity", "value", "unit"], rows: [["launch angle", th, "deg"], ["target distance", d, "m"], ["platform height", h, "m"], ["g", 9.81, "m/s^2"]] }],
          given: [["Launch angle", `${th}°`], ["Target distance", `${d} m`], ["Platform height", `${h} m`]],
          answers: [["Goal Seek speed", `${rd(v, 2)} m/s`], ["Best angle from platform", `${rd(best, 1)}° (range ${rd(bestR, 1)} m)`], ["Equal-range pair", `θ and 90° − θ (e.g. ${th}° and ${90 - th}°)`]],
        };
      },
    },
  };

  P.C1 = {
    title: "Bridge sensor log: data types and a data dictionary", mins: 40, ai: "yes",
    scenario: "A structural health monitoring system on a pedestrian bridge sends you an export from three sensors. Before anyone analyzes it, the team needs a data dictionary so the file can be understood and reused a year from now by someone who never saw the bridge.",
    tasks: [
      "Open the file and identify every column's data type (numeric continuous, numeric discrete, categorical nominal, categorical ordinal, date/time, text identifier).",
      "Write a short data dictionary table: column name, meaning, type, units, allowed values or range, and anything odd you notice.",
      "Say which stage of the data lifecycle this file is in and what the next two stages should be.",
      "List what someone would need (besides this file) to reproduce an analysis of it.",
    ],
    questions: [
      "Which column could be stored as a number but should not be treated as one? Why?",
      "What would you change in this export to make it easier to reuse (file name, units, missing value code, metadata)?",
    ],
    data: {
      make(r) {
        const ids = ["SG-01", "SG-02", "TC-01"], rows = [], T0 = r.uni(12, 28), base = r.uni(80, 160);
        const status = ["OK", "OK", "OK", "OK", "WARN", "OK", "CHECK"];
        for (let i = 0; i < 30; i++) {
          const id = ids[i % 3], hh = 6 + Math.floor(i / 3), temp = rd(T0 + 0.6 * (hh - 6) + r.norm(0, 0.3), 1);
          const strain = id === "TC-01" ? "" : Math.round(base + (id === "SG-02" ? 30 : 0) + 4 * (hh - 6) + r.norm(0, 6));
          rows.push([`2027-02-11T${String(hh).padStart(2, "0")}:${["00", "20", "40"][i % 3]}:00`, id, temp, strain, r.pick(status), r.int(1, 3), id === "TC-01" ? 1 : 2]);
        }
        rows[r.int(3, 28)][3] = -999;
        return {
          files: [{ name: "bridge_shm_export.csv", header: ["timestamp", "sensor_id", "temp_C", "microstrain", "status", "alert_level", "channel"], rows }],
          given: [],
          answers: [["Types", "timestamp date/time; sensor_id text identifier; temp_C numeric continuous (interval); microstrain numeric continuous; status nominal; alert_level ordinal; channel numeric code but nominal"], ["Things to notice", "-999 is a missing-value code; blank strain for the thermocouple TC-01; units only in headers"]],
        };
      },
    },
  };

  P.C2 = {
    title: "Thermocouple log: find and fix the data problems", mins: 50, ai: "no",
    scenario: "A thermocouple on a heat exchanger outlet was logged once a minute for an hour. The logger had a bad afternoon: the file has gaps, a sensor glitch, a stretch where someone switched the display to Fahrenheit, and a repeated row. The probe's accuracy is ±0.5 °C.",
    tasks: [
      "Find every problem in the file. Keep the raw data; do the cleaning in a new column or sheet.",
      "Fix or remove each problem and keep a change log (row, problem, what you did, why).",
      "Compute the mean outlet temperature before and after cleaning.",
      "Report the cleaned mean with sensible significant figures and its uncertainty.",
    ],
    questions: [
      "List the problems you found, with their rows.",
      "How much did cleaning change the mean? Which single problem moved it the most?",
      "Why is it wrong to report the mean as, for example, 63.48172 °C with this probe?",
    ],
    data: {
      make(r) {
        const T = r.uni(55, 80), rows = []; for (let i = 0; i < 60; i++) rows.push([i, rd(T + 1.5 * Math.sin(i / 9) + r.norm(0, 0.25), 2)]);
        const f0 = r.int(20, 35), f1 = f0 + r.int(4, 6); for (let i = f0; i <= f1; i++) rows[i][1] = rd(rows[i][1] * 9 / 5 + 32, 2);
        const miss = [r.int(3, 15), r.int(40, 50)]; miss.forEach(i => (rows[i][1] = ""));
        const spike = r.int(52, 58); rows[spike][1] = 999.9;
        const dup = r.int(8, 18); rows.splice(dup + 1, 0, [...rows[dup]]);
        const raw = rows.map(x => x[1]).filter(v => v !== "").map(Number), rawMean = mean(raw);
        const seen = new Set(), good = [];
        rows.forEach(([m, v]) => { if (seen.has(m)) return; seen.add(m); if (v === "" || v === 999.9) return; good.push(m >= f0 && m <= f1 ? (v - 32) * 5 / 9 : v); });
        return {
          files: [{ name: "thermocouple_log.csv", header: ["minute", "outlet_temp_C"], rows }],
          given: [["Probe accuracy", "± 0.5 °C"]],
          answers: [["Missing values", `minutes ${miss.join(" and ")}`], ["Glitch", `minute ${spike} (999.9)`], ["Fahrenheit stretch", `minutes ${f0} to ${f1}`], ["Duplicate row", `minute ${dup}`], ["Mean of raw numbers", `${rd(rawMean, 2)} °C`], ["Clean mean", `${rd(mean(good), 1)} ± 0.5 °C`]],
        };
      },
    },
  };

  P.C3 = {
    title: "Motor test results: pick the right charts", mins: 45, ai: "partial",
    aiText: "Build the charts yourself. You may ask an AI to critique a screenshot of your finished chart, if you name the model, give your prompt, and say which suggestions you took and why.",
    scenario: "Four candidate motor designs (A to D) were tested at five load levels. You have each design's efficiency at each load and its unit cost. The team will choose a motor for a pump that runs at 75% load almost all the time.",
    tasks: [
      "Make one chart that compares efficiency across load for all four designs. Choose the chart type on purpose.",
      "Make a second chart that compares cost.",
      "Give each chart a title that states the finding, axis titles with units, and a legend only if it is needed.",
      "Write a two-sentence recommendation that cites both charts.",
    ],
    questions: [
      "Why did you choose those two chart types? What would a pie chart or a 3-D column chart hide here?",
      "Which design would you pick for the pump, and what is its efficiency at 75% load?",
    ],
    data: {
      make(r) {
        const loads = [25, 50, 75, 100, 125], designs = ["A", "B", "C", "D"], rows = [], e75 = {};
        const peaks = designs.map(() => r.pick([50, 75, 100])), tops = designs.map(() => r.uni(86, 94)), costs = designs.map(() => Math.round(r.uni(380, 900) / 10) * 10);
        designs.forEach((d, i) => loads.forEach(L => {
          const e = rd(tops[i] - 0.0016 * (L - peaks[i]) ** 2 - (L < 40 ? 6 : 0) + r.norm(0, 0.3), 1);
          if (L === 75) e75[d] = e; rows.push([d, L, e, costs[i]]);
        }));
        const best = designs.reduce((a, b) => (e75[b] > e75[a] ? b : a));
        return {
          files: [{ name: "motor_tests.csv", header: ["design", "load_pct", "efficiency_pct", "unit_cost_usd"], rows }],
          given: [],
          answers: [["Best at 75% load", `Design ${best} (${e75[best]}%)`], ["Efficiency at 75%", designs.map(d => `${d} ${e75[d]}%`).join(", ")], ["Costs", designs.map((d, i) => `${d} $${costs[i]}`).join(", ")], ["Good chart choices", "line/XY chart for efficiency vs load; bar chart for cost"]],
        };
      },
    },
  };

  P.C4 = {
    title: "Three-loop circuit: solve for the mesh currents", mins: 45, ai: "no",
    scenario: "Mesh analysis of a three-loop resistor circuit gives a linear system A·I = b, where A holds the resistances in ohms, I the three loop currents in amps, and b the source voltages in volts. Your A and b are in the file.",
    tasks: [
      "Enter A and b in Excel as ranges.",
      "Solve for I with MINVERSE and MMULT.",
      "Verify the answer by computing A·I with MMULT and comparing it with b.",
      "Compute the determinant of A with MDETERM.",
    ],
    questions: [
      "What are I1, I2 and I3 in milliamps? What does a negative current mean?",
      "What would it mean if MDETERM returned 0, and what would MINVERSE do?",
      "Why is A symmetric for a resistor network like this one?",
    ],
    data: {
      make(r) {
        const R = Array.from({ length: 6 }, () => r.step(100, 1000, 10)), V = [r.step(5, 24, 1), r.pick([-12, -9, -6, -5, 5, 6, 9, 12]), r.step(3, 15, 1)];
        // loops share R4 (1-2), R5 (2-3), R6 (1-3)
        const A = [[R[0] + R[3] + R[5], -R[3], -R[5]], [-R[3], R[1] + R[3] + R[4], -R[4]], [-R[5], -R[4], R[2] + R[4] + R[5]]];
        const det = A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
        const solve = () => { // Gaussian elimination
          const M = A.map((row, i) => [...row, V[i]]);
          for (let c = 0; c < 3; c++) for (let i = c + 1; i < 3; i++) { const f = M[i][c] / M[c][c]; for (let j = c; j < 4; j++) M[i][j] -= f * M[c][j]; }
          const x = [0, 0, 0];
          for (let i = 2; i >= 0; i--) { let s = M[i][3]; for (let j = i + 1; j < 3; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
          return x;
        };
        const I = solve();
        return {
          files: [{ name: "mesh_system.csv", header: ["row", "A_col1_ohm", "A_col2_ohm", "A_col3_ohm", "b_volts"], rows: A.map((row, i) => [i + 1, ...row, V[i]]) }],
          given: [],
          answers: [["I1, I2, I3", I.map(x => `${rd(x * 1000, 2)} mA`).join(", ")], ["det(A)", det.toExponential(3) + " Ω³"]],
        };
      },
    },
  };

  P.C5 = {
    title: "Tank level controller: flowchart, pseudocode and a trace", mins: 50, ai: "no",
    scenario: "A water tank has a fill pump controlled by a level sensor. The pump turns ON when the level drops below the low setpoint and stays on until the level reaches the high setpoint (it does not chatter in between). If the level ever goes above the alarm level, the pump must turn off and an alarm must sound until the level drops below the high setpoint again.",
    tasks: [
      "Draw a flowchart of the controller logic for one time step (inputs: level, current pump state; outputs: pump state, alarm).",
      "Write matching pseudocode with IF / ELSE IF / ELSE.",
      "Trace your logic by hand through the 15 sensor readings in your file, starting with the pump OFF and no alarm. Make a table: step, level, pump, alarm.",
    ],
    questions: [
      "How many times did the pump start during the trace?",
      "At which steps was the alarm on?",
      "Why does keeping the pump on between the setpoints (hysteresis) matter for a real pump motor?",
    ],
    data: {
      make(r) {
        const low = r.step(30, 40, 5), high = r.step(70, 80, 5), alarm = high + r.step(8, 12, 2);
        let lvl = r.uni(high - 10, high), pump = false, al = false, starts = 0; const rows = [], trace = [];
        for (let k = 1; k <= 15; k++) {
          lvl += pump ? r.uni(6, 12) : -r.uni(5, 11);
          if (k === 11 || k === 12) lvl = alarm + r.uni(1, 4);
          lvl = Math.max(5, Math.min(99, lvl)); const L = Math.round(lvl);
          if (L > alarm) { pump = false; al = true; }
          else if (al && L < high) { al = false; }
          if (!al) { if (!pump && L < low) { pump = true; starts++; } else if (pump && L >= high) pump = false; }
          rows.push([k, L]); trace.push(`${k}:${pump ? "ON" : "off"}${al ? "+A" : ""}`); lvl = L;
        }
        return {
          files: [{ name: "tank_levels.csv", header: ["step", "level_pct"], rows }],
          given: [["Low setpoint", `${low}%`], ["High setpoint", `${high}%`], ["Alarm level", `above ${alarm}%`]],
          answers: [["Pump starts", `${starts}`], ["Trace (step:pump, +A = alarm)", trace.join(" ")]],
        };
      },
    },
  };

  P.C6 = {
    title: "Pipe friction factor and the cheapest tank", mins: 55, ai: "partial",
    aiText: "Set up the iterations and the optimization yourself. You may use AI to explain the Colebrook equation or check your reasoning, with disclosure (model, prompt, how you verified).",
    scenario: "Part 1: the Darcy friction factor f for turbulent pipe flow is defined implicitly by the Colebrook equation, 1/√f = −2 log10( (ε/D)/3.7 + 2.51 / (Re √f) ), so it has to be found numerically. Part 2: a closed cylindrical tank must hold a set volume. Sheet for the sides costs less per square meter than the thicker sheet used for the top and bottom.",
    tasks: [
      "Part 1: write g(f) = left side − right side and find its root with bisection between f = 0.008 and f = 0.1 (show at least 8 iterations in a table). Confirm with Goal Seek.",
      "Part 2: write the total cost as a function of the radius r (height from the volume), plot cost against r, and find the cheapest r with Solver.",
    ],
    questions: [
      "What friction factor did you find, and how many bisection steps did it take to get 4 significant figures?",
      "What radius and height minimize the cost? Is the cheapest tank taller or wider than a tank with h = 2r, and why?",
    ],
    data: {
      make(r) {
        const Re = r.step(10000, 500000, 5000), eD = r.pick([0.0001, 0.0002, 0.0005, 0.001, 0.002]), V = r.step(2, 20, 1), cs = r.step(40, 80, 5), ct = r.step(90, 160, 10);
        const g = f => 1 / Math.sqrt(f) + 2 * Math.log10(eD / 3.7 + 2.51 / (Re * Math.sqrt(f)));
        let a = 0.008, b = 0.1; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (g(a) * g(m) <= 0) b = m; else a = m; }
        const f = (a + b) / 2, rOpt = Math.cbrt(cs * V / (2 * Math.PI * ct)), hOpt = V / (Math.PI * rOpt * rOpt);
        return {
          files: [{ name: "inputs.csv", header: ["quantity", "value", "unit"], rows: [["Reynolds number", Re, "-"], ["relative roughness e/D", eD, "-"], ["tank volume", V, "m^3"], ["side sheet cost", cs, "USD/m^2"], ["top/bottom sheet cost", ct, "USD/m^2"]] }],
          given: [["Re", Re.toLocaleString()], ["ε/D", String(eD)], ["Tank volume", `${V} m³`], ["Side sheet", `$${cs}/m²`], ["Top/bottom sheet", `$${ct}/m²`]],
          answers: [["Friction factor", `${sig(f, 4)}`], ["Optimal radius", `${rd(rOpt, 3)} m, height ${rd(hOpt, 3)} m (h/r = ${rd(hOpt / rOpt, 2)} = 2·c_top/c_side)`], ["Minimum cost", `$${Math.round(2 * Math.PI * rOpt * hOpt * cs + 2 * Math.PI * rOpt * rOpt * ct).toLocaleString()}`]],
        };
      },
    },
  };

  P.C7 = {
    title: "Two suppliers of steel rod: compare the strength data", mins: 50, ai: "no",
    scenario: "You are qualifying two suppliers of the same steel rod. The lab pulled 30 tensile specimens from each and recorded the ultimate tensile strength in MPa. The drawing calls for at least the minimum strength below.",
    tasks: [
      "Compute the mean, median, standard deviation, minimum, maximum and interquartile range for each supplier.",
      "Make a histogram for each supplier on the same bins, and a side-by-side box plot.",
      "Count how many specimens from each supplier fall below the minimum.",
    ],
    questions: [
      "Which supplier is stronger on average, and which is more consistent? Use numbers.",
      "Which supplier would you choose for this part, and why might the answer differ from simply picking the higher mean?",
      "Is either data set skewed or showing outliers? How can you tell from the box plot?",
    ],
    data: {
      make(r) {
        const min = r.step(420, 460, 10), mA = min + r.uni(12, 20), mB = min + r.uni(28, 40), sA = r.uni(6, 9), sB = r.uni(18, 26);
        const A = Array.from({ length: 30 }, () => rd(r.norm(mA, sA), 0)), B = Array.from({ length: 30 }, () => rd(r.norm(mB, sB), 0));
        const swap = r() < 0.5, X = swap ? B : A, Y = swap ? A : B;
        const rows = []; X.forEach(v => rows.push(["North Mill", v])); Y.forEach(v => rows.push(["Eastside Steel", v]));
        const s = (arr, nm) => `${nm}: mean ${rd(mean(arr), 1)}, median ${median(arr)}, SD ${rd(sd(arr), 1)}, below min ${arr.filter(v => v < min).length}`;
        return {
          files: [{ name: "tensile_tests.csv", header: ["supplier", "UTS_MPa"], rows }],
          given: [["Minimum UTS on the drawing", `${min} MPa`]],
          answers: [["North Mill", s(X, "N")], ["Eastside Steel", s(Y, "E")], ["More consistent", sd(X) < sd(Y) ? "North Mill" : "Eastside Steel"]],
        };
      },
    },
  };

  P.C8 = {
    title: "Wind tunnel: which model fits the drag data?", mins: 55, ai: "yes",
    scenario: "A sphere was tested in a small wind tunnel. The force balance recorded drag force in newtons at 15 air speeds. Theory says drag should grow roughly with the square of speed, but the team wants the data to decide.",
    tasks: [
      "Plot drag force against speed.",
      "Fit three models: linear (F = a v + b), quadratic (F = c v²), and power (F = k vⁿ). For the power model, fit a line to ln F against ln v.",
      "Make a residual plot for the best two models.",
    ],
    questions: [
      "Which model fits best? Use R², the residual plots and the physics, not R² alone.",
      "What exponent n did you find, and what does it say about the drag?",
      "Use your model to predict the drag at 3 times your highest test speed. How much would you trust that number, and why?",
    ],
    data: {
      make(r) {
        const k = r.uni(0.0015, 0.004), n = r.uni(1.9, 2.05), v = [], F = [];
        for (let i = 0; i < 15; i++) { const s = rd(4 + i * 2 + r.uni(-0.3, 0.3), 1); v.push(s); F.push(rd(k * s ** n * (1 + r.norm(0, 0.025)), 4)); }
        const pw = linfit(v.map(Math.log), F.map(Math.log)), lin = linfit(v, F);
        return {
          files: [{ name: "drag_tests.csv", header: ["speed_m_s", "drag_N"], rows: v.map((s, i) => [s, F[i]]) }],
          given: [],
          answers: [["Power fit", `k = ${sig(Math.exp(pw.b), 3)}, n = ${rd(pw.m, 3)} (built in: n = ${rd(n, 3)})`], ["Linear fit", `R² ${rd(lin.r2, 4)} but curved residuals`], ["Best model", "power or quadratic (n ≈ 2: pressure drag); linear fails the residual check"]],
        };
      },
    },
  };

  P.C9 = {
    title: "Vision inspection: how good is the defect detector?", mins: 50, ai: "no",
    scenario: "A camera system flags machined parts as defective. To check it, 500 parts were also inspected by hand. Each row of your file says whether the part was truly defective (by hand inspection) and whether the camera flagged it.",
    tasks: [
      "Build the 2×2 confusion matrix (true defect yes/no × flagged yes/no) with COUNTIFS.",
      "Compute prevalence, sensitivity, specificity, positive predictive value (PPV) and negative predictive value (NPV).",
      "Use the binomial distribution with your prevalence: what is the probability that a batch of 20 parts contains 2 or more defective parts?",
    ],
    questions: [
      "If the camera flags a part, what is the chance it is really defective? Why is that lower than the sensitivity?",
      "The plant wants to scrap every flagged part. Using your numbers, how many good parts per 1000 would be scrapped?",
      "Would you rather raise sensitivity or specificity for this application? Explain.",
    ],
    data: {
      make(r) {
        const prev = r.uni(0.04, 0.1), se = r.uni(0.85, 0.97), sp = r.uni(0.88, 0.97), rows = []; let TP = 0, FN = 0, FP = 0, TN = 0;
        for (let i = 0; i < 500; i++) { const d = r() < prev, f = d ? r() < se : r() >= sp; rows.push([`P${String(i + 1).padStart(3, "0")}`, d ? "yes" : "no", f ? "yes" : "no"]); if (d && f) TP++; else if (d) FN++; else if (f) FP++; else TN++; }
        const pv = (TP + FN) / 500;
        return {
          files: [{ name: "inspection_results.csv", header: ["part", "truly_defective", "camera_flagged"], rows }],
          given: [],
          answers: [["Confusion matrix", `TP ${TP}, FN ${FN}, FP ${FP}, TN ${TN}`], ["Prevalence", `${rd(100 * pv, 1)}%`], ["Sensitivity / specificity", `${rd(100 * TP / (TP + FN), 1)}% / ${rd(100 * TN / (TN + FP), 1)}%`], ["PPV / NPV", `${rd(100 * TP / (TP + FP), 1)}% / ${rd(100 * TN / (TN + FN), 1)}%`], ["P(≥2 defective in 20)", `${rd(binomCdfAtLeast(2, 20, pv), 3)}`], ["Good parts scrapped per 1000", `${Math.round(1000 * FP / 500)}`]],
        };
      },
    },
  };

  P.C10 = {
    title: "Concrete cylinders: is the new mix stronger?", mins: 55, ai: "yes",
    scenario: "A contractor is switching to a new concrete mix that uses recycled aggregate. Twelve test cylinders of each mix were broken at 28 days. The specification calls for a mean compressive strength of at least 4000 psi.",
    tasks: [
      "Compute the mean and standard deviation of each mix.",
      "Build a 95% confidence interval for the mean strength of the new mix.",
      "Run a two-sample t-test (two-sided) comparing the mixes. Excel's T.TEST or the Analysis ToolPak is fine; state which variance assumption you used.",
    ],
    questions: [
      "Does the new mix meet the 4000 psi specification? Use the confidence interval in your answer.",
      "Is the difference between the mixes statistically significant at α = 0.05? Is it large enough to matter in practice?",
      "What would you tell the contractor in two sentences?",
    ],
    data: {
      make(r) {
        const mOld = r.uni(4300, 4700), d = r.uni(-350, 150), s1 = r.uni(150, 260), s2 = r.uni(180, 300);
        const O = Array.from({ length: 12 }, () => Math.round(r.norm(mOld, s1))), N = Array.from({ length: 12 }, () => Math.round(r.norm(mOld + d, s2)));
        const mN = mean(N), sN = sd(N), half = t95(11) * sN / Math.sqrt(12);
        const se = Math.sqrt(sd(O) ** 2 / 12 + sN ** 2 / 12), t = (mN - mean(O)) / se;
        const df = Math.round(se ** 4 / ((sd(O) ** 2 / 12) ** 2 / 11 + (sN ** 2 / 12) ** 2 / 11));
        const rows = []; O.forEach(v => rows.push(["current", v])); N.forEach(v => rows.push(["recycled", v]));
        return {
          files: [{ name: "cylinder_breaks.csv", header: ["mix", "strength_psi"], rows }],
          given: [],
          answers: [["Means / SDs", `current ${Math.round(mean(O))} / ${Math.round(sd(O))}; recycled ${Math.round(mN)} / ${Math.round(sN)} psi`], ["95% CI, recycled", `${Math.round(mN - half)} to ${Math.round(mN + half)} psi`], ["Welch t-test", `t = ${rd(t, 2)}, df ≈ ${df}, p ≈ ${rd(tPvalue(t, df), 3)}`], ["Meets 4000 psi?", mN - half > 4000 ? "yes, whole CI above 4000" : mN + half < 4000 ? "no, whole CI below 4000" : "unclear, CI straddles 4000"]],
        };
      },
    },
  };

  P.CAP = {
    title: "Capstone proposal: one question, one dataset, one figure", mins: 50, ai: "yes",
    scenario: "Your capstone analyzes a real engineering dataset and communicates the result. This practice is the one-page proposal that gets your project approved before you invest the time.",
    tasks: [
      "Find a public dataset related to engineering or physics (for example NOAA weather, NREL solar, DOE building energy, NASA, FAA, USGS, or a dataset from your own lab or job). Give the link and who collected it.",
      "State one question the data can answer, in a single sentence.",
      "Describe the columns you will use (name, units, type) and any cleaning you expect to need.",
      "Sketch (by hand or software) the one figure that will answer your question, with axes labeled.",
      "Name the methods you will use from this course (for example regression, a t-test, a pivot table).",
    ],
    questions: [
      "Why is this question worth answering, and for whom?",
      "What result would surprise you, and what would you do if the data can't answer the question?",
    ],
    shared: "No data file: you choose your own dataset.",
  };

  P.P1 = {
    title: "RC circuit charging: vectors and element-wise math", mins: 45, ai: "no",
    scenario: "A capacitor C charges through a resistor R from a DC supply Vs. Its voltage is Vc(t) = Vs (1 − e^(−t/τ)), with time constant τ = R C. Your component values are below.",
    tasks: [
      "Write a MATLAB script (not commands typed in the Command Window) with your values as variables with units in comments.",
      "Make a time vector from 0 to 5τ with linspace (at least 200 points) and compute Vc with element-wise operations.",
      "Use indexing and logical tests to find the first time Vc reaches 63.2% and 95% of Vs.",
      "Print a small table of t and Vc at t = τ, 2τ, 3τ, 4τ, 5τ, and include the script and the table in your report.",
    ],
    questions: [
      "What is τ for your circuit (with units)? How does it compare to the 63.2% time you found?",
      "Why does the code need .* or ./ in some places? What error do you get without them?",
      "About how many time constants does it take to reach 95%? Does that depend on R and C?",
    ],
    data: {
      make(r) {
        const R = r.pick([1, 2.2, 3.3, 4.7, 6.8, 10]) * 1000, C = r.pick([10, 22, 47, 100, 220]) * 1e-6, Vs = r.pick([5, 9, 12, 15]), tau = R * C;
        return {
          files: [],
          given: [["R", `${R / 1000} kΩ`], ["C", `${C * 1e6} µF`], ["Vs", `${Vs} V`]],
          answers: [["τ = RC", `${sig(tau * 1000, 4)} ms`], ["63.2% time", `≈ τ = ${sig(tau * 1000, 4)} ms (Vc ≈ ${rd(0.632 * Vs, 2)} V)`], ["95% time", `≈ 3τ = ${sig(3 * tau * 1000, 4)} ms`]],
        };
      },
    },
  };

  P.P2 = {
    title: "Bouncing ball: loops and conditions", mins: 50, ai: "no",
    scenario: "A ball is dropped from height h0 onto a hard floor. Each bounce returns it to e² times its previous height, where e is the coefficient of restitution. We stop counting when a bounce is lower than 1 cm.",
    tasks: [
      "Write a MATLAB script that uses a while loop to count the bounces until the bounce height drops below 1 cm.",
      "Inside the loop, add up the total distance the ball travels (down and up).",
      "Use if / elseif / else to print a label for each bounce: 'high' if above half of h0, 'medium' above 10% of h0, otherwise 'low'.",
      "Store the bounce heights in a vector and plot them against bounce number.",
    ],
    questions: [
      "How many bounces before the height drops below 1 cm, and what total distance does the ball travel?",
      "What would happen to your loop if e were 1? How would you protect the code against that?",
      "Check your total distance against the geometric-series formula h0 (1 + e²) / (1 − e²). Why is your number slightly smaller?",
    ],
    data: {
      make(r) {
        const h0 = r.step(1, 3, 0.25), e = r.step(0.6, 0.9, 0.05); let h = h0, n = 0, dist = h0;
        while (true) { h *= e * e; if (h < 0.01) break; n++; dist += 2 * h; }
        return {
          files: [],
          given: [["Drop height h0", `${h0} m`], ["Coefficient of restitution e", `${rd(e, 2)}`]],
          answers: [["Bounces above 1 cm", `${n}`], ["Total distance", `${rd(dist, 3)} m (infinite series: ${rd(h0 * (1 + e * e) / (1 - e * e), 3)} m)`]],
          note: "Counting conventions vary (whether the last bounce under 1 cm is counted). Accept ±1 bounce if the code and explanation are consistent.",
        };
      },
    },
  };

  P.P3 = {
    title: "Pipe flow functions: Reynolds number and friction factor", mins: 55, ai: "partial",
    aiText: "Write the functions yourself. AI may explain an error message or a MATLAB rule (with disclosure of model and prompt), but not write the functions for you.",
    scenario: "A piping design tool needs two small, reusable functions. The first returns the Reynolds number and the flow regime. The second returns the Darcy friction factor: 64/Re for laminar flow (Re < 2300) and the Swamee-Jain formula f = 0.25 / [log10(ε/(3.7D) + 5.74/Re^0.9)]² for turbulent flow.",
    tasks: [
      "Write function [Re, regime] = flowRegime(v, D, nu) in its own file, with a help comment. regime is 'laminar', 'transitional' or 'turbulent'.",
      "Write function f = frictionFactor(Re, relRough) that handles both cases (return NaN with a warning for transitional flow).",
      "Read your CSV of 10 pipe cases with readmatrix or readtable and call your functions for every case in a loop.",
      "Report a table of case, Re, regime and f.",
    ],
    questions: [
      "Which cases are laminar, and what friction factor does each get?",
      "Why is it better to write frictionFactor as a function than to paste the formula into the script ten times?",
      "What does your function do if someone passes a negative velocity? What should it do?",
    ],
    data: {
      make(r) {
        const nu = 1.0e-6, rows = [], out = [];
        for (let i = 0; i < 10; i++) {
          const D = i < 3 ? r.pick([0.01, 0.015]) : r.pick([0.015, 0.02, 0.025, 0.05]), v = rd(i < 3 ? r.uni(0.02, 0.14) : r.uni(0.4, 3), 3), eps = r.pick([0.0015e-3, 0.045e-3, 0.15e-3]);
          const Re = v * D / nu, rr = eps / D; rows.push([i + 1, v, D, rd(rr, 6)]);
          const reg = Re < 2300 ? "laminar" : Re <= 4000 ? "transitional" : "turbulent";
          const f = reg === "laminar" ? 64 / Re : reg === "turbulent" ? 0.25 / Math.log10(rr / 3.7 + 5.74 / Re ** 0.9) ** 2 : NaN;
          out.push(`${i + 1}: Re ${Math.round(Re)} ${reg} f ${isNaN(f) ? "NaN" : rd(f, 4)}`);
        }
        return {
          files: [{ name: "pipe_cases.csv", header: ["case", "velocity_m_s", "diameter_m", "rel_roughness"], rows }],
          given: [["Kinematic viscosity ν", "1.0e-6 m²/s (water near 20 °C)"]],
          answers: [["Cases", out.join("; ")]],
        };
      },
    },
  };

  P.P4 = {
    title: "Vibration test: plot a damped response", mins: 50, ai: "partial",
    aiText: "You may use AI to look up plot-formatting syntax, with disclosure (model and prompt). The analysis and the choices about what to show are yours.",
    scenario: "An accelerometer on a machine mount recorded the displacement after a hammer tap. The mount behaves like a damped spring-mass system: x(t) = A e^(−ζ ωn t) cos(ωd t). You want a figure good enough for a test report.",
    tasks: [
      "Load the data and plot displacement against time with axis labels (with units), a title and a grid.",
      "Find the peaks (findpeaks or a loop) and overlay the decaying envelope on the same axes.",
      "In a second subplot, plot the peak amplitudes against time on a semilog-y axis and fit a line to estimate the decay rate.",
      "Export the figure as a PNG at 300 dpi with exportgraphics and put it in your report.",
    ],
    questions: [
      "What are the damped period and frequency (Hz) of the oscillation?",
      "Estimate the damping ratio ζ from your decay rate. Show the calculation.",
      "Why does a semilog-y plot turn the envelope into a straight line?",
    ],
    data: {
      make(r) {
        const fn = r.step(4, 15, 0.5), z = r.step(0.02, 0.08, 0.005), A = r.step(1, 4, 0.5), wn = 2 * Math.PI * fn, wd = wn * Math.sqrt(1 - z * z), dt = 0.002;
        const rows = []; for (let t = 0; t <= 2.0001; t += dt) rows.push([rd(t, 3), rd(A * Math.exp(-z * wn * t) * Math.cos(wd * t) + r.norm(0, 0.01 * A), 4)]);
        return {
          files: [{ name: "mount_vibration.csv", header: ["time_s", "displacement_mm"], rows }],
          given: [],
          answers: [["Damped frequency", `${rd(wd / 2 / Math.PI, 3)} Hz (period ${rd(2 * Math.PI / wd * 1000, 1)} ms)`], ["Damping ratio ζ", `${z} (decay rate ζωn = ${rd(z * wn, 3)} 1/s)`], ["Natural frequency", `${fn} Hz`]],
        };
      },
    },
  };

  P.P5 = {
    title: "Rooftop solar log: read, compute, filter, write", mins: 55, ai: "yes",
    scenario: "A rooftop PV array logged daily energy, average plane-of-array irradiance and average panel temperature for 60 days. The array has the area below. The building manager wants to know how panel temperature affects efficiency.",
    tasks: [
      "Read the CSV with readtable. Check the variable types and fix any that came in wrong.",
      "Add a column for daily efficiency: energy out ÷ (irradiance × hours of sun × area). The file gives sun hours per day.",
      "Split the days into hot (panel above 45 °C) and cool, and compute the mean efficiency of each group.",
      "Write a summary table (group, number of days, mean efficiency) to a new CSV with writetable.",
    ],
    questions: [
      "What is the mean efficiency on hot days and on cool days? How big is the difference, in percentage points?",
      "Does the direction of the difference match what you know about solar cells? Explain briefly.",
      "One day in the file has an impossible value. Which one, and how did you handle it?",
    ],
    data: {
      make(r) {
        const area = r.step(20, 60, 2), eff0 = r.uni(0.17, 0.21), beta = 0.004, rows = [], hot = [], cool = [];
        const bad = r.int(5, 55);
        for (let d = 0; d < 60; d++) {
          const G = rd(r.uni(450, 950), 0), hrs = rd(r.uni(5, 9), 1), Tp = rd(r.uni(25, 65), 1), eff = eff0 * (1 - beta * (Tp - 25)) * (1 + r.norm(0, 0.01));
          let E = rd(eff * G * hrs * area / 1000, 2);
          if (d === bad) E = -E;
          rows.push([`2027-0${d < 31 ? 6 : 7}-${String(d < 31 ? d + 1 : d - 30).padStart(2, "0")}`, E, G, hrs, Tp]);
          if (d !== bad) (Tp > 45 ? hot : cool).push(E * 1000 / (G * hrs * area));
        }
        return {
          files: [{ name: "pv_daily.csv", header: ["date", "energy_kWh", "irradiance_W_m2", "sun_hours", "panel_temp_C"], rows }],
          given: [["Array area", `${area} m²`]],
          answers: [["Bad row", `${rows[bad][0]} (negative energy)`], ["Mean efficiency hot / cool", `${rd(100 * mean(hot), 2)}% (${hot.length} days) / ${rd(100 * mean(cool), 2)}% (${cool.length} days)`], ["Difference", `${rd(100 * (mean(cool) - mean(hot)), 2)} percentage points lower when hot`]],
        };
      },
    },
  };

  P.P6 = {
    title: "Skydiver with drag: ode45, trapz and fzero", mins: 55, ai: "yes",
    aiText: "AI is allowed with disclosure (model, prompt). Because this problem has an exact solution, you must check your numerical answers against it, and say how close they are.",
    scenario: "A skydiver of mass m falls from rest with quadratic air drag: m dv/dt = m g − c v². You will solve this numerically, then check it against the exact solution v(t) = vt tanh(g t / vt), where vt = √(m g / c) is the terminal velocity.",
    tasks: [
      "Solve the ODE with ode45 from t = 0 to 60 s and plot v(t) with the exact solution on the same axes.",
      "Find the terminal velocity and the time to reach 95% of it.",
      "Integrate v(t) with trapz to get the distance fallen in the first 60 s.",
      "Use fzero to find the time at which the skydiver has fallen your altitude drop H.",
    ],
    questions: [
      "What terminal velocity and 95% time did you get? How close are they to the exact values?",
      "How long does it take to fall H, and how far off is trapz compared with the exact distance (vt²/g) ln cosh(g t / vt)?",
      "What would happen to the terminal velocity if the drag coefficient doubled?",
    ],
    data: {
      make(r) {
        const m = r.step(60, 100, 5), c = rd(r.uni(0.2, 0.3), 3), H = r.step(1000, 2500, 100), g = 9.81, vt = Math.sqrt(m * g / c);
        const t95 = vt / g * Math.atanh(0.95), dist = t => vt * vt / g * Math.log(Math.cosh(g * t / vt));
        let a = 0, b = 600; for (let i = 0; i < 80; i++) { const mid = (a + b) / 2; if (dist(mid) < H) a = mid; else b = mid; }
        return {
          files: [],
          given: [["Mass m", `${m} kg`], ["Drag constant c", `${c} kg/m`], ["Altitude drop H", `${H} m`], ["g", "9.81 m/s²"]],
          answers: [["Terminal velocity", `${rd(vt, 2)} m/s`], ["Time to 95%", `${rd(t95, 2)} s`], ["Distance in 60 s (exact)", `${rd(dist(60), 1)} m`], ["Time to fall H", `${rd((a + b) / 2, 2)} s`], ["Drag doubled", "vt drops by 1/√2 (to " + rd(vt / Math.SQRT2, 2) + " m/s)"]],
        };
      },
    },
  };

  P.P7 = {
    title: "Thermistor calibration with polyfit", mins: 50, ai: "yes",
    scenario: "A thermistor's resistance falls steeply as it warms. You calibrated one in a water bath against a reference thermometer. The common Beta model says ln R = ln R25 + β (1/T − 1/T25), with T in kelvin and T25 = 298.15 K.",
    tasks: [
      "Load the data and plot resistance against temperature.",
      "Use polyfit (degree 1) on ln R against 1/T (kelvin) to find β and R25.",
      "Also fit a cubic polynomial directly to R against T (°C) with polyfit, and compare the residuals of both models with polyval.",
      "Report the mean and standard deviation of the residuals for each model.",
    ],
    questions: [
      "What β and R25 did you find?",
      "Which model would you put in the sensor's firmware, and why? Think about what happens outside the calibrated range.",
      "Use your Beta model to convert a reading of 2× R25 into a temperature.",
    ],
    data: {
      make(r) {
        const R25 = r.pick([2.2, 5, 10, 22, 47]) * 1000, B = r.step(3300, 4200, 50), x = [], y = [];
        for (let i = 0; i < 16; i++) { const T = rd(5 + i * 5 + r.uni(-0.4, 0.4), 2), Rk = R25 * Math.exp(B * (1 / (T + 273.15) - 1 / 298.15)) * (1 + r.norm(0, 0.008)); x.push(T); y.push(Math.round(Rk)); }
        const f = linfit(x.map(T => 1 / (T + 273.15)), y.map(Math.log)), Bf = f.m, R25f = Math.exp(f.b + Bf / 298.15);
        const T2 = 1 / (1 / 298.15 + Math.log(2) / Bf) - 273.15;
        return {
          files: [{ name: "thermistor_cal.csv", header: ["temp_C", "resistance_ohm"], rows: x.map((T, i) => [T, y[i]]) }],
          given: [],
          answers: [["β (fit)", `${Math.round(Bf)} K (built in: ${B} K)`], ["R25 (fit)", `${Math.round(R25f)} Ω (built in: ${R25} Ω)`], ["T at 2×R25", `${rd(T2, 1)} °C`]],
        };
      },
    },
  };

  // ---------- public API ----------
  const csvText = f => [f.header, ...f.rows].map(row => row.map(v => { v = v == null ? "" : String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(",")).join("\r\n") + "\r\n";
  function make(skillId, userId) {
    const p = P[skillId];
    if (!p || !p.data) return null;
    const out = p.data.make(rngFor(userId || "demo", skillId));
    out.files = (out.files || []).map(f => ({ ...f, csv: csvText(f) }));
    return out;
  }
  function aiNote(p) {
    const g = window.AI_GUIDANCE[p.ai] || window.AI_GUIDANCE.yes;
    return { kind: p.ai, label: g.label, text: p.aiText || g.text };
  }
  return { all: P, get: id => P[id], make, aiNote };
})();
