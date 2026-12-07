"""실험 2 · 시각을 숨긴 조건(c)에서 최종 구조(관문 0.9 + Supervisor)를 RE1 전체 373건에 돌린다.

장애 시각을 알려주지 않고, 원인 서비스와 장애 유형을 함께 채점한다. 보고서 작성(Reporter)은 끈다.
분류 모델은 5겹 분할(results/benchmark/folds.json)에서 그 묶음을 뺀 네 묶음으로 학습한다.
같은 실행 안에서 세 가지 답을 같은 사례로 비교한다:
  LLM 단독          첫 진단(Haiku)이 고른 서비스 + Haiku가 스스로 말한 장애 유형
  첫 진단 + 분류 모델  첫 진단 서비스 + 분류 모델 장애 유형 (Supervisor 이후 단계가 없을 때의 답)
  최종 시스템        관문 · Supervisor · 재검증 · 재진단까지 거친 최종 답
Opus 단독 비교는 기존 eval90 실행(results/pipeline/p3_opus_r1)과 같은 90건에서만 한다.

출력: results/pipeline/bench_gated_all/ (예측 · 궤적 · run_pipeline 형식 summary.json),
      results/benchmark/blind.json, results/benchmark/blind.md
실행: .venv/Scripts/python scripts/bench_blind.py --limit 1 --budget-usd 0.5   (시험 실행)
      .venv/Scripts/python scripts/bench_blind.py --workers 4 --budget-usd 20
      .venv/Scripts/python scripts/bench_blind.py --report-only
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

from RCAEval.agent.batch import run_batch
from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "scripts"))

from rca_mas import classifier, llm, pipeline  # noqa: E402
from run_pipeline import answers_for  # noqa: E402
from run_single import TASKS, Budget, BudgetExceeded, read_preds, score, spent_on  # noqa: E402

RE1 = ["re1-ob", "re1-ss", "re1-tt"]
NAME = "bench_gated_all"
OPUS = "p3_opus_r1"          # Opus 단독 (eval90, 시각 숨김 · 유형 채점)
EVAL90 = ROOT / "results" / "eval90.json"


def services(ranks):
    """순위 목록을 서비스 단위로 바꾸고 중복은 처음 것만 남긴다."""
    seen = []
    for r in ranks or []:
        s = to_service(r)
        if s not in seen:
            seen.append(s)
    return seen


def case_scores(ranks, fault_type, answer):
    s = services(ranks)
    hit = [answer["service"] in s[:k] for k in range(1, 6)]
    type_ok = fault_type == answer["fault"]
    return {"AC@1": hit[0], "AC@3": hit[2], "Avg@5": float(np.mean(hit)), "type": type_ok, "both": hit[0] and type_ok}


def bootstrap(values, n=2000, seed=0):
    values = np.asarray(values, dtype=float)
    rng = np.random.default_rng(seed)
    means = values[rng.integers(0, len(values), (n, len(values)))].mean(axis=1)
    return [round(float(np.percentile(means, 2.5)), 3), round(float(np.percentile(means, 97.5)), 3)]


def table(rows):
    """rows: 사례별 case_scores 목록 -> 지표별 평균과 95% 신뢰구간."""
    out = {"n": len(rows)}
    for key in ["AC@1", "AC@3", "Avg@5", "type", "both"]:
        values = [r[key] for r in rows]
        out[key] = round(float(np.mean(values)), 3)
        out[key + "_ci95"] = bootstrap(values)
    return out


def variants(p):
    first = p["first_diagnosis"]
    return {"LLM 단독 (Haiku 첫 진단)": (first["ranks"], first.get("fault_type_llm")),
            "첫 진단 + 분류 모델": (first["ranks"], first["fault_type"]),
            "최종 시스템 (관문 + Supervisor)": (p["ranks"], p["fault_type"])}


def report(paths):
    preds = [p for d in RE1 for p in read_preds(paths[d])]
    if not preds:
        print("no finished cases")
        return
    answers = answers_for([p["case_id"] for p in preds])
    rows = {}
    for p in preds:
        for name, (ranks, kind) in variants(p).items():
            rows.setdefault(name, []).append(case_scores(ranks, kind, answers[p["case_id"]]))
    result = {"n": len(preds), "condition": "fault time hidden, fault type graded (condition c)",
              "methods": {name: table(r) for name, r in rows.items()}}

    # 공식 채점(RCAEval evaluate)과 같은지 최종 답으로 확인
    done = {d: {p["case_id"] for p in read_preds(paths[d])} for d in RE1}
    official = score({d: c for d, c in done.items() if c}, paths)["service"]
    mine = result["methods"]["최종 시스템 (관문 + Supervisor)"]
    result["official_check"] = {"AC@1": official["AC@1"], "AC@3": official["AC@3"], "Avg@5": official["Avg@5"]}
    if abs(official["AC@1"] - mine["AC@1"]) > 1e-3 or abs(official["Avg@5"] - mine["Avg@5"]) > 1e-3:
        print(f"warning: own scoring differs from RCAEval evaluate: {official} vs {mine}")

    n = len(preds)
    first_cost = sum(p["first_diagnosis"]["cost_usd"] for p in preds) / n
    result["cost_per_case_usd"] = {"LLM 단독 (Haiku 첫 진단)": round(first_cost, 4),
                                   "최종 시스템 (관문 + Supervisor)": round(sum(p["usage"]["cost_usd"] for p in preds) / n, 4)}
    result["actions"] = {"verified": sum(p["actions"]["verify"] > 0 for p in preds),
                         "rediagnosed": sum(p["actions"]["rediagnose"] > 0 for p in preds),
                         "escalated_to_opus": sum(p["actions"]["escalate"] > 0 for p in preds),
                         "needs_human_review": sum(p["needs_human_review"] for p in preds)}

    # Opus 단독과는 eval90 같은 사례에서만 비교한다
    eval90 = json.loads(EVAL90.read_text(encoding="utf-8"))
    ids90 = {c for d in RE1 for c in eval90.get(d, [])}
    ours90 = [p for p in preds if p["case_id"] in ids90]
    opus = [p for d in RE1 for p in read_preds(ROOT / "results" / "pipeline" / OPUS / f"{d}.preds.jsonl")
            if p["case_id"] in {q["case_id"] for q in ours90}]
    if ours90 and len(opus) == len(ours90):
        a90 = answers_for([p["case_id"] for p in ours90])
        result["eval90"] = {
            "n": len(ours90),
            "LLM 단독 (Opus)": table([case_scores(p["first_diagnosis"]["ranks"], p["first_diagnosis"].get("fault_type_llm"),
                                                 a90[p["case_id"]]) for p in opus]),
            "최종 시스템 (관문 + Supervisor)": table([case_scores(p["ranks"], p["fault_type"], a90[p["case_id"]])
                                               for p in ours90]),
            "opus_cost_per_case_usd": round(sum(p["first_diagnosis"]["cost_usd"] for p in opus) / len(opus), 4)}

    out = ROOT / "results" / "benchmark"
    (out / "blind.json").write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")

    def line(name, t, cost=""):
        ci = f"[{t['both_ci95'][0]:.2f}, {t['both_ci95'][1]:.2f}]"
        return (f"| {name} | {t['AC@1']:.3f} | {t['AC@3']:.3f} | {t['Avg@5']:.3f} | {t['type']:.3f} "
                f"| {t['both']:.3f} {ci} | {cost} |")

    head = ["| 방법 | AC@1 | AC@3 | Avg@5 | 장애 유형 | 둘 다 (95% 구간) | 장애당 비용 |", "|---|---|---|---|---|---|---|"]
    lines = [f"RE1 {n}건, 장애 시각 숨김 · 장애 유형 채점 · 분류 모델 5겹 분할", ""] + head
    costs = result["cost_per_case_usd"]
    for name, t in result["methods"].items():
        lines.append(line(name, t, f"${costs[name]:.4f}" if name in costs else "-"))
    a = result["actions"]
    lines += ["", f"재검증 {a['verified']}건 · 재진단 {a['rediagnosed']}건 · Opus 승급 {a['escalated_to_opus']}건 · "
                  f"사람 확인 표시 {a['needs_human_review']}건"]
    if "eval90" in result:
        e = result["eval90"]
        lines += ["", f"eval90 같은 {e['n']}건 (Opus 단독은 기존 실행)", ""] + head
        lines.append(line("LLM 단독 (Opus)", e["LLM 단독 (Opus)"], f"${e['opus_cost_per_case_usd']:.4f}"))
        lines.append(line("최종 시스템 (관문 + Supervisor)", e["최종 시스템 (관문 + Supervisor)"]))
    (out / "blind.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--budget-usd", type=float, default=20.0, help="이 실행 전체의 비용 상한 (이미 쓴 금액 포함)")
    ap.add_argument("--max-case-usd", type=float, default=0.6)
    ap.add_argument("--limit", type=int, default=None, help="묶음 · 데이터셋별 앞에서 N건만 (시험 실행용)")
    ap.add_argument("--report-only", action="store_true")
    args = ap.parse_args()

    out_dir = ROOT / "results" / "pipeline" / NAME
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {d: out_dir / f"{d}.preds.jsonl" for d in RE1}
    if args.report_only:
        report(paths)
        return

    fold_of = json.loads((ROOT / "results" / "benchmark" / "folds.json").read_text(encoding="utf-8"))
    config = pipeline.Config(policy="gated", report=False, max_case_usd=args.max_case_usd)
    clients = pipeline.Clients(llm.make_client(), llm.make_openai_client())
    budget = Budget(args.budget_usd, sum(spent_on(p) for p in paths.values()))
    print(f"already spent ${budget.spent:.2f} of ${budget.limit:.2f}")

    try:
        for k in sorted(set(fold_of.values())):
            fold = [c for c, f in fold_of.items() if f == k]
            fault_model = classifier.fit(exclude=fold)
            print(f"fold {k}: classifier trained on {len(fault_model.train_ids)} incidents, {len(fold)} to predict")

            def solve(case_id, case_dir, fault_model=fault_model):
                budget.check()
                prediction, records = pipeline.run_case(case_dir, clients, fault_model, config)
                prediction["fold"] = k
                budget.add(prediction["usage"]["cost_usd"])
                return prediction, records

            for d in RE1:
                cases = sorted(c for c in fold if c.startswith(d + "-"))
                run_batch(str(TASKS / d), str(paths[d]), solve, cases=cases[: args.limit] if args.limit else cases,
                          workers=args.workers)
    except BudgetExceeded as e:
        print(f"budget reached, stopping: {e}")
    report(paths)


if __name__ == "__main__":
    main()
