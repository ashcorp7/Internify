// QBank — Premium Locked by default; unlocks full MCQ/PYQ practice when students import a purchased pack (.zip / .json)
import { Store, Formats } from "./store.js";
import { QBankStore } from "./qbank_store.js";

const esc = Formats.esc;
const LETTERS = ["A", "B", "C", "D", "E", "F"];
const fmtNum = (n) => Number(n || 0).toLocaleString("en-IN");

// In-memory UI state for QBank sessions
const ui = {
  kind: "questions",
  phase: "All",
  search: "",
  slug: "",
  group: "All",
  filter: "All",
  mode: "subject", // "subject" | "custom" | "wrong"
  title: "",
  returnSub: "",
  refs: [], // [{ kind, slug, idx }]
  idx: 0,
  picks: {}, // key -> chosenIdx
  lastSummary: null,
  // Custom module builder
  cmSource: "questions",
  cmSlugs: new Set(),
  cmGroups: new Set(),
  cmSize: 10,
  cmRand: true,
  cmFilter: "All",
  statusMsg: "",
  statusErr: ""
};

const refKey = (r) => `${r.kind}:${r.slug}:${r.idx}`;
const qbStorageKey = (packId, prefix, kind, slug) => `qb_${packId}_${prefix}_${kind === "pyq" ? "pq" : "qb"}_${slug}`;
const statsKey = (packId) => `qb_${packId}_stats`;
const wrongKey = (packId) => `qb_${packId}_wrong`;

function getStat(packId, kind, slug) {
  const m = Store.getObj(statsKey(packId))[`${kind}_${slug}`];
  return m ? { a: m.a || 0, c: m.c || 0, b: m.b || 0 } : { a: 0, c: 0, b: 0 };
}

function saveStat(packId, kind, slug, entries, ans, bm) {
  let a = 0, c = 0, b = 0;
  for (const e of entries) {
    const k = String(e.idx);
    if (ans[k] !== undefined) {
      a++;
      if (Number(ans[k]) === Number(e.a)) c++;
    }
    if (bm[k]) b++;
  }
  const meta = Store.getObj(statsKey(packId));
  meta[`${kind}_${slug}`] = { a, c, b };
  Store.set(statsKey(packId), meta);
}

export function recordQBankAnswer(packId, ref, entry, chosenIdx, entries, onActivity) {
  const ak = qbStorageKey(packId, "ans", ref.kind, ref.slug);
  const bk = qbStorageKey(packId, "bm", ref.kind, ref.slug);
  const ans = Store.getObj(ak);
  const bm = Store.getObj(bk);
  ans[String(ref.idx)] = chosenIdx;
  Store.set(ak, ans);
  saveStat(packId, ref.kind, ref.slug, entries, ans, bm);

  const ok = Number(chosenIdx) === Number(entry.a);
  const wKey = wrongKey(packId);
  const wrong = Store.getObj(wKey);
  const rk = refKey(ref);
  if (!ok) {
    const prev = wrong[rk] || { n: 0 };
    wrong[rk] = { ts: Date.now(), n: (prev.n || 0) + 1, p: chosenIdx };
    Store.set(wKey, wrong);
  } else if (wrong[rk]) {
    delete wrong[rk];
    Store.set(wKey, wrong);
  }
  onActivity?.("qbank", ok ? 15 : 5, ok ? 1 : 0, 1);
  return ok;
}

function getWrongRefs(packId) {
  const wrong = Store.getObj(wrongKey(packId));
  return Object.entries(wrong)
    .map(([k, v]) => {
      const parts = k.split(":");
      if (parts.length !== 3) return null;
      const idx = Number(parts[2]);
      if (!Number.isFinite(idx)) return null;
      return { ts: v?.ts || 0, ref: { kind: parts[0], slug: parts[1], idx } };
    })
    .filter(Boolean)
    .sort((a, b) => b.ts - a.ts)
    .map((x) => x.ref);
}

