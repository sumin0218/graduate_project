"""Supervisor 대조군과 규칙 관문: 실행 기록으로 재현한다 (API 호출 없음, 비용 0).

1) 확률 규칙 R(θ): 첫 진단에 대한 Classifier 최고 확률이 θ 미만이면 검증하고, 기각되면 Verifier 답을 채택한다.
   θ 이상이면 첫 진단 + Classifier로 끝낸다.
   항상 검증 실행(fixed)에는 모든 사례의 검증 결과가 있으므로, 검증한 사례는 그 실행의 최종 답과 비용을,
   검증하지 않은 사례는 같은 실행의 첫 진단과 그 비용(+ 리포트 비용)을 쓴다. 실제로 돌린 결과와 같다.
   미리 정한 기준: θ = 0.5, 0.6, 0.7 (Phase 2 Classifier 분석의 확률 규칙과 같은 값). 나머지 θ는 곡선용이다.
   θ = 0 은 검증 없음, θ = 1.01 은 항상 검증과 같아야 한다 (자기 검증).
   사람 검토 표시 규칙: A = 검증에서 기각된 경우만, B = 검증한 사례 전부.

2) 규칙 관문 + Supervisor (gated 정책): 첫 진단이 제출됐고 Classifier 최고 확률이 관문 이상이며 Haiku 래퍼의
   의문 표시가 없으면 Sonnet 없이 끝내고, 나머지는 Supervisor가 판단한다.
   Supervisor 실행(full) 기록으로 재현한다: 관문을 통과한 사례는 첫 진단과 그 비용, 나머지는 기록된 결과.
   관문 값은 eval90을 보기 전에 정한 기준으로 dev30 · test30 Supervisor 기록에서 고른다:
     후보 0.6 · 0.7 · 0.8 · 0.9 중 관문이 정정이나 오답 검토 표시를 하나도 잃지 않는 가장 낮은 값.
   첫 진단의 래퍼 표시는 Supervisor가 Verifier 답을 채택했거나 다시 진단한 사례에서는 기록에 없다.
     관문 선택에서는 "표시 없음"(관문 통과)으로 보수적으로 두고, eval90 수치는 두 가정을 모두 낸다.

Classifier 확률은 실행 때와 같은 학습 집합 · 난수 시드로 다시 계산하고, 첫 진단 종류가 기록과 같은지 확인한다.

출력: results/phase3/<prefix>/rules.json, rules.md
실행: .venv/Scripts/python scripts/simulate_rules.py --prefix p3
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from RCAEval.benchmark.scoring import to_service  # noqa: E402

from rca_mas import classifier, supervisor  # noqa: E402
from rca_mas.blind import BlindToolkit  # noqa: E402
from summarize_phase3 import RE1, bootstrap, load_answers, runs  # noqa: E402

PRIMARY = (0.5, 0.6, 0.7)
CURVE = (0.0, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.01)
GATE_CANDIDATES = (0.6, 0.7, 0.8, 0.9)
# 관문 선택에 쓰는 실행 (eval90과 겹치지 않음): (실행 이름, 판별 모델 학습에서 뺀 집합)
SELECTION_RUNS = [("dev_supervisor1", ("dev30", "subset30")), ("dev_supervisor2", ("dev30", "subset30")),
                  ("dev_supervisor3", ("dev30", "subset30")), ("test_supervisor3", ("subset30",))]


def top_service(ranks):
    return to_service(ranks[0]) if ranks else None


def read_set(name):
    return json.loads((ROOT / "results" / f"{name}.json").read_text(encoding="utf-8"))


def fit_without(*names):
    return classifier.fit(exclude=sorted({c for n in names for d in RE1 for c in read_set(n).get(d, [])}))


def load_run(name):
    preds = {}
    for dataset in RE1:
        with open(ROOT / "results" / "pipeline" / name / f"{dataset}.preds.jsonl") as f:
            preds.update({p["case_id"]: p for p in map(json.loads, f)})
    return preds


def first_probability(model, case_id, first):
    """파이프라인과 같은 입력으로 첫 진단의 (종류, 최고 확률)을 다시 계산한다."""
    service = top_service(first["ranks"]) or "unknown"
    fault_time = first["fault_time"]
    if fault_time is None:
        fault_time = BlindToolkit(str(classifier.case_dir(case_id))).middle()
    kind, probabilities, _ = model.predict(classifier.case_features(case_id, service, fault_time))
    return kind, max(probabilities.values())


def metrics(per_run, cases, flag):
    rows = [r[c] for r in per_run for c in cases]
    wrong = [x for x in rows if not x["ok"]]
    right = [x for x in rows if x["ok"]]
    unflagged = [x for x in rows if not x[flag]]
    both = [np.mean([r[c]["ok"] for c in cases]) for r in per_run]
    out = {
        "both": round(float(np.mean(both)), 4), "both_sd": round(float(np.std(both)), 4),
        "cost": round(float(np.mean([x["cost"] for x in rows])), 4),
        "verified_rate": round(float(np.mean([x["verified"] for x in rows])), 3),
        "flag_on_wrong": [sum(x[flag] for x in wrong), len(wrong)],
        "flag_on_right": [sum(x[flag] for x in right), len(right)],
        "review_rate": round(sum(x[flag] for x in rows) / len(rows), 3),
        "unflagged_accuracy": round(float(np.mean([x["ok"] for x in unflagged])), 3) if unflagged else None,
    }
    if "called" in rows[0]:
        out["supervisor_called_rate"] = round(float(np.mean([x["called"] for x in rows])), 3)
    return out


def paired(a, b, cases):
    """사례별 반복 평균의 차이 (a − b): 정확도와 비용, 사례 단위 부트스트랩 95% 신뢰구간."""
    res = {}
    for key in ("ok", "cost"):
        diff = np.array([np.mean([r[c][key] for r in a]) - np.mean([r[c][key] for r in b]) for c in cases])
        low, high = bootstrap(diff)
        res[key] = {"diff": round(float(diff.mean()), 4), "ci95": [round(low, 4), round(high, 4)]}
    return res


def supervisor_rows(preds, model, answers):
    """Supervisor 실행 한 번의 사례별 기록 + 첫 진단 확률 · 래퍼 표시(모르면 None)."""
    rows, mismatches = {}, 0
    for c, p in preds.items():
        f = p["first_diagnosis"]
        kind, prob = first_probability(model, c, f)
        mismatches += kind != f["fault_type"]
        a = answers[c]
        # 첫 진단을 그대로 채택했고 다른 진단이 없으면 최종 Classifier 결과가 곧 첫 진단의 결과다
        known = p["adopted"] == "diagnosis" and len(p["diagnosis_models"]) == 1
        rows[c] = {"prob": prob, "flag": bool(p["classifier_flag"]) if known else None,
                   "first_ok": top_service(f["ranks"]) == a["service"] and f["fault_type"] == a["fault"],
                   "final_ok": top_service(p["ranks"]) == a["service"] and p["fault_type"] == a["fault"],
                   "first_cost": f["cost_usd"] + p["usage"]["by_role"].get("reporter", 0.0),
                   "full_cost": p["usage"]["cost_usd"], "review": p["needs_human_review"],
                   "verified": p["actions"]["verify"] > 0}
    return rows, mismatches


def gated(row, gate, unknown_flag_passes):
    """관문을 통과해 Sonnet 없이 끝나는가. 래퍼 표시를 모르면 unknown_flag_passes에 따른다."""
    no_flag = row["flag"] is False or (row["flag"] is None and unknown_flag_passes)
    return row["prob"] >= gate and no_flag


def replay_gate(rows_per_run, gate, unknown_flag_passes):
    out = []
    for rows in rows_per_run:
        run = {}
        for c, r in rows.items():
            g = gated(r, gate, unknown_flag_passes)
            run[c] = {"ok": r["first_ok"] if g else r["final_ok"], "cost": r["first_cost"] if g else r["full_cost"],
                      "verified": False if g else r["verified"], "flag": False if g else r["review"], "called": not g}
        out.append(run)
    return out


def select_gate(answers):
    """dev30 · test30 Supervisor 기록에서 관문 값을 고른다 (보수적: 래퍼 표시를 모르면 통과로 본다)."""
    rows, mismatches = [], 0
    for name, excluded in SELECTION_RUNS:
        r, m = supervisor_rows(load_run(name), fit_without(*excluded), answers)
        rows += [{"run": name, "case": c, **x} for c, x in r.items()]
        mismatches += m
    table, chosen = {}, None
    for gate in GATE_CANDIDATES:
        passed = [r for r in rows if gated(r, gate, True)]
        lost_corrections = [f"{r['run']}:{r['case']}" for r in passed if r["final_ok"] and not r["first_ok"]]
        lost_flags = [f"{r['run']}:{r['case']}" for r in passed if r["review"] and not r["final_ok"]]
        table[f"{gate:g}"] = {"gated_rate": round(len(passed) / len(rows), 3),
                              "lost_corrections": lost_corrections, "lost_wrong_answer_flags": lost_flags}
        if chosen is None and not lost_corrections and not lost_flags:
            chosen = gate
    return {"runs": [n for n, _ in SELECTION_RUNS], "case_runs": len(rows), "first_type_mismatches": mismatches,
            "candidates": table, "chosen": chosen}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prefix", default="p3")
    args = ap.parse_args()

    answers = load_answers()
    found = runs(args.prefix)
    fixed, full = found["fixed"], found["full"]
    cases = sorted(set.intersection(*(set(p) for p in fixed + full)))
    model = fit_without("eval90", "subset30")  # 실행 때와 같은 학습 집합

    def ok(ranks, kind, case_id):
        return top_service(ranks) == answers[case_id]["service"] and kind == answers[case_id]["fault"]

    # ---------- 1) 확률 규칙 (항상 검증 기록으로 재현) ----------
    base, mismatches = [], 0
    for preds in fixed:
        rows = {}
        for c in cases:
            p, f = preds[c], preds[c]["first_diagnosis"]
            kind, prob = first_probability(model, c, f)
            mismatches += kind != f["fault_type"]
            rows[c] = {"prob": prob,
                       "first_ok": ok(f["ranks"], f["fault_type"], c),
                       "final_ok": ok(p["ranks"], p["fault_type"], c),
                       "first_cost": f["cost_usd"] + p["usage"]["by_role"].get("reporter", 0.0),
                       "full_cost": p["usage"]["cost_usd"],
                       "rejected": p["verdict"] == "reject"}
        base.append(rows)

    def simulate(theta):
        out = []
        for rows in base:
            run = {}
            for c, r in rows.items():
                check = r["prob"] < theta
                run[c] = {"ok": r["final_ok"] if check else r["first_ok"],
                          "cost": r["full_cost"] if check else r["first_cost"],
                          "verified": check, "flag_A": check and r["rejected"], "flag_B": check}
            out.append(run)
        return out

    sup = [{c: {"ok": ok(p[c]["ranks"], p[c]["fault_type"], c), "cost": p[c]["usage"]["cost_usd"],
                "verified": p[c]["actions"]["verify"] > 0, "flag": p[c]["needs_human_review"]}
            for c in cases} for p in full]

    report = {"n_cases": len(cases), "runs": {"fixed": len(fixed), "full": len(full)},
              "supervisor": metrics(sup, cases, "flag"), "rules": {}, "paired_supervisor_minus_rule": {}}
    for theta in CURVE:
        sim = simulate(theta)
        key = f"{theta:g}"
        report["rules"][key] = {"flag_A": metrics(sim, cases, "flag_A"), "flag_B": metrics(sim, cases, "flag_B")}
        if theta in PRIMARY:
            report["paired_supervisor_minus_rule"][key] = paired(sup, sim, cases)

    # ---------- 2) 규칙 관문 + Supervisor ----------
    selection = select_gate(answers)
    gate = selection["chosen"]
    if gate != supervisor.GATE:
        print(f"WARNING: selected gate {gate} differs from supervisor.GATE {supervisor.GATE}")
    sup_rows = []
    for preds in full:
        r, m = supervisor_rows({c: preds[c] for c in cases}, model, answers)
        sup_rows.append(r)
        mismatches += m
    rule7 = simulate(0.7)
    report["gate_selection"] = selection
    report["gated"] = {}
    for label, passes in (("unknown_flag_passes", True), ("unknown_flag_to_supervisor", False)):
        sim = replay_gate(sup_rows, gate, passes)
        report["gated"][label] = {**metrics(sim, cases, "flag"),
                                  "vs_supervisor": paired(sim, sup, cases), "vs_rule_0.7": paired(sim, rule7, cases)}
    report["first_type_mismatches"] = mismatches
    print(f"recomputed first-diagnosis fault type differs from the record in {mismatches} case-runs "
          f"(selection runs: {selection['first_type_mismatches']})")

    out = ROOT / "results" / "phase3" / args.prefix
    out.mkdir(parents=True, exist_ok=True)
    (out / "rules.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    write_table(report, out / "rules.md", len(fixed), len(full))


def write_table(report, path, n_fixed, n_full):
    def name(theta):
        return {"0": "검증 없음 (θ=0)", "1.01": "항상 검증 (θ=1)"}.get(theta, f"규칙 θ={theta}")

    def ci(d, money=False):
        f = "{:+.4f}" if money else "{:+.3f}"
        return f"{f.format(d['diff'])} [{f.format(d['ci95'][0])}, {f.format(d['ci95'][1])}]"

    s, g = report["supervisor"], report["gated"]
    sel = report["gate_selection"]
    lines = [f"사례 {report['n_cases']}건. 규칙은 항상 검증 {n_fixed}회 기록, 관문 구조는 Supervisor {n_full}회 기록으로 재현", "",
             "| 구성 | 둘 다 맞힘 | 사례당 비용 | 검증 비율 | Sonnet 호출 |", "|---|---|---|---|---|",
             f"| **Supervisor** | {s['both']:.3f} ± {s['both_sd']:.3f} | ${s['cost']:.4f} | {s['verified_rate']:.0%} | 100% |"]
    for label, text in (("unknown_flag_passes", "모르는 표시 = 없음"), ("unknown_flag_to_supervisor", "모르는 표시 = 있음")):
        m = g[label]
        lines.append(f"| **관문 {sel['chosen']:g} + Supervisor** ({text}) | {m['both']:.3f} ± {m['both_sd']:.3f} "
                     f"| ${m['cost']:.4f} | {m['verified_rate']:.0%} | {m['supervisor_called_rate']:.0%} |")
    for theta, r in report["rules"].items():
        a = r["flag_A"]
        lines.append(f"| {name(theta)} | {a['both']:.3f} ± {a['both_sd']:.3f} | ${a['cost']:.4f} | {a['verified_rate']:.0%} | 0% |")

    lines += ["", "| 비교 | 둘 다 맞힘 차이 [95% CI] | 비용 차이 [95% CI] |", "|---|---|---|"]
    for theta, d in report["paired_supervisor_minus_rule"].items():
        lines.append(f"| Supervisor − 규칙 θ={theta} | {ci(d['ok'])} | {ci(d['cost'], True)} |")
    for label, text in (("unknown_flag_passes", "표시 없음 가정"), ("unknown_flag_to_supervisor", "표시 있음 가정")):
        m = g[label]
        lines.append(f"| 관문 구조 − Supervisor ({text}) | {ci(m['vs_supervisor']['ok'])} | {ci(m['vs_supervisor']['cost'], True)} |")
        lines.append(f"| 관문 구조 − 규칙 θ=0.7 ({text}) | {ci(m['vs_rule_0.7']['ok'])} | {ci(m['vs_rule_0.7']['cost'], True)} |")

    def flag_row(label, m):
        w, r = m["flag_on_wrong"], m["flag_on_right"]
        return (f"| {label} | {w[0]}/{w[1]} ({w[0] / max(1, w[1]):.0%}) | {r[0]}/{r[1]} ({r[0] / max(1, r[1]):.0%}) "
                f"| {m['review_rate']:.0%} | {m['unflagged_accuracy']:.3f} |")
    lines += ["", "| 사람 검토 표시 | 오답 중 표시 | 정답 중 표시 | 검토 비율 | 표시 없는 사례 정확도 |", "|---|---|---|---|---|",
              flag_row("**Supervisor**", s), flag_row(f"**관문 {sel['chosen']:g} + Supervisor** (표시 없음 가정)", g["unknown_flag_passes"]),
              flag_row(f"**관문 {sel['chosen']:g} + Supervisor** (표시 있음 가정)", g["unknown_flag_to_supervisor"])]
    for theta in [f"{t:g}" for t in PRIMARY] + ["1.01"]:
        r = report["rules"][theta]
        lines.append(flag_row(f"{name(theta)}, A: 기각만", r["flag_A"]))
        if theta != "1.01":
            lines.append(flag_row(f"{name(theta)}, B: 검증한 사례 전부", r["flag_B"]))

    lines += ["", f"관문 선택 ({', '.join(sel['runs'])}, {sel['case_runs']}건, eval90 미사용, 모르는 표시는 통과로 봄)", "",
              "| 관문 후보 | 관문 통과 비율 | 잃는 정정 | 잃는 오답 표시 |", "|---|---|---|---|"]
    for gate, t in sel["candidates"].items():
        lines.append(f"| {gate} | {t['gated_rate']:.0%} | {', '.join(t['lost_corrections']) or '없음'} "
                     f"| {', '.join(t['lost_wrong_answer_flags']) or '없음'} |")
    lines.append(f"\n선택: {sel['chosen']}")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    print(f"wrote {path.with_suffix('.json')}")


if __name__ == "__main__":
    main()
