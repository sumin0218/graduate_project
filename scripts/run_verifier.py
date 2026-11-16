"""Diagnosis 결과를 독립 Verifier로 검증하고 전후를 비교한다 (Phase 3 파일럿).

주입 시각을 숨긴 조건에서 결함 종류까지 제출한 run_single.py 결과를 입력으로 쓴다.
실제 API를 호출하므로 비용이 든다. --budget-usd를 넘으면 새 사례를 시작하지 않는다.

출력 (results/verifier/<실행 이름>/):
  <dataset>.preds.jsonl          Verifier의 최종 예측
  summary.json                   검증 전후 점수, 정정 · 훼손 건수, 비용

실행: .venv/Scripts/python scripts/run_verifier.py --diagnosis results/single/opus_type_re1 --name opus_gpt
"""
import argparse
import json
import sys
from pathlib import Path

from RCAEval.agent.batch import run_batch
from RCAEval.agent.predictions import answers_path_for, load_answers
from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas import llm, verifier  # noqa: E402
from run_single import TASKS, Budget, BudgetExceeded, fault_type_scores, read_preds, score, spent_on  # noqa: E402


def outcome(before, after, answers):
    """검증 전후로 맞음 · 틀림이 어떻게 바뀌었는지 센다."""
    result = {"service": {"corrected": 0, "damaged": 0}, "fault_type": {"corrected": 0, "damaged": 0}}

    def service_right(p, a):
        return bool(p["ranks"]) and to_service(p["ranks"][0]) == a["service"]

    def type_right(p, a):
        return p.get("fault_type") == a["fault"]

    for case_id, final in after.items():
        a, first = answers[case_id], before[case_id]
        for key, right in (("service", service_right), ("fault_type", type_right)):
            was, now = right(first, a), right(final, a)
            result[key]["corrected"] += now and not was
            result[key]["damaged"] += was and not now
    return result


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--diagnosis", required=True, help="run_single.py 결과 폴더")
    ap.add_argument("--name", required=True)
    ap.add_argument("--model", default="gpt-6.1-sol", choices=list(llm.OPENAI_PRICES))
    ap.add_argument("--effort", default="high", choices=["low", "medium", "high", "xhigh"])
    ap.add_argument("--limit", type=int, default=None, help="데이터셋별 앞에서 N건만")
    ap.add_argument("--max-steps", type=int, default=30)
    ap.add_argument("--max-cost-usd", type=float, default=0.5, help="사례당 비용 상한")
    ap.add_argument("--budget-usd", type=float, default=3.0, help="이 실행 전체의 비용 상한")
    ap.add_argument("--workers", type=int, default=3)
    args = ap.parse_args()

    source = Path(args.diagnosis)
    datasets = [p.name.removesuffix(".preds.jsonl") for p in sorted(source.glob("*.preds.jsonl"))]
    out_dir = ROOT / "results" / "verifier" / args.name
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {d: out_dir / f"{d}.preds.jsonl" for d in datasets}
    diagnosis = {p["case_id"]: p for d in datasets for p in read_preds(source / f"{d}.preds.jsonl")}

    client = llm.make_openai_client()
    budget = Budget(args.budget_usd, sum(spent_on(p) for p in paths.values()))

    def solve(case_id, case_dir):
        budget.check()
        prediction, records = verifier.run_case(case_dir, client, diagnosis[case_id], model=args.model,
                                                effort=args.effort, max_steps=args.max_steps,
                                                max_cost_usd=args.max_cost_usd)
        budget.add(prediction["usage"]["cost_usd"])
        return prediction, records

    stopped = None
    try:
        for dataset in datasets:
            cases = sorted(c for c in diagnosis if c.rsplit("-", 1)[0] == dataset)[: args.limit]
            run_batch(str(TASKS / dataset), str(paths[dataset]), solve, cases=cases, workers=args.workers)
    except BudgetExceeded as e:
        stopped = str(e)
        print(f"budget reached, stopping: {stopped}")

    final = {p["case_id"]: p for d in datasets for p in read_preds(paths[d])}
    done = {d: {c for c in final if c.rsplit("-", 1)[0] == d} for d in datasets}
    done = {d: cases for d, cases in done.items() if cases}
    answers = {a["case_id"]: a for d in done for a in load_answers(answers_path_for(str(TASKS / d)))}
    first = [diagnosis[c] for c in final]
    report = {
        "diagnosis": str(source), "model": args.model, "effort": args.effort, "stopped": stopped,
        "n": len(final),
        "service_before": score(done, {d: source / f"{d}.preds.jsonl" for d in done})["service"],
        "service_after": score(done, paths)["service"],
        "fault_type_before": fault_type_scores(first),
        "fault_type_after": fault_type_scores(list(final.values())),
        "outcome": outcome(diagnosis, final, answers),
        "verdicts": {v: sum(p.get("verdict") == v for p in final.values()) for v in ("support", "reject", None)},
        "cost_usd": round(sum(p["usage"]["cost_usd"] for p in final.values()), 4),
    }
    (out_dir / "summary.json").write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    for key in ("n", "verdicts", "outcome", "cost_usd"):
        print(f"{key}: {report[key]}")
    print("service AC@1", round(report["service_before"]["AC@1"], 3), "->", round(report["service_after"]["AC@1"], 3))
    print("fault type", report["fault_type_before"]["type_acc"], "->", report["fault_type_after"]["type_acc"])
    print(f"wrote {out_dir / 'summary.json'}")


if __name__ == "__main__":
    main()