function bindImportButton(container, btnSelector, inputSelector, onDone, ctx) {
  const btn = container.querySelector(btnSelector);
  const inp = container.querySelector(inputSelector);
  if (!btn || !inp) return;
  btn.onclick = () => inp.click();
  inp.onchange = async () => {
    const file = inp.files?.[0];
    if (!file) return;
    inp.value = "";
    btn.disabled = true;
    const origTxt = btn.textContent;
    btn.textContent = "Importing pack…";
    ui.statusMsg = "";
    ui.statusErr = "";
    try {
      const meta = await QBankStore.importFile(file);
      ui.slug = "";
      ui.cmSlugs.clear();
      ui.cmGroups.clear();
      ui.statusMsg = `Imported "${meta.name}" (${fmtNum(meta.totalQuestions + meta.totalPyqs)} MCQs)`;
      ctx.toast(ui.statusMsg);
      onDone();
    } catch (e) {
      ui.statusErr = e?.message || "Failed to import QBank pack.";
      btn.disabled = false;
      btn.textContent = origTxt;
      ctx.toast(ui.statusErr);
      onDone();
    }
  };
}

function renderLockedScreen(root, ctx, rerender) {
  root.innerHTML = `
    <div class="page-head">
      <h1>QBank</h1>
      <p>Premium Content · Import your purchased QBank pack</p>
    </div>

    <div class="card accent" style="padding:26px 20px;text-align:center;">
      <img src="assets/tool_qbank.png" alt="QBank" style="width:68px;height:68px;border-radius:16px;margin:0 auto 12px;display:block;box-shadow:0 8px 20px rgba(217,155,22,0.28);" />
      <span class="badge solid" style="margin-bottom:10px;letter-spacing:0.08em;">PREMIUM CONTENT</span>
      <h2 style="margin:6px 0 8px;font-size:24px;font-weight:800;letter-spacing:-0.02em;">Unlock with a QBank Pack</h2>
      <p class="small muted" style="max-width:460px;margin:0 auto 16px;line-height:1.55;">
        The built-in QBank database is locked as paid Premium content. If you have purchased a QBank dataset from AshCorp, select your <code>.zip</code> or <code>.json</code> pack file below to unlock practice immediately — and import multiple packs anytime.
      </p>

      ${ui.statusErr ? `<div class="card bad mb-10" style="text-align:left;max-width:460px;margin:0 auto 14px;"><span class="small">${esc(ui.statusErr)}</span></div>` : ""}

      <input id="qb-file-input" type="file" accept=".zip,.json,application/zip,application/json" style="display:none;" />
      <div style="max-width:460px;margin:0 auto 16px;">
        <button id="qb-import-btn" class="btn btn-primary btn-full" style="font-size:15px;padding:13px 16px;">
          Import QBank Pack (.zip / .json)
        </button>
      </div>

      <div class="card plain" style="text-align:left;max-width:460px;margin:0 auto 16px;">
        <div class="tiny muted" style="font-weight:700;letter-spacing:0.06em;margin-bottom:8px;">INCLUDED WHEN YOU IMPORT A PACK</div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Subject-wise &amp; chapter-wise MBBS MCQ banks + PYQs</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Custom module builder (5 / 10 / 25 / 50 Qs) with randomizer</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Wrong-questions bank, accuracy stats &amp; Question of the Day</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Question &amp; explanation images (online URLs or bundled in .zip)</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Multiple packs supported — stored offline on this device</span></div>
      </div>

      <div class="card plain" style="text-align:left;max-width:460px;margin:0 auto 16px;">
        <div class="tiny" style="font-weight:700;letter-spacing:0.06em;margin-bottom:6px;color:var(--gold);">DON&rsquo;T HAVE A PACK YET?</div>
        <p class="small muted" style="margin:0 0 10px;line-height:1.5;">
          Message us on Telegram (<strong>@jackofall3318</strong>) to purchase year-wise packs (1st&ndash;Final Prof) or the complete 19-subject bundle.
        </p>
        <div class="row" style="gap:8px;flex-wrap:wrap;">
          <a class="btn btn-primary btn-sm flex-1" href="https://t.me/jackofall3318" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13"/><path d="M22 2L15 22L11 13L2 9L22 2Z"/></svg>
            <span>Telegram @jackofall3318</span>
          </a>
          <button id="qb-copy-tg" class="btn btn-outline btn-sm" type="button">Copy</button>
        </div>
      </div>

      <div class="grid-2" style="max-width:460px;margin:0 auto;">
        <button id="qb-go-pts" class="btn btn-outline">Virtual patients</button>
        <button id="qb-go-hx" class="btn btn-outline">History taking</button>
      </div>
    </div>
  `;

  bindImportButton(root, "#qb-import-btn", "#qb-file-input", rerender, ctx);
  root.querySelector("#qb-copy-tg").onclick = () => ctx.copyText("@jackofall3318");
  root.querySelector("#qb-go-pts").onclick = () => ctx.navigate("patients", "");
  root.querySelector("#qb-go-hx").onclick = () => ctx.navigate("history", "");
}

