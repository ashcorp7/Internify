// Full port of HistoryController.kt — EN/HI/MR guided history wizard, smart filtering & Engine assessment
import { Store, Formats } from "./store.js";
import { Engine } from "./engine.js";
import { AppData } from "./data.js";

const COMMON_IDS = ["fever", "cough", "abdominal-pain", "chest-pain", "headache", "vomiting", "breathlessness", "diarrhoea"];
const SAME = {
  "fever": "gen_fever", "cough": "resp_cough", "chest-pain": "cvs_chest_pain",
  "breathlessness": "resp_breathlessness", "abdominal-pain": "gi_abdominal_pain", "giddiness": "neuro_dizziness"
};
const STATUS = [["present", "Yes"], ["absent", "No"], ["unknown", "Unsure"], ["not_applicable", "N/A"]];
const YN_HI = ["हाँ", "नहीं", "पता नहीं", "लागू नहीं"];
const YN_MR = ["Hoy", "Nahi", "Mahit nahi", "Lagu nahi"];
const OPTIONAL_PARTICULARS = new Set(["p.gender_identity", "p.religion", "p.education", "p.address", "p.history_date_time"]);

const esc = Formats.esc;
const fmtNum = (n) => Math.abs(n - Math.trunc(n)) < 1e-9 ? String(Math.trunc(n)) : String(n);
const hours = (c) => (Number(c.n) || 0) * ({ hours: 1, days: 24, weeks: 168, months: 730, years: 8766 }[c.unit] || 24);

function tr(dict, lang, text) {
  if (lang === "en") return null;
  const pair = dict[text];
  if (!pair) return null;
  const val = pair[lang === "hi" ? 0 : 1];
  return val || null;
}
function trOr(dict, lang, text) {
  const hit = tr(dict, lang, text);
  if (hit) return hit;
  if (lang === "mr" && text.startsWith("Is this true: ")) return "He khare aahe ka: " + text.slice(14);
  if (lang === "hi" && text.startsWith("Is this true: ")) return "क्या यह सही है: " + text.slice(14);
  return text;
}
function parseAgeYears(s) {
  const raw = (s.p?.age || "").trim();
  if (!raw) return null;
  const parts = raw.split(/\s+/);
  const num = Number(parts[0]);
  if (!Number.isFinite(num)) return null;
  const div = { months: 12, weeks: 52, days: 365 }[(parts[1] || "years").toLowerCase()] || 1;
  return num / div;
}
function parseSex(s) {
  const raw = (s.p?.sex || "").trim().toLowerCase();
  if (raw.startsWith("f")) return "f";
  if (raw.startsWith("m")) return "m";
  return null;
}
function isRelevant(c, s) {
  const k = c.k;
  const p = s.p || {};
  const age = parseAgeYears(s);
  const sex = parseSex(s);
  const dept = s.dept || "";
  if (OPTIONAL_PARTICULARS.has(k) && !s.showOptPart) return false;
  if (k === "p.informant_other") return (p.informant || "").toLowerCase() === "other";
  if (k === "p.reliability_notes") return Boolean(p.reliability && p.reliability.toLowerCase() !== "reliable");
  if (k === "special-history.menstrual_history" || k === "special-history.obstetric_history") {
    if (sex === "m" || (age != null && age < 9)) return false;
  }
  if (k === "special-history.sexual_history" && age != null && age < 13) return false;
  if ((k === "special-history.paediatric_history" || k === "special-history.immunisation_history") && age != null && age >= 18 && dept !== "paediatrics") return false;
  return true;
}

