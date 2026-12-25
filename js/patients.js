// 100 Virtual Patients / 100 unique diagnoses with predefined categorized questions & Mix-and-Match
import { Store, Formats } from "./store.js";
import { AppData } from "./data.js";

const esc = Formats.esc;
const prettyTag = (t) => t.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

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
  const practiced = new Set(Object.keys(scores).filter((k) => AppData.patients.some((c) => c.id === k)));
  const totalDx = new Set(AppData.patients.map((c) => c.dxId)).size;

  root.innerHTML = `
    <div class="page-head">
      <h1>Practice patients</h1>
      <p>${AppData.patients.length} patients · ${totalDx} diagnoses · ${practiced.size} practiced</p>
    </div>
    <div class="grid-2 mb-10">
      <button id="pt-rand" class="btn btn-primary">Random patient</button>
      <button id="pt-mix" class="btn btn-outline">Mix &amp; match</button>
    </div>
    <input id="pt-search" class="input mb-10" placeholder="Search symptom, age, OPD or ward" value="${esc(state.search)}" />
    <div class="chip-strip" id="pt-depts">
      ${["All", ...AppData.depts].map((d) => `<button class="chip ${state.dept === d ? "active" : ""}" data-d="${esc(d)}">${esc(d)}</button>`).join("")}
    </div>
    <div class="chip-strip" id="pt-sets">
      ${["All", ...AppData.settings].map((s) => `<button class="chip ${state.setting === s ? "active" : ""}" data-s="${esc(s)}">${s === "All" ? "All settings" : esc(s)}</button>`).join("")}
      ${state.tag !== "All" ? `<button id="pt-tag-clr" class="chip active">${esc(prettyTag(state.tag))} ×</button>` : ""}
    </div>
    <div class="row mb-6">
      <span id="pt-count" class="small muted flex-1"></span>
      <button id="pt-clear" class="btn btn-outline btn-sm hidden">Clear filters</button>
    </div>
    <div id="pt-list"></div>
    <p class="tiny muted mt-6">Tap a patient to take history using predefined clinical questions. Diagnosis is never shown before you finish.</p>
  `;

  const draw = () => {
    const found = AppData.filterCases(state.dept, state.setting, state.tag, state.search);
    const filtered = state.dept !== "All" || state.setting !== "All" || state.tag !== "All" || state.search.trim().length > 0;
    root.querySelector("#pt-count").textContent = `Showing ${found.length} of ${AppData.patients.length} cases` + (state.tag !== "All" ? ` · ${prettyTag(state.tag)}` : "");
    root.querySelector("#pt-clear").classList.toggle("hidden", !filtered);
    const box = root.querySelector("#pt-list");
    if (!found.length) {
      box.innerHTML = `<p class="muted" style="text-align:center;padding:24px 12px;">No patient matches these filters. Try clearing filters or using Mix &amp; match.</p>`;
      return;
    }
    box.innerHTML = found.map((c) => `
      <button class="list-item" data-id="${esc(c.id)}">
        <span class="li-main">
          <strong>${esc(c.title)}</strong>
          <span class="li-meta">${esc(c.who)} · ${esc(c.dept)}</span>
        </span>
        <span class="li-end">${c.id in scores ? `${scores[c.id]}% ✓` : ""}</span>
      </button>`).join("");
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
  const keys = c.questions.filter((q) => q.key).length;
  const got = c.questions.filter((q, i) => q.key && s.asked.has(i)).length;
  const pctBar = keys > 0 ? Math.round((got / keys) * 100) : 0;

  let html = `
    <div class="page-head">
      <h1>${esc(c.title)}</h1>
      <p>${esc(c.who)} · ${esc(c.dept)}</p>
    </div>
    ${s.stage === "ask" ? `
      <div class="prog-track"><div class="prog-fill" style="width:${pctBar}%"></div></div>
      <p class="tiny muted mb-10">${got} of ${keys} key points covered · ${s.asked.size}/${c.questions.length} asked</p>
    ` : ""}
    <div id="pt-chat" class="chat-stream">
      ${s.chat.map(([who, msg]) => `<div class="bubble ${who}">${esc(msg)}</div>`).join("")}
    </div>
  `;

  if (s.stage === "ask") {
    const cats = ["All", "HOPI", "Associated", "Past", "Personal"].filter((cat) => cat === "All" || c.questions.some((q) => q.cat === cat));
    html += `<h3 style="margin:6px 0 6px;font-size:14.5px;font-weight:700;">Select a question to ask</h3>`;
    html += `<div class="chip-strip" id="pt-cats">`;
    cats.forEach((cat) => {
      const rem = c.questions.filter((q, i) => (cat === "All" || q.cat === cat) && !s.asked.has(i)).length;
      html += `<button class="chip ${s.qCat === cat ? "active" : ""}" data-cat="${cat}">${rem > 0 ? `${cat} (${rem})` : `${cat} ✓`}</button>`;
    });
    html += `</div>`;

    const shown = c.questions.map((q, idx) => ({ q, idx }))
      .filter(({ q }) => s.qCat === "All" || q.cat === s.qCat)
      .sort((a, b) => Number(s.asked.has(a.idx)) - Number(s.asked.has(b.idx)));

    shown.forEach(({ q, idx }) => {
      const isAsked = s.asked.has(idx);
      html += `
        <button class="pq-card ${isAsked ? "asked" : ""}" data-qidx="${idx}" ${isAsked ? "disabled" : ""}>
          <div class="pq-meta">
            <span>${esc(q.cat)} · ${esc(q.label)}</span>
            ${isAsked ? `<span style="color:var(--good);">✓ Asked</span>` : ""}
          </div>
          <div class="pq-ask">${esc(q.ask)}</div>
        </button>`;
    });

    html += `
      <div class="grid-2 mt-10 mb-10">
        <button id="pt-hint" class="btn btn-outline">Hint</button>
        <button id="pt-fin" class="btn btn-primary">Finish history</button>
      </div>
      <div class="card plain">
        <button id="pt-cust-toggle" style="background:none;border:0;color:var(--muted);font-weight:700;font-size:13px;cursor:pointer;width:100%;text-align:left;padding:0;">
          Type your own question (optional) ${s.customOpen ? "−" : "+"}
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
    const scores = Store.getObj("scores");
    if ((scores[id] ?? -1) < pct) { scores[id] = pct; Store.set("scores", scores); }

    html += `
      <div class="card" style="text-align:center;">
        <div style="font-size:34px;font-weight:800;color:var(--tint);">${pct}%</div>
        <div class="small muted">${got} of ${keys} key questions asked</div>
      </div>
      <div class="card">
        <button id="pt-mk-head" style="background:none;border:0;width:100%;text-align:left;color:var(--ink);font-size:15px;font-weight:700;cursor:pointer;padding:0;">
          What you asked and missed ${s.showBreakdown ? "−" : "+"}
        </button>
        <div id="pt-mk-body" class="${s.showBreakdown ? "" : "hidden"} mt-6">
          ${c.questions.map((q, i) => {
            const asked = s.asked.has(i);
            const tag = asked ? "Asked" : q.key ? "Missed" : "Optional";
            const clr = asked ? "var(--good)" : q.key ? "var(--bad)" : "var(--muted)";
            return `<div class="row" style="padding:5px 0;align-items:flex-start;border-bottom:1px solid var(--line);">
              <strong style="width:66px;font-size:12px;color:${clr};flex-shrink:0;">${tag}</strong>
              <div class="flex-1">
                <div class="small"><strong>${esc(q.label)} (${esc(q.cat)})</strong></div>
                <div class="tiny muted">${esc(q.ask)}</div>
              </div>
            </div>`;
          }).join("")}
        </div>
      </div>
      <div class="card">
        <h3 style="margin:0 0 6px;font-size:15px;">Examination and tests</h3>
        <div class="small">${esc(c.findings)}</div>
      </div>
      <div class="card">
        <h3 style="margin:0 0 10px;font-size:15px;">Your diagnosis</h3>
        ${c.options.map((opt, i) => {
          let cls = "mcq-opt";
          let mark = "";
          if (s.stage === "done" && i === c.answer) { cls += " correct"; mark = "✓"; }
          else if (s.stage === "done" && i === s.pick) { cls += " wrong"; mark = "✕"; }
          else if (s.stage === "dx" && i === s.pick) cls += " selected";
          return `<button class="${cls}" data-opt="${i}" ${s.stage === "done" ? "disabled" : ""}><span>${esc(opt)}</span><span>${mark}</span></button>`;
        }).join("")}
        <label class="field-label mt-6">Present the case in your own words</label>
        <textarea id="pt-pres" class="textarea mb-10" placeholder="Age &amp; sex, chief complaint, key negatives, findings, diagnosis">${esc(s.pres)}</textarea>
        ${s.stage === "dx" ? `<button id="pt-check" class="btn btn-primary btn-full">Check answer</button>` : (() => {
          const ok = s.pick === c.answer;
          return `
            <div style="font-size:15px;font-weight:800;color:${ok ? "var(--good)" : "var(--bad)"};margin-bottom:4px;">${ok ? "Correct" : "Not quite"} · ${esc(c.diagnosis)}</div>
            <p class="small" style="margin:0 0 6px;">${esc(c.why)}</p>
            <p class="tiny muted" style="margin:0;">Check your presentation covers age and sex, chief complaint with duration, important negatives, findings and diagnosis.</p>`;
        })()}
      </div>
    `;
  }

  html += `
    <div class="grid-2 mt-6">
      <button id="pt-restart" class="btn btn-outline">${s.stage === "ask" ? "Start again" : "Try again"}</button>
      ${s.stage === "done" ? `<button id="pt-next-rand" class="btn btn-primary">Next random patient</button>` : ""}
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
      root.querySelector("#pt-cust-toggle").textContent = `Type your own question (optional) ${s.customOpen ? "−" : "+"}`;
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
      root.querySelector("#pt-mk-head").textContent = `What you asked and missed ${s.showBreakdown ? "−" : "+"}`;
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
  root.querySelector("#pt-next-rand")?.addEventListener("click", () => {
    const practiced = new Set(Object.keys(Store.getObj("scores")));
    const pool = AppData.filterCases(state.dept, state.setting, state.tag);
    const next = AppData.pickRandomCase(pool.length ? pool : AppData.patients, practiced, id);
    if (next) ctx.navigate("patients", next.id);
  });
}
