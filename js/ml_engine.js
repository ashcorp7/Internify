// Internify DxML v2.0 — client-side ML diagnostic correlation engine
// Runs offline using weights trained by scripts/train_dx_model.py (data/dx_model.json):
//   • IDF-aware MAP Bernoulli Naive Bayes conditional probabilities P(f=1 | d)
//   • Label-smoothed L2-regularized Contrastive Softmax Logistic Regression
//   • Semantic finding alias propagation & directional implication
//   • Bayesian marginalization (probability pooling) across duplicate disease entries
//   • Post-hoc Temperature Scaling for calibrated probabilities
//   • Live Shannon Entropy / Expected Information Gain (EIG) active question ranking
// Falls back cleanly to improved rule-based Engine v2 if dx_model.json is unavailable.

import { Engine } from "./engine.js";

const TIME_FINDINGS = new Set(["acute", "chronic"]);

const IMPLIED_BY_COMPLAINT = {
  "rash-fever-child": ["fever", "rash"]
};

const IMPLIED_BY_FINDING = {
  "rash-fever-child.d1": ["cough", "coryza", "red_eyes"],
  "unvaccinated_measles": ["k_vaccine"]
};

const ALIAS_GROUPS = [
  ["dm", "x_dm"],
  ["curdy", "x_curdy"],
  ["frothy_dis", "x_frothy"],
  ["morning_stiff", "x_amstiff"],
  ["vision-loss.d3", "x_curtain"]
];

const ALIAS_MAP = (() => {
  const m = {};
  for (const g of ALIAS_GROUPS) {
    for (const f of g) m[f] = g.filter((x) => x !== f);
  }
  return m;
})();

function ownFindings(kb, uniqueComplaints) {
  const out = new Set();
  const cf = kb.complaintFindings || {};
  for (const c of uniqueComplaints) {
    if (cf[c]) out.add(cf[c]);
    if (IMPLIED_BY_COMPLAINT[c]) {
      for (const f of IMPLIED_BY_COMPLAINT[c]) out.add(f);
    }
  }
  return out;
}

function expandAnswers(raw, own) {
  const ans = { ...raw };
  for (const [k, v] of Object.entries(raw)) {
    for (const al of ALIAS_MAP[k] || []) {
      if (!(al in ans)) ans[al] = v;
    }
  }
  for (const [k, v] of Object.entries(ans)) {
    if (v && IMPLIED_BY_FINDING[k]) {
      for (const implied of IMPLIED_BY_FINDING[k]) {
        if (!(implied in ans)) ans[implied] = true;
      }
    }
  }
  for (const f of own) ans[f] = true;
  return ans;
}

function eligible(d, age, sex) {
  const only = d.sex || "";
  if (only && sex != null && only !== sex) return false;
  if (age == null || age < 0) return true;
  const minA = d.minAge ?? 0;
  const maxA = d.maxAge ?? 200;
  return age >= minA && age <= maxA;
}

function softmax(entries, temp) {
  if (!entries.length) return [];
  const invT = 1 / Math.max(0.1, temp);
  let maxZ = -Infinity;
  for (const e of entries) {
    const z = e.logit * invT;
    if (z > maxZ) maxZ = z;
  }
  let sum = 0;
  const out = entries.map((e) => {
    const w = Math.exp(Math.min(60, e.logit * invT - maxZ));
    sum += w;
    return { ...e, prob: w };
  });
  const denom = sum || 1;
  for (const e of out) e.prob /= denom;
  return out;
}

function entropyBits(probs) {
  let h = 0;
  for (let i = 0; i < probs.length; i++) {
    const p = probs[i];
    if (p > 1e-9) h -= p * Math.log2(p);
  }
  return h;
}

function confidenceLabel(prob, hasExtraPos, basic) {
  if (!hasExtraPos) return "Early / insufficient clues";
  if (prob >= 0.65) return "High probability";
  if (prob >= 0.35) return "Moderate probability";
  if (prob >= 0.16) return basic ? "Possible textbook match" : "Low-moderate probability";
  return "Low probability";
}