export function buildHistoryCards(s) {
  const db = AppData.historyDb;
  const list = [];
  const cc = [...(s.cc || [])].sort((a, b) => hours(b) - hours(a));
  const known = (id) => db.complaints.find((c) => c.id === id);
  const common = (step) => (db.common[step] || []).forEach((c) => {
    const copy = { ...c, step };
    if (isRelevant(copy, s)) list.push(copy);
  });
  const specific = (step) => cc.forEach((c) => {
    const d = known(c.id);
    if (d) {
      (d.cards[step] || []).forEach((card) => list.push({ ...card, step }));
    } else if (step === "hopi") {
      const nm = c.name;
      [
        `When did the ${nm} start, and was it sudden or gradual?`,
        "Has it been getting better, worse or staying the same?",
        "How bad is it, and does it stop your daily work?",
        `What makes the ${nm} worse?`,
        "What makes it better?",
        "Do you have any other problem along with it?"
      ].forEach((q, i) => list.push({ k: `${c.id}.g${i}`, title: "History of presenting illness", sub: nm, q, type: "text", step }));
    }
  });

  db.steps.forEach((step) => {
    if (step === "complaints") {
      list.push({ k: "cc", title: "Chief complaints", q: db.opening, type: "cc", step });
    } else if (step === "assessment") {
      const dept = (db.depts || []).find((d) => d.id === s.dept);
      (dept?.cards || []).forEach((card) => list.push({ ...card, step: "dept" }));
      list.push({ k: "dx", title: "Assessment", q: "Clinical assessment", type: "dx", step });
    } else if (step === "summary") {
      common("closing");
      list.push({ k: "sum", title: "Summary", q: "Review the case sheet", type: "sum", step });
    } else {
      specific(step);
      common(step);
    }
  });
  return list;
}