function renderPackHeader(packs, active) {
  return `
    <div class="card mb-10" style="padding:12px;">
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;">
        <div class="flex-1" style="min-width:160px;">
          <div class="tiny muted" style="font-weight:700;letter-spacing:0.05em;">ACTIVE QBANK PACK</div>
          <select id="qb-pack-select" class="select" style="margin-top:4px;font-weight:700;">
            ${packs.map((p) => `<option value="${esc(p.id)}" ${p.id === active.id ? "selected" : ""}>${esc(p.name)} (${fmtNum(p.totalQuestions + p.totalPyqs)} Qs)</option>`).join("")}
          </select>
        </div>
        <input id="qb-add-file" type="file" accept=".zip,.json,application/zip,application/json" style="display:none;" />
        <button id="qb-add-pack" class="btn btn-primary btn-sm">+ Import pack</button>
        <button id="qb-manage-packs" class="btn btn-outline btn-sm">Manage (${packs.length})</button>
      </div>
      ${ui.statusMsg ? `<p class="tiny" style="color:var(--good);margin:8px 0 0;font-weight:600;">✓ ${esc(ui.statusMsg)}</p>` : ""}
      ${ui.statusErr ? `<p class="tiny" style="color:var(--bad);margin:8px 0 0;font-weight:600;">${esc(ui.statusErr)}</p>` : ""}
    </div>
  `;
}

function renderActionTabs(active) {
  const tabs = [
    ["", "Subjects"],
    ["custom", "Custom"],
    ["performance", "Performance"]
  ];
  return `
    <div class="grid-3 mb-10" style="gap:6px;">
      ${tabs.map(([id, label]) => `
        <button class="btn ${active === id ? "btn-primary" : "btn-outline"} btn-sm" data-qb-tab="${id}">${label}</button>
      `).join("")}
    </div>
  `;
}

function bindPackHeader(root, packs, active, ctx, rerender) {
  const sel = root.querySelector("#qb-pack-select");
  if (sel) {
    sel.onchange = () => {
      QBankStore.setActivePackId(sel.value);
      ui.slug = "";
      ui.cmSlugs.clear();
      ui.cmGroups.clear();
      ui.statusMsg = "";
      ui.statusErr = "";
      ctx.navigate("qbank", "");
    };
  }
  bindImportButton(root, "#qb-add-pack", "#qb-add-file", () => ctx.navigate("qbank", ""), ctx);
  const mg = root.querySelector("#qb-manage-packs");
  if (mg) {
    mg.onclick = () => {
      const p = ctx.openModal(`
        <h3>Installed QBank Packs</h3>
        <p class="small muted mb-10">Each purchased dataset is saved privately in your browser (offline-ready).</p>
        ${packs.map((pk) => `
          <div class="card plain row mb-8" style="gap:10px;align-items:center;">
            <div class="flex-1">
              <strong style="display:block;font-size:14px;">${esc(pk.name)}${pk.id === active.id ? " · Active" : ""}</strong>
              <span class="tiny muted">${pk.subjectCount} subjects · ${fmtNum(pk.totalQuestions)} QBank · ${fmtNum(pk.totalPyqs)} PYQs${pk.version ? ` · v${esc(pk.version)}` : ""}</span>
            </div>
            <button class="btn btn-outline btn-sm" data-del-pack="${esc(pk.id)}" style="color:var(--bad);">Remove</button>
          </div>
        `).join("")}
        <button id="mp-close" class="btn btn-primary btn-full mt-8">Done</button>
      `);
      p.querySelector("#mp-close").onclick = ctx.closeModal;
      p.querySelectorAll("[data-del-pack]").forEach((b) => {
        b.onclick = async () => {
          const id = b.dataset.delPack;
          await QBankStore.deletePack(id);
          ctx.closeModal();
          ctx.toast("Pack removed");
          ui.statusMsg = "";
          ctx.navigate("qbank", "");
        };
      });
    };
  }
  root.querySelectorAll("[data-qb-tab]").forEach((b) => {
    b.onclick = () => ctx.navigate("qbank", b.dataset.qbTab);
  });
}

