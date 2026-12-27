#!/usr/bin/env python3
"""
Train Internify DxML v2.0 — calibrated, interpretable, offline ML diagnostic
correlation engine for the expanded 499-entry (494 unique disease) / 624-finding
/ 178-complaint clinical KB.

Improvements over v1.0:
  • Semantic finding alias propagation (e.g. dm <-> x_dm, curdy <-> x_curdy,
    frothy_dis <-> x_frothy, morning_stiff <-> x_amstiff, vision-loss.d3 <-> x_curtain)
  • Directional implication (unvaccinated_measles -> k_vaccine)
  • Disease-name probability pooling (log-sum-exp / sum of probs across the 5
    duplicate-name entries across chief complaints so Retinal detachment etc.
    never duplicate and urgent flags are preserved)
  • Specificity-aware (IDF-weighted) MAP Naive Bayes initialization + cardinal
    feature missing/contradiction calibration
  • Label-smoothed (eps=0.015) L2-regularized Contrastive Softmax SGD (7 epochs,
    cosine LR decay) over mixed, partial, and multi-complaint histories
  • Post-hoc Temperature Scaling fit on held-out calibration split
  • Multi-split test evaluation: mixed, partial, AND multi-complaint histories
    benchmarked against both classic rule-based v1 and improved rule-based v2
"""

import json
import math
import os
import random
import time
from collections import defaultdict
from datetime import datetime, timezone

SEED = 20261227
TIME_FINDINGS = {"acute", "chronic"}

IMPLIED_BY_COMPLAINT = {
    "rash-fever-child": ["fever", "rash"]
}

IMPLIED_BY_FINDING = {
    "rash-fever-child.d1": ["cough", "coryza", "red_eyes"],
    "unvaccinated_measles": ["k_vaccine"],
}

ALIAS_GROUPS = [
    ("dm", "x_dm"),
    ("curdy", "x_curdy"),
    ("frothy_dis", "x_frothy"),
    ("morning_stiff", "x_amstiff"),
    ("vision-loss.d3", "x_curtain"),
]

ALIAS_MAP = {}
for g in ALIAS_GROUPS:
    for f in g:
        ALIAS_MAP[f] = [x for x in g if x != f]

WEIGHT_TO_THETA = {
    1: 0.56,
    2: 0.70,
    3: 0.83,
    4: 0.90,
    5: 0.95,
}
AGAINST_THETA = 0.03
BG_NOISE_DEFAULT = 0.013


def load_kb(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)["kb"]


def expand_own_findings(kb, complaints):
    cf = kb.get("complaintFindings") or {}
    out = set()
    for c in complaints:
        if c in cf:
            out.add(cf[c])
        for imp in IMPLIED_BY_COMPLAINT.get(c, []):
            out.add(imp)
    return out


def expand_answers(raw, own):
    ans = dict(raw)
    # Propagate symmetric semantic aliases first (don't overwrite explicit answers)
    for k, v in list(raw.items()):
        for al in ALIAS_MAP.get(k, ()):
            if al not in ans:
                ans[al] = v
    # Propagate directional implications when finding is present
    for k, v in list(ans.items()):
        if v and k in IMPLIED_BY_FINDING:
            for imp in IMPLIED_BY_FINDING[k]:
                if imp not in ans:
                    ans[imp] = True
    for f in own:
        ans[f] = True
    return ans


def eligible(cond, age, sex):
    only = cond.get("sex") or ""
    if only and sex is not None and only != sex:
        return False
    if age is None or age < 0:
        return True
    return cond.get("minAge", 0) <= age <= cond.get("maxAge", 200)


def rule_score_v1(cond, complaints, covered_count, ans):
    s = cond.get("supports") or {}
    keys = list(s.keys())
    positives = [k for k in keys if ans.get(k) is True]
    missing = [k for k in keys if ans.get(k) is False]
    contrary = [k for k in (cond.get("against") or []) if ans.get(k) is True]
    total = sum(float(s[k]) for k in keys)
    got = sum(float(s[k]) for k in positives)
    lost = sum(float(s[k]) * 0.5 for k in missing) + len(contrary) * 2.0
    explains = sum(1 for c in complaints if c in (cond.get("complaints") or []))
    share = got / total if total > 0 else 0.0
    base = got - lost + 2 * explains - 2 * (covered_count - explains)
    return (base * (0.5 + share) if base >= 0 else base * (1.5 - share)), share


