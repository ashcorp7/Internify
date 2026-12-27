// Standalone ML Diagnosis Correlator + shared assessment card renderer
import { Formats } from "./store.js";
import { AppData } from "./data.js";
import { Engine } from "./engine.js";
import { MLEngine } from "./ml_engine.js";

const esc = Formats.esc;

const state = {
  q: "",
  complaints: ["fever"],
  age: 28,
  sex: "m",
  answers: {},
  showAllQ: false,
  compareMode: "ml" // "ml" | "rule"
};

export function renderDxCardsHtml(a, findings, modelInfo, mode = "ml") {
  const words = (xs) => xs.map((k) => findings[k]?.phrase || k).join(", ");
  const isMl = a.mode === "ml" && mode === "ml";

  const headHtml = isMl
    ? `
      <div class="row mb-10" style="flex-wrap:wrap;justify-content:space-between;gap:6px;">
        <div class="row" style="gap:6px;">
          <span class="badge solid">DxML v${esc(modelInfo?.version || "1.0")}</span>
          <span class="tiny muted">${a.candidateCount || 0} eligible · certainty ${a.certaintyPct ?? 0}%</span>
        </div>
        <button id="dx-mode-toggle" class="chip" style="padding:4px 10px;font-size:11.5px;">Compare classic</button>
      </div>
      <div class="prog-track mb-10" title="Diagnostic certainty derived from Shannon entropy">
        <div class="prog-fill ${a.certaintyPct >= 65 ? "good" : ""}" style="width:${a.certaintyPct ?? 0}%"></div>
      </div>`
    : `
      <div class="row mb-10" style="flex-wrap:wrap;justify-content:space-between;gap:6px;">
        <span class="badge">Rule-based textbook fit</span>
        ${MLEngine.isReady(AppData.dxModel) ? `<button id="dx-mode-toggle" class="chip active" style="padding:4px 10px;font-size:11.5px;">Back to DxML</button>` : ""}
      </div>`;

  const dxCard = (r, tag) => {
    const pct = typeof r.probPct === "number" ? r.probPct : null;
    const barCls = pct == null ? "" : pct >= 60 ? "good" : pct < 20 ? "bad" : "";
    const contribs = isMl && Array.isArray(r.contribs) ? r.contribs : [];
    return `
      <div class="card ${tag === "Probable diagnosis" ? "accent" : ""}">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <div class="tiny muted">${esc(tag + (r.urgent ? " · urgent" : ""))}</div>
            <div style="font-size:18px;font-weight:800;margin:2px 0;">${esc(r.name)}</div>
          </div>
          ${isMl && pct != null ? `<div style="text-align:right;flex-shrink:0;"><div style="font-size:20px;font-weight:800;color:var(--tint);line-height:1;">${pct}%</div><div class="tiny muted">prob.</div></div>` : ""}
        </div>
        ${isMl && pct != null ? `<div class="prog-track" style="margin:6px 0;"><div class="prog-fill ${barCls}" style="width:${Math.max(2, pct)}%"></div></div>` : ""}
        <div class="small" style="color:var(--tint);font-weight:700;margin-bottom:4px;">${esc(r.fit)}</div>
        ${r.positives?.length ? `<div class="small">For: ${esc(words(r.positives))}</div>` : ""}
        ${r.missing?.length ? `<div class="small">Absent: ${esc(words(r.missing))}</div>` : ""}
        ${r.contrary?.length ? `<div class="small" style="color:var(--bad);">Against: ${esc(words(r.contrary))}</div>` : ""}
        ${contribs.length ? `
          <details class="mt-6">
            <summary class="tiny muted" style="cursor:pointer;font-weight:600;">Why this score? (learned feature weights)</summary>
            <div class="row-wrap mt-6">
              ${contribs.map((c) => {
                const pos = c.impact >= 0;
                const label = findings[c.key]?.phrase || c.key;
                const valTxt = c.value ? "Yes" : "No";
                return `<span class="badge ${pos ? "good" : "bad"}" style="font-weight:600;">${esc(label)} (${valTxt}) ${pos ? "+" : ""}${c.impact.toFixed(2)}</span>`;
              }).join("")}
            </div>
          </details>` : ""}
      </div>`;
  };

  let html = headHtml;
  if (a.probable) {
    html += dxCard(a.probable, "Probable diagnosis");
  } else {
    html += `<div class="card plain mb-10"><strong>Not enough evidence yet for a probable diagnosis.</strong><p class="small muted" style="margin:4px 0 0;">Answer a few high-yield questions above to separate the differential.</p></div>`;
  }
  (a.others || []).forEach((r) => { html += dxCard(r, "Differential"); });

  if (a.ruleOut?.length) {
    html += `<div class="card bad"><div class="tiny" style="color:var(--bad);font-weight:700;margin-bottom:4px;">Also rule out, urgent</div>` +
      a.ruleOut.map((r) => `<div class="small" style="margin-bottom:3px;"><strong>${esc(r.name)}</strong>${r.toAsk?.length ? `: ask about ${esc(words(r.toAsk))}` : ""}</div>`).join("") + `</div>`;
  }
  if (a.uncovered?.length) {
    html += `<p class="tiny muted">No diagnosis data yet for: ${esc(a.uncovered.join(", "))}</p>`;
  }

  if (isMl && modelInfo?.metrics?.mixed) {
    const m = modelInfo.metrics.mixed;
    const b = modelInfo.metrics.mixedBaseline || {};
    const pm = modelInfo.metrics.partial || {};
    const pb = modelInfo.metrics.partialBaseline || {};
    const mc = modelInfo.metrics.multi;
    const mcb = modelInfo.metrics.multiBaseline || {};
    html += `
      <details class="card plain mt-6">
        <summary class="small" style="cursor:pointer;font-weight:700;">Model details &amp; validation (${esc(modelInfo.name)} v${esc(modelInfo.version)})</summary>
        <p class="tiny muted mt-6 mb-6">${esc(modelInfo.algorithm)} · Temp T=${modelInfo.temperature} · Trained on ${modelInfo.cohort?.train?.toLocaleString() || 0} synthetic cases across ${modelInfo.nUniqueDiseases || modelInfo.nConditions} unique diseases (${modelInfo.nConditions} entries).</p>
        <div class="tiny" style="line-height:1.6;">
          <div><strong>Held-out mixed histories (n=${m.n}):</strong> Top-1 <strong>${(m.top1 * 100).toFixed(1)}%</strong> (baseline ${(b.top1 * 100).toFixed(1)}%), Top-3 <strong>${(m.top3 * 100).toFixed(1)}%</strong>, Top-5 <strong>${(m.top5 * 100).toFixed(1)}%</strong>, ECE <strong>${m.ece}</strong>, Brier <strong>${m.brier}</strong></div>
          <div><strong>Partial/early histories (n=${pm.n}):</strong> Top-1 <strong>${(pm.top1 * 100).toFixed(1)}%</strong> (baseline ${(pb.top1 * 100).toFixed(1)}%), Top-3 <strong>${(pm.top3 * 100).toFixed(1)}%</strong></div>
          ${mc ? `<div><strong>Multi-complaint histories (n=${mc.n}):</strong> Top-1 <strong>${(mc.top1 * 100).toFixed(1)}%</strong> (baseline ${(mcb.top1 * 100).toFixed(1)}%), Top-3 <strong>${(mc.top3 * 100).toFixed(1)}%</strong></div>` : ""}
        </div>
      </details>`;
  }

  html += `<p class="tiny muted mt-6">Educational ML correlation aid trained on structured textbook profiles (not real hospital EHR data). It does not diagnose — confirm with examination, investigations and your senior.</p>`;
  return html;
}