async function renderHub(root, packs, active, ctx, rerender) {
  const isPyq = ui.kind === "pyq";
  const totalMode = isPyq ? active.totalPyqs : active.totalQuestions;
  let sumA = 0, sumC = 0, sumB = 0;
  for (const s of active.subjects) {
    const st = getStat(active.id, ui.kind, s.slug);
    sumA += st.a; sumC += st.c; sumB += st.b;
  }
  const acc = sumA ? Math.round((sumC / sumA) * 100) : 0;
  const phases = ["All", ...new Set(active.subjects.map((s) => s.phase).filter(Boolean))];
  const filtered = active.subjects.filter((s) => {
    const count = isPyq ? s.pyqCount : s.qCount;
    if (count <= 0) return false;
    if (ui.phase !== "All" && s.phase !== ui.phase) return false;
    if (ui.search.trim() && !s.name.toLowerCase().includes(ui.search.trim().toLowerCase())) return false;
    return true;
  });

  root.innerHTML = `
    <div class="page-head">
      <h1>QBank</h1>
      <p>${active.subjectCount} subjects · ${fmtNum(active.totalQuestions + active.totalPyqs)} Qs</p>
    </div>
    ${renderPackHeader(packs, active)}
    ${renderActionTabs("")}
    <div class="grid-2 mb-10">
      <button id="qb-mode-q" class="btn ${!isPyq ? "btn-primary" : "btn-outline"}">QBank (${fmtNum(active.totalQuestions)})</button>
      <button id="qb-mode-p" class="btn ${isPyq ? "btn-primary" : "btn-outline"}">PYQs (${fmtNum(active.totalPyqs)})</button>
    </div>
    <div class="card accent mb-10">
      <div class="progress-track"><div class="progress-fill" style="width:${totalMode ? Math.round((sumA / totalMode) * 100) : 0}%;"></div></div>
      <p class="tiny muted" style="margin:6px 0 0;">${fmtNum(sumA)} / ${fmtNum(totalMode)} attempted · ${acc}% accuracy · ${sumB} saved</p>
    </div>
    <input id="qb-search" class="input mb-8" placeholder="Search subject…" value="${esc(ui.search)}" />
    ${phases.length > 2 ? `<div class="chip-row mb-10">${phases.map((ph) => `<button class="chip ${ui.phase === ph ? "active" : ""}" data-ph="${esc(ph)}">${esc(ph)}</button>`).join("")}</div>` : ""}
    ${filtered.length ? filtered.map((s) => {
      const cnt = isPyq ? s.pyqCount : s.qCount;
      const st = getStat(active.id, ui.kind, s.slug);
      const sAcc = st.a ? Math.round((st.c / st.a) * 100) : 0;
      return `
        <button class="card clickable mb-8" style="width:100%;text-align:left;" data-open-subj="${esc(s.slug)}">
          <div class="row" style="align-items:center;gap:8px;">
            <strong class="flex-1" style="font-size:15px;">${esc(s.name)}</strong>
            <span class="badge">${fmtNum(cnt)} Qs</span>
          </div>
          <div class="tiny muted" style="margin-top:4px;">${esc(s.phase || "Clinical")} · ${fmtNum(st.a)}/${fmtNum(cnt)} done${st.a ? ` · ${sAcc}% acc` : ""}</div>
        </button>
      `;
    }).join("") : `<div class="card"><p class="small muted" style="margin:0;">No ${isPyq ? "PYQs" : "questions"} match this filter in "${esc(active.name)}".</p></div>`}
  `;

  bindPackHeader(root, packs, active, ctx, rerender);
  root.querySelector("#qb-mode-q").onclick = () => { ui.kind = "questions"; rerender(); };
  root.querySelector("#qb-mode-p").onclick = () => { ui.kind = "pyq"; rerender(); };
  const srch = root.querySelector("#qb-search");
  srch.oninput = () => {
    ui.search = srch.value;
    rerender();
    const again = root.querySelector("#qb-search");
    if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
  };
  root.querySelectorAll("[data-ph]").forEach((b) => {
    b.onclick = () => { ui.phase = b.dataset.ph; rerender(); };
  });
  root.querySelectorAll("[data-open-subj]").forEach((b) => {
    b.onclick = () => {
      ui.group = "All";
      ui.filter = "All";
      ctx.navigate("qbank", `subject:${ui.kind}:${b.dataset.openSubj}`);
    };
  });
}

