// Clinical Exams (+ live stopwatch), 15 Bedside Calculators, Diary Logbook (CSV), Duty Calendar (ICS)
import { Store, Formats } from "./store.js";
import { EXAMS, CALCS } from "./data.js";

const esc = Formats.esc;

// ---------- Clinical Exams ----------
const examTicks = new Map();
const examElapsed = new Map();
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

export function renderExams(root, subId, ctx) {
  if (subId) return renderExamDetail(root, subId, ctx);
  const mine = ctx.plan().exams;
  const first = EXAMS.filter((e) => mine.includes(e.id));
  const rest = EXAMS.filter((e) => !mine.includes(e.id));
  const totalOf = (e) => e.groups.reduce((a, g) => a + g[1].length, 0);

  root.innerHTML = `
    <div class="page-head">
      <h1>Clinical examination</h1>
      <p>Step-by-step checklists with viva stopwatch</p>
    </div>
    ${rest.length ? `<div class="sec-head"><h2>For your year</h2></div>` : ""}
    ${first.map((e) => `<button class="list-item" data-eid="${e.id}"><span class="li-main"><strong>${esc(e.name)}</strong><span class="li-meta">${totalOf(e)} steps</span></span></button>`).join("")}
    ${rest.length ? `<div class="sec-head"><h2>Everything else</h2></div>` + rest.map((e) => `<button class="list-item" data-eid="${e.id}"><span class="li-main"><strong>${esc(e.name)}</strong><span class="li-meta">${totalOf(e)} steps</span></span></button>`).join("") : ""}
  `;
  root.querySelectorAll("[data-eid]").forEach((b) => { b.onclick = () => ctx.navigate("exam", b.dataset.eid); });
}

function renderExamDetail(root, id, ctx) {
  const x = EXAMS.find((e) => e.id === id);
  if (!x) { ctx.navigate("exam", ""); return; }
  if (!examTicks.has(id)) examTicks.set(id, new Set());
  const done = examTicks.get(id);
  const total = x.groups.reduce((a, g) => a + g[1].length, 0);
  const fmtMs = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };
  const curMs = (examElapsed.get(id) || 0) + (examRunningId === id ? Date.now() - examStartedAt : 0);

  root.innerHTML = `
    <div class="page-head"><h1>${esc(x.name)} examination</h1></div>
    <div class="card">
      <div class="row mb-6">
        <div id="ex-clock" style="font-size:28px;font-weight:800;flex:1;">${fmtMs(curMs)}</div>
        <button id="ex-toggle" class="btn btn-primary btn-sm">${examRunningId === id ? "Pause" : curMs > 0 ? "Resume" : "Start"}</button>
        <button id="ex-reset" class="btn btn-outline btn-sm">Reset</button>
      </div>
      <div class="prog-track"><div id="ex-fill" class="prog-fill" style="width:${Math.round((done.size / total) * 100)}%"></div></div>
      <div id="ex-meter" class="tiny muted">${done.size} of ${total} steps</div>
    </div>
    ${x.groups.map(([gName, steps], gi) => `
      <div class="card">
        <strong style="font-size:15px;display:block;margin-bottom:6px;">${esc(gName)}</strong>
        ${steps.map((st, si) => {
          const k = `${gi}.${si}`;
          return `<label class="check-item"><input type="checkbox" data-k="${k}" ${done.has(k) ? "checked" : ""} /><span>${esc(st)}</span></label>`;
        }).join("")}
      </div>`).join("")}
    <div class="card">
      <strong style="font-size:15px;display:block;margin-bottom:4px;">Normal presentation template</strong>
      <div class="small muted mb-10">${esc(x.present)}</div>
      <button id="ex-cp" class="btn btn-outline btn-full">Copy presentation</button>
    </div>
  `;

  if (examRunningId === id && !examTimer) {
    examTimer = setInterval(() => {
      const el = root.querySelector("#ex-clock");
      if (el) el.textContent = fmtMs((examElapsed.get(id) || 0) + (Date.now() - examStartedAt));
    }, 500);
  }
  root.querySelector("#ex-toggle").onclick = () => {
    if (examRunningId === id) { stopExamTimer(); }
    else { stopExamTimer(); examRunningId = id; examStartedAt = Date.now(); }
    renderExamDetail(root, id, ctx);
  };
  root.querySelector("#ex-reset").onclick = () => {
    stopExamTimer(); examElapsed.delete(id); examTicks.delete(id); renderExamDetail(root, id, ctx);
  };
  root.querySelectorAll("[data-k]").forEach((cb) => {
    cb.onchange = () => {
      if (cb.checked) done.add(cb.dataset.k); else done.delete(cb.dataset.k);
      root.querySelector("#ex-fill").style.width = `${Math.round((done.size / total) * 100)}%`;
      root.querySelector("#ex-meter").textContent = `${done.size} of ${total} steps`;
      if (done.size === total && !(ctx.dayLog().done || []).includes("drill")) ctx.recordActivity("drill", 10);
    };
  });
  root.querySelector("#ex-cp").onclick = () => ctx.copyText(x.present);
}