function computeEntryPosterior(kb, model, uniqueComplaints, ans, own, age, sex) {
  const conds = kb.conditions || [];
  const mconds = model.conditions || [];
  const temp = model.temperature || 1.0;

  const eligibleEntries = [];
  for (let i = 0; i < conds.length; i++) {
    const d = conds[i];
    if (!eligible(d, age, sex)) continue;
    if (!(d.complaints || []).some((c) => uniqueComplaints.includes(c))) continue;
    const mc = mconds[i];
    if (!mc) continue;

    let z = mc.b || 0;
    const ccMap = mc.cc || {};
    for (const c of uniqueComplaints) {
      z += c in ccMap ? ccMap[c] : -0.55;
    }

    const wp = mc.wp || {};
    const wn = mc.wn || {};
    const supports = d.supports || {};
    const againstSet = new Set(d.against || []);
    const contribs = [];
    const positives = [];
    const missing = [];
    const contrary = [];

    for (const [f, v] of Object.entries(ans)) {
      if (v === true && f in wp) {
        const scale = own.has(f) ? 0.45 : 1.0;
        const delta = wp[f] * scale;
        z += delta;
        contribs.push({ key: f, value: true, impact: delta, kind: againstSet.has(f) ? "against" : "support" });
        if (f in supports) positives.push(f);
        if (againstSet.has(f)) contrary.push(f);
      } else if (v === false && f in wn) {
        const delta = wn[f];
        z += delta;
        contribs.push({ key: f, value: false, impact: delta, kind: f in supports ? "missing" : "pertinent_neg" });
        if (f in supports) missing.push(f);
      }
    }

    contribs.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));
    const supKeys = Object.keys(supports);
    const nonTimeSup = supKeys.filter((k) => !TIME_FINDINGS.has(k));
    const gotW = positives.reduce((acc, k) => acc + Number(supports[k] || 0), 0);
    const totW = supKeys.reduce((acc, k) => acc + Number(supports[k] || 0), 0);

    eligibleEntries.push({
      cid: i,
      d,
      mc,
      logit: z,
      positives,
      missing,
      contrary,
      contribs,
      share: totW > 0 ? gotW / totW : 0,
      nonTimeSupCount: nonTimeSup.length,
      hasExtraPos: positives.some((k) => !TIME_FINDINGS.has(k) && !own.has(k)),
      hasOwnOnlySupport: nonTimeSup.length > 0 && nonTimeSup.every((k) => own.has(k))
    });
  }

  return softmax(eligibleEntries, temp).sort((a, b) => b.prob - a.prob || b.logit - a.logit);
}

/**
 * Exact probability marginalization across duplicate disease names
 * (e.g. Retinal detachment under both vision-loss and flashes).
 */