export function renderHistory(root, ctx) {
  const db = AppData.historyDb;
  const dict = db.trDict || {};
  const s = Store.getObj("hx2");
  if (!s.a) s.a = {};
  if (!s.p) s.p = {};
  if (!s.cc) s.cc = [];
  if (!s.dx) s.dx = {};

  const list = buildHistoryCards(s);
  const at = Math.max(0, Math.min(s.at || 0, list.length - 1));
  s.at = at; s.len = list.length;
  const c = list[at];
  const lang = s.lang === "mrl" ? "mr" : (s.lang || "en");
  Store.set("hx2", s);

  const save = () => Store.set("hx2", s);
  const rerender = (scrollTop = false) => {
    const y = scrollTop ? 0 : window.scrollY;
    renderHistory(root, ctx);
    if (scrollTop) window.scrollTo({ top: 0, behavior: "instant" });
    else window.scrollTo(0, y);
  };
  const go = (idx) => { s.at = Math.max(0, Math.min(idx, list.length - 1)); save(); rerender(true); };

  const stepKeys = [...new Set(list.map((x) => x.step))];
  const stepHere = stepKeys.indexOf(c.step) + 1;
  const langNames = { en: "English", hi: "Hindi", mr: "Marathi" };
  const rawQ = c.q || "";
  const localQ = c[lang] || tr(dict, lang, rawQ) || "";
  const whyText = c.why ? (c.why.startsWith("Clue: ") ? "Clinical clue: " + c.why.slice(6) : "Why ask this: " + c.why) : "";

  let html = `
    <div class="row mb-10">
      <h1 style="margin:0;font-size:26px;font-weight:800;flex:1;">History</h1>
      <span class="small muted">Step ${stepHere} of ${stepKeys.length}</span>
    </div>
    <div class="row mb-10">
      <select id="hx-lang" class="select" aria-label="Language of history">
        <option value="en" ${lang === "en" ? "selected" : ""}>Language of history: English</option>
        <option value="hi" ${lang === "hi" ? "selected" : ""}>Language of history: Hindi</option>
        <option value="mr" ${lang === "mr" ? "selected" : ""}>Language of history: Marathi (Roman)</option>
      </select>
    </div>
  `;

  if (c.step === "particulars") {
    html += `<button id="hx-opt-toggle" class="btn btn-outline btn-full mb-10">${s.showOptPart ? "Hide optional particulars" : "Show optional particulars (religion, address, etc.)"}</button>`;
  }

  // Horizontal section pills
  html += `<div class="chip-strip" id="hx-pills">`;
  stepKeys.forEach((sk) => {
    const mine = list.filter((x) => x.step === sk);
    const title = mine[0].title;
    const done = mine.every((card) => {
      if (card.k.startsWith("p.")) return Boolean(s.p[card.k.slice(2)]);
      if (card.k === "cc") return s.cc.length > 0;
      return Boolean(s.a[card.k]);
    });
    const active = sk === c.step;
    html += `<button class="chip btn-tone ${active ? "active" : ""}" data-sk="${esc(sk)}">${done ? "✓ " : ""}${esc(title)}</button>`;
  });
  html += `</div>`;

  const pct = Math.round(((at + 1) / list.length) * 100);
  html += `
    <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
    <p class="tiny muted mb-10">Question ${at + 1} of ${list.length}</p>
    ${c.sub ? `<p class="small" style="color:var(--tint);font-weight:700;margin:0 0 4px;">${esc(c.sub)}</p>` : ""}
    <h2 style="margin:0 0 4px;font-size:22px;font-weight:800;line-height:1.25;">${esc(localQ || rawQ)}</h2>
    ${localQ ? `<p class="small muted" style="margin:0 0 6px;">${esc(rawQ)}</p>` : (lang !== "en" && c.k !== "sum" && c.k !== "dx" ? `<p class="tiny muted" style="margin:0 0 6px;">This question is in English only for now.</p>` : "")}
    ${whyText ? `<p class="small muted" style="margin:0 0 12px;">${esc(whyText)}</p>` : ""}
    <div id="hx-body"></div>
    ${c.sensitive ? `<p class="tiny muted mb-10">Stays on this device and is left out of the copied case sheet.</p>` : ""}
    <div class="row mt-10">
      <button id="hx-prev" class="btn btn-outline flex-1" ${at === 0 ? "disabled" : ""}>Back</button>
      ${c.type !== "sum" ? `<button id="hx-next" class="btn btn-primary" style="flex:1.5;">Next</button>` : ""}
    </div>
    <p class="tiny muted mt-10">Draft study content. Check it against your textbook and department protocol.</p>
  `;

  root.innerHTML = html;

  root.querySelector("#hx-lang").onchange = (e) => { s.lang = e.target.value; save(); rerender(false); };
  root.querySelector("#hx-opt-toggle")?.addEventListener("click", () => { s.showOptPart = !s.showOptPart; save(); rerender(false); });
  root.querySelectorAll("#hx-pills .chip").forEach((el) => {
    el.onclick = () => go(list.findIndex((x) => x.step === el.dataset.sk));
  });
  root.querySelector("#hx-pills .chip.active")?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  root.querySelector("#hx-prev").onclick = () => { if (at > 0) go(at - 1); };
  root.querySelector("#hx-next")?.addEventListener("click", () => {
    if (c.type === "cc" && !s.cc.length) { ctx.toast("Add at least one complaint"); return; }
    go(at + 1);
  });

  const body = root.querySelector("#hx-body");
  const ans = () => (s.a[c.k] = s.a[c.k] || {});
  const field = c.k.startsWith("p.") ? c.k.slice(2) : c.k;
  const opts = c.opts || [];

  const renderTicks = (items) => {
    const wrap = document.createElement("div");
    wrap.className = "mb-10";
    items.forEach((item) => {
      const picked = ans().t || [];
      const on = picked.includes(item);
      const b = document.createElement("button");
      b.className = `btn btn-full ${on ? "btn-primary" : "btn-outline"} mb-6`;
      b.style.justifyContent = "flex-start";
      b.textContent = trOr(dict, lang, item);
      b.onclick = () => {
        const cur = ans().t || [];
        ans().t = cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item];
        save(); rerender(false);
      };
      wrap.appendChild(b);
    });
    body.appendChild(wrap);
  };

  if (c.type === "select") {
    const sel = document.createElement("select");
    sel.className = "select mb-10";
    sel.innerHTML = `<option value="">Choose…</option>` + opts.map((o) => `<option value="${esc(o)}" ${s.p[field] === o ? "selected" : ""}>${esc(o)}</option>`).join("");
    sel.onchange = () => { s.p[field] = sel.value; save(); };
    body.appendChild(sel);
  } else if (c.type === "age") {
    const parts = (s.p[field] || "").trim().split(/\s+/);
    let num = parts[0] || "";
    let unit = parts[1] || "years";
    const row = document.createElement("div");
    row.className = "row mb-10";
    row.innerHTML = `
      <input id="hx-age-n" type="number" class="input flex-1" placeholder="Age" value="${esc(num)}" />
      <select id="hx-age-u" class="select" style="width:128px;">
        ${["years", "months", "weeks", "days"].map((u) => `<option value="${u}" ${u === unit ? "selected" : ""}>${u}</option>`).join("")}
      </select>`;
    body.appendChild(row);
    const storeAge = () => {
      num = row.querySelector("#hx-age-n").value.trim();
      unit = row.querySelector("#hx-age-u").value;
      s.p[field] = num ? `${num} ${unit}` : "";
      save();
    };
    row.querySelector("#hx-age-n").oninput = storeAge;
    row.querySelector("#hx-age-u").onchange = storeAge;
  } else if (c.type === "datetime") {
    const inp = document.createElement("input");
    inp.className = "input mb-10";
    inp.placeholder = "Date & time, e.g. 25 Dec 2026, 10:30 AM";
    inp.value = s.p[field] || "";
    inp.oninput = () => { s.p[field] = inp.value; save(); };
    body.appendChild(inp);
  } else if (c.type === "textarea") {
    const ta = document.createElement("textarea");
    ta.className = "textarea mb-10";
    ta.placeholder = "Answer";
    ta.value = s.p[field] || "";
    ta.oninput = () => { s.p[field] = ta.value; save(); };
    body.appendChild(ta);
  } else if (c.type === "text" && c.k.startsWith("p.")) {
    const inp = document.createElement("input");
    inp.className = "input mb-10";
    inp.placeholder = "Answer";
    inp.value = s.p[field] || "";
    inp.oninput = () => { s.p[field] = inp.value; save(); };
    body.appendChild(inp);
  } else if (c.type === "cc") {
    renderComplaints(body, s, db, save, rerender, ctx);
  } else if (c.type === "dx") {
    renderAssessment(body, s, db, dict, lang, save, rerender);
  } else if (c.type === "sum") {
    renderSummary(body, s, list, db, save, rerender, ctx);
  } else if (c.type === "ticks") {
    renderTicks(opts);
    const note = document.createElement("p");
    note.className = "tiny muted mb-6";
    note.textContent = "Tap what is present.";
    body.appendChild(note);
  } else if (c.type === "clues") {
    opts.forEach((item) => {
      const card = document.createElement("div");
      card.className = "card accent";
      const idx = item.indexOf(": ");
      card.innerHTML = idx >= 0
        ? `<strong>${esc(item.slice(0, idx))}</strong><div class="small muted mt-6">${esc(item.slice(idx + 2))}</div>`
        : `<div>${esc(item)}</div>`;
      body.appendChild(card);
    });
  }

  if (c.type === "yn" || (c.type === "text" && !c.k.startsWith("p."))) {
    if (c.type === "yn") {
      const labels = lang === "hi" ? YN_HI : lang === "mr" ? YN_MR : STATUS.map((x) => x[1]);
      const ynRow = document.createElement("div");
      ynRow.className = "grid-4 mb-10";
      STATUS.forEach(([v], idx) => {
        const on = ans().s === v;
        const b = document.createElement("button");
        b.className = `btn btn-sm ${on ? "btn-primary" : "btn-outline"}`;
        b.textContent = labels[idx];
        b.onclick = () => { ans().s = v; save(); rerender(false); };
        ynRow.appendChild(b);
      });
      body.appendChild(ynRow);
    }
    if (opts.length) renderTicks(opts);
    const lbl = document.createElement("label");
    lbl.className = "field-label";
    lbl.textContent = "Patient’s answer";
    const ta = document.createElement("textarea");
    ta.className = "textarea mb-10";
    ta.placeholder = "Type what the patient said";
    ta.value = ans().v || "";
    ta.oninput = () => { ans().v = ta.value; save(); };
    body.appendChild(lbl); body.appendChild(ta);

    const showNext = c.type === "text" || ans().s === "present";
    if (showNext && (c.next || []).length) {
      const h = document.createElement("h3");
      h.style.cssText = "margin:8px 0 6px;font-size:14.5px;font-weight:700;";
      h.textContent = "Then ask";
      body.appendChild(h);
      c.next.forEach((q, i) => {
        const qTr = tr(dict, lang, q);
        const ql = document.createElement("label");
        ql.className = "field-label";
        ql.innerHTML = `${esc(qTr || q)}${qTr ? `<div class="tiny muted">${esc(q)}</div>` : ""}`;
        const fi = document.createElement("input");
        fi.className = "input mb-10";
        fi.placeholder = "Answer";
        fi.value = (ans().f && ans().f[i]) || "";
        fi.oninput = () => { ans().f = ans().f || {}; ans().f[i] = fi.value; save(); };
        body.appendChild(ql); body.appendChild(fi);
      });
    }
  }
}