// ---------- Bedside Calculators ----------
let calcSearch = "";
export function renderCalcs(root, subId, ctx) {
  if (subId) return renderCalcDetail(root, subId, ctx);
  root.innerHTML = `
    <div class="page-head"><h1>Calculators</h1><p>15 bedside formulas</p></div>
    <input id="c-search" class="input mb-10" placeholder="Find a calculator" value="${esc(calcSearch)}" />
    <div id="c-list"></div>
  `;
  const mine = ctx.plan().calcs;
  const draw = () => {
    const q = calcSearch.trim().toLowerCase();
    const found = CALCS.filter((c) => c.name.toLowerCase().includes(q));
    const first = mine.map((id) => found.find((c) => c.id === id)).filter(Boolean);
    const rest = found.filter((c) => !mine.includes(c.id));
    const box = root.querySelector("#c-list");
    if (!found.length) { box.innerHTML = `<p class="muted">No calculator matches.</p>`; return; }
    let html = "";
    if (first.length && rest.length) html += `<div class="sec-head"><h2>For your year</h2></div>`;
    html += first.map((c) => `<button class="list-item" data-cid="${c.id}"><strong>${esc(c.name)}</strong></button>`).join("");
    if (rest.length) {
      html += `<div class="sec-head"><h2>Everything else</h2></div>`;
      html += rest.map((c) => `<button class="list-item" data-cid="${c.id}"><strong>${esc(c.name)}</strong></button>`).join("");
    }
    box.innerHTML = html;
    box.querySelectorAll("[data-cid]").forEach((b) => { b.onclick = () => ctx.navigate("calc", b.dataset.cid); });
  };
  draw();
  root.querySelector("#c-search").oninput = (e) => { calcSearch = e.target.value; draw(); };
}