function poolPosteriorByDisease(entryPosterior, ans) {
  const byName = new Map();
  for (const e of entryPosterior) {
    const nm = e.d.name;
    const supKeys = Object.keys(e.d.supports || {});
    const toAsk = supKeys
      .filter((k) => !(k in ans))
      .sort((a, b) => Number(e.d.supports[b]) - Number(e.d.supports[a]))
      .slice(0, 3);

    const prev = byName.get(nm);
    if (!prev) {
      byName.set(nm, {
        name: nm,
        urgent: Boolean(e.d.urgent),
        basic: Boolean(e.d.basic),
        prob: e.prob,
        logit: e.logit,
        share: e.share,
        nonTimeSupCount: e.nonTimeSupCount,
        hasExtraPos: e.hasExtraPos,
        hasOwnOnlySupport: e.hasOwnOnlySupport,
        positives: [...e.positives],
        missing: [...e.missing],
        contrary: [...e.contrary],
        contribMap: new Map(e.contribs.map((c) => [c.key, c])),
        toAsk: [...toAsk]
      });
    } else {
      prev.prob += e.prob;
      prev.urgent = prev.urgent || Boolean(e.d.urgent);
      prev.basic = prev.basic && Boolean(e.d.basic);
      prev.logit = Math.max(prev.logit, e.logit);
      prev.share = Math.max(prev.share, e.share);
      prev.hasExtraPos = prev.hasExtraPos || e.hasExtraPos;
      prev.hasOwnOnlySupport = prev.hasOwnOnlySupport && e.hasOwnOnlySupport;
      prev.positives = [...new Set([...prev.positives, ...e.positives])];
      prev.missing = [...new Set([...prev.missing, ...e.missing])];
      prev.contrary = [...new Set([...prev.contrary, ...e.contrary])];
      prev.toAsk = [...new Set([...prev.toAsk, ...toAsk])].slice(0, 3);
      for (const c of e.contribs) {
        const old = prev.contribMap.get(c.key);
        if (!old || Math.abs(c.impact) > Math.abs(old.impact)) prev.contribMap.set(c.key, c);
      }
    }
  }

  return [...byName.values()]
    .map((p) => ({
      ...p,
      contribs: [...p.contribMap.values()].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    }))
    .sort((a, b) => b.prob - a.prob || b.logit - a.logit);
}

function rankByEIG(kb, model, entryPosterior, ans, own, sex) {
  const findings = kb.findings || {};
  const bg = model.bg || {};
  const candidates = new Set();

  for (const e of entryPosterior) {
    for (const f of Object.keys(e.d.supports || {})) candidates.add(f);
    for (const f of e.d.against || []) candidates.add(f);
  }

  const baseH = entropyBits(entryPosterior.map((e) => e.prob));
  const scored = [];
  const temp = model.temperature || 1.0;

  for (const f of candidates) {
    if (own.has(f)) continue;
    if (sex === "m" && findings[f]?.section === "M") continue;

    let pYes = 0;
    let urgentTouch = false;
    let weightSum = 0;
    for (const e of entryPosterior) {
      const th = e.mc.th?.[f];
      const p = th != null ? th : (bg[f] ?? 0.014);
      pYes += e.prob * p;
      if (e.d.urgent && f in (e.d.supports || {})) urgentTouch = true;
      weightSum += Number(e.d.supports?.[f] || (e.d.against?.includes(f) ? 1 : 0));
    }
    const pNo = 1 - pYes;

    const yesLogits = [];
    const noLogits = [];
    for (const e of entryPosterior) {
      const th = e.mc.th?.[f];
      const p = th != null ? th : (bg[f] ?? 0.014);
      const dwPos = e.mc.wp?.[f] ?? 0;
      const dwNeg = e.mc.wn?.[f] ?? 0;
      yesLogits.push({ logit: e.logit + dwPos, prob: e.prob * p });
      noLogits.push({ logit: e.logit + dwNeg, prob: e.prob * (1 - p) });
    }

    const hYes = entropyBits(softmax(yesLogits, temp).map((x) => x.prob));
    const hNo = entropyBits(softmax(noLogits, temp).map((x) => x.prob));
    const eig = Math.max(0, baseH - (pYes * hYes + pNo * hNo));

    scored.push({
      key: f,
      eig,
      urgentTouch,
      asked: f in ans,
      weightSum
    });
  }

  return scored.sort((a, b) => {
    if (b.eig !== a.eig) return b.eig - a.eig;
    if (a.urgentTouch !== b.urgentTouch) return a.urgentTouch ? -1 : 1;
    return b.weightSum - a.weightSum;
  });
}

