// Clinical Exams (General + Systemic w/ procedure explanations & stopwatch),
// Stylized Calculators (15 formulas w/ category filters & severity badges),
// Diary Hub (Study Goals w/ progress ring, Duty & Reminders w/ countdown & ICS, Logbook w/ quick templates & CSV)
import { Store, Formats } from "./store.js";
import { EXAMS, CALCS, CALC_CATEGORIES } from "./data.js";

const esc = Formats.esc;

// Crisp inline SVGs for calculator categories (no emojis)
const CALC_ICONS = {
  "Anthropometry": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 14l2 2 4-4"/></svg>`,
  "Renal & Labs": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2v6l-5 9a4 4 0 0 0 3.5 6h7A4 4 0 0 0 19 17l-5-9V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/></svg>`,
  "Fluids & Vitals": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.7C8 7.5 6 10.6 6 14a6 6 0 0 0 12 0c0-3.4-2-6.5-6-11.3z"/></svg>`,
  "Scores": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  "OBG & Peds": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`
};

const SUBJECT_OPTIONS = [
  "Anatomy", "Physiology", "Biochemistry",
  "Pathology", "Pharmacology", "Microbiology",
  "FMT", "PSM / Community Med", "ENT", "Ophthalmology",
  "Medicine", "Surgery", "OBG", "Paediatrics",
  "Orthopaedics", "Psychiatry", "Dermatology", "Anaesthesia", "Radiology", "Other"
];

const QUICK_LOGS = [
  { type: "Procedure", dept: "Ward", title: "IV cannulation", role: "Performed" },
  { type: "Procedure", dept: "Ward", title: "Ryles tube insertion", role: "Assisted" },
  { type: "Procedure", dept: "Ward", title: "Foley catheterisation", role: "Performed" },
  { type: "Procedure", dept: "Casualty", title: "Simple suturing", role: "Performed" },
  { type: "Procedure", dept: "ICU / Ward", title: "ABG sampling", role: "Observed" },
  { type: "Case", dept: "Medicine", title: "Clinical long case", role: "Performed" }
];

// ---------- Clinical Examination ----------
const examTicks = new Map();
const examOpenSteps = new Map();
const examElapsed = new Map();
let examMethodFilter = "All";
let examRunningId = null;
let examStartedAt = 0;
let examTimer = null;

function stopExamTimer() {
  if (examRunningId) {
    examElapsed.set(examRunningId, (examElapsed.get(examRunningId) || 0) + (Date.now() - examStartedAt));
    examRunningId = null;
  }
  if (examTimer) { clearInterval(examTimer); examTimer = null; }
}
export function pauseExamTimer() { stopExamTimer(); }

function examStepCount(ex) {
  return ex.groups.reduce((a, g) => a + g[2].length, 0);
}
function examDoneCount(ex) {
  const s = examTicks.get(ex.id);
  return s ? s.size : 0;
}

export function renderExams(root, subId, ctx) {
  if (subId) {
    if (subId !== renderExams._lastId) {
      examMethodFilter = "All";
      renderExams._lastId = subId;
    }
    return renderExamDetail(root, subId, ctx);
  }
  renderExams._lastId = "";
  const general = EXAMS.find((e) => e.category === "general");
  const systemic = EXAMS.filter((e) => e.category === "systemic");
  const mine = ctx.plan().exams || [];

  const gTotal = examStepCount(general);
  const gDone = examDoneCount(general);
  const gPct = Math.round((gDone / gTotal) * 100);

  const pickleItems = [
    ["P", "Pallor"],
    ["I", "Icterus"],
    ["C", "Cyanosis"],
    ["K", "Klubbing"],
    ["L", "Lymphs"],
    ["E", "Edema"]
  ];

  root.innerHTML = `
    <div class="page-head anim-in">
      <h1>Clinical Examination</h1>
      <p>Structured in 2 parts with procedure explanations &amp; viva stopwatch</p>
    </div>

    <div class="sec-head anim-in stagger-1">
      <h2>Part 1 · General Examination</h2>
      <span>${gDone}/${gTotal} steps</span>
    </div>

    <button class="exam-hub-hero anim-in stagger-1" data-eid="${general.id}">
      <img class="exam-hub-icon" src="${general.icon}" alt="General Examination" />
      <div class="exam-hub-body">
        <span class="exam-hub-kicker">Start every case here</span>
        <h2>${esc(general.name)}</h2>
        <p>Observations, <strong>PICKLE</strong> signs, all vitals (BP, Pulse, RR, Temp, SpO₂) &amp; JVP with bedside tips.</p>
        <div class="pickle-grid" aria-label="PICKLE mnemonic">
          ${pickleItems.map(([ch, lbl]) => `<div class="pickle-cell"><b>${ch}</b>${lbl}</div>`).join("")}
        </div>
        <div class="prog-track" style="margin-top:9px;height:6px;"><div class="prog-fill good" style="width:${gPct}%"></div></div>
      </div>
    </button>

    <div class="sys-sec-head anim-in stagger-2">
      <img src="assets/exam_systemic.png" alt="Systemic Examination" />
      <div>
        <h2>Part 2 · Systemic Examination</h2>
        <span>Observation · Palpation · Percussion · Auscultation · Demonstration</span>
      </div>
    </div>

    <div class="sys-grid">
      ${systemic.map((e, idx) => {
        const total = examStepCount(e);
        const done = examDoneCount(e);
        const pct = Math.round((done / total) * 100);
        const isMine = mine.includes(e.id);
        return `
          <button class="sys-card anim-in stagger-${Math.min(5, idx + 2)}" style="--sys-c:${e.color};" data-eid="${e.id}">
            <div class="sys-card-top">
              <img src="${e.icon}" alt="${esc(e.name)}" />
              <span class="sys-card-badge">${isMine ? "Priority" : `${total} steps`}</span>
            </div>
            <strong>${esc(e.shortName)} · ${esc(e.name.replace(" System", "").replace(" Examination", ""))}</strong>
            <small>${esc(e.subtitle)}</small>
            <div class="prog-track"><div class="prog-fill" style="width:${pct}%;background:${e.color};"></div></div>
            <span class="tiny muted">${done}/${total} checked</span>
          </button>`;
      }).join("")}
    </div>

    <div class="card plain anim-in stagger-5" style="margin-top:6px;">
      <strong class="small" style="display:block;margin-bottom:3px;">How to use at the bedside</strong>
      <p class="tiny muted" style="margin:0;">Open any exam, filter by <strong>Observation / Palpation / Percussion / Auscultation / Demonstration</strong>, tap any step to expand the step-by-step explanation &amp; normal finding, and time yourself with the viva stopwatch.</p>
    </div>
  `;

  root.querySelectorAll("[data-eid]").forEach((b) => {
    b.onclick = () => ctx.navigate("exam", b.dataset.eid);
  });
}

function renderExamDetail(root, id, ctx) {
  const x = EXAMS.find((e) => e.id === id);
  if (!x) { ctx.navigate("exam", ""); return; }
  if (!examTicks.has(id)) examTicks.set(id, new Set());
  if (!examOpenSteps.has(id)) examOpenSteps.set(id, new Set(["0.0"]));
  const done = examTicks.get(id);
  const opened = examOpenSteps.get(id);
  const total = examStepCount(x);

  const methods = ["All", ...new Set(x.groups.map((g) => g[1]))];
  if (!methods.includes(examMethodFilter)) examMethodFilter = "All";

  const fmtMs = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };
  const curMs = (examElapsed.get(id) || 0) + (examRunningId === id ? Date.now() - examStartedAt : 0);
  const running = examRunningId === id;

  const visibleGroups = x.groups
    .map((g, gi) => ({ gName: g[0], method: g[1], steps: g[2], gi }))
    .filter((g) => examMethodFilter === "All" || g.method === examMethodFilter);

  const allKeys = visibleGroups.flatMap((g) => g.steps.map((_, si) => `${g.gi}.${si}`));
  const allExpanded = allKeys.length > 0 && allKeys.every((k) => opened.has(k));

  root.innerHTML = `
    <div style="--ex-c:${x.color};">
      <div class="exam-detail-hero anim-in">
        <img src="${x.icon}" alt="${esc(x.name)}" />
        <div class="flex-1">
          <h1>${esc(x.name)}</h1>
          <p>${esc(x.subtitle)}</p>
        </div>
      </div>

      <div class="card anim-in stagger-1">
        <div class="row mb-6">
          <div style="flex:1;display:flex;align-items:center;">
            ${running ? `<span class="live-dot" aria-hidden="true"></span>` : ""}
            <div id="ex-clock" style="font-size:28px;font-weight:800;font-variant-numeric:tabular-nums;">${fmtMs(curMs)}</div>
          </div>
          <button id="ex-toggle" class="btn btn-primary btn-sm" style="background:${x.color};border-color:${x.color};">${running ? "Pause" : curMs > 0 ? "Resume" : "Start"}</button>
          <button id="ex-reset" class="btn btn-outline btn-sm">Reset</button>
        </div>
        <div class="prog-track"><div id="ex-fill" class="prog-fill" style="width:${Math.round((done.size / total) * 100)}%;background:${x.color};"></div></div>
        <div class="row" style="justify-content:space-between;">
          <div id="ex-meter" class="tiny muted">${done.size} of ${total} steps completed</div>
          <button id="ex-expall" style="background:none;border:0;padding:0;color:${x.color};font-size:11.5px;font-weight:700;cursor:pointer;">${allExpanded ? "Collapse guides" : "Expand all guides"}</button>
        </div>
      </div>

      <div class="chip-strip anim-in stagger-2">
        ${methods.map((m) => `<button class="chip ${examMethodFilter === m ? "active" : ""}" style="${examMethodFilter === m ? `background:${x.color};border-color:${x.color};color:#fff;` : ""}" data-em="${esc(m)}">${esc(m)}</button>`).join("")}
      </div>

      ${visibleGroups.map((grp, idx) => `
        <div class="card anim-in stagger-${Math.min(5, idx + 2)}">
          <div class="row mb-6" style="justify-content:space-between;align-items:center;">
            <strong style="font-size:15px;">${esc(grp.gName)}</strong>
            <span class="method-pill">${esc(grp.method)}</span>
          </div>
          ${grp.steps.map((st, si) => {
            const k = `${grp.gi}.${si}`;
            const isChecked = done.has(k);
            const isOpen = opened.has(k);
            return `
              <div class="ex-step ${isChecked ? "checked" : ""} ${isOpen ? "open" : ""}" data-step="${k}">
                <div class="ex-step-row">
                  <input type="checkbox" data-k="${k}" ${isChecked ? "checked" : ""} aria-label="Mark ${esc(st.t)} done" />
                  <button type="button" class="ex-step-title-btn" data-open="${k}">
                    <span>${esc(st.t)}</span>
                    <span class="ex-step-chev" aria-hidden="true">›</span>
                  </button>
                </div>
                <div class="ex-step-detail">
                  <div><strong>How to perform:</strong> ${esc(st.d)}</div>
                  ${st.tip ? `<div class="ex-step-tip"><strong>Normal / Pearl:</strong> ${esc(st.tip)}</div>` : ""}
                </div>
              </div>`;
          }).join("")}
        </div>
      `).join("")}

      <div class="card anim-in stagger-4" style="border-color:${x.color};">
        <strong style="font-size:15px;display:block;margin-bottom:4px;">Normal presentation template</strong>
        <div class="small muted mb-10" style="line-height:1.5;">${esc(x.present)}</div>
        <button id="ex-cp" class="btn btn-outline btn-full">Copy presentation</button>
      </div>
    </div>
  `;

  if (examRunningId === id && !examTimer) {
    examTimer = setInterval(() => {
      const el = root.querySelector("#ex-clock");
      if (el) el.textContent = fmtMs((examElapsed.get(id) || 0) + (Date.now() - examStartedAt));
    }, 500);
  }
  root.querySelector("#ex-toggle").onclick = () => {
    if (examRunningId === id) stopExamTimer();
    else { stopExamTimer(); examRunningId = id; examStartedAt = Date.now(); }
    renderExamDetail(root, id, ctx);
  };
  root.querySelector("#ex-reset").onclick = () => {
    stopExamTimer(); examElapsed.delete(id); examTicks.delete(id); renderExamDetail(root, id, ctx);
  };
  root.querySelector("#ex-expall").onclick = () => {
    if (allExpanded) allKeys.forEach((k) => opened.delete(k));
    else allKeys.forEach((k) => opened.add(k));
    renderExamDetail(root, id, ctx);
  };
  root.querySelectorAll("[data-em]").forEach((btn) => {
    btn.onclick = () => { examMethodFilter = btn.dataset.em; renderExamDetail(root, id, ctx); };
  });
  root.querySelectorAll("[data-open]").forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.open;
      const box = root.querySelector(`[data-step="${k}"]`);
      if (opened.has(k)) { opened.delete(k); box?.classList.remove("open"); }
      else { opened.add(k); box?.classList.add("open"); }
    };
  });
  root.querySelectorAll("[data-k]").forEach((cb) => {
    cb.onchange = () => {
      const k = cb.dataset.k;
      const box = root.querySelector(`[data-step="${k}"]`);
      if (cb.checked) { done.add(k); box?.classList.add("checked"); }
      else { done.delete(k); box?.classList.remove("checked"); }
      root.querySelector("#ex-fill").style.width = `${Math.round((done.size / total) * 100)}%`;
      root.querySelector("#ex-meter").textContent = `${done.size} of ${total} steps completed`;
      if (done.size === total && !(ctx.dayLog().done || []).includes("drill")) ctx.recordActivity("drill", 10);
    };
  });
  root.querySelector("#ex-cp").onclick = () => ctx.copyText(x.present);
}

// ---------- Stylized Bedside Calculators ----------
let calcSearch = "";
let calcCat = "All";

export function renderCalcs(root, subId, ctx) {
  if (subId) return renderCalcDetail(root, subId, ctx);
  const mine = ctx.plan().calcs || [];

  root.innerHTML = `
    <div class="calc-hub-head anim-in">
      <img src="assets/tool_calc.png" alt="Calculators" />
      <div>
        <h1>Calculators</h1>
        <p>${CALCS.length} bedside formulas with instant interpretation</p>
      </div>
    </div>
    <input id="c-search" class="input mb-10 anim-in stagger-1" placeholder="Search formula, e.g. eGFR, BMI, MAP, GCS…" value="${esc(calcSearch)}" />
    <div class="chip-strip anim-in stagger-1" id="c-cats">
      ${CALC_CATEGORIES.map((cat) => `<button class="chip ${calcCat === cat.id ? "active" : ""}" style="${calcCat === cat.id ? `background:${cat.color};border-color:${cat.color};color:#fff;` : ""}" data-ccat="${esc(cat.id)}">${esc(cat.label)}</button>`).join("")}
    </div>
    <div id="c-list"></div>
  `;

  const cardHtml = (c, idx, isMine) => `
    <button class="calc-card anim-in stagger-${Math.min(5, (idx % 5) + 1)}" style="--cc:${c.color};" data-cid="${c.id}">
      <div class="calc-icon-tile">${CALC_ICONS[c.category] || CALC_ICONS["Scores"]}</div>
      <div class="calc-card-body">
        <strong>${esc(c.name)}</strong>
        <span class="calc-card-formula">${esc(c.short || "")}</span>
        <span class="calc-cat-tag">${isMine ? "★ " : ""}${esc(c.category)}</span>
      </div>
      <span class="tool-card-chev" aria-hidden="true">›</span>
    </button>`;

  const draw = () => {
    const q = calcSearch.trim().toLowerCase();
    const found = CALCS.filter((c) => {
      if (calcCat !== "All" && c.category !== calcCat) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || (c.short || "").toLowerCase().includes(q) || (c.category || "").toLowerCase().includes(q);
    });
    const box = root.querySelector("#c-list");
    if (!found.length) {
      box.innerHTML = `<div class="card plain" style="text-align:center;padding:24px;"><p class="muted" style="margin:0;">No calculator matches your filter.</p></div>`;
      return;
    }
    const first = calcCat === "All" && !q ? mine.map((id) => found.find((c) => c.id === id)).filter(Boolean) : [];
    const rest = first.length ? found.filter((c) => !mine.includes(c.id)) : found;
    let html = "";
    if (first.length) {
      html += `<div class="sec-head"><h2>Recommended for your year</h2><span>${first.length} tools</span></div>`;
      html += `<div class="calc-grid">${first.map((c, i) => cardHtml(c, i, true)).join("")}</div>`;
      if (rest.length) html += `<div class="sec-head"><h2>All other formulas</h2><span>${rest.length} tools</span></div>`;
    }
    if (rest.length) {
      html += `<div class="calc-grid">${rest.map((c, i) => cardHtml(c, i, mine.includes(c.id))).join("")}</div>`;
    }
    box.innerHTML = html;
    box.querySelectorAll("[data-cid]").forEach((b) => { b.onclick = () => ctx.navigate("calc", b.dataset.cid); });
  };

  draw();
  root.querySelector("#c-search").oninput = (e) => { calcSearch = e.target.value; draw(); };
  root.querySelectorAll("[data-ccat]").forEach((b) => {
    b.onclick = () => {
      calcCat = b.dataset.ccat;
      root.querySelectorAll("[data-ccat]").forEach((el) => {
        const catObj = CALC_CATEGORIES.find((x) => x.id === el.dataset.ccat);
        const on = el.dataset.ccat === calcCat;
        el.classList.toggle("active", on);
        el.style.background = on ? catObj.color : "";
        el.style.borderColor = on ? catObj.color : "";
        el.style.color = on ? "#fff" : "";
      });
      draw();
    };
  });
}

function renderCalcDetail(root, id, ctx) {
  const calc = CALCS.find((c) => c.id === id);
  if (!calc) { ctx.navigate("calc", ""); return; }
  const vals = {};
  calc.fields.forEach((f) => {
    vals[f.id] = f.type === "choice" ? f.options[0][0] : f.type === "check" ? "0" : "";
  });

  root.innerHTML = `
    <div style="--cc:${calc.color};">
      <div class="exam-detail-hero anim-in" style="--ex-c:${calc.color};">
        <div class="calc-icon-tile" style="width:52px;height:52px;border-radius:14px;">${CALC_ICONS[calc.category] || CALC_ICONS["Scores"]}</div>
        <div class="flex-1">
          <span class="calc-cat-tag" style="margin:0 0 3px;">${esc(calc.category)}</span>
          <h1>${esc(calc.name)}</h1>
          <p class="mono" style="margin:2px 0 0;font-size:11.5px;">${esc(calc.short || "")}</p>
        </div>
      </div>

      <div class="card anim-in stagger-1">
        ${calc.fields.map((f) => {
          if (f.type === "number") return `<label class="field-label">${esc(f.label)}</label><input type="number" step="any" class="input mb-10" data-cf="${f.id}" placeholder="Enter value" />`;
          if (f.type === "date") return `<label class="field-label">${esc(f.label)}</label><input type="date" class="input mb-10" data-cf="${f.id}" />`;
          if (f.type === "choice") return `<label class="field-label">${esc(f.label)}</label><select class="select mb-10" data-cf="${f.id}">${f.options.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select>`;
          return `<label class="check-item"><input type="checkbox" data-cf="${f.id}" /><span>${esc(f.label)}</span></label>`;
        }).join("")}
        <button id="c-clear" class="btn btn-outline btn-sm mt-6">Clear inputs</button>
      </div>

      <div id="c-res" class="calc-result-card anim-in stagger-2"><div class="small muted">Fill all values above to calculate the result.</div></div>

      <div class="row mb-10">
        <button id="c-copy" class="btn btn-outline flex-1" disabled>Copy result</button>
      </div>

      <div class="card plain anim-in stagger-3">
        <strong class="small" style="display:block;margin-bottom:3px;">Clinical note</strong>
        <p class="tiny muted" style="margin:0;line-height:1.48;">${esc(calc.note)} Always verify calculated values with your senior before acting on a real patient.</p>
      </div>
    </div>
  `;

  const res = root.querySelector("#c-res");
  const copyBtn = root.querySelector("#c-copy");
  let lastText = "";

  const compute = () => {
    for (const f of calc.fields) {
      if (f.type === "number" && (!vals[f.id] || !Number.isFinite(Number(vals[f.id])) || Number(vals[f.id]) <= 0)) {
        res.className = "calc-result-card";
        res.innerHTML = `<div class="small muted">Fill all values above to calculate the result.</div>`;
        copyBtn.disabled = true; lastText = ""; return;
      }
      if (f.type === "date" && !vals[f.id]) {
        res.className = "calc-result-card";
        res.innerHTML = `<div class="small muted">Pick a date to see the result.</div>`;
        copyBtn.disabled = true; lastText = ""; return;
      }
    }
    const out = calc.run(vals);
    const meta = calc.evalLevel ? calc.evalLevel(vals) : { level: "info", badge: "Result" };
    res.className = `calc-result-card ${meta.level} anim-pop`;
    res.innerHTML = `
      <span class="calc-res-badge">${esc(meta.badge)}</span>
      ${out.map((line, i) => `<div class="${i === 0 ? "calc-res-main" : "calc-res-sub"}">${esc(line)}</div>`).join("")}
    `;
    lastText = `${calc.name}: ${out.join(" — ")}`;
    copyBtn.disabled = false;
  };

  root.querySelectorAll("[data-cf]").forEach((el) => {
    const k = el.dataset.cf;
    if (el.type === "checkbox") el.onchange = () => { vals[k] = el.checked ? "1" : "0"; compute(); };
    else el.oninput = el.onchange = () => { vals[k] = el.value; compute(); };
  });
  root.querySelector("#c-clear").onclick = () => renderCalcDetail(root, id, ctx);
  copyBtn.onclick = () => { if (lastText) ctx.copyText(lastText); };
  compute();
}

// ---------- Diary Hub: Study Goals | Duty & Reminders | Logbook ----------
let logFilter = "All", logSearch = "", logFormOpen = false;
let dutyYear = new Date().getFullYear(), dutyMonth = new Date().getMonth() + 1, dutyPicked = Formats.todayIso(), postFormOpen = false;
let goalFormOpen = false;

const diaryTabs = (active) => `
  <div class="diary-seg anim-in">
    <button class="${active === "goals" ? "active" : ""}" data-dtab="goals">Study Goals</button>
    <button class="${active === "duty" ? "active" : ""}" data-dtab="duty">Duty &amp; Alerts</button>
    <button class="${active === "logbook" ? "active" : ""}" data-dtab="logbook">Logbook</button>
  </div>`;

function getGoalMeta() {
  const m = Store.getObj("goal_meta");
  return {
    dailyHours: Number(m.dailyHours) > 0 ? Number(m.dailyHours) : 4,
    manualLogs: m.manualLogs && typeof m.manualLogs === "object" ? m.manualLogs : {}
  };
}
function saveGoalMeta(m) { Store.set("goal_meta", m); }

function getTodayStudyMins(meta) {
  const iso = Formats.todayIso();
  const autoMins = Math.floor((Store.getObj("time")[iso] || 0) / 60);
  const manualMins = Number(meta.manualLogs[iso] || 0);
  return autoMins + manualMins;
}

function getDutyReminder() {
  const r = Store.getObj("duty_reminder");
  return {
    enabled: r.enabled !== false,
    leadMins: Number(r.leadMins) > 0 ? Number(r.leadMins) : 120,
    shiftTime: r.shiftTime || "08:00"
  };
}

function getNextDuty(duties) {
  const today = Formats.todayIso();
  const now = new Date();
  const upcoming = duties
    .filter((d) => d.date && d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!upcoming.length) return null;
  const d = upcoming[0];
  const [y, m, day] = d.date.split("-").map(Number);
  const startHr = d.shift === "Night" ? 20 : 8;
  const target = new Date(y, m - 1, day, startHr, 0, 0);
  const diffHrs = Math.round((target - now) / 3600000);
  const daysAway = Math.round((new Date(y, m - 1, day) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  return { duty: d, diffHrs, daysAway, target };
}

export function renderGoals(root, ctx) {
  const meta = getGoalMeta();
  const goals = Store.getArr("study_goals");
  const todayMins = getTodayStudyMins(meta);
  const targetMins = Math.round(meta.dailyHours * 60);
  const pct = Math.min(100, Math.round((todayMins / Math.max(1, targetMins)) * 100));
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct / 100);

  const fmtHrs = (mins) => mins < 60 ? `${mins}m` : `${(mins / 60).toFixed(mins % 60 === 0 ? 0 : 1)}h`;

  // 7-day history bars
  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const monday = new Date(now); monday.setDate(now.getDate() - dow);
  const timeObj = Store.getObj("time");
  const weekDays = ["M", "T", "W", "T", "F", "S", "S"].map((lbl, idx) => {
    const dt = new Date(monday); dt.setDate(monday.getDate() + idx);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const mins = Math.floor((timeObj[iso] || 0) / 60) + Number(meta.manualLogs[iso] || 0);
    return { lbl, iso, mins, isToday: iso === Formats.todayIso() };
  });
  const maxBar = Math.max(targetMins, ...weekDays.map((x) => x.mins), 60);
  const activeGoals = goals.filter((g) => !g.done);
  const doneGoals = goals.filter((g) => g.done);

  root.innerHTML = `
    <div class="page-head anim-in">
      <h1>Diary &amp; Planner</h1>
      <p>Track prof-year study goals, intern duties &amp; clinical logbook</p>
    </div>
    ${diaryTabs("goals")}

    <div class="diary-hero goals anim-in stagger-1">
      <img src="assets/diary_goals.png" alt="Study Goals" />
      <div class="flex-1">
        <h2>Prof-Year Study Goals</h2>
        <p>Set daily study hours, subject targets &amp; log quick sessions.</p>
      </div>
    </div>

    <div class="card anim-in stagger-1">
      <div class="goal-ring-wrap">
        <div class="goal-ring" aria-label="Daily goal progress ${pct}%">
          <svg viewBox="0 0 92 92">
            <defs>
              <linearGradient id="goalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#4f46e5"/>
                <stop offset="100%" stop-color="#06b6d4"/>
              </linearGradient>
            </defs>
            <circle class="goal-ring-bg" cx="46" cy="46" r="${r}" />
            <circle class="goal-ring-fg" cx="46" cy="46" r="${r}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}" />
          </svg>
          <div class="goal-ring-center">
            <strong>${pct}%</strong>
            <span>today</span>
          </div>
        </div>
        <div class="flex-1">
          <div style="font-size:17px;font-weight:800;color:var(--ink);">${fmtHrs(todayMins)} / ${meta.dailyHours}h goal</div>
          <div class="tiny muted mb-6">${todayMins >= targetMins ? "Daily target achieved — great consistency!" : `${fmtHrs(targetMins - todayMins)} left to hit today's target`}</div>
          <div class="row-wrap" style="gap:5px;">
            <button class="btn btn-outline btn-sm" data-quick-day="30">+30m</button>
            <button class="btn btn-outline btn-sm" data-quick-day="60">+1h</button>
            <button class="btn btn-outline btn-sm" id="gl-set-daily">Set target</button>
          </div>
        </div>
      </div>

      <div class="week-bars" style="margin-top:12px;">
        ${weekDays.map((w) => {
          const h = Math.max(w.mins > 0 ? 10 : 0, Math.round((w.mins / maxBar) * 100));
          return `
            <div class="wbar-col" title="${w.iso}: ${fmtHrs(w.mins)}">
              <div class="wbar-track"><div class="wbar-fill ${w.mins >= targetMins ? "hit" : ""}" style="height:${h}%"></div></div>
              <span class="wbar-lbl ${w.isToday ? "today" : ""}">${w.lbl}</span>
            </div>`;
        }).join("")}
      </div>
      <div class="tiny muted" style="text-align:center;margin-top:4px;">Weekly total: <strong>${fmtHrs(weekDays.reduce((a, b) => a + b.mins, 0))}</strong></div>
    </div>

    <div class="card anim-in stagger-2">
      <button id="gl-toggle" style="background:none;border:0;padding:0;width:100%;text-align:left;font-size:15px;font-weight:800;color:var(--ink);cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
        <span>Add subject study goal</span>
        <span style="font-size:20px;color:var(--tint);">${goalFormOpen ? "−" : "+"}</span>
      </button>
      <div id="gl-form" class="${goalFormOpen ? "" : "hidden"} mt-10">
        <div class="grid-2 mb-10">
          <div>
            <label class="field-label">Subject</label>
            <select id="gl-subj" class="select">${SUBJECT_OPTIONS.map((s) => `<option>${esc(s)}</option>`).join("")}</select>
          </div>
          <div>
            <label class="field-label">Priority</label>
            <select id="gl-prio" class="select"><option>High</option><option selected>Medium</option><option>Low</option></select>
          </div>
        </div>
        <label class="field-label">Topic / chapter goal</label>
        <input id="gl-topic" class="input mb-10" placeholder="e.g. Renal pathology, Antimicrobials, ECG basics" />
        <div class="grid-2 mb-10">
          <div>
            <label class="field-label">Target hours</label>
            <input id="gl-hours" type="number" step="0.5" min="0.5" max="200" class="input" value="4" />
          </div>
          <div>
            <label class="field-label">Due date (optional)</label>
            <input id="gl-due" type="date" class="input" />
          </div>
        </div>
        <button id="gl-save" class="btn btn-primary btn-full">Save study goal</button>
      </div>
    </div>

    <div class="sec-head anim-in stagger-3">
      <h2>Active goals</h2>
      <span>${activeGoals.length} active · ${doneGoals.length} done</span>
    </div>

    ${!goals.length ? `
      <div class="card plain anim-in stagger-3" style="text-align:center;padding:24px 16px;">
        <strong style="display:block;font-size:15px;margin-bottom:4px;">No subject goals yet</strong>
        <p class="small muted" style="margin:0;">Tap <strong>Add subject study goal</strong> above to plan your hours for Medicine, Pathology, Pharmacology, Anatomy &amp; more.</p>
      </div>
    ` : ""}

    ${goals.map((g, idx) => {
      const logged = Number(g.loggedMins || 0);
      const tgt = Math.max(30, Number(g.targetHours || 1) * 60);
      const gp = Math.min(100, Math.round((logged / tgt) * 100));
      return `
        <div class="card anim-in stagger-${Math.min(5, idx + 3)} ${g.done ? "goal-done-card" : ""}">
          <div class="goal-card-top">
            <div class="flex-1">
              <div class="row" style="gap:6px;flex-wrap:wrap;">
                <span class="badge solid">${esc(g.subject)}</span>
                <span class="goal-prio ${esc(g.priority || "Medium")}">${esc(g.priority || "Medium")}</span>
                ${g.due ? `<span class="tiny muted">Due ${esc(Formats.niceDate(g.due))}</span>` : ""}
              </div>
              <div style="font-size:15px;font-weight:700;margin-top:6px;${g.done ? "text-decoration:line-through;" : ""}">${esc(g.topic)}</div>
            </div>
            <strong style="font-size:14px;color:var(--tint);">${gp}%</strong>
          </div>
          <div class="prog-track"><div class="prog-fill ${g.done || gp >= 100 ? "good" : ""}" style="width:${gp}%"></div></div>
          <div class="tiny muted">${fmtHrs(logged)} logged of ${g.targetHours}h target</div>
          <div class="goal-quick-row">
            ${!g.done ? `
              <button class="btn btn-outline btn-sm" data-gadd="${esc(g.id)}" data-mins="15">+15m</button>
              <button class="btn btn-outline btn-sm" data-gadd="${esc(g.id)}" data-mins="30">+30m</button>
              <button class="btn btn-outline btn-sm" data-gadd="${esc(g.id)}" data-mins="60">+1h</button>
            ` : ""}
            <button class="btn ${g.done ? "btn-outline" : "btn-primary"} btn-sm" data-gtog="${esc(g.id)}">${g.done ? "Reopen" : "Complete"}</button>
            <button class="btn btn-outline btn-sm" data-gdel="${esc(g.id)}">Delete</button>
          </div>
        </div>`;
    }).join("")}
  `;

  root.querySelectorAll("[data-dtab]").forEach((b) => { b.onclick = () => ctx.navigate(b.dataset.dtab, ""); });
  root.querySelector("#gl-toggle").onclick = () => { goalFormOpen = !goalFormOpen; renderGoals(root, ctx); };
  root.querySelectorAll("[data-quick-day]").forEach((b) => {
    b.onclick = () => {
      const m = getGoalMeta();
      const iso = Formats.todayIso();
      m.manualLogs[iso] = (Number(m.manualLogs[iso]) || 0) + Number(b.dataset.quickDay);
      saveGoalMeta(m);
      ctx.toast(`Added +${b.dataset.quickDay}m to today`);
      renderGoals(root, ctx);
    };
  });
  root.querySelector("#gl-set-daily").onclick = () => {
    const m = getGoalMeta();
    const p = ctx.openModal(`
      <h3>Daily study target</h3>
      <p class="small muted mb-10">Pick how many hours you aim to study each day.</p>
      <div class="grid-4 mb-10">
        ${[2, 4, 6, 8].map((h) => `<button class="btn ${m.dailyHours === h ? "btn-primary" : "btn-outline"} btn-sm" data-dh="${h}">${h}h</button>`).join("")}
      </div>
      <label class="field-label">Or custom hours</label>
      <input id="dh-custom" type="number" step="0.5" min="0.5" max="16" class="input mb-10" value="${m.dailyHours}" />
      <div class="grid-2">
        <button id="dh-cancel" class="btn btn-outline">Cancel</button>
        <button id="dh-save" class="btn btn-primary">Save</button>
      </div>
    `);
    p.querySelectorAll("[data-dh]").forEach((b) => {
      b.onclick = () => { p.querySelector("#dh-custom").value = b.dataset.dh; };
    });
    p.querySelector("#dh-cancel").onclick = ctx.closeModal;
    p.querySelector("#dh-save").onclick = () => {
      const v = Math.max(0.5, Math.min(16, Number(p.querySelector("#dh-custom").value) || 4));
      m.dailyHours = v; saveGoalMeta(m); ctx.closeModal(); renderGoals(root, ctx);
    };
  };
  root.querySelector("#gl-save").onclick = () => {
    const topic = root.querySelector("#gl-topic").value.trim();
    if (!topic) { ctx.toast("Write a topic or chapter goal"); return; }
    const arr = Store.getArr("study_goals");
    arr.unshift({
      id: Formats.uid(),
      subject: root.querySelector("#gl-subj").value,
      priority: root.querySelector("#gl-prio").value,
      topic,
      targetHours: Math.max(0.5, Number(root.querySelector("#gl-hours").value) || 4),
      loggedMins: 0,
      due: root.querySelector("#gl-due").value || "",
      done: false
    });
    Store.set("study_goals", arr);
    goalFormOpen = false;
    ctx.toast("Study goal added");
    renderGoals(root, ctx);
  };
  root.querySelectorAll("[data-gadd]").forEach((b) => {
    b.onclick = () => {
      const mins = Number(b.dataset.mins);
      const arr = Store.getArr("study_goals").map((g) => {
        if (g.id !== b.dataset.gadd) return g;
        const next = (Number(g.loggedMins) || 0) + mins;
        const done = next >= Math.max(30, Number(g.targetHours || 1) * 60);
        return { ...g, loggedMins: next, done: g.done || done };
      });
      Store.set("study_goals", arr);
      const m = getGoalMeta();
      const iso = Formats.todayIso();
      m.manualLogs[iso] = (Number(m.manualLogs[iso]) || 0) + mins;
      saveGoalMeta(m);
      ctx.toast(`Logged +${mins}m`);
      renderGoals(root, ctx);
    };
  });
  root.querySelectorAll("[data-gtog]").forEach((b) => {
    b.onclick = () => {
      const arr = Store.getArr("study_goals").map((g) => g.id === b.dataset.gtog ? { ...g, done: !g.done } : g);
      Store.set("study_goals", arr);
      renderGoals(root, ctx);
    };
  });
  root.querySelectorAll("[data-gdel]").forEach((b) => {
    b.onclick = () => ctx.confirmModal("Delete goal?", "Remove this study goal from your planner?", "Delete", () => {
      Store.set("study_goals", Store.getArr("study_goals").filter((g) => g.id !== b.dataset.gdel));
      renderGoals(root, ctx);
    });
  });
}

export function renderDuty(root, ctx) {
  const duties = Store.getArr("duties").sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const posts = Store.getArr("postings").sort((a, b) => (a.from || "").localeCompare(b.from || ""));
  const rem = getDutyReminder();
  const next = getNextDuty(duties);

  const present = duties.filter((d) => d.status === "Present").length;
  const absent = duties.filter((d) => d.status === "Absent").length;
  const leave = duties.filter((d) => d.status === "Leave").length;
  const marked = present + absent + leave;
  const pct = marked > 0 ? Math.round((present / marked) * 100) : 0;

  const first = new Date(dutyYear, dutyMonth - 1, 1);
  const startDow = (first.getDay() + 6) % 7;
  const daysInM = new Date(dutyYear, dutyMonth, 0).getDate();
  const today = Formats.todayIso();
  const byDate = {};
  duties.forEach((d) => { byDate[d.date] = d; });

  let cells = "";
  for (let i = 0; i < startDow; i++) cells += `<div class="cal-day empty"></div>`;
  for (let day = 1; day <= daysInM; day++) {
    const iso = `${dutyYear}-${String(dutyMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const d = byDate[iso];
    const dotCls = d ? (d.status === "Absent" ? "bad" : d.status === "Leave" ? "warn" : "") : null;
    cells += `<button class="cal-day ${iso === today ? "today" : ""} ${iso === dutyPicked ? "selected" : ""}" data-iso="${iso}">${day}${dotCls !== null ? `<span class="cal-dot ${dotCls}"></span>` : ""}</button>`;
  }

  const pickedDuty = byDate[dutyPicked];
  const curStatus = pickedDuty ? (pickedDuty.status ?? "") : "Present";
  const nextMsg = next
    ? (next.daysAway === 0
      ? `Today · ${next.duty.shift} shift${next.duty.place ? " at " + next.duty.place : ""}`
      : next.daysAway === 1
        ? `Tomorrow · ${next.duty.shift} shift${next.duty.place ? " at " + next.duty.place : ""}`
        : `In ${next.daysAway} days · ${Formats.niceDate(next.duty.date)} (${next.duty.shift})`)
    : "No upcoming duty scheduled — tap a calendar date below to add one.";

  root.innerHTML = `
    <div class="page-head anim-in">
      <h1>Diary &amp; Planner</h1>
      <p>Intern duty countdown, reminders, attendance &amp; postings</p>
    </div>
    ${diaryTabs("duty")}

    <div class="diary-hero duty anim-in stagger-1">
      <img src="assets/diary_reminder.png" alt="Duty Reminder" />
      <div class="flex-1">
        <h2>${next && next.daysAway <= 1 ? `<span class="remind-dot" aria-hidden="true"></span>` : ""}Next Duty Reminder</h2>
        <p>${esc(nextMsg)}</p>
      </div>
    </div>

    <div class="card anim-in stagger-1">
      <div class="switch-row mb-6">
        <div>
          <strong style="font-size:14.5px;display:block;">Shift reminders</strong>
          <span class="tiny muted">Alert before scheduled duties &amp; include in .ics export</span>
        </div>
        <button id="rem-toggle" class="toggle-btn ${rem.enabled ? "on" : ""}" aria-label="Toggle duty reminders"></button>
      </div>
      <div class="${rem.enabled ? "" : "hidden"}" id="rem-opts">
        <div class="grid-2 mt-6">
          <div>
            <label class="field-label">Remind me before</label>
            <select id="rem-lead" class="select">
              ${[[30, "30 min before"], [60, "1 hour before"], [120, "2 hours before"], [360, "6 hours before"], [720, "12 hours before"]].map(([m, l]) => `<option value="${m}" ${rem.leadMins === m ? "selected" : ""}>${l}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="field-label">Browser alerts</label>
            <button id="rem-perm" class="btn btn-outline btn-full" style="min-height:42px;">${typeof Notification !== "undefined" && Notification.permission === "granted" ? "Enabled ✓" : "Allow alerts"}</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card anim-in stagger-2">
      <strong style="font-size:15px;">Attendance ${marked > 0 ? `${pct}%` : "not marked yet"}</strong>
      <div class="prog-track"><div class="prog-fill good" style="width:${pct}%"></div></div>
      <div class="small muted">${present} present · ${absent} absent · ${leave} leave</div>
    </div>

    <div class="card anim-in stagger-2">
      <div class="row mb-10">
        <button id="dt-prev" class="icon-btn" aria-label="Previous month">‹</button>
        <strong class="flex-1" style="text-align:center;font-size:16px;">${Formats.monthTitle(dutyYear, dutyMonth)}</strong>
        <button id="dt-next" class="icon-btn" aria-label="Next month">›</button>
      </div>
      <div class="cal-grid">
        ${["M", "T", "W", "T", "F", "S", "S"].map((w) => `<div class="cal-dow">${w}</div>`).join("")}
        ${cells}
      </div>
    </div>

    <div class="card anim-in stagger-3">
      <strong style="font-size:15px;display:block;margin-bottom:8px;">${Formats.niceDate(dutyPicked)}</strong>
      <label class="field-label">Quick status</label>
      <div class="duty-status-pills" id="dt-pills">
        ${[["Present", "Present"], ["Absent", "Absent"], ["Leave", "Leave"], ["", "Scheduled"]].map(([v, l]) => `<button type="button" class="duty-status-pill ${curStatus === v ? "active" : ""}" data-st="${v}">${l}</button>`).join("")}
      </div>
      <div class="grid-2 mb-10">
        <div>
          <label class="field-label">Shift</label>
          <select id="dt-shift" class="select">
            ${["Day", "Night", "24 hour"].map((sh) => `<option ${pickedDuty?.shift === sh ? "selected" : ""}>${sh}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="field-label">Ward / unit</label>
          <input id="dt-place" class="input" placeholder="e.g. Casualty" value="${esc(pickedDuty?.place || "")}" />
        </div>
      </div>
      <div class="row">
        <button id="dt-save" class="btn btn-primary flex-1">Save duty</button>
        ${pickedDuty ? `<button id="dt-del" class="btn btn-outline">Remove</button>` : ""}
      </div>
    </div>

    <button id="dt-ics" class="btn btn-outline btn-full mb-14">Export roster with alarms (.ics calendar)</button>

    <div class="sec-head"><h2>Postings</h2><span>${posts.length} saved</span></div>
    ${posts.map((p) => {
      const tag = p.to < today ? " · completed" : p.from <= today ? " · active" : "";
      return `<div class="card row"><div class="flex-1"><strong>${esc(p.dept)}${tag}</strong><div class="tiny muted">${Formats.niceDate(p.from)} → ${Formats.niceDate(p.to)}</div></div><button class="btn btn-outline btn-sm" data-pdel="${esc(p.id)}">Remove</button></div>`;
    }).join("")}
    <div class="card">
      <button id="ps-toggle" style="background:none;border:0;padding:0;width:100%;text-align:left;font-size:15px;font-weight:700;color:var(--ink);cursor:pointer;">Add posting ${postFormOpen ? "−" : "+"}</button>
      <div id="ps-form" class="${postFormOpen ? "" : "hidden"} mt-10">
        <input id="ps-dept" class="input mb-10" placeholder="Department name" />
        <label class="field-label">From</label><input id="ps-from" type="date" class="input mb-10" value="${today}" />
        <label class="field-label">To</label><input id="ps-to" type="date" class="input mb-10" value="${today}" />
        <button id="ps-save" class="btn btn-primary btn-full">Save posting</button>
      </div>
    </div>
  `;

  let selectedStatus = curStatus;
  root.querySelectorAll("[data-dtab]").forEach((b) => { b.onclick = () => ctx.navigate(b.dataset.dtab, ""); });
  root.querySelector("#rem-toggle").onclick = () => {
    const rObj = getDutyReminder();
    rObj.enabled = !rObj.enabled;
    Store.set("duty_reminder", rObj);
    ctx.toast(rObj.enabled ? "Duty reminders enabled" : "Duty reminders paused");
    renderDuty(root, ctx);
  };
  root.querySelector("#rem-lead")?.addEventListener("change", (e) => {
    const rObj = getDutyReminder();
    rObj.leadMins = Number(e.target.value);
    Store.set("duty_reminder", rObj);
    ctx.toast("Reminder timing saved");
  });
  root.querySelector("#rem-perm")?.addEventListener("click", () => {
    if (typeof Notification === "undefined") { ctx.toast("Notifications not supported on this browser — use .ics export"); return; }
    Notification.requestPermission().then((res) => {
      ctx.toast(res === "granted" ? "Browser alerts enabled!" : "Permission declined — use .ics calendar export");
      renderDuty(root, ctx);
    });
  });
  root.querySelectorAll("[data-st]").forEach((b) => {
    b.onclick = () => {
      selectedStatus = b.dataset.st;
      root.querySelectorAll("[data-st]").forEach((x) => x.classList.toggle("active", x === b));
    };
  });
  root.querySelector("#dt-prev").onclick = () => { dutyMonth--; if (dutyMonth < 1) { dutyMonth = 12; dutyYear--; } renderDuty(root, ctx); };
  root.querySelector("#dt-next").onclick = () => { dutyMonth++; if (dutyMonth > 12) { dutyMonth = 1; dutyYear++; } renderDuty(root, ctx); };
  root.querySelectorAll("[data-iso]").forEach((b) => { b.onclick = () => { dutyPicked = b.dataset.iso; renderDuty(root, ctx); }; });
  root.querySelector("#dt-save").onclick = () => {
    const arr = Store.getArr("duties").filter((d) => d.date !== dutyPicked);
    arr.push({
      id: pickedDuty?.id || Formats.uid(),
      date: dutyPicked,
      shift: root.querySelector("#dt-shift").value,
      place: root.querySelector("#dt-place").value.trim(),
      status: selectedStatus
    });
    Store.set("duties", arr);
    ctx.toast("Duty saved");
    renderDuty(root, ctx);
  };
  root.querySelector("#dt-del")?.addEventListener("click", () => {
    Store.set("duties", Store.getArr("duties").filter((d) => d.date !== dutyPicked));
    renderDuty(root, ctx);
  });
  root.querySelector("#dt-ics").onclick = () => {
    Formats.downloadFile("internify-roster.ics", "text/calendar;charset=utf-8", Formats.icsForDuties(Store.getArr("duties"), getDutyReminder().leadMins));
    ctx.toast("Calendar .ics exported with reminders");
  };
  root.querySelector("#ps-toggle").onclick = () => {
    postFormOpen = !postFormOpen;
    root.querySelector("#ps-form").classList.toggle("hidden", !postFormOpen);
    root.querySelector("#ps-toggle").textContent = `Add posting ${postFormOpen ? "−" : "+"}`;
  };
  root.querySelector("#ps-save").onclick = () => {
    const dept = root.querySelector("#ps-dept").value.trim();
    const from = root.querySelector("#ps-from").value;
    const to = root.querySelector("#ps-to").value;
    if (!dept) { ctx.toast("Enter department name"); return; }
    if (to < from) { ctx.toast("End date is before start date"); return; }
    const arr = Store.getArr("postings");
    arr.push({ id: Formats.uid(), dept, from, to });
    Store.set("postings", arr);
    postFormOpen = false;
    renderDuty(root, ctx);
  };
  root.querySelectorAll("[data-pdel]").forEach((b) => {
    b.onclick = () => {
      Store.set("postings", Store.getArr("postings").filter((p) => p.id !== b.dataset.pdel));
      renderDuty(root, ctx);
    };
  });
}

export function renderLogbook(root, ctx) {
  const log = Store.getArr("log");
  const types = ["Case", "Procedure", "Learning point"];
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  const weekIso = `${weekAgo.getFullYear()}-${String(weekAgo.getMonth() + 1).padStart(2, "0")}-${String(weekAgo.getDate()).padStart(2, "0")}`;
  const thisWeek = log.filter((e) => (e.date || "") >= weekIso).length;

  root.innerHTML = `
    <div class="page-head anim-in">
      <h1>Diary &amp; Planner</h1>
      <p>Record cases, procedures &amp; pearls — no patient names or hospital IDs</p>
    </div>
    ${diaryTabs("logbook")}

    <div class="diary-hero logbook anim-in stagger-1">
      <img src="assets/tool_logbook.png" alt="Logbook" />
      <div class="flex-1">
        <h2>Clinical Logbook</h2>
        <p>${log.length} total entries · ${thisWeek} logged in the last 7 days</p>
      </div>
    </div>

    <div class="grid-3 mb-10 anim-in stagger-1">
      ${types.map((t) => `<div class="card" style="text-align:center;margin:0;padding:12px 6px;"><div style="font-size:24px;font-weight:800;color:var(--tint);">${log.filter((e) => e.type === t).length}</div><div class="tiny muted">${t === "Learning point" ? "Pearls" : t + "s"}</div></div>`).join("")}
    </div>

    <div class="sec-head anim-in stagger-2"><h2>Quick-log templates</h2></div>
    <div class="row-wrap mb-10 anim-in stagger-2">
      ${QUICK_LOGS.map((q, i) => `<button class="chip" data-qlog="${i}">${esc(q.title)}</button>`).join("")}
    </div>

    <div class="card anim-in stagger-2">
      <button id="lg-toggle" style="background:none;border:0;padding:0;width:100%;text-align:left;font-size:15px;font-weight:800;color:var(--ink);cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
        <span>Add an entry</span>
        <span style="font-size:20px;color:var(--tint);">${logFormOpen ? "−" : "+"}</span>
      </button>
      <div id="lg-form" class="${logFormOpen ? "" : "hidden"} mt-10">
        <div class="grid-2 mb-10">
          <div>
            <label class="field-label">Type</label>
            <select id="lg-type" class="select">${types.map((t) => `<option>${t}</option>`).join("")}</select>
          </div>
          <div>
            <label class="field-label">Date</label>
            <input id="lg-date" type="date" class="input" value="${Formats.todayIso()}" />
          </div>
        </div>
        <label class="field-label">Department</label>
        <input id="lg-dept" class="input mb-10" placeholder="e.g. Medicine, Surgery, Casualty" />
        <label class="field-label">Case or procedure</label>
        <input id="lg-title" class="input mb-10" placeholder="e.g. Acute appendicitis / IV cannulation" />
        <label class="field-label">Role</label>
        <div class="grid-3 mb-10" id="lg-role-pills">
          ${["Observed", "Assisted", "Performed"].map((r, i) => `<button type="button" class="btn ${i === 2 ? "btn-primary" : "btn-outline"} btn-sm" data-lrole="${r}">${r}</button>`).join("")}
        </div>
        <label class="field-label">Supervised by (optional)</label>
        <input id="lg-by" class="input mb-10" placeholder="e.g. Unit 2 SR" />
        <label class="field-label">Learning points / notes</label>
        <textarea id="lg-notes" class="textarea mb-10" placeholder="Key takeaway or pearl"></textarea>
        <button id="lg-save" class="btn btn-primary btn-full">Save entry</button>
      </div>
    </div>

    <div class="row mb-10">
      <input id="lg-search" class="input flex-1" placeholder="Search logbook" value="${esc(logSearch)}" />
      <button id="lg-csv" class="btn btn-outline btn-sm">CSV</button>
    </div>
    <div class="chip-strip">
      ${["All", ...types].map((f) => `<button class="chip ${logFilter === f ? "active" : ""}" data-lf="${f}">${f}</button>`).join("")}
    </div>
    <div id="lg-list"></div>
  `;

  let pickedRole = "Performed";
  const setRoleUi = (val) => {
    pickedRole = val;
    root.querySelectorAll("[data-lrole]").forEach((b) => {
      const on = b.dataset.lrole === val;
      b.classList.toggle("btn-primary", on);
      b.classList.toggle("btn-outline", !on);
    });
  };

  root.querySelectorAll("[data-dtab]").forEach((b) => { b.onclick = () => ctx.navigate(b.dataset.dtab, ""); });
  root.querySelectorAll("[data-lrole]").forEach((b) => { b.onclick = () => setRoleUi(b.dataset.lrole); });
  root.querySelectorAll("[data-qlog]").forEach((b) => {
    b.onclick = () => {
      const tpl = QUICK_LOGS[Number(b.dataset.qlog)];
      logFormOpen = true;
      root.querySelector("#lg-form").classList.remove("hidden");
      root.querySelector("#lg-toggle span:last-child").textContent = "−";
      root.querySelector("#lg-type").value = tpl.type;
      root.querySelector("#lg-dept").value = tpl.dept;
      root.querySelector("#lg-title").value = tpl.title;
      setRoleUi(tpl.role);
      root.querySelector("#lg-title").focus();
    };
  });
  root.querySelector("#lg-toggle").onclick = () => {
    logFormOpen = !logFormOpen;
    root.querySelector("#lg-form").classList.toggle("hidden", !logFormOpen);
    root.querySelector("#lg-toggle span:last-child").textContent = logFormOpen ? "−" : "+";
  };
  root.querySelector("#lg-save").onclick = () => {
    const title = root.querySelector("#lg-title").value.trim();
    if (!title) { ctx.toast("Write the case or procedure name"); return; }
    const arr = Store.getArr("log");
    arr.unshift({
      id: Formats.uid(),
      type: root.querySelector("#lg-type").value,
      date: root.querySelector("#lg-date").value || Formats.todayIso(),
      dept: root.querySelector("#lg-dept").value.trim(),
      title,
      role: pickedRole,
      by: root.querySelector("#lg-by").value.trim(),
      notes: root.querySelector("#lg-notes").value.trim()
    });
    Store.set("log", arr);
    logFormOpen = false;
    ctx.toast("Saved to logbook");
    renderLogbook(root, ctx);
  };
  root.querySelector("#lg-csv").onclick = () => {
    Formats.downloadFile("internify-logbook.csv", "text/csv;charset=utf-8", Formats.csvForLog(Store.getArr("log")));
    ctx.toast("Logbook CSV downloaded");
  };
  root.querySelectorAll("[data-lf]").forEach((c) => { c.onclick = () => { logFilter = c.dataset.lf; renderLogbook(root, ctx); }; });

  const draw = () => {
    const q = logSearch.trim().toLowerCase();
    const list = Store.getArr("log").filter((e) =>
      (logFilter === "All" || e.type === logFilter) &&
      (!q || ["title", "type", "dept", "role", "notes", "by"].some((k) => (e[k] || "").toLowerCase().includes(q)))
    );
    const box = root.querySelector("#lg-list");
    if (!list.length) {
      box.innerHTML = `<div class="card plain" style="text-align:center;padding:22px;"><p class="muted" style="margin:0;">${log.length ? "No entry matches." : 'No entries yet. Tap a quick-log chip above or "Add an entry".'}</p></div>`;
      return;
    }
    box.innerHTML = list.map((e, i) => `
      <div class="card anim-in stagger-${Math.min(5, (i % 5) + 1)}">
        <div class="row" style="justify-content:space-between;">
          <span class="badge">${esc(e.type)}${e.dept ? ` · ${esc(e.dept)}` : ""}</span>
          <span class="tiny muted">${esc(Formats.niceDate(e.date))}</span>
        </div>
        <div style="font-size:15px;font-weight:700;margin:6px 0 2px;">${esc(e.title)}</div>
        ${(e.role || e.by) ? `<div class="tiny muted">${esc([e.role, e.by].filter(Boolean).join(" · "))}</div>` : ""}
        ${e.notes ? `<div class="small mt-6">${esc(e.notes)}</div>` : ""}
        <button class="btn btn-outline btn-sm mt-6" data-del="${esc(e.id)}">Delete</button>
      </div>`).join("");
    box.querySelectorAll("[data-del]").forEach((b) => {
      b.onclick = () => ctx.confirmModal("Delete entry?", "Remove this logbook entry?", "Delete", () => {
        Store.set("log", Store.getArr("log").filter((x) => x.id !== b.dataset.del));
        renderLogbook(root, ctx);
      });
    });
  };
  draw();
  root.querySelector("#lg-search").oninput = (e) => { logSearch = e.target.value; draw(); };
}
