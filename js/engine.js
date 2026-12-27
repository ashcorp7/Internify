// Improved rule-based scoring engine v2 — parity with Engine.kt (a study aid, not a diagnosis).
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

function relevant(kb, uniqueComplaints, age, sex) {
  return (kb.conditions || []).filter(
    (d) => eligible(d, age, sex) && (d.complaints || []).some((c) => uniqueComplaints.includes(c))
  );
}

function computeIdf(kb) {
  const conds = kb.conditions || [];
  const n = conds.length || 1;
  const df = {};
  for (const d of conds) {
    for (const k of Object.keys(d.supports || {})) {
      df[k] = (df[k] || 0) + 1;
    }
  }
  const idf = {};
  for (const [k, cnt] of Object.entries(df)) {
    idf[k] = Math.min(2.4, Math.max(0.5, Math.log((n + 1) / (cnt + 1)) / 3));
  }
  return idf;
}

function fitLabel(got, share, basic) {
  if (got <= 0) return "not supported so far";
  if (basic) return "matches a textbook clue";
  if (share >= 0.6) return "fits well";
  if (share >= 0.35) return "fits partly";
  return "weak fit";
}

export const Engine = {
  findingsFor(kb, complaints, age, sex) {
    const uniqueComplaints = [...new Set(complaints)];
    const idf = computeIdf(kb);
    const weight = new Map();
    for (const d of relevant(kb, uniqueComplaints, age, sex)) {
      for (const [k, v] of Object.entries(d.supports || {})) {
        const w = Number(v) * (0.75 + 0.25 * (idf[k] || 1));
        weight.set(k, (weight.get(k) || 0) + w);
      }
      for (const k of d.against || []) {
        weight.set(k, (weight.get(k) || 0) + 1);
      }
    }
    const findings = kb.findings || {};
    const known = ownFindings(kb, uniqueComplaints);
    return [...weight.keys()]
      .filter((k) => !known.has(k) && !(sex === "m" && findings[k]?.section === "M"))
      .sort((a, b) => (weight.get(b) || 0) - (weight.get(a) || 0));
  },

  assess(kb, complaints, input, age, sex) {
    const uniqueComplaints = [...new Set(complaints)];
    const own = ownFindings(kb, uniqueComplaints);
    const ans = expandAnswers(input, own);
    const idf = computeIdf(kb);
    const all = kb.conditions || [];
    const covered = uniqueComplaints.filter((c) => all.some((d) => (d.complaints || []).includes(c)));
    const uncovered = uniqueComplaints.filter((c) => !covered.includes(c));

    // Pool duplicate disease names cleanly so diseases spanning 2 complaints never duplicate
    const byName = new Map();
    for (const d of relevant(kb, uniqueComplaints, age, sex)) {
      const s = d.supports || {};
      const keys = Object.keys(s);
      const nonTimeKeys = keys.filter((k) => !TIME_FINDINGS.has(k));
      const positives = keys.filter((k) => ans[k] === true);
      const missing = keys.filter((k) => ans[k] === false);
      const contrary = (d.against || []).filter((k) => ans[k] === true);

      const effW = (k) => {
        const w = Number(s[k]);
        if (TIME_FINDINGS.has(k)) return w * 0.6;
        if (own.has(k)) return w * 0.55;
        return w * (0.75 + 0.25 * (idf[k] || 1));
      };
      const total = keys.reduce((acc, k) => acc + effW(k), 0);
      const got = positives.reduce((acc, k) => acc + effW(k), 0);
      const lost = missing.reduce((acc, k) => acc + effW(k) * (Number(s[k]) >= 3 ? 0.78 : 0.5), 0) + contrary.length * 2.8;
      const explains = uniqueComplaints.filter((c) => (d.complaints || []).includes(c)).length;
      const share = total > 0 ? got / total : 0;
      const base = got - lost + 2.1 * explains - 1.6 * (covered.length - explains);
      const score = base >= 0 ? base * (0.55 + 0.7 * share) : base * (1.45 - 0.5 * share);
      const basic = Boolean(d.basic);

      const entry = {
        result: {
          name: d.name,
          urgent: Boolean(d.urgent),
          basic,
          fit: fitLabel(got, share, basic),
          score,
          share,
          positives,
          missing,
          contrary,
          toAsk: keys
            .filter((k) => !(k in ans))
            .sort((a, b) => Number(s[b]) - Number(s[a]))
            .slice(0, 3)
        },
        nonTimeSupportCount: nonTimeKeys.length,
        hasOwnOnlySupport: nonTimeKeys.length > 0 && nonTimeKeys.every((k) => own.has(k))
      };

      const prev = byName.get(d.name);
      if (!prev) {
        byName.set(d.name, entry);
      } else {
        const best = entry.result.score > prev.result.score || (entry.result.score === prev.result.score && entry.result.share > prev.result.share) ? entry : prev;
        const other = best === entry ? prev : entry;
        best.result.urgent = best.result.urgent || other.result.urgent;
        best.result.positives = [...new Set([...best.result.positives, ...other.result.positives])];
        best.result.missing = [...new Set([...best.result.missing, ...other.result.missing])];
        best.result.contrary = [...new Set([...best.result.contrary, ...other.result.contrary])];
        best.result.toAsk = [...new Set([...best.result.toAsk, ...other.result.toAsk])].slice(0, 3);
        byName.set(d.name, best);
      }
    }

    const scored = [...byName.values()].sort(
      (a, b) => b.result.score - a.result.score || b.result.share - a.result.share
    );

    const probableEntry = scored.find((s) => {
      const r = s.result;
      const nonTimePos = r.positives.filter((k) => !TIME_FINDINGS.has(k)).length;
      const hasExtraPositive = r.positives.some((k) => !TIME_FINDINGS.has(k) && !own.has(k));
      const minNeeded = s.nonTimeSupportCount <= 1 ? 1 : 2;
      return r.score > 0 && r.share >= 0.35 && nonTimePos >= minNeeded && hasExtraPositive;
    });
    const probable = probableEntry ? probableEntry.result : null;

    const others = scored
      .filter((s) => {
        const r = s.result;
        return (
          r !== probable &&
          r.score > 0 &&
          (r.positives.some((k) => !TIME_FINDINGS.has(k) && !own.has(k)) ||
            (s.hasOwnOnlySupport && r.share >= 1.0))
        );
      })
      .slice(0, 3)
      .map((s) => s.result);

    const ruleOut = scored
      .map((s) => s.result)
      .filter((r) => r.urgent && r !== probable && !others.includes(r));

    return { probable, others, ruleOut, uncovered };
  }
};