export function renderDxCorrelator(root, _subId, ctx) {
  const db = AppData.historyDb;
  const kb = db?.kb;
  if (!kb) {
    root.innerHTML = `<div class="card"><p class="muted">Clinical knowledge base is loading…</p></div>`;
    return;
  }
  const findings = kb.findings || {};
  const model = AppData.dxModel;
  const modelInfo = MLEngine.info(model);

  const ccKbId = (c) => c.kb || c.id;
  const ccByKbId = new Map();
  (db.complaints || []).forEach((c) => ccByKbId.set(ccKbId(c), c));

  const coveredComplaints = (db.complaints || []).filter((c) => {
    const kid = ccKbId(c);
    return (kb.conditions || []).some((d) => (d.complaints || []).includes(kid));
  });

  const renderSuggestionsHtml = () => {
    const q = state.q.trim().toLowerCase();
    const list = q
      ? coveredComplaints.filter((c) => c.name.toLowerCase().includes(q) || ccKbId(c).toLowerCase().includes(q) || (c.words || []).some((w) => w.toLowerCase().includes(q)))
      : coveredComplaints.slice(0, 14);
    const items = list.filter((c) => !state.complaints.includes(ccKbId(c))).slice(0, 14);
    if (!items.length) return `<span class="tiny muted">No matching complaints found.</span>`;
    return items.map((c) => `<button class="chip" data-add-cc="${esc(ccKbId(c))}">+ ${esc(c.name)}</button>`).join("");
  };

  const age = state.age === "" ? null : Number(state.age);
  const sex = state.sex || null;
  const rankedQs = MLEngine.findingsFor(kb, model, state.complaints, age, sex, state.answers);
  const shownQs = state.showAllQ ? rankedQs : rankedQs.slice(0, 14);
  const topEigKeys = new Set(rankedQs.filter((x) => !x.asked && x.eig > 0.002).slice(0, 3).map((x) => x.key));

  const assessment = state.compareMode === "ml" && MLEngine.isReady(model)
    ? MLEngine.assess(kb, model, state.complaints, state.answers, age, sex)
    : { ...Engine.assess(kb, state.complaints, state.answers, age, sex), mode: "rule" };

  root.innerHTML = `
    <div class="page-head">
      <h1>ML Diagnosis Correlator</h1>
      <p>Correlate chief complaints &amp; findings with calibrated probable diagnoses (${MLEngine.isReady(model) ? `DxML v${esc(modelInfo.version)}` : "rule-based fallback"})</p>
    </div>

    <div class="card">
      <div class="row mb-10" style="flex-wrap:wrap;gap:10px;">
        <div style="flex:1;min-width:110px;">
          <label class="field-label" for="dxc-age">Age (years)</label>
          <input id="dxc-age" class="input" type="number" min="0" max="120" value="${esc(state.age)}" />
        </div>
        <div style="flex:1;min-width:140px;">
          <label class="field-label" for="dxc-sex">Sex</label>
          <select id="dxc-sex" class="select">
            <option value="m" ${state.sex === "m" ? "selected" : ""}>Male</option>
            <option value="f" ${state.sex === "f" ? "selected" : ""}>Female</option>
            <option value="" ${!state.sex ? "selected" : ""}>Not specified</option>
          </select>
        </div>
      </div>

      <label class="field-label" for="dxc-search">Chief complaints (select 1–3)</label>
      <input id="dxc-search" class="input mb-6" placeholder="Search complaints (e.g. fever, cough, rash, chest pain)…" value="${esc(state.q)}" />

      ${state.complaints.length ? `
        <div class="row-wrap mb-6">
          ${state.complaints.map((id) => {
            const c = ccByKbId.get(id);
            return `<button class="chip active" data-rm-cc="${esc(id)}">${esc(c?.name || id)} ×</button>`;
          }).join("")}
          <button id="dxc-clear" class="chip">Clear all</button>
        </div>` : `<p class="tiny muted mb-6">Select at least one complaint below.</p>`}

      <div id="dxc-cc-list" class="row-wrap">${renderSuggestionsHtml()}</div>
    </div>

    ${state.complaints.length ? `
      <div class="sec-head">
        <h2>Questions by Information Gain</h2>
        <span>${Object.keys(state.answers).length} answered</span>
      </div>
      <div class="card">
        ${shownQs.length ? shownQs.map((item) => {
          const f = item.key;
          const eff = f in state.answers ? state.answers[f] : null;
          const ask = findings[f]?.ask || findings[f]?.phrase || f;
          const isHigh = topEigKeys.has(f);
          return `
            <div class="row" style="padding:8px 0;border-bottom:1px solid var(--line);">
              <div class="flex-1">
                <div style="font-size:14px;">${esc(ask)}</div>
                <div class="row-wrap mt-6" style="gap:4px;">
                  ${isHigh ? `<span class="badge good" style="font-size:10px;padding:1px 7px;">High yield</span>` : ""}
                  ${item.urgentTouch ? `<span class="badge bad" style="font-size:10px;padding:1px 7px;">Rule-out</span>` : ""}
                </div>
              </div>
              <button class="btn btn-sm ${eff === true ? "btn-primary" : "btn-outline"}" data-df="${esc(f)}" data-dv="1">Yes</button>
              <button class="btn btn-sm ${eff === false ? "btn-primary" : "btn-outline"}" data-df="${esc(f)}" data-dv="0">No</button>
            </div>`;
        }).join("") : `<p class="muted small">No findings available for this complaint combination.</p>`}
        ${rankedQs.length > 14 ? `<button id="dxc-more" class="btn btn-outline btn-full mt-10">${state.showAllQ ? "Show fewer questions" : `Show all ${rankedQs.length} questions`}</button>` : ""}
      </div>

      <div class="sec-head"><h2>Correlated Diagnoses</h2></div>
      <div id="dxc-results">${renderDxCardsHtml(assessment, findings, modelInfo, state.compareMode)}</div>
    ` : `<div class="card plain"><p class="small muted" style="margin:0;">Pick a chief complaint above to start real-time ML diagnostic correlation.</p></div>`}
  `;

  const bindAddButtons = () => {
    root.querySelectorAll("[data-add-cc]").forEach((b) => {
      b.onclick = () => {
        if (state.complaints.length >= 3) { ctx.toast("Select up to 3 chief complaints"); return; }
        state.complaints.push(b.dataset.addCc);
        state.q = "";
        renderDxCorrelator(root, _subId, ctx);
      };
    });
  };
  bindAddButtons();

  root.querySelector("#dxc-age").oninput = (e) => { state.age = e.target.value; };
  root.querySelector("#dxc-age").onchange = () => renderDxCorrelator(root, _subId, ctx);
  root.querySelector("#dxc-sex").onchange = (e) => { state.sex = e.target.value; renderDxCorrelator(root, _subId, ctx); };
  root.querySelector("#dxc-search").oninput = (e) => {
    state.q = e.target.value;
    const listEl = root.querySelector("#dxc-cc-list");
    if (listEl) {
      listEl.innerHTML = renderSuggestionsHtml();
      bindAddButtons();
    }
  };
  root.querySelector("#dxc-clear")?.addEventListener("click", () => {
    state.complaints = [];
    state.answers = {};
    state.showAllQ = false;
    renderDxCorrelator(root, _subId, ctx);
  });
  root.querySelectorAll("[data-rm-cc]").forEach((b) => {
    b.onclick = () => {
      state.complaints = state.complaints.filter((x) => x !== b.dataset.rmCc);
      renderDxCorrelator(root, _subId, ctx);
    };
  });
  root.querySelectorAll("[data-df]").forEach((b) => {
    b.onclick = () => {
      const f = b.dataset.df;
      const v = b.dataset.dv === "1";
      if (f in state.answers && state.answers[f] === v) delete state.answers[f];
      else state.answers[f] = v;
      renderDxCorrelator(root, _subId, ctx);
    };
  });
  root.querySelector("#dxc-more")?.addEventListener("click", () => {
    state.showAllQ = !state.showAllQ;
    renderDxCorrelator(root, _subId, ctx);
  });
  root.querySelector("#dx-mode-toggle")?.addEventListener("click", () => {
    state.compareMode = state.compareMode === "ml" ? "rule" : "ml";
    renderDxCorrelator(root, _subId, ctx);
  });
}
