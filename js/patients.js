// 100 Virtual Patients / 100 unique diagnoses — Reworked UI with Dept Avatars, Stepper, Clinical Chart & Mix-and-Match
import { Store, Formats } from "./store.js";
import { AppData } from "./data.js";

const esc = Formats.esc;
const prettyTag = (t) => t.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

const DEPT_STYLE = {
  "Medicine":        { code: "MD", color: "#2563EB" },
  "Respiratory":     { code: "RS", color: "#0284C7" },
  "Infectious":      { code: "ID", color: "#0D9488" },
  "GI":              { code: "GI", color: "#EA580C" },
  "Surgery":         { code: "SG", color: "#DC2626" },
  "Neurology":       { code: "NR", color: "#7C3AED" },
  "Endocrine/Renal": { code: "ER", color: "#4F46E5" },
  "Paediatrics":     { code: "PD", color: "#D97706" },
  "OBG":             { code: "OB", color: "#DB2777" },
  "ENT/Eye":         { code: "EE", color: "#0891B2" },
  "Skin":            { code: "SK", color: "#BE185D" },
  "Psych/Tox":       { code: "PT", color: "#6D28D9" }
};

function deptMeta(dept) {
  if (DEPT_STYLE[dept]) return DEPT_STYLE[dept];
  const letters = (dept || "MD").replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "MD";
  return { code: letters, color: "#2459E0" };
}

function scoreTone(pct) {
  if (pct >= 80) return "good";
  if (pct >= 50) return "warn";
  return "bad";
}

const state = {
  dept: "All",
  setting: "All",
  tag: "All",
  search: "",
  sessions: new Map()
};

export function renderPatients(root, subId, ctx) {
  if (!subId) renderList(root, ctx);
  else renderDetail(root, subId, ctx);
}

function showMixMatch(ctx, rerender) {
  let selDept = state.dept;
  let selSetting = state.setting;
  let selTag = state.tag;

  const deptOpts = ["All", ...AppData.depts];
  const setOpts = ["All", ...AppData.settings];
  const tagOpts = ["All", ...AppData.allTags];

  const html = `
    <h3>Mix &amp; match patient</h3>
    <p class="small muted mb-10">Pick any combination to filter or launch a random matching Indian OPD/ward case.</p>
    <label class="field-label">Department</label>
    <select id="mm-dept" class="select mb-10">
      ${deptOpts.map((d) => `<option value="${esc(d)}" ${d === selDept ? "selected" : ""}>${d === "All" ? `All departments (${AppData.patients.length})` : `${esc(d)} (${AppData.patients.filter((c) => c.dept === d).length})`}</option>`).join("")}
    </select>
    <label class="field-label">Setting</label>
    <select id="mm-set" class="select mb-10">
      ${setOpts.map((s) => `<option value="${esc(s)}" ${s === selSetting ? "selected" : ""}>${s === "All" ? "All settings (OPD / Ward / Casualty)" : `${esc(s)} (${AppData.patients.filter((c) => c.setting === s).length})`}</option>`).join("")}
    </select>
    <label class="field-label">Presenting symptom</label>
    <select id="mm-tag" class="select mb-10">
      ${tagOpts.map((t) => `<option value="${esc(t)}" ${t === selTag ? "selected" : ""}>${t === "All" ? "Any symptom" : `${esc(prettyTag(t))} (${AppData.patients.filter((c) => (c.tags || []).includes(t)).length})`}</option>`).join("")}
    </select>
    <p id="mm-count" class="small" style="text-align:center;color:var(--tint);font-weight:700;margin:8px 0 12px;"></p>
    <div class="row mb-6">
      <button id="mm-start" class="btn btn-primary flex-1">Start random match</button>
    </div>
    <div class="row">
      <button id="mm-show" class="btn btn-outline flex-1">Show matches</button>
      <button id="mm-cancel" class="btn btn-outline">Cancel</button>
    </div>
  `;
  const panel = ctx.openModal(html);
  const refresh = () => {
    const m = AppData.filterCases(selDept, selSetting, selTag);
    panel.querySelector("#mm-count").textContent = `${m.length} matching ${m.length === 1 ? "patient" : "patients"}`;
  };
  panel.querySelector("#mm-dept").onchange = (e) => { selDept = e.target.value; refresh(); };
  panel.querySelector("#mm-set").onchange = (e) => { selSetting = e.target.value; refresh(); };
  panel.querySelector("#mm-tag").onchange = (e) => { selTag = e.target.value; refresh(); };
  refresh();

  panel.querySelector("#mm-start").onclick = () => {
    state.dept = selDept; state.setting = selSetting; state.tag = selTag;
    const practiced = new Set(Object.keys(Store.getObj("scores")));
    const pick = AppData.pickRandomCase(AppData.filterCases(selDept, selSetting, selTag), practiced);
    ctx.closeModal();
    if (pick) ctx.navigate("patients", pick.id);
    else ctx.toast("No patient matches that combination");
  };
  panel.querySelector("#mm-show").onclick = () => {
    state.dept = selDept; state.setting = selSetting; state.tag = selTag;
    ctx.closeModal();
    rerender();
  };
  panel.querySelector("#mm-cancel").onclick = () => ctx.closeModal();
}