function renderComplaints(body, s, db, save, rerender, ctx) {
  const all = db.complaints || [];
  const depts = db.depts || [];
  let html = "";
  (s.cc || []).forEach((cc, i) => {
    html += `
      <div class="card row">
        <div class="flex-1">
          <strong>${esc(cc.name)}</strong>
          <div class="small muted">${fmtNum(Number(cc.n))} ${esc(cc.unit)}</div>
        </div>
        <button class="btn btn-outline btn-sm" data-rm="${i}">Remove</button>
      </div>`;
  });
  html += `
    <label class="field-label">Department</label>
    <select id="cc-dept" class="select mb-10">
      <option value="">General history only</option>
      ${depts.map((d) => `<option value="${esc(d.id)}" ${s.dept === d.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
    </select>
    <label class="field-label">Complaint</label>
    <input id="cc-name" class="input mb-6" placeholder="Type a symptom, e.g. pet dard or cough" />
    <div id="cc-sug" class="mb-10"></div>
    <div class="row mb-10">
      <input id="cc-num" type="number" step="any" min="0" class="input flex-1" placeholder="Since how long?" />
      <select id="cc-unit" class="select" style="width:122px;">
        ${["days", "hours", "weeks", "months", "years"].map((u) => `<option value="${u}">${u}</option>`).join("")}
      </select>
    </div>
    <button id="cc-add" class="btn btn-primary btn-full mb-6">Add complaint</button>
  `;
  body.innerHTML = html;

  body.querySelectorAll("[data-rm]").forEach((b) => {
    b.onclick = () => {
      s.cc.splice(Number(b.dataset.rm), 1);
      delete s.dx; s.show = false;
      save(); rerender(false);
    };
  });
  body.querySelector("#cc-dept").onchange = (e) => { s.dept = e.target.value; save(); };

  const nameBox = body.querySelector("#cc-name");
  const numBox = body.querySelector("#cc-num");
  const sugBox = body.querySelector("#cc-sug");

  function showSug(raw) {
    const q = raw.trim().toLowerCase();
    let hits;
    if (!q) {
      hits = COMMON_IDS.map((cid) => all.find((x) => x.id === (SAME[cid] || cid))).filter(Boolean);
      sugBox.innerHTML = `<div class="row-wrap">${hits.map((d) => `<button class="chip" data-pick="${esc(d.name)}">${esc(d.name)}</button>`).join("")}</div>`;
    } else {
      hits = all.map((d) => {
        const names = [d.name, ...(d.words || [])].map((w) => w.toLowerCase());
        const rank = names[0].startsWith(q) ? 0
          : names.some((w) => w.startsWith(q) || w.includes(" " + q)) ? 1
          : q.split(/\s+/).every((w) => names.join(" ").includes(w)) ? 2 : 9;
        return { d, rank };
      }).filter((x) => x.rank < 9).sort((a, b) => a.rank - b.rank || a.d.name.length - b.d.name.length).slice(0, 6).map((x) => x.d);
      sugBox.innerHTML = hits.length
        ? hits.map((d) => `<button class="list-item" data-pick="${esc(d.name)}"><span class="li-main"><strong>${esc(d.name)}</strong>${(d.words || []).length ? `<span class="li-meta">${esc(d.words.join(", "))}</span>` : ""}</span></button>`).join("")
        : `<p class="tiny muted">No match. It will be added as you typed it.</p>`;
    }
    sugBox.querySelectorAll("[data-pick]").forEach((el) => {
      el.onclick = () => { nameBox.value = el.dataset.pick; numBox.focus(); };
    });
  }
  nameBox.oninput = () => showSug(nameBox.value);
  showSug("");

  body.querySelector("#cc-add").onclick = () => {
    const typed = nameBox.value.trim();
    const n = Number(numBox.value);
    if (!typed || !Number.isFinite(n) || n <= 0) { ctx.toast("Enter the complaint and a valid duration"); return; }
    const matched = all.find((x) => x.name.toLowerCase() === typed.toLowerCase() || (x.words || []).some((w) => w.toLowerCase() === typed.toLowerCase()));
    const id = matched ? matched.id : "other_" + typed.toLowerCase().replace(/\s+/g, "_");
    if (s.cc.some((x) => x.id === id)) { ctx.toast("Already added — remove it above to change duration"); return; }
    s.cc.push({ id, name: matched ? matched.name : typed, n, unit: body.querySelector("#cc-unit").value });
    save(); rerender(false);
  };
}

function renderAssessment(body, s, db, dict, lang, save, rerender) {
  const kb = db.kb;
  const findings = kb.findings || {};
  const cc = s.cc || [];
  const known = (id) => db.complaints.find((c) => c.id === id);
  const ids = [...new Set(cc.map((c) => known(c.id)?.kb).filter(Boolean))];
  const age = parseAgeYears(s);
  const sex = parseSex(s);

  const tapped = s.dx || {};
  const derived = {};
  const fromHist = {};
  const conflicts = new Set();

  const daysList = cc.map((c) => hours(c) / 24);
  if (daysList.length) {
    const maxDays = Math.max(...daysList);
    if (maxDays <= 14) derived.acute = true;
    else if (maxDays > 21) derived.chronic = true;
  }
  cc.forEach((c) => {
    const days = hours(c) / 24;
    const d = known(c.id);
    if (!d) return;
    if (d.kb === "cough" && days >= 14) derived.cough2w = true;
    Object.values(d.cards || {}).forEach((cards) => {
      cards.filter((x) => x.f).forEach((card) => {
        const st = s.a?.[card.k]?.s;
        if (st === "present" || st === "absent") {
          const b = st === "present";
          if (card.f in fromHist && fromHist[card.f] !== b) {
            conflicts.add(card.f);
            fromHist[card.f] = true;
          } else fromHist[card.f] = b;
        }
      });
    });
  });

  const answers = { ...derived, ...fromHist, ...tapped };
  const asks = Engine.findingsFor(kb, ids, age, sex);
  if (!asks.length) {
    body.innerHTML = `<p class="muted">There is no diagnosis data for these complaints yet.</p>`;
    return;
  }

  let html = "";
  if (conflicts.size) {
    const names = [...conflicts].map((k) => findings[k]?.phrase || k).join(", ");
    html += `<p class="small mb-6" style="color:var(--warn);">Note: conflicting history answers for ${esc(names)} (counted as Yes — tap below to override).</p>`;
  }
  html += `<p class="small muted mb-10">Tap only what you have asked. Unanswered items count neither way.</p>`;

  const shown = s.more ? asks : asks.slice(0, 16);
  shown.forEach((f) => {
    const manual = f in tapped ? tapped[f] : null;
    const histVal = f in fromHist ? fromHist[f] : null;
    const durVal = f in derived ? derived[f] : null;
    const eff = manual ?? histVal ?? durVal;
    const askText = trOr(dict, lang, findings[f]?.ask || f);
    const tag = manual !== null ? "" : histVal === true ? "Yes (history)" : histVal === false ? "No (history)" : durVal === true ? "Yes (duration)" : "";
    html += `
      <div class="row" style="padding:8px 0;border-bottom:1px solid var(--line);">
        <div class="flex-1">
          <div style="font-size:14px;">${esc(askText)}</div>
          ${tag ? `<div class="tiny" style="color:var(--tint);">${tag}</div>` : ""}
        </div>
        <button class="btn btn-sm ${eff === true ? "btn-primary" : "btn-outline"}" data-f="${esc(f)}" data-v="1">Yes</button>
        <button class="btn btn-sm ${eff === false ? "btn-primary" : "btn-outline"}" data-f="${esc(f)}" data-v="0">No</button>
      </div>`;
  });
  if (asks.length > 16) {
    html += `<button id="dx-more" class="btn btn-outline btn-full mt-10 mb-10">${s.more ? "Show fewer questions" : `Show all ${asks.length} questions`}</button>`;
  }
  html += `
    <label class="field-label mt-10">Your provisional diagnosis</label>
    <input id="dx-guess" class="input mb-10" placeholder="Type your guess first" value="${esc(s.guess || "")}" />
    <button id="dx-cmp" class="btn btn-primary btn-full mb-10">Compare with suggestions</button>
  `;

  if (s.show) {
    const a = Engine.assess(kb, ids, answers, age, sex);
    const words = (xs) => xs.map((k) => findings[k]?.phrase || k).join(", ");
    const dxCard = (r, tag) => `
      <div class="card accent">
        <div class="tiny muted">${esc(tag + (r.urgent ? ", urgent" : ""))}</div>
        <div style="font-size:18px;font-weight:800;margin:2px 0;">${esc(r.name)}</div>
        <div class="small" style="color:var(--tint);font-weight:700;margin-bottom:4px;">${esc(r.fit)}</div>
        ${r.positives.length ? `<div class="small">For: ${esc(words(r.positives))}</div>` : ""}
        ${r.missing.length ? `<div class="small">Absent: ${esc(words(r.missing))}</div>` : ""}
        ${r.contrary.length ? `<div class="small" style="color:var(--bad);">Against: ${esc(words(r.contrary))}</div>` : ""}
      </div>`;
    html += a.probable ? dxCard(a.probable, "Probable diagnosis") : `<p class="mb-6"><strong>Not enough to suggest a probable diagnosis. Ask more of the questions above.</strong></p>`;
    a.others.forEach((r) => { html += dxCard(r, "Differential"); });
    if (a.ruleOut.length) {
      html += `<div class="card bad"><div class="tiny" style="color:var(--bad);font-weight:700;margin-bottom:4px;">Also rule out, urgent</div>` +
        a.ruleOut.map((r) => `<div class="small" style="margin-bottom:3px;">${esc(r.name)}${r.toAsk.length ? `: ask about ${esc(words(r.toAsk))}` : ""}</div>`).join("") + `</div>`;
    }
    if (a.uncovered.length) {
      html += `<p class="tiny muted">No diagnosis data yet for: ${esc(a.uncovered.join(", "))}</p>`;
    }
    html += `<p class="tiny muted">A study aid that ranks textbook fit. It does not diagnose. Confirm with examination, investigations and your teacher.</p>`;
  }

  body.innerHTML = html;
  body.querySelectorAll("[data-f]").forEach((b) => {
    b.onclick = () => {
      const f = b.dataset.f;
      const v = b.dataset.v === "1";
      s.dx = s.dx || {};
      if (f in s.dx && s.dx[f] === v) delete s.dx[f];
      else s.dx[f] = v;
      save(); rerender(false);
    };
  });
  body.querySelector("#dx-more")?.addEventListener("click", () => { s.more = !s.more; save(); rerender(false); });
  body.querySelector("#dx-guess").oninput = (e) => { s.guess = e.target.value; save(); };
  body.querySelector("#dx-cmp").onclick = () => { s.show = true; save(); rerender(false); };
}

function renderSummary(body, s, list, db, save, rerender, ctx) {
  if ((s.cc || []).length > 0 && !s.counted) {
    s.counted = true; save();
    const done = Store.getObj("hxDone");
    done.n = (done.n || 0) + 1;
    Store.set("hxDone", done);
  }
  const names = Object.fromEntries(STATUS);
  const findings = db.kb.findings || {};
  let out = "CASE HISTORY";
  let head = "";
  const push = (h, line) => {
    if (h !== head) { head = h; out += `\n\n${h.toUpperCase()}`; }
    out += `\n${line}`;
  };
  list.forEach((c) => {
    if (c.k === "cc") {
      (s.cc || []).forEach((it, idx) => push(c.title, `${idx + 1}. ${it.name} for ${fmtNum(Number(it.n))} ${it.unit}`));
    } else if (c.k.startsWith("p.")) {
      const v = s.p?.[c.k.slice(2)] || "";
      if (v && !c.sensitive) push(c.title, `${c.label || c.k}: ${v}`);
    } else if (s.a?.[c.k]) {
      const a = s.a[c.k];
      const parts = [];
      if (names[a.s]) parts.push(names[a.s]);
      if (a.v) parts.push(a.v);
      if ((c.type === "text" || a.s === "present") && a.f && c.next) {
        Object.entries(a.f).forEach(([i, val]) => {
          if (val && c.next[Number(i)]) parts.push(`${c.next[Number(i)]} ${val}`);
        });
      }
      if ((a.t || []).length) parts.push(a.t.join("; "));
      if (parts.length) {
        const sec = c.yn && a.s === "absent" ? "Negative history" : `${c.title}${c.sub ? " - " + c.sub : ""}`;
        push(sec, `${c.q} ${parts.join(". ")}`);
      }
    }
  });
  Object.entries(s.dx || {}).forEach(([fk, val]) => {
    push("Assessment findings", `${findings[fk]?.ask || fk} ${val ? "Yes" : "No"}`);
  });
  if (s.guess) push("Provisional diagnosis (student)", s.guess);

  body.innerHTML = `
    <div class="card"><div class="mono">${esc(out)}</div></div>
    <div class="row mb-10">
      <button id="sum-cp" class="btn btn-primary flex-1">Copy case sheet</button>
      <button id="sum-sh" class="btn btn-outline">Share</button>
    </div>
    <button id="sum-clr" class="btn btn-outline btn-full">Clear all</button>
  `;
  body.querySelector("#sum-cp").onclick = () => ctx.copyText(out);
  body.querySelector("#sum-sh").onclick = () => {
    if (navigator.share) navigator.share({ title: "Case History", text: out }).catch(() => {});
    else ctx.copyText(out);
  };
  body.querySelector("#sum-clr").onclick = () => {
    ctx.confirmModal("Clear case?", "This removes all entered answers for this history.", "Clear", () => {
      Store.set("hx2", { lang: s.lang || "en" });
      rerender(true);
    });
  };
}