def rule_score_v2(cond, complaints, covered_count, ans, idf_map, own):
    s = cond.get("supports") or {}
    keys = list(s.keys())
    positives = [k for k in keys if ans.get(k) is True]
    missing = [k for k in keys if ans.get(k) is False]
    contrary = [k for k in (cond.get("against") or []) if ans.get(k) is True]

    def eff_w(k):
        w = float(s[k])
        idf = idf_map.get(k, 1.0)
        if k in TIME_FINDINGS:
            return w * 0.6
        if k in own:
            return w * 0.55
        return w * (0.75 + 0.25 * idf)

    total = sum(eff_w(k) for k in keys)
    got = sum(eff_w(k) for k in positives)
    # Sharper penalty for missing cardinal features (w >= 3) & contradicting clues
    lost = sum(eff_w(k) * (0.78 if float(s[k]) >= 3 else 0.5) for k in missing) + len(contrary) * 2.8
    explains = sum(1 for c in complaints if c in (cond.get("complaints") or []))
    share = got / total if total > 0 else 0.0
    base = got - lost + 2.1 * explains - 1.6 * (covered_count - explains)
    score = base * (0.55 + 0.7 * share) if base >= 0 else base * (1.45 - 0.5 * share)
    return score, share


def generate_case(rng, cid, cond, comp_to_findings, kb, mode="mixed"):
    c_comps = cond.get("complaints") or []
    if not c_comps:
        return None

    if mode == "multi" and len(c_comps) >= 2:
        n_cc = min(len(c_comps), rng.choice([2, 2, 3]) if len(c_comps) >= 3 else 2)
    elif len(c_comps) == 1 or rng.random() < 0.72:
        n_cc = 1
    else:
        n_cc = 2
    chosen_cc = rng.sample(c_comps, n_cc)
    own = expand_own_findings(kb, chosen_cc)

    only_sex = cond.get("sex")
    sex = only_sex if only_sex in ("m", "f") else rng.choice(["m", "f"])
    min_a = max(0, int(cond.get("minAge", 0) or 0))
    max_a = min(95, int(cond.get("maxAge", 130) or 130))
    if max_a < min_a:
        min_a, max_a = 0, 80
    age = rng.randint(min_a, max_a)

    if mode == "partial":
        ask_prob = rng.uniform(0.35, 0.72)
    else:
        r = rng.random()
        if r < 0.35:
            ask_prob = rng.uniform(0.84, 1.0)
        elif r < 0.80:
            ask_prob = rng.uniform(0.45, 0.84)
        else:
            ask_prob = rng.uniform(0.28, 0.45)

    supports = cond.get("supports") or {}
    against = cond.get("against") or []
    raw_ans = {}

    for f, w in supports.items():
        if f in own:
            continue
        if rng.random() < ask_prob:
            theta = WEIGHT_TO_THETA.get(int(w), 0.75)
            raw_ans[f] = rng.random() < theta

    for f in against:
        if f in own:
            continue
        if rng.random() < ask_prob * 0.88:
            raw_ans[f] = rng.random() < AGAINST_THETA

    siblings = set()
    for cc in chosen_cc:
        siblings.update(comp_to_findings.get(cc, ()))
    siblings.difference_update(supports.keys())
    siblings.difference_update(against)
    siblings.difference_update(own)

    if siblings:
        sib_list = list(siblings)
        k_neg = min(len(sib_list), rng.randint(0, 7))
        for f in rng.sample(sib_list, k_neg):
            raw_ans[f] = rng.random() < 0.035
        if rng.random() < 0.30:
            raw_ans[rng.choice(sib_list)] = True

    ans = expand_answers(raw_ans, own)
    return {
        "y": cid,
        "name": cond["name"],
        "cc": chosen_cc,
        "age": age,
        "sex": sex,
        "ans": ans,
        "own": own,
    }


def pool_by_disease(probs, conditions):
    """Pool entry probabilities across duplicate disease names."""
    pooled = defaultdict(float)
    for cid, p in probs.items():
        pooled[conditions[cid]["name"]] += p
    return pooled