function renderList(root, ctx) {
  const scores = Store.getObj("scores");
  const validScores = AppData.patients.filter((c) => c.id in scores).map((c) => Number(scores[c.id] || 0));
  const practiced = new Set(AppData.patients.filter((c) => c.id in scores).map((c) => c.id));
  const totalDx = new Set(AppData.patients.map((c) => c.dxId)).size;
  const avgScore = validScores.length ? `${Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)}%` : "—";

  root.innerHTML = `
    <div class="pt-hero anim-in">
      <div class="pt-hero-top">
        <img class="pt-hero-icon" src="assets/tool_patients.png" alt="Virtual Patients" />
        <div class="flex-1">
          <h1>Simulated Patients</h1>
          <p>Indian OPD, Ward &amp; Casualty cases · one-tap history taking</p>
        </div>
      </div>
      <div class="pt-stats-strip">
        <div class="pt-stat-box"><strong>${AppData.patients.length}</strong><span>Total cases</span></div>
        <div class="pt-stat-box"><strong>${totalDx}</strong><span>Unique dx</span></div>
        <div class="pt-stat-box"><strong>${practiced.size}/${AppData.patients.length}</strong><span>Solved (${avgScore})</span></div>
      </div>
    </div>

    <div class="grid-2 mb-10 anim-in stagger-1">
      <button id="pt-rand" class="btn btn-primary">Random patient</button>
      <button id="pt-mix" class="btn btn-outline">Mix &amp; match</button>
    </div>

    <input id="pt-search" class="input mb-10 anim-in stagger-1" placeholder="Search symptom, age, OPD, ward or dept…" value="${esc(state.search)}" />

    <div class="row-wrap mb-6 anim-in stagger-2" id="pt-depts">
      ${["All", ...AppData.depts].map((d) => {
        const dm = d === "All" ? { color: "#2459E0" } : deptMeta(d);
        const on = state.dept === d;
        return `<button class="chip ${on ? "active" : ""}" style="${on ? `background:${dm.color};border-color:${dm.color};color:#fff;` : ""}" data-d="${esc(d)}">${esc(d)}</button>`;
      }).join("")}
    </div>

    <div class="row-wrap mb-10 anim-in stagger-2" id="pt-sets">
      ${["All", ...AppData.settings].map((s) => `<button class="chip ${state.setting === s ? "active" : ""}" data-s="${esc(s)}">${s === "All" ? "All settings" : esc(s)}</button>`).join("")}
      ${state.tag !== "All" ? `<button id="pt-tag-clr" class="chip active">${esc(prettyTag(state.tag))} ×</button>` : ""}
    </div>

    <div class="row mb-6">
      <span id="pt-count" class="small muted flex-1"></span>
      <button id="pt-clear" class="btn btn-outline btn-sm hidden">Clear filters</button>
    </div>

    <div id="pt-list"></div>
    <p class="tiny muted mt-6" style="text-align:center;">Diagnosis stays hidden until you complete history taking.</p>
  `;

  const draw = () => {
    const found = AppData.filterCases(state.dept, state.setting, state.tag, state.search);
    const filtered = state.dept !== "All" || state.setting !== "All" || state.tag !== "All" || state.search.trim().length > 0;
    root.querySelector("#pt-count").textContent = `Showing ${found.length} of ${AppData.patients.length} cases` + (state.tag !== "All" ? ` · ${prettyTag(state.tag)}` : "");
    root.querySelector("#pt-clear").classList.toggle("hidden", !filtered);
    const box = root.querySelector("#pt-list");
    if (!found.length) {
      box.innerHTML = `<div class="card plain" style="text-align:center;padding:24px 12px;"><p class="muted" style="margin:0;">No patient matches these filters. Try clearing filters or using Mix &amp; match.</p></div>`;
      return;
    }
    box.innerHTML = `<div class="pt-grid">${found.map((c, idx) => {
      const dm = deptMeta(c.dept);
      const hasScore = c.id in scores;
      const sc = hasScore ? Number(scores[c.id]) : null;
      return `
        <button class="pt-case-card anim-in stagger-${Math.min(5, (idx % 5) + 1)}" style="--pt-c:${dm.color};" data-id="${esc(c.id)}">
          <div class="pt-case-top">
            <div class="pt-avatar" style="background:${dm.color};">${esc(dm.code)}</div>
            <div class="flex-1" style="min-width:0;">
              <div class="pt-case-title">${esc(c.title)}</div>
              <div class="pt-case-who">${esc(c.who)}</div>
            </div>
          </div>
          <div class="pt-case-foot">
            <div class="row" style="gap:5px;flex-wrap:wrap;">
              <span class="pt-set-pill ${esc(c.setting)}">${esc(c.setting)}</span>
              <span class="tiny muted" style="font-weight:600;">${esc(c.dept)}</span>
            </div>
            ${hasScore
              ? `<span class="pt-score-pill ${scoreTone(sc)}">${sc}% ✓</span>`
              : `<span class="pt-score-pill">New</span>`}
          </div>
        </button>`;
    }).join("")}</div>`;
    box.querySelectorAll("[data-id]").forEach((b) => {
      b.onclick = () => ctx.navigate("patients", b.dataset.id);
    });
  };

  draw();
  root.querySelector("#pt-search").oninput = (e) => { state.search = e.target.value; draw(); };
  root.querySelector("#pt-clear").onclick = () => {
    state.dept = "All"; state.setting = "All"; state.tag = "All"; state.search = "";
    renderList(root, ctx);
  };
  root.querySelector("#pt-rand").onclick = () => {
    const pool = AppData.filterCases(state.dept, state.setting, state.tag, state.search);
    const pick = AppData.pickRandomCase(pool.length ? pool : AppData.patients, practiced);
    if (pick) ctx.navigate("patients", pick.id);
  };
  root.querySelector("#pt-mix").onclick = () => showMixMatch(ctx, () => renderList(root, ctx));
  root.querySelectorAll("#pt-depts .chip").forEach((el) => {
    el.onclick = () => { state.dept = el.dataset.d; renderList(root, ctx); };
  });
  root.querySelectorAll("#pt-sets [data-s]").forEach((el) => {
    el.onclick = () => { state.setting = el.dataset.s; renderList(root, ctx); };
  });
  root.querySelector("#pt-tag-clr")?.addEventListener("click", () => { state.tag = "All"; renderList(root, ctx); });
}

