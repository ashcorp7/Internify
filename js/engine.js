// Exact 1-to-1 port of Engine.kt — ranks textbook fit (a study aid, not a diagnosis).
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

function relevant(kb, uniqueComplaints, age, sex) {
  return (kb.conditions || []).filter(
    (d) => eligible(d, age, sex) && (d.complaints || []).some((c) => uniqueComplaints.includes(c))
  );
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
    const weight = new Map();
    for (const d of relevant(kb, uniqueComplaints, age, sex)) {
      for (const [k, v] of Object.entries(d.supports || {})) {
        weight.set(k, (weight.get(k) || 0) + Number(v));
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
    const all = kb.conditions || [];
    const covered = uniqueComplaints.filter((c) => all.some((d) => (d.complaints || []).includes(c)));
    const uncovered = uniqueComplaints.filter((c) => !covered.includes(c));

    const scored = relevant(kb, uniqueComplaints, age, sex)
      .map((d) => {
        const s = d.supports || {};
        const keys = Object.keys(s);
        const nonTimeKeys = keys.filter((k) => !TIME_FINDINGS.has(k));
        const positives = keys.filter((k) => ans[k] === true);
        const missing = keys.filter((k) => ans[k] === false);
        const contrary = (d.against || []).filter((k) => ans[k] === true);
        const total = keys.reduce((acc, k) => acc + Number(s[k]), 0);
        const got = positives.reduce((acc, k) => acc + Number(s[k]), 0);
        const lost = missing.reduce((acc, k) => acc + Number(s[k]) * 0.5, 0) + contrary.length * 2;
        const explains = uniqueComplaints.filter((c) => (d.complaints || []).includes(c)).length;
        const share = total > 0 ? got / total : 0;
        const base = got - lost + 2 * explains - 2 * (covered.length - explains);
        const score = base >= 0 ? base * (0.5 + share) : base * (1.5 - share);
        const basic = Boolean(d.basic);
        return {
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
      })
      .sort((a, b) => b.result.score - a.result.score || b.result.share - a.result.share);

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