function renderCalcDetail(root, id, ctx) {
  const calc = CALCS.find((c) => c.id === id);
  if (!calc) { ctx.navigate("calc", ""); return; }
  const vals = {};
  calc.fields.forEach((f) => {
    vals[f.id] = f.type === "choice" ? f.options[0][0] : f.type === "check" ? "0" : "";
  });

  root.innerHTML = `
    <div class="page-head"><h1>${esc(calc.name)}</h1><p>${esc(calc.note)}</p></div>
    <div class="card">
      ${calc.fields.map((f) => {
        if (f.type === "number") return `<label class="field-label">${esc(f.label)}</label><input type="number" step="any" class="input mb-10" data-cf="${f.id}" />`;
        if (f.type === "date") return `<label class="field-label">${esc(f.label)}</label><input type="date" class="input mb-10" data-cf="${f.id}" />`;
        if (f.type === "choice") return `<label class="field-label">${esc(f.label)}</label><select class="select mb-10" data-cf="${f.id}">${f.options.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select>`;
        return `<label class="check-item"><input type="checkbox" data-cf="${f.id}" /><span>${esc(f.label)}</span></label>`;
      }).join("")}
    </div>
    <div id="c-res" class="card plain"><div class="small muted">Fill all values to see the result.</div></div>
    <p class="tiny muted">Always verify calculated values with your senior before acting on a real patient.</p>
  `;

  const res = root.querySelector("#c-res");
  const compute = () => {
    for (const f of calc.fields) {
      if (f.type === "number" && (!vals[f.id] || !Number.isFinite(Number(vals[f.id])) || Number(vals[f.id]) <= 0)) {
        res.className = "card plain"; res.innerHTML = `<div class="small muted">Fill all values to see the result.</div>`; return;
      }
      if (f.type === "date" && !vals[f.id]) {
        res.className = "card plain"; res.innerHTML = `<div class="small muted">Pick a date to see the result.</div>`; return;
      }
    }
    const out = calc.run(vals);
    res.className = "card accent";
    res.innerHTML = out.map((line, i) => `<div style="font-size:${i === 0 ? "21px" : "15px"};font-weight:${i === 0 ? 800 : 500};">${esc(line)}</div>`).join("");
  };
  root.querySelectorAll("[data-cf]").forEach((el) => {
    const k = el.dataset.cf;
    if (el.type === "checkbox") el.onchange = () => { vals[k] = el.checked ? "1" : "0"; compute(); };
    else el.oninput = el.onchange = () => { vals[k] = el.value; compute(); };
  });
  compute();
}

// ---------- Diary: Logbook & Duty ----------
let logFilter = "All", logSearch = "", logFormOpen = false;
let dutyYear = new Date().getFullYear(), dutyMonth = new Date().getMonth() + 1, dutyPicked = Formats.todayIso(), postFormOpen = false;

const diaryTabs = (active) => `
  <div class="grid-2 mb-10">
    <button class="btn btn-sm ${active === "logbook" ? "btn-dark" : "btn-outline"}" data-dtab="logbook">Logbook</button>
    <button class="btn btn-sm ${active === "duty" ? "btn-dark" : "btn-outline"}" data-dtab="duty">Duty &amp; roster</button>
  </div>`;

export function renderLogbook(root, ctx) {
  const log = Store.getArr("log");
  const types = ["Case", "Procedure", "Learning point"];
  root.innerHTML = `
    <div class="page-head"><h1>Diary</h1><p>No patient names or hospital numbers.</p></div>
    ${diaryTabs("logbook")}
    <div class="grid-3 mb-10">
      ${types.map((t) => `<div class="card" style="text-align:center;margin:0;"><div style="font-size:26px;font-weight:800;color:var(--tint);">${log.filter((e) => e.type === t).length}</div><div class="tiny muted">${t === "Learning point" ? "Learnt" : t + "s"}</div></div>`).join("")}
    </div>
    <div class="card">
      <button id="lg-toggle" style="background:none;border:0;padding:0;width:100%;text-align:left;font-size:15px;font-weight:700;color:var(--ink);cursor:pointer;">Add an entry ${logFormOpen ? "−" : "+"}</button>
      <div id="lg-form" class="${logFormOpen ? "" : "hidden"} mt-10">
        <label class="field-label">Type</label>
        <select id="lg-type" class="select mb-10">${types.map((t) => `<option>${t}</option>`).join("")}</select>
        <label class="field-label">Date</label>
        <input id="lg-date" type="date" class="input mb-10" value="${Formats.todayIso()}" />
        <label class="field-label">Department</label>
        <input id="lg-dept" class="input mb-10" placeholder="e.g. Medicine" />
        <label class="field-label">Case or procedure</label>
        <input id="lg-title" class="input mb-10" placeholder="e.g. Acute appendicitis / IV cannulation" />
        <label class="field-label">Role</label>
        <input id="lg-role" class="input mb-10" placeholder="e.g. Assisted / Observed / Performed" />
        <label class="field-label">Supervised by (optional)</label>
        <input id="lg-by" class="input mb-10" placeholder="e.g. Unit 2 SR" />
        <label class="field-label">Learning points / notes</label>
        <textarea id="lg-notes" class="textarea mb-10" placeholder="Key takeaway"></textarea>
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

  root.querySelectorAll("[data-dtab]").forEach((b) => { b.onclick = () => ctx.navigate(b.dataset.dtab, ""); });
  root.querySelector("#lg-toggle").onclick = () => {
    logFormOpen = !logFormOpen;
    root.querySelector("#lg-form").classList.toggle("hidden", !logFormOpen);
    root.querySelector("#lg-toggle").textContent = `Add an entry ${logFormOpen ? "−" : "+"}`;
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
      role: root.querySelector("#lg-role").value.trim(),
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
      box.innerHTML = `<p class="muted" style="text-align:center;padding:18px 0;">${log.length ? "No entry matches." : 'No entries yet. Tap "Add an entry" to log your first case.'}</p>`;
      return;
    }
    box.innerHTML = list.map((e) => `
      <div class="card">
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

export function renderDuty(root, ctx) {
  const duties = Store.getArr("duties").sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const posts = Store.getArr("postings").sort((a, b) => (a.from || "").localeCompare(b.from || ""));
  const present = duties.filter((d) => d.status === "Present").length;
  const absent = duties.filter((d) => d.status === "Absent").length;
  const leave = duties.filter((d) => d.status === "Leave").length;
  const marked = present + absent + leave;
  const pct = marked > 0 ? Math.round((present / marked) * 100) : 0;

  const first = new Date(dutyYear, dutyMonth - 1, 1);
  const startDow = (first.getDay() + 6) % 7; // Mon=0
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
  root.innerHTML = `
    <div class="page-head"><h1>Diary</h1></div>
    ${diaryTabs("duty")}
    <div class="card">
      <strong style="font-size:15px;">Attendance ${marked > 0 ? `${pct}%` : "not marked yet"}</strong>
      <div class="prog-track"><div class="prog-fill good" style="width:${pct}%"></div></div>
      <div class="small muted">${present} present · ${absent} absent · ${leave} leave</div>
    </div>
    <div class="card">
      <div class="row mb-10">
        <button id="dt-prev" class="icon-btn">‹</button>
        <strong class="flex-1" style="text-align:center;font-size:16px;">${Formats.monthTitle(dutyYear, dutyMonth)}</strong>
        <button id="dt-next" class="icon-btn">›</button>
      </div>
      <div class="cal-grid">
        ${["M", "T", "W", "T", "F", "S", "S"].map((w) => `<div class="cal-dow">${w}</div>`).join("")}
        ${cells}
      </div>
    </div>
    <div class="card">
      <strong style="font-size:15px;display:block;margin-bottom:8px;">${Formats.niceDate(dutyPicked)}</strong>
      <label class="field-label">Shift</label>
      <select id="dt-shift" class="select mb-10">
        ${["Day", "Night", "24 hour"].map((sh) => `<option ${pickedDuty?.shift === sh ? "selected" : ""}>${sh}</option>`).join("")}
      </select>
      <label class="field-label">Ward / unit</label>
      <input id="dt-place" class="input mb-10" placeholder="e.g. Casualty, Medicine Ward" value="${esc(pickedDuty?.place || "")}" />
      <label class="field-label">Attendance</label>
      <select id="dt-status" class="select mb-10">
        ${["Present", "Absent", "Leave", ""].map((st) => `<option value="${st}" ${(pickedDuty?.status || "Present") === st ? "selected" : ""}>${st || "Scheduled"}</option>`).join("")}
      </select>
      <div class="row">
        <button id="dt-save" class="btn btn-primary flex-1">Save duty</button>
        ${pickedDuty ? `<button id="dt-del" class="btn btn-outline">Remove</button>` : ""}
      </div>
    </div>
    <button id="dt-ics" class="btn btn-outline btn-full mb-14">Export roster (.ics calendar)</button>
    <div class="sec-head"><h2>Postings</h2><span>${posts.length} saved</span></div>
    ${posts.map((p) => {
      const tag = p.to < today ? " · completed" : p.from <= today ? " · now" : "";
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

  root.querySelectorAll("[data-dtab]").forEach((b) => { b.onclick = () => ctx.navigate(b.dataset.dtab, ""); });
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
      status: root.querySelector("#dt-status").value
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
    Formats.downloadFile("internify-roster.ics", "text/calendar;charset=utf-8", Formats.icsForDuties(Store.getArr("duties")));
    ctx.toast("Calendar .ics exported");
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