async function renderSubject(root, packs, active, spec, ctx, rerender) {
  const parts = spec.split(":");
  const kind = parts[0] === "pyq" ? "pyq" : "questions";
  const slug = parts.slice(1).join(":");
  const subj = active.subjects.find((s) => s.slug === slug);
  if (!subj) { ctx.navigate("qbank", ""); return; }

  const entries = await QBankStore.loadSubject(active.id, kind, slug);
  const ans = Store.getObj(qbStorageKey(active.id, "ans", kind, slug));
  const bm = Store.getObj(qbStorageKey(active.id, "bm", kind, slug));
  const groups = kind === "pyq" ? (subj.exams || []) : (subj.chapters || []);

  const filtered = entries.filter((e) => {
    const grp = kind === "pyq" ? (e.x || "PYQ") : (e.c || "General");
    if (ui.group !== "All" && grp !== ui.group) return false;
    const k = String(e.idx);
    const hasAns = ans[k] !== undefined;
    if (ui.filter === "Unanswered" && hasAns) return false;
    if (ui.filter === "Wrong" && !(hasAns && Number(ans[k]) !== Number(e.a))) return false;
    if (ui.filter === "Saved" && !bm[k]) return false;
    return true;
  });

  root.innerHTML = `
    <div class="row mb-8" style="align-items:center;gap:8px;">
      <button id="qbs-back" class="btn btn-outline btn-sm">← Back</button>
      <div class="flex-1"><strong style="font-size:18px;">${esc(subj.name)}</strong><div class="tiny muted">${kind === "pyq" ? "PYQs" : "QBank"} · ${fmtNum(entries.length)} Qs</div></div>
    </div>
    <div class="chip-row mb-8">
      ${["All", "Unanswered", "Wrong", "Saved"].map((f) => `<button class="chip ${ui.filter === f ? "active" : ""}" data-fl="${f}">${f}</button>`).join("")}
    </div>
    ${groups.length ? `
      <select id="qbs-grp" class="select mb-10">
        <option value="All">All ${kind === "pyq" ? "exams" : "chapters"} (${fmtNum(entries.length)})</option>
        ${groups.map((g) => `<option value="${esc(g.name)}" ${ui.group === g.name ? "selected" : ""}>${esc(g.name)} (${g.count})</option>`).join("")}
      </select>
    ` : ""}
    <div class="card accent mb-10">
      <div class="row" style="align-items:center;gap:8px;">
        <div class="flex-1">
          <strong style="font-size:15px;">${fmtNum(filtered.length)} questions ready</strong>
          <div class="tiny muted">Tap Start to practice with instant explanations &amp; images</div>
        </div>
        <button id="qbs-start" class="btn btn-primary" ${filtered.length ? "" : "disabled"}>Start</button>
      </div>
    </div>
  `;

  root.querySelector("#qbs-back").onclick = () => ctx.navigate("qbank", "");
  root.querySelectorAll("[data-fl]").forEach((b) => { b.onclick = () => { ui.filter = b.dataset.fl; rerender(); }; });
  const grpSel = root.querySelector("#qbs-grp");
  if (grpSel) grpSel.onchange = () => { ui.group = grpSel.value; rerender(); };
  root.querySelector("#qbs-start").onclick = () => {
    ui.refs = filtered.map((e) => ({ kind, slug, idx: e.idx }));
    ui.idx = 0;
    ui.mode = "subject";
    ui.title = subj.name;
    ui.returnSub = `subject:${kind}:${slug}`;
    ui.picks = {};
    ctx.navigate("qbank", "practice");
  };
}