def compute_metrics_by_name(probs_list, target_names):
    n = len(target_names)
    if n == 0:
        return {}
    top1 = top3 = top5 = 0
    nll = 0.0
    brier = 0.0
    bins = [[0, 0.0, 0.0] for _ in range(10)]

    for probs, y_name in zip(probs_list, target_names):
        ranked = sorted(probs.items(), key=lambda kv: -kv[1])
        top_names = [nm for nm, _ in ranked[:5]]
        if top_names and top_names[0] == y_name:
            top1 += 1
        if y_name in top_names[:3]:
            top3 += 1
        if y_name in top_names[:5]:
            top5 += 1

        p_true = max(1e-6, min(1.0, probs.get(y_name, 1e-6)))
        nll += -math.log(p_true)

        s_p2 = sum(p * p for p in probs.values())
        brier += s_p2 - 2.0 * probs.get(y_name, 0.0) + 1.0

        if ranked:
            pred_nm, conf = ranked[0]
            b = min(9, int(conf * 10))
            bins[b][0] += 1
            bins[b][1] += conf
            bins[b][2] += 1.0 if pred_nm == y_name else 0.0

    ece = sum((cnt / n) * abs((acc_s / cnt) - (conf_s / cnt)) for cnt, conf_s, acc_s in bins if cnt > 0)
    return {
        "n": n,
        "top1": round(top1 / n, 4),
        "top3": round(top3 / n, 4),
        "top5": round(top5 / n, 4),
        "nll": round(nll / n, 4),
        "brier": round(brier / n, 4),
        "ece": round(ece, 4),
    }


def eval_rule(cases, conditions, comp_to_cids, version="v1", idf_map=None):
    n = len(cases)
    top1 = top3 = top5 = 0
    for case in cases:
        cands = set()
        for cc in case["cc"]:
            cands.update(comp_to_cids.get(cc, ()))
        elig = [cid for cid in cands if eligible(conditions[cid], case["age"], case["sex"])]
        covered = sum(1 for cc in case["cc"] if comp_to_cids.get(cc))
        best_by_name = {}
        for cid in elig:
            if version == "v1":
                sc, sh = rule_score_v1(conditions[cid], case["cc"], covered, case["ans"])
            else:
                sc, sh = rule_score_v2(conditions[cid], case["cc"], covered, case["ans"], idf_map, case["own"])
            nm = conditions[cid]["name"]
            if nm not in best_by_name or (sc, sh) > best_by_name[nm]:
                best_by_name[nm] = (sc, sh)
        ranked = sorted(best_by_name.items(), key=lambda kv: (-kv[1][0], -kv[1][1]))
        names = [x[0] for x in ranked[:5]]
        if names and names[0] == case["name"]:
            top1 += 1
        if case["name"] in names[:3]:
            top3 += 1
        if case["name"] in names[:5]:
            top5 += 1
    return {
        "n": n,
        "top1": round(top1 / n, 4),
        "top3": round(top3 / n, 4),
        "top5": round(top5 / n, 4),
    }


def softmax_logits(logits, temp=1.0):
    if not logits:
        return {}
    inv_t = 1.0 / max(0.1, temp)
    max_l = max(v * inv_t for v in logits.values())
    exps = {k: math.exp(min(60.0, v * inv_t - max_l)) for k, v in logits.items()}
    s = sum(exps.values()) or 1.0
    return {k: v / s for k, v in exps.items()}


def predict_logits(case, conditions, comp_to_cids, bias, wp, wn, cc_w):
    cands = set()
    for cc in case["cc"]:
        cands.update(comp_to_cids.get(cc, ()))
    elig = [cid for cid in cands if eligible(conditions[cid], case["age"], case["sex"])]
    if not elig:
        return {}
    ans = case["ans"]
    own = case["own"]
    pos_f = [f for f, v in ans.items() if v is True]
    neg_f = [f for f, v in ans.items() if v is False]

    logits = {}
    for cid in elig:
        z = bias[cid]
        c_cc = cc_w[cid]
        for cc in case["cc"]:
            z += c_cc.get(cc, -0.55)
        c_wp = wp[cid]
        c_wn = wn[cid]
        for f in pos_f:
            if f in c_wp:
                z += c_wp[f] * (0.45 if f in own else 1.0)
        for f in neg_f:
            if f in c_wn:
                z += c_wn[f]
        logits[cid] = z
    return logits


