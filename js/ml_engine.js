// Internify DxML v1.0 — client-side ML diagnostic correlation engine
// Runs offline using weights trained by scripts/train_dx_model.py (data/dx_model.json):
//   • MAP Bernoulli Naive Bayes conditional probabilities P(f=1 | d)
//   • L2-regularized Contrastive Softmax Logistic Regression weights (wp / wn / cc / b)
//   • Post-hoc Temperature Scaling for calibrated probabilities
//   • Live Shannon Entropy / Expected Information Gain (EIG) active question ranking
// Falls back cleanly to rule-based Engine if dx_model.json is unavailable.

import { Engine } from "./engine.js";

const TIME_FINDINGS = new Set(["acute", "chronic"]);

const IMPLIED_BY_COMPLAINT = {
  "rash-fever-child": ["fever", "rash"]
};

const IMPLIED_BY_FINDING = {
  "rash-fever-child.d1": ["cough", "coryza", "red_eyes"]
};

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

function computePosterior(kb, model, uniqueComplaints, ans, own, age, sex) {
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
      z += c in ccMap ? ccMap[c] : -0.5;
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
 * Rank unasked findings by Expected Information Gain (Shannon entropy reduction)
 * over the current posterior distribution P(d | history).
 */
function rankByEIG(kb, model, posterior, ans, own, sex) {
  const findings = kb.findings || {};
  const bg = model.bg || {};
  const candidates = new Set();

  for (const e of posterior) {
    for (const f of Object.keys(e.d.supports || {})) candidates.add(f);
    for (const f of e.d.against || []) candidates.add(f);
  }

  const baseH = entropyBits(posterior.map((e) => e.prob));
  const scored = [];
  const temp = model.temperature || 1.0;

  for (const f of candidates) {
    if (own.has(f)) continue;
    if (sex === "m" && findings[f]?.section === "M") continue;

    // P(f=1) = sum_d P(d) * theta[d,f]
    let pYes = 0;
    let urgentTouch = false;
    let weightSum = 0;
    for (const e of posterior) {
      const th = e.mc.th?.[f];
      const p = th != null ? th : (bg[f] ?? 0.015);
      pYes += e.prob * p;
      if (e.d.urgent && (f in (e.d.supports || {}))) urgentTouch = true;
      weightSum += Number(e.d.supports?.[f] || (e.d.against?.includes(f) ? 1 : 0));
    }
    const pNo = 1 - pYes;

    // Expected posterior entropy if f is answered Yes vs No
    const yesLogits = [];
    const noLogits = [];
    for (const e of posterior) {
      const th = e.mc.th?.[f];
      const p = th != null ? th : (bg[f] ?? 0.015);
      const dwPos = e.mc.wp?.[f] ?? 0;
      const dwNeg = e.mc.wn?.[f] ?? 0;
      // Blend learned logit shift with likelihood update for smooth entropy estimate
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
    // Keep urgent rule-out cues visible near the top when EIG is close
    if (b.eig !== a.eig) return b.eig - a.eig;
    if (a.urgentTouch !== b.urgentTouch) return a.urgentTouch ? -1 : 1;
    return b.weightSum - a.weightSum;
  });
}

export const MLEngine = {
  isReady(model) {
    return Boolean(model && Array.isArray(model.conditions) && model.conditions.length > 0);
  },

  /** Returns model metadata & evaluation benchmarks for transparent UI display. */
  info(model) {
    if (!this.isReady(model)) return null;
    return {
      name: model.name || "Internify DxML",
      version: model.version || "1.0",
      algorithm: model.algorithm || "Bayesian Logistic Regression",
      trainedAt: model.trainedAt || "",
      temperature: model.temperature,
      nConditions: model.nConditions,
      nFeatures: model.nFeatures,
      cohort: model.cohort || {},
      metrics: model.metrics || {}
    };
  },

  /**
   * Returns findings ordered by live Expected Information Gain (EIG).
   * Falls back to classic Engine.findingsFor if model is not loaded.
   */
  findingsFor(kb, model, complaints, age, sex, input = {}) {
    if (!this.isReady(model)) {
      return Engine.findingsFor(kb, complaints, age, sex).map((key) => ({ key, eig: 0, urgentTouch: false }));
    }
    const uniqueComplaints = [...new Set(complaints)];
    const own = ownFindings(kb, uniqueComplaints);
    const ans = expandAnswers(input, own);
    const posterior = computePosterior(kb, model, uniqueComplaints, ans, own, age, sex);
    if (!posterior.length) return [];
    return rankByEIG(kb, model, posterior, ans, own, sex);
  },

  /**
   * Correlates patient history with probable diagnoses using the trained ML model.
   * Returns calibrated probabilities, SHAP-style per-finding attributions,
   * top entropy-ranked next questions, urgent rule-outs, and entropy uncertainty.
   */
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

    const posterior = computePosterior(kb, model, uniqueComplaints, ans, own, age, sex);
    const entropy = entropyBits(posterior.map((e) => e.prob));
    const maxH = posterior.length > 1 ? Math.log2(posterior.length) : 1;
    const certainty = posterior.length > 1 ? Math.max(0, Math.min(1, 1 - entropy / maxH)) : 1;

    const toResult = (e) => {
      const supKeys = Object.keys(e.d.supports || {});
      return {
        name: e.d.name,
        urgent: Boolean(e.d.urgent),
        basic: Boolean(e.d.basic),
        prob: e.prob,
        probPct: Math.round(e.prob * 100),
        logit: e.logit,
        share: e.share,
        fit: confidenceLabel(e.prob, e.hasExtraPos, Boolean(e.d.basic)),
        positives: e.positives,
        missing: e.missing,
        contrary: e.contrary,
        contribs: e.contribs.slice(0, 6),
        toAsk: supKeys
          .filter((k) => !(k in ans))
          .sort((a, b) => Number(e.d.supports[b]) - Number(e.d.supports[a]))
          .slice(0, 3)
      };
    };

    const probableEntry = posterior.find((e) => {
      const nonTimePos = e.positives.filter((k) => !TIME_FINDINGS.has(k)).length;
      const minNeeded = e.nonTimeSupCount <= 1 ? 1 : 2;
      return e.prob >= 0.14 && e.hasExtraPos && (nonTimePos >= minNeeded || e.prob >= 0.42) && e.share >= 0.25;
    });
    const probable = probableEntry ? toResult(probableEntry) : null;

    const others = posterior
      .filter((e) => e !== probableEntry && e.prob >= 0.04 && (e.hasExtraPos || (e.hasOwnOnlySupport && e.share >= 1.0)))
      .slice(0, 4)
      .map(toResult);

    // Urgent safety net: always surface urgent eligible diagnoses not already in top list
    const shownNames = new Set([probable?.name, ...others.map((r) => r.name)].filter(Boolean));
    const ruleOut = posterior
      .filter((e) => e.d.urgent && !shownNames.has(e.d.name))
      .map(toResult);

    // Active next-question suggestions (unasked findings with highest EIG)
    const nextQuestions = rankByEIG(kb, model, posterior, ans, own, sex)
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
      candidateCount: posterior.length,
      nextQuestions,
      topRaw: posterior.slice(0, 5).map(toResult)
    };
  }
};