function renderDetail(root, id, ctx) {
  const c = AppData.patients.find((x) => x.id === id);
  if (!c) { ctx.navigate("patients", ""); return; }
  if (!state.sessions.has(id)) {
    state.sessions.set(id, {
      chat: [["p", c.opening]],
      asked: new Set(),
      stage: "ask",
      pick: null,
      pres: "",
      qCat: "All",
      customOpen: false,
      showBreakdown: false
    });
  }
  const s = state.sessions.get(id);
  const dm = deptMeta(c.dept);
  const keys = c.questions.filter((q) => q.key).length;
  const got = c.questions.filter((q, i) => q.key && s.asked.has(i)).length;
  const pctBar = keys > 0 ? Math.round((got / keys) * 100) : 0;
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  const step1Cls = s.stage === "ask" ? "active" : "done";
  const step2Cls = s.stage === "dx" ? "active" : s.stage === "done" ? "done" : "";
  const step3Cls = s.stage === "done" ? "done" : s.stage === "dx" ? "active" : "";

  let html = `
    <div style="--pt-c:${dm.color};">
      <div class="pt-chart-hero anim-in">
        <div class="pt-avatar" style="width:48px;height:48px;border-radius:14px;background:${dm.color};font-size:15px;">${esc(dm.code)}</div>
        <div class="flex-1" style="min-width:0;">
          <div class="row" style="gap:6px;margin-bottom:3px;flex-wrap:wrap;">
            <span class="pt-set-pill ${esc(c.setting)}">${esc(c.setting)}</span>
            <span class="tiny muted" style="font-weight:700;">${esc(c.dept)}</span>
          </div>
          <h1>${esc(c.title)}</h1>
          <p>${esc(c.who)}</p>
        </div>
      </div>

      <div class="pt-stepper anim-in stagger-1">
        <div class="pt-step-pill ${step1Cls}">${step1Cls === "done" ? "✓ " : "1. "}History</div>
        <div class="pt-step-pill ${step2Cls}">${step2Cls === "done" ? "✓ " : "2. "}Findings</div>
        <div class="pt-step-pill ${step3Cls}">${step3Cls === "done" ? "✓ " : "3. "}Diagnose</div>
      </div>

      ${s.stage === "ask" ? `
        <div class="card anim-in stagger-1" style="padding:11px 14px;">
          <div class="row" style="justify-content:space-between;margin-bottom:3px;">
            <span class="tiny" style="font-weight:700;color:var(--ink);">History completeness</span>
            <span class="tiny" style="font-weight:800;color:${dm.color};">${got}/${keys} key points · ${s.asked.size}/${c.questions.length} asked</span>
          </div>
          <div class="prog-track" style="margin:4px 0 0;"><div class="prog-fill" style="width:${pctBar}%;background:${dm.color};"></div></div>
        </div>
      ` : ""}

      <div id="pt-chat" class="pt-chat-card anim-in stagger-2">
        ${s.chat.map(([who, msg]) => {
          const spk = who === "p" ? "Patient" : who === "d" ? "You (Doctor)" : "Clinical Hint";
          return `
            <div class="pt-bubble-wrap ${who}">
              ${who !== "n" ? `<span class="pt-speaker">${spk}</span>` : ""}
              <div class="pt-bubble ${who}">${esc(msg)}</div>
            </div>`;
        }).join("")}
      </div>
  `;

  if (s.stage === "ask") {
    const cats = ["All", "HOPI", "Associated", "Past", "Personal"].filter((cat) => cat === "All" || c.questions.some((q) => q.cat === cat));
    html += `<div class="sec-head"><h2>Ask a predefined question</h2><span>Tap to ask</span></div>`;
    html += `<div class="row-wrap mb-10" id="pt-cats">`;
    cats.forEach((cat) => {
      const rem = c.questions.filter((q, i) => (cat === "All" || q.cat === cat) && !s.asked.has(i)).length;
      const on = s.qCat === cat;
      html += `<button class="chip ${on ? "active" : ""}" style="${on ? `background:${dm.color};border-color:${dm.color};color:#fff;` : ""}" data-cat="${cat}">${rem > 0 ? `${cat} (${rem})` : `${cat} ✓`}</button>`;
    });
    html += `</div>`;

    const shown = c.questions.map((q, idx) => ({ q, idx }))
      .filter(({ q }) => s.qCat === "All" || q.cat === s.qCat)
      .sort((a, b) => Number(s.asked.has(a.idx)) - Number(s.asked.has(b.idx)));

    shown.forEach(({ q, idx }) => {
      const isAsked = s.asked.has(idx);
      html += `
        <button class="pt-q-card ${isAsked ? "asked" : ""}" style="${!isAsked ? `border-left-color:${dm.color};` : ""}" data-qidx="${idx}" ${isAsked ? "disabled" : ""}>
          <div class="row" style="justify-content:space-between;margin-bottom:4px;">
            <div class="row" style="gap:6px;">
              <span class="pt-q-cat">${esc(q.cat)}</span>
              <span class="tiny muted" style="font-weight:700;">${esc(q.label)}</span>
            </div>
            ${isAsked ? `<span class="tiny" style="color:var(--good);font-weight:800;">✓ Asked</span>` : ""}
          </div>
          <div style="font-size:14px;line-height:1.38;">${esc(q.ask)}</div>
        </button>`;
    });

    html += `
      <div class="grid-2 mt-10 mb-10">
        <button id="pt-hint" class="btn btn-outline">Hint</button>
        <button id="pt-fin" class="btn btn-primary">Finish history →</button>
      </div>
      <div class="card plain">
        <button id="pt-cust-toggle" style="background:none;border:0;color:var(--muted);font-weight:700;font-size:13px;cursor:pointer;width:100%;text-align:left;padding:0;display:flex;justify-content:space-between;">
          <span>Type your own question (optional)</span>
          <span>${s.customOpen ? "−" : "+"}</span>
        </button>
        <div id="pt-cust-body" class="${s.customOpen ? "" : "hidden"} mt-10">
          <div class="row">
            <input id="pt-cust-in" class="input flex-1" placeholder="Ask in English or Roman Hindi" />
            <button id="pt-cust-ask" class="btn btn-outline">Ask</button>
          </div>
        </div>
      </div>
    `;
  } else {
    const pct = keys > 0 ? Math.round((got / keys) * 100) : 0;
    const tone = scoreTone(pct);
    const scores = Store.getObj("scores");
    if ((scores[id] ?? -1) < pct) { scores[id] = pct; Store.set("scores", scores); }

    html += `
      <div class="calc-result-card ${tone} anim-pop" style="text-align:center;">
        <span class="calc-res-badge">${pct >= 80 ? "Strong history" : pct >= 50 ? "Good start" : "Keep practising"}</span>
        <div class="calc-res-main" style="font-size:34px;">${pct}%</div>
        <div class="calc-res-sub">${got} of ${keys} key questions covered</div>
      </div>
      <div class="card">
        <button id="pt-mk-head" style="background:none;border:0;width:100%;text-align:left;color:var(--ink);font-size:15px;font-weight:700;cursor:pointer;padding:0;display:flex;justify-content:space-between;">
          <span>What you asked and missed</span>
          <span>${s.showBreakdown ? "−" : "+"}</span>
        </button>
        <div id="pt-mk-body" class="${s.showBreakdown ? "" : "hidden"} mt-6">
          ${c.questions.map((q, i) => {
            const asked = s.asked.has(i);
            const tag = asked ? "Asked" : q.key ? "Missed" : "Optional";
            const clr = asked ? "var(--good)" : q.key ? "var(--bad)" : "var(--muted)";
            return `<div class="row" style="padding:6px 0;align-items:flex-start;border-bottom:1px solid var(--line);">
              <strong style="width:66px;font-size:11.5px;color:${clr};flex-shrink:0;">${tag}</strong>
              <div class="flex-1">
                <div class="small"><strong>${esc(q.label)}</strong> <span class="tiny muted">(${esc(q.cat)})</span></div>
                <div class="tiny muted">${esc(q.ask)}</div>
              </div>
            </div>`;
          }).join("")}
        </div>
      </div>
      <div class="pt-findings-card anim-in">
        <div class="tiny" style="font-weight:800;letter-spacing:0.06em;color:#0f766e;text-transform:uppercase;margin-bottom:4px;">Examination &amp; Investigations</div>
        <div class="small" style="line-height:1.5;">${esc(c.findings)}</div>
      </div>
      <div class="card anim-in">
        <h3 style="margin:0 0 10px;font-size:15.5px;font-weight:800;">Select your diagnosis</h3>
        ${c.options.map((opt, i) => {
          let cls = "mcq-opt";
          let mark = "";
          if (s.stage === "done" && i === c.answer) { cls += " correct"; mark = "✓"; }
          else if (s.stage === "done" && i === s.pick) { cls += " wrong"; mark = "✕"; }
          else if (s.stage === "dx" && i === s.pick) cls += " selected";
          return `<button class="${cls}" data-opt="${i}" ${s.stage === "done" ? "disabled" : ""}>
            <span class="row" style="gap:0;flex:1;min-width:0;"><span class="pt-dx-letter">${LETTERS[i] || i + 1}</span><span>${esc(opt)}</span></span>
            <span style="font-weight:800;">${mark}</span>
          </button>`;
        }).join("")}
        <label class="field-label mt-6">Present the case in your own words</label>
        <textarea id="pt-pres" class="textarea mb-10" placeholder="Age &amp; sex, chief complaint, key negatives, findings, diagnosis">${esc(s.pres)}</textarea>
        ${s.stage === "dx" ? `<button id="pt-check" class="btn btn-primary btn-full">Check diagnosis</button>` : (() => {
          const ok = s.pick === c.answer;
          return `
            <div class="pt-verdict ${ok ? "" : "bad"} anim-pop">
              <div style="font-size:15.5px;font-weight:800;color:${ok ? "var(--good)" : "var(--bad)"};margin-bottom:4px;">${ok ? "Correct diagnosis" : "Review needed"} · ${esc(c.diagnosis)}</div>
              <p class="small" style="margin:0 0 6px;line-height:1.48;">${esc(c.why)}</p>
              <p class="tiny muted" style="margin:0;">Ensure your presentation covers age/sex, chief complaint with duration, pertinent negatives, exam findings, and diagnosis.</p>
            </div>`;
        })()}
      </div>
    `;
  }

  html += `
      <div class="grid-2 mt-6">
        <button id="pt-restart" class="btn btn-outline">${s.stage === "ask" ? "Start again" : "Try again"}</button>
        ${s.stage === "done" ? `<button id="pt-next-rand" class="btn btn-primary">Next random patient →</button>` : `<button id="pt-back-list" class="btn btn-outline">All patients</button>`}
      </div>
    </div>
  `;

  root.innerHTML = html;
  const scrollToChat = () => {
    const ch = root.querySelector("#pt-chat");
    if (ch) ch.scrollIntoView({ behavior: "smooth", block: "end" });
  };

  if (s.stage === "ask") {
    root.querySelectorAll("#pt-cats .chip").forEach((b) => {
      b.onclick = () => { s.qCat = b.dataset.cat; renderDetail(root, id, ctx); };
    });
    root.querySelectorAll("[data-qidx]").forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.qidx);
        if (s.asked.has(idx)) return;
        s.asked.add(idx);
        s.chat.push(["d", c.questions[idx].ask], ["p", c.questions[idx].reply]);
        renderDetail(root, id, ctx);
        scrollToChat();
      };
    });
    root.querySelector("#pt-hint").onclick = () => {
      const left = c.questions.find((q, i) => q.key && !s.asked.has(i));
      s.chat.push(["n", left ? `Hint: ask about ${left.label.toLowerCase()} (${left.cat}).` : "You have covered all the key points."]);
      renderDetail(root, id, ctx);
      scrollToChat();
    };
    root.querySelector("#pt-fin").onclick = () => {
      if (!s.asked.size) { ctx.toast("Ask at least one question first"); return; }
      s.stage = "dx";
      renderDetail(root, id, ctx);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    root.querySelector("#pt-cust-toggle").onclick = () => {
      s.customOpen = !s.customOpen;
      root.querySelector("#pt-cust-body").classList.toggle("hidden", !s.customOpen);
      root.querySelector("#pt-cust-toggle span:last-child").textContent = s.customOpen ? "−" : "+";
    };
    const askCustom = () => {
      const txt = root.querySelector("#pt-cust-in").value.trim();
      if (!txt) return;
      const hits = AppData.matchQuestion(c, txt);
      const idx = hits.find((i) => !s.asked.has(i)) ?? hits[0];
      s.chat.push(["d", txt]);
      if (idx == null) s.chat.push(["n", "The patient did not understand. Try selecting one of the questions above."]);
      else { s.asked.add(idx); s.chat.push(["p", c.questions[idx].reply]); }
      renderDetail(root, id, ctx);
      scrollToChat();
    };
    root.querySelector("#pt-cust-ask").onclick = askCustom;
    root.querySelector("#pt-cust-in").onkeydown = (e) => { if (e.key === "Enter") askCustom(); };
  } else {
    root.querySelector("#pt-mk-head").onclick = () => {
      s.showBreakdown = !s.showBreakdown;
      root.querySelector("#pt-mk-body").classList.toggle("hidden", !s.showBreakdown);
      root.querySelector("#pt-mk-head span:last-child").textContent = s.showBreakdown ? "−" : "+";
    };
    root.querySelector("#pt-pres").oninput = (e) => { s.pres = e.target.value; };
    root.querySelectorAll("[data-opt]").forEach((b) => {
      b.onclick = () => { s.pick = Number(b.dataset.opt); renderDetail(root, id, ctx); };
    });
    root.querySelector("#pt-check")?.addEventListener("click", () => {
      if (s.pick == null) { ctx.toast("Choose a diagnosis first"); return; }
      s.stage = "done";
      const ok = s.pick === c.answer;
      if (!(ctx.dayLog().done || []).includes("patient")) {
        ctx.recordActivity("patient", ok ? 20 : 5, ok ? 1 : 0, 1);
      }
      renderDetail(root, id, ctx);
    });
  }

  root.querySelector("#pt-restart").onclick = () => {
    state.sessions.delete(id);
    renderDetail(root, id, ctx);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  root.querySelector("#pt-back-list")?.addEventListener("click", () => ctx.navigate("patients", ""));
  root.querySelector("#pt-next-rand")?.addEventListener("click", () => {
    const practiced = new Set(Object.keys(Store.getObj("scores")));
    const pool = AppData.filterCases(state.dept, state.setting, state.tag);
    const next = AppData.pickRandomCase(pool.length ? pool : AppData.patients, practiced, id);
    if (next) ctx.navigate("patients", next.id);
  });
}