export const MLEngine = {
  isReady(model) {
    return Boolean(model && Array.isArray(model.conditions) && model.conditions.length > 0);
  },

  info(model) {
    if (!this.isReady(model)) return null;
    return {
      name: model.name || "Internify DxML",
      version: model.version || "2.0",
      algorithm: model.algorithm || "IDF-MAP Naive Bayes + Softmax Logistic",
      trainedAt: model.trainedAt || "",
      temperature: model.temperature,
      nConditions: model.nConditions,
      nUniqueDiseases: model.nUniqueDiseases || model.nConditions,
      nFeatures: model.nFeatures,
      cohort: model.cohort || {},
      metrics: model.metrics || {}
    };
  },

  findingsFor(kb, model, complaints, age, sex, input = {}) {
    if (!this.isReady(model)) {
      return Engine.findingsFor(kb, complaints, age, sex).map((key) => ({ key, eig: 0, urgentTouch: false }));
    }
    const uniqueComplaints = [...new Set(complaints)];
    const own = ownFindings(kb, uniqueComplaints);
    const ans = expandAnswers(input, own);
    const entryPosterior = computeEntryPosterior(kb, model, uniqueComplaints, ans, own, age, sex);
    if (!entryPosterior.length) return [];
    return rankByEIG(kb, model, entryPosterior, ans, own, sex);
  },

  assess(kb, model, complaints, input, age, sex) {
    const uniqueComplaints = [...new Set(complaints)];
    const own = ownFindings(kb, uniqueComplaints);
    const ans = expandAnswers(input, own);
    const all = kb.conditions || [];
    const covered = uniqueComplaints.filter((c) => all.some((d) => (d.complaints || []).includes(c)));
    const uncovered = uniqueComplaints.filter((c) => !covered.includes(c));

    if (!this.isReady(model)) {
      const base = Engine.assess(kb, uniqueComplaints, input, age, sex);
      return { ...base, mode: "rule", entropy: null, nextQuestions: [] };
    }

    const entryPosterior = computeEntryPosterior(kb, model, uniqueComplaints, ans, own, age, sex);
    const pooled = poolPosteriorByDisease(entryPosterior, ans);
    const entropy = entropyBits(pooled.map((e) => e.prob));
    const maxH = pooled.length > 1 ? Math.log2(pooled.length) : 1;
    const certainty = pooled.length > 1 ? Math.max(0, Math.min(1, 1 - entropy / maxH)) : 1;

    const toResult = (e) => ({
      name: e.name,
      urgent: e.urgent,
      basic: e.basic,
      prob: e.prob,
      probPct: Math.round(e.prob * 100),
      logit: e.logit,
      share: e.share,
      fit: confidenceLabel(e.prob, e.hasExtraPos, e.basic),
      positives: e.positives,
      missing: e.missing,
      contrary: e.contrary,
      contribs: e.contribs.slice(0, 6),
      toAsk: e.toAsk
    });

    const probableEntry = pooled.find((e) => {
      const nonTimePos = e.positives.filter((k) => !TIME_FINDINGS.has(k)).length;
      const minNeeded = e.nonTimeSupCount <= 1 ? 1 : 2;
      return e.prob >= 0.14 && e.hasExtraPos && (nonTimePos >= minNeeded || e.prob >= 0.42) && e.share >= 0.25;
    });
    const probable = probableEntry ? toResult(probableEntry) : null;

    const others = pooled
      .filter((e) => e !== probableEntry && e.prob >= 0.04 && (e.hasExtraPos || (e.hasOwnOnlySupport && e.share >= 1.0)))
      .slice(0, 4)
      .map(toResult);

    const shownNames = new Set([probable?.name, ...others.map((r) => r.name)].filter(Boolean));
    const ruleOut = pooled
      .filter((e) => e.urgent && !shownNames.has(e.name))
      .map(toResult);

    const nextQuestions = rankByEIG(kb, model, entryPosterior, ans, own, sex)
      .filter((q) => !q.asked && q.eig > 0.002)
      .slice(0, 4);

    return {
      mode: "ml",
      modelName: `${model.name} v${model.version}`,
      probable,
      others,
      ruleOut,
      uncovered,
      entropy: Number(entropy.toFixed(2)),
      certaintyPct: Math.round(certainty * 100),
      candidateCount: pooled.length,
      nextQuestions,
      topRaw: pooled.slice(0, 5).map(toResult)
    };
  }
};