def main():
    t0 = time.time()
    rng = random.Random(SEED)

    base_dir = "/home/antigravity/Internify-web"
    kb_path = os.path.join(base_dir, "data", "history.json")
    out_path = os.path.join(base_dir, "data", "dx_model.json")

    kb = load_kb(kb_path)
    conditions = kb["conditions"]
    n_conds = len(conditions)
    unique_names = len({c["name"] for c in conditions})
    print(f"Loaded KB: {n_conds} entries ({unique_names} unique diseases), {len(kb['findings'])} findings")

    # Compute IDF specificity map across conditions for improved rule_score_v2 & Bayesian init
    df_counts = defaultdict(int)
    for c in conditions:
        for f in set((c.get("supports") or {}).keys()):
            df_counts[f] += 1
    idf_map = {f: min(2.4, max(0.5, math.log((n_conds + 1.0) / (df + 1.0)) / 3.0)) for f, df in df_counts.items()}

    comp_to_cids = defaultdict(list)
    comp_to_findings = defaultdict(set)
    for cid, cond in enumerate(conditions):
        for cc in cond.get("complaints") or []:
            comp_to_cids[cc].append(cid)
            comp_to_findings[cc].update((cond.get("supports") or {}).keys())
            comp_to_findings[cc].update(cond.get("against") or [])

    # Generate stratified synthetic cohort across all 499 condition entries
    train_cases = []
    val_cases = []
    test_mixed = []
    test_partial = []
    test_multi = []
    for cid, cond in enumerate(conditions):
        for _ in range(60):
            c = generate_case(rng, cid, cond, comp_to_findings, kb, "mixed")
            if c:
                train_cases.append(c)
        for _ in range(10):
            c = generate_case(rng, cid, cond, comp_to_findings, kb, "mixed")
            if c:
                val_cases.append(c)
        for _ in range(10):
            c = generate_case(rng, cid, cond, comp_to_findings, kb, "mixed")
            if c:
                test_mixed.append(c)
        for _ in range(6):
            c = generate_case(rng, cid, cond, comp_to_findings, kb, "partial")
            if c:
                test_partial.append(c)
        if len(cond.get("complaints") or []) >= 2:
            for _ in range(6):
                c = generate_case(rng, cid, cond, comp_to_findings, kb, "multi")
                if c:
                    test_multi.append(c)

    rng.shuffle(train_cases)
    print(f"Cohort: train={len(train_cases)}, val={len(val_cases)}, test_mixed={len(test_mixed)}, test_partial={len(test_partial)}, test_multi={len(test_multi)}")

    # Stage 1: Specificity-aware Generative Bernoulli Naive Bayes MAP estimation
    pos_counts = [defaultdict(float) for _ in range(n_conds)]
    ask_counts = [defaultdict(float) for _ in range(n_conds)]
    glob_pos = defaultdict(float)
    glob_ask = defaultdict(float)

    for case in train_cases:
        y = case["y"]
        for f, v in case["ans"].items():
            ask_counts[y][f] += 1.0
            glob_ask[f] += 1.0
            if v:
                pos_counts[y][f] += 1.0
                glob_pos[f] += 1.0

    bg_prob = {}
    for f, a in glob_ask.items():
        bg_prob[f] = min(0.65, max(0.008, (glob_pos[f] + 1.0) / (a + 42.0)))

    theta = [dict() for _ in range(n_conds)]
    wp = [dict() for _ in range(n_conds)]
    wn = [dict() for _ in range(n_conds)]
    cc_w = [dict() for _ in range(n_conds)]
    bias = [0.0 for _ in range(n_conds)]

    for cid, cond in enumerate(conditions):
        supports = cond.get("supports") or {}
        against = set(cond.get("against") or [])
        c_comps = cond.get("complaints") or []

        bias[cid] = 0.08 if cond.get("basic") else 0.0
        inv_c = 1.0 / max(1, len(c_comps))
        for cc in c_comps:
            cc_w[cid][cc] = round(0.45 + 0.55 * min(1.0, inv_c * 2.0), 4)

        for f, w in supports.items():
            prior_mean = WEIGHT_TO_THETA.get(int(w), 0.72)
            alpha0 = 12.0
            p = (pos_counts[cid].get(f, 0.0) + prior_mean * alpha0) / (ask_counts[cid].get(f, 0.0) + alpha0)
            p = min(0.97, max(0.05, p))
            bg = bg_prob.get(f, BG_NOISE_DEFAULT)
            if f in TIME_FINDINGS:
                bg = max(bg, 0.32)
            idf_boost = 0.85 + 0.15 * idf_map.get(f, 1.0)
            damp = 0.52 if f in TIME_FINDINGS else 1.0
            theta[cid][f] = round(p, 3)
            wp[cid][f] = max(0.15, min(6.0, math.log(p / bg) * damp * idf_boost))
            wn[cid][f] = max(-4.4, min(-0.08, math.log((1.0 - p) / max(0.02, 1.0 - bg)) * damp))

        for f in against:
            alpha0 = 12.0
            p = (pos_counts[cid].get(f, 0.0) + AGAINST_THETA * alpha0) / (ask_counts[cid].get(f, 0.0) + alpha0)
            p = min(0.22, max(0.015, p))
            bg = max(bg_prob.get(f, 0.08), 0.06)
            theta[cid][f] = round(p, 3)
            wp[cid][f] = max(-5.5, min(-0.7, math.log(p / bg) - 0.55))
            wn[cid][f] = max(0.0, min(0.45, math.log((1.0 - p) / max(0.02, 1.0 - bg))))

    print(f"Stage 1 (IDF-aware MAP Naive Bayes) done in {time.time() - t0:.1f}s")

    # Stage 2: Label-smoothed L2-regularized Contrastive Softmax SGD (7 epochs, cosine decay)
    epochs = 7
    lr0 = 0.075
    l2 = 0.0018
    eps = 0.015  # mild label smoothing prevents overconfident extreme logits

    for ep in range(epochs):
        rng.shuffle(train_cases)
        lr = lr0 * (0.12 + 0.88 * 0.5 * (1.0 + math.cos(math.pi * ep / epochs)))
        ep_loss = 0.0
        ep_correct = 0

        for case in train_cases:
            y = case["y"]
            cands = set()
            for cc in case["cc"]:
                cands.update(comp_to_cids.get(cc, ()))
            elig = [cid for cid in cands if eligible(conditions[cid], case["age"], case["sex"])]
            n_el = len(elig)
            if n_el < 2 or y not in elig:
                continue

            ans = case["ans"]
            own = case["own"]
            pos_f = [f for f, v in ans.items() if v is True]
            neg_f = [f for f, v in ans.items() if v is False]

            logits = {}
            for cid in elig:
                z = bias[cid]
                c_cc = cc_w[cid]
                for cc in case["cc"]:
                    z += c_cc.get(cc, -0.55)
                c_wp = wp[cid]
                c_wn = wn[cid]
                for f in pos_f:
                    if f in c_wp:
                        z += c_wp[f] * (0.45 if f in own else 1.0)
                for f in neg_f:
                    if f in c_wn:
                        z += c_wn[f]
                logits[cid] = z

            probs = softmax_logits(logits, 1.0)
            p_y = max(1e-7, probs.get(y, 1e-7))
            ep_loss += -math.log(p_y)
            if max(probs.items(), key=lambda kv: kv[1])[0] == y:
                ep_correct += 1

            smooth_other = eps / n_el
            smooth_y = (1.0 - eps) + smooth_other

            for cid in elig:
                target = smooth_y if cid == y else smooth_other
                err = probs[cid] - target
                if abs(err) < 1e-4:
                    continue
                bias[cid] -= lr * (err * 0.35 + l2 * bias[cid])

                c_cc = cc_w[cid]
                for cc in case["cc"]:
                    if cc in c_cc:
                        c_cc[cc] -= lr * (err * 0.45 + l2 * (c_cc[cc] - 0.5))

                c_wp = wp[cid]
                sup_map = conditions[cid].get("supports") or {}
                for f in pos_f:
                    if f in c_wp:
                        scale = 0.45 if f in own else 1.0
                        c_wp[f] -= lr * (err * scale + l2 * c_wp[f])
                        if f in sup_map:
                            c_wp[f] = max(0.10, min(7.2, c_wp[f]))
                        else:
                            c_wp[f] = max(-6.5, min(-0.30, c_wp[f]))

                c_wn = wn[cid]
                for f in neg_f:
                    if f in c_wn:
                        c_wn[f] -= lr * (err + l2 * c_wn[f])
                        if f in sup_map:
                            c_wn[f] = max(-5.8, min(-0.04, c_wn[f]))
                        else:
                            c_wn[f] = max(0.0, min(1.2, c_wn[f]))

        print(f"  Epoch {ep + 1}/{epochs} (lr={lr:.4f}): loss={ep_loss / len(train_cases):.4f}, acc={ep_correct / len(train_cases):.4f}")

    # Stage 3: Post-hoc Temperature Scaling on held-out val split (pooled by disease name)
    val_logits = [predict_logits(c, conditions, comp_to_cids, bias, wp, wn, cc_w) for c in val_cases]
    val_names = [c["name"] for c in val_cases]
    best_t = 1.0
    best_nll = 1e9
    for ti in range(45, 251, 5):
        t_cand = ti / 100.0
        nll = 0.0
        for lg, y_nm in zip(val_logits, val_names):
            p = pool_by_disease(softmax_logits(lg, t_cand), conditions)
            nll += -math.log(max(1e-7, p.get(y_nm, 1e-7)))
        nll /= len(val_cases)
        if nll < best_nll:
            best_nll = nll
            best_t = t_cand
    print(f"Stage 3 (Temperature Scaling on val): best T={best_t:.2f}, val NLL={best_nll:.4f}")

    # Stage 4: Strict held-out evaluation (pooled by disease name)
    def eval_split(cases):
        probs_list = [pool_by_disease(softmax_logits(predict_logits(c, conditions, comp_to_cids, bias, wp, wn, cc_w), best_t), conditions) for c in cases]
        return compute_metrics_by_name(probs_list, [c["name"] for c in cases])

    m_mixed = eval_split(test_mixed)
    b1_mixed = eval_rule(test_mixed, conditions, comp_to_cids, "v1")
    b2_mixed = eval_rule(test_mixed, conditions, comp_to_cids, "v2", idf_map)

    m_part = eval_split(test_partial)
    b1_part = eval_rule(test_partial, conditions, comp_to_cids, "v1")
    b2_part = eval_rule(test_partial, conditions, comp_to_cids, "v2", idf_map)

    m_multi = eval_split(test_multi)
    b1_multi = eval_rule(test_multi, conditions, comp_to_cids, "v1")
    b2_multi = eval_rule(test_multi, conditions, comp_to_cids, "v2", idf_map)

    print("\n=== HELD-OUT TEST EVALUATION (499 entries / 494 unique diseases) ===")
    for label, m, b1, b2 in [
        ("Mixed", m_mixed, b1_mixed, b2_mixed),
        ("Partial", m_part, b1_part, b2_part),
        ("Multi-CC", m_multi, b1_multi, b2_multi),
    ]:
        print(f"  {label} (n={m['n']}):")
        print(f"    Rule v1 (old)    : Top-1={b1['top1']*100:.1f}%  Top-3={b1['top3']*100:.1f}%  Top-5={b1['top5']*100:.1f}%")
        print(f"    Rule v2 (IDF+)   : Top-1={b2['top1']*100:.1f}%  Top-3={b2['top3']*100:.1f}%  Top-5={b2['top5']*100:.1f}%")
        print(f"    DxML v2.0        : Top-1={m['top1']*100:.1f}%  Top-3={m['top3']*100:.1f}%  Top-5={m['top5']*100:.1f}%  NLL={m['nll']:.3f}  Brier={m['brier']:.3f}  ECE={m['ece']:.3f}")

    model = {
        "version": "2.0",
        "name": "Internify DxML",
        "algorithm": "IDF-MAP Naive Bayes + Label-Smoothed Contrastive Softmax Logistic + Temperature Calibration",
        "trainedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "seed": SEED,
        "temperature": round(best_t, 3),
        "nConditions": n_conds,
        "nUniqueDiseases": unique_names,
        "nFeatures": len(kb["findings"]),
        "cohort": {
            "train": len(train_cases),
            "val": len(val_cases),
            "test": len(test_mixed),
            "testPartial": len(test_partial),
            "testMulti": len(test_multi),
        },
        "metrics": {
            "mixed": m_mixed,
            "mixedBaseline": b1_mixed,
            "mixedRuleV2": b2_mixed,
            "partial": m_part,
            "partialBaseline": b1_part,
            "partialRuleV2": b2_part,
            "multi": m_multi,
            "multiBaseline": b1_multi,
            "multiRuleV2": b2_multi,
        },
        "bg": {f: round(p, 3) for f, p in sorted(bg_prob.items()) if p >= 0.015},
        "idf": {f: round(v, 3) for f, v in sorted(idf_map.items())},
        "conditions": [],
    }

    for cid, cond in enumerate(conditions):
        model["conditions"].append({
            "n": cond["name"],
            "b": round(bias[cid], 3),
            "cc": {k: round(v, 3) for k, v in cc_w[cid].items()},
            "wp": {k: round(v, 3) for k, v in wp[cid].items()},
            "wn": {k: round(v, 3) for k, v in wn[cid].items()},
            "th": {k: round(v, 3) for k, v in theta[cid].items()},
        })

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(model, f, separators=(",", ":"))

    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"\nSaved {out_path} ({size_kb:.1f} KB raw) in {time.time() - t0:.1f}s total")


if __name__ == "__main__":
    main()