async function renderCustom(root, packs, active, ctx, rerender) {
  const sizes = [5, 10, 25, 50];
  root.innerHTML = `
    <div class="page-head">
      <h1>Custom Module</h1>
      <p>Pick subjects, count &amp; randomizer</p>
    </div>
    ${renderPackHeader(packs, active)}
    ${renderActionTabs("custom")}
    <div class="card mb-10">
      <div class="tiny muted" style="font-weight:700;margin-bottom:6px;">SOURCE</div>
      <div class="grid-3" style="gap:6px;">
        ${[["questions", "QBank"], ["pyq", "PYQs"], ["both", "Both"]].map(([k, l]) => `<button class="btn ${ui.cmSource === k ? "btn-primary" : "btn-outline"} btn-sm" data-src="${k}">${l}</button>`).join("")}
      </div>
      <div class="tiny muted" style="font-weight:700;margin:12px 0 6px;">FILTER</div>
      <div class="grid-3" style="gap:6px;">
        ${["All", "Unanswered", "Wrong"].map((f) => `<button class="btn ${ui.cmFilter === f ? "btn-primary" : "btn-outline"} btn-sm" data-cf="${f}">${f}</button>`).join("")}
      </div>
      <div class="tiny muted" style="font-weight:700;margin:12px 0 6px;">MODULE SIZE</div>
      <div class="grid-4" style="gap:6px;display:grid;grid-template-columns:repeat(4,1fr);">
        ${sizes.map((n) => `<button class="btn ${ui.cmSize === n ? "btn-primary" : "btn-outline"} btn-sm" data-sz="${n}">${n}</button>`).join("")}
      </div>
      <label class="row mt-10" style="gap:8px;align-items:center;cursor:pointer;">
        <input id="cm-rand" type="checkbox" ${ui.cmRand ? "checked" : ""} />
        <span class="small">Randomize question order</span>
      </label>
    </div>
    <div class="card mb-10">
      <div class="row mb-8" style="align-items:center;">
        <strong class="small flex-1">Subjects (${ui.cmSlugs.size ? `${ui.cmSlugs.size} selected` : `All ${active.subjects.length}`})</strong>
        <button id="cm-clear" class="btn btn-outline btn-sm">All subjects</button>
      </div>
      <div class="chip-row" style="flex-wrap:wrap;gap:6px;">
        ${active.subjects.map((s) => `<button class="chip ${ui.cmSlugs.has(s.slug) ? "active" : ""}" data-sl="${esc(s.slug)}">${esc(s.name)}</button>`).join("")}
      </div>
    </div>
    <button id="cm-start" class="btn btn-primary btn-full" style="padding:13px;">Start ${ui.cmSize}-question module</button>
  `;

  bindPackHeader(root, packs, active, ctx, rerender);
  root.querySelectorAll("[data-src]").forEach((b) => { b.onclick = () => { ui.cmSource = b.dataset.src; rerender(); }; });
  root.querySelectorAll("[data-cf]").forEach((b) => { b.onclick = () => { ui.cmFilter = b.dataset.cf; rerender(); }; });
  root.querySelectorAll("[data-sz]").forEach((b) => { b.onclick = () => { ui.cmSize = Number(b.dataset.sz); rerender(); }; });
  root.querySelector("#cm-rand").onchange = (e) => { ui.cmRand = e.target.checked; };
  root.querySelector("#cm-clear").onclick = () => { ui.cmSlugs.clear(); rerender(); };
  root.querySelectorAll("[data-sl]").forEach((b) => {
    b.onclick = () => {
      const s = b.dataset.sl;
      if (ui.cmSlugs.has(s)) ui.cmSlugs.delete(s); else ui.cmSlugs.add(s);
      rerender();
    };
  });
  root.querySelector("#cm-start").onclick = async () => {
    const kinds = ui.cmSource === "pyq" ? ["pyq"] : ui.cmSource === "both" ? ["questions", "pyq"] : ["questions"];
    const slugs = ui.cmSlugs.size ? [...ui.cmSlugs] : active.subjects.map((s) => s.slug);
    const wrongSet = new Set(getWrongRefs(active.id).map(refKey));
    const pool = [];
    for (const kind of kinds) {
      for (const slug of slugs) {
        const entries = await QBankStore.loadSubject(active.id, kind, slug);
        const ans = Store.getObj(qbStorageKey(active.id, "ans", kind, slug));
        for (const e of entries) {
          const ref = { kind, slug, idx: e.idx };
          const rk = refKey(ref);
          if (ui.cmFilter === "Unanswered" && ans[String(e.idx)] !== undefined) continue;
          if (ui.cmFilter === "Wrong" && !wrongSet.has(rk)) continue;
          pool.push(ref);
        }
      }
    }
    if (!pool.length) { ctx.toast("No questions match that selection."); return; }
    if (ui.cmRand) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    ui.refs = pool.slice(0, ui.cmSize);
    ui.idx = 0;
    ui.mode = "custom";
    ui.title = "Custom Module";
    ui.returnSub = "custom";
    ui.picks = {};
    ctx.navigate("qbank", "practice");
  };
}

async function renderPerformance(root, packs, active, ctx, rerender) {
  let qA = 0, qC = 0, pA = 0, pC = 0;
  for (const s of active.subjects) {
    const sq = getStat(active.id, "questions", s.slug);
    const sp = getStat(active.id, "pyq", s.slug);
    qA += sq.a; qC += sq.c; pA += sp.a; pC += sp.c;
  }
  const totA = qA + pA, totC = qC + pC;
  const acc = totA ? Math.round((totC / totA) * 100) : 0;
  const wrong = getWrongRefs(active.id);

  root.innerHTML = `
    <div class="page-head">
      <h1>Performance</h1>
      <p>Tracked per pack · ${esc(active.name)}</p>
    </div>
    ${renderPackHeader(packs, active)}
    ${renderActionTabs("performance")}
    <div class="card accent mb-10">
      <div class="stat-strip">
        <div class="stat-cell"><strong>${fmtNum(totA)}</strong><span>Attempted</span></div>
        <div class="stat-cell"><strong>${acc}%</strong><span>Accuracy</span></div>
        <div class="stat-cell"><strong>${fmtNum(wrong.length)}</strong><span>Wrong bank</span></div>
      </div>
    </div>
    <button id="perf-wrong" class="btn btn-primary btn-full mb-10" ${wrong.length ? "" : "disabled"}>
      Practice wrong questions (${fmtNum(wrong.length)})
    </button>
    <div class="card">
      <strong class="small" style="display:block;margin-bottom:8px;">Subject breakdown</strong>
      ${active.subjects.map((s) => {
        const sq = getStat(active.id, "questions", s.slug);
        const sp = getStat(active.id, "pyq", s.slug);
        const a = sq.a + sp.a, c = sq.c + sp.c;
        const pct = a ? Math.round((c / a) * 100) : 0;
        return `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line);"><span class="small flex-1">${esc(s.name)}</span><span class="tiny muted">${a ? `${c}/${a} (${pct}%)` : "—"}</span></div>`;
      }).join("")}
    </div>
  `;

  bindPackHeader(root, packs, active, ctx, rerender);
  root.querySelector("#perf-wrong").onclick = () => {
    if (!wrong.length) return;
    ui.refs = wrong;
    ui.idx = 0;
    ui.mode = "wrong";
    ui.title = "Wrong Questions";
    ui.returnSub = "performance";
    ui.picks = {};
    ctx.navigate("qbank", "practice");
  };
}

async function renderPractice(root, active, ctx, rerender) {
  if (!ui.refs.length) { ctx.navigate("qbank", ""); return; }
  ui.idx = Math.max(0, Math.min(ui.idx, ui.refs.length - 1));
  const ref = ui.refs[ui.idx];
  const entries = await QBankStore.loadSubject(active.id, ref.kind, ref.slug);
  const entry = entries.find((e) => e.idx === ref.idx) || entries[ref.idx];
  if (!entry) { ctx.navigate("qbank", ui.returnSub); return; }

  const subj = active.subjects.find((s) => s.slug === ref.slug);
  const rk = refKey(ref);
  const bmKey = qbStorageKey(active.id, "bm", ref.kind, ref.slug);
  const bm = Store.getObj(bmKey);
  const isBm = !!bm[String(entry.idx)];
  const picked = ui.picks[rk];
  const qImgs = await Promise.all((entry.i || []).map((src) => QBankStore.resolveImageUrl(active.id, src)));
  const eImgs = await Promise.all((entry.ei || []).map((src) => QBankStore.resolveImageUrl(active.id, src)));

  root.innerHTML = `
    <div class="row mb-8" style="align-items:center;gap:8px;">
      <button id="qp-exit" class="btn btn-outline btn-sm">← Exit</button>
      <div class="flex-1 tiny muted" style="text-align:center;">${esc(ui.title)} · Q ${ui.idx + 1} / ${ui.refs.length}</div>
      <button id="qp-bm" class="btn ${isBm ? "btn-primary" : "btn-outline"} btn-sm">${isBm ? "Saved" : "Save"}</button>
    </div>
    <div class="progress-track mb-10"><div class="progress-fill" style="width:${Math.round(((ui.idx + 1) / ui.refs.length) * 100)}%;"></div></div>
    <div class="card mb-10">
      <div class="tiny muted mb-6">${esc(subj?.name || ref.slug)} · ${esc(ref.kind === "pyq" ? (entry.x || "PYQ") : (entry.c || "General"))}</div>
      <div style="font-size:16px;font-weight:700;line-height:1.45;margin-bottom:12px;">${esc(entry.q).replace(/\n/g, "<br/>")}</div>
      ${qImgs.filter(Boolean).map((u) => `<img src="${esc(u)}" class="mb-10" style="max-width:100%;border-radius:10px;border:1px solid var(--line);cursor:pointer;" data-zoom="${esc(u)}" alt="Question image" />`).join("")}
      ${entry.o.map((opt, i) => {
        const isRight = picked !== undefined && i === Number(entry.a);
        const isWrong = picked !== undefined && i === picked && i !== Number(entry.a);
        const cls = isRight ? "good" : isWrong ? "bad" : "";
        const mark = isRight ? " ✓" : isWrong ? " ✕" : "";
        return `<button class="card clickable mb-6 ${cls}" style="width:100%;text-align:left;padding:11px 12px;" data-opt="${i}" ${picked !== undefined ? "disabled" : ""}><strong>${LETTERS[i] || i + 1}.</strong> ${esc(opt)}${mark}</button>`;
      }).join("")}
    </div>
    ${picked !== undefined ? `
      <div class="card mb-10 ${picked === Number(entry.a) ? "good" : "bad"}">
        <strong style="display:block;margin-bottom:6px;">${picked === Number(entry.a) ? "Correct!" : `Incorrect · Answer: ${LETTERS[entry.a] || entry.a + 1}`}</strong>
        ${entry.e ? `<p class="small" style="margin:0 0 8px;line-height:1.55;">${esc(entry.e).replace(/\n/g, "<br/>")}</p>` : ""}
        ${eImgs.filter(Boolean).map((u) => `<img src="${esc(u)}" class="mb-6" style="max-width:100%;border-radius:10px;border:1px solid var(--line);cursor:pointer;" data-zoom="${esc(u)}" alt="Explanation image" />`).join("")}
      </div>
    ` : ""}
    <div class="grid-2">
      <button id="qp-prev" class="btn btn-outline" ${ui.idx === 0 ? "disabled" : ""}>← Previous</button>
      <button id="qp-next" class="btn btn-primary">${ui.idx + 1 < ui.refs.length ? "Next →" : "Finish"}</button>
    </div>
  `;

  root.querySelector("#qp-exit").onclick = () => ctx.navigate("qbank", ui.returnSub);
  root.querySelector("#qp-bm").onclick = () => {
    const cur = Store.getObj(bmKey);
    cur[String(entry.idx)] = !isBm;
    Store.set(bmKey, cur);
    saveStat(active.id, ref.kind, ref.slug, entries, Store.getObj(qbStorageKey(active.id, "ans", ref.kind, ref.slug)), cur);
    rerender();
  };
  root.querySelectorAll("[data-opt]").forEach((b) => {
    b.onclick = () => {
      const choice = Number(b.dataset.opt);
      ui.picks[rk] = choice;
      recordQBankAnswer(active.id, ref, entry, choice, entries, ctx.recordActivity);
      rerender();
    };
  });
  root.querySelectorAll("[data-zoom]").forEach((img) => {
    img.onclick = () => ctx.openLightbox?.(img.dataset.zoom);
  });
  root.querySelector("#qp-prev").onclick = () => { ui.idx--; rerender(); };
  root.querySelector("#qp-next").onclick = () => {
    if (ui.idx + 1 < ui.refs.length) { ui.idx++; rerender(); }
    else { ctx.toast("Session completed!"); ctx.navigate("qbank", "performance"); }
  };
}

export async function renderQBank(root, subId, ctx) {
  root.innerHTML = `<div class="card"><p class="small muted" style="margin:0;">Loading QBank…</p></div>`;
  let packs = [];
  let active = null;
  try {
    packs = await QBankStore.listPacks();
    active = await QBankStore.getActivePack();
  } catch (e) {
    ui.statusErr = e?.message || "Browser storage unavailable for QBank packs.";
  }
  const rerender = () => renderQBank(root, subId, ctx);
  if (!active) {
    renderLockedScreen(root, ctx, rerender);
    return;
  }
  if (subId === "practice") return renderPractice(root, active, ctx, rerender);
  if (subId === "custom") return renderCustom(root, packs, active, ctx, rerender);
  if (subId === "performance") return renderPerformance(root, packs, active, ctx, rerender);
  if (subId && subId.startsWith("subject:")) return renderSubject(root, packs, active, subId.slice(8), ctx, rerender);
  return renderHub(root, packs, active, ctx, rerender);
}
