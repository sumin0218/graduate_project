"""단일 에이전트(Phase 1)를 돌리고 같은 사례의 BARO와 비교한다.

실제 API를 호출하므로 비용이 든다. --budget-usd를 넘으면 새 사례를 시작하지 않는다.
끝난 사례는 예측 파일에 남아 다시 실행해도 건너뛴다.

출력 (results/single/<실행 이름>/):
  <dataset>.preds.jsonl          사례별 예측
  <dataset>.preds.jsonl.trajectories/  사례별 도구 호출·판단 기록
  summary.json                   단일 vs BARO 점수와 비용

실행 예:
  .venv/Scripts/python scripts/run_single.py --subset results/subset30.json --datasets re1-ob --limit 1
  .venv/Scripts/python scripts/run_single.py --subset results/subset30.json
"""
import argparse
import json
import sys
import threading
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

from RCAEval.agent.batch import run_batch
from RCAEval.agent.predictions import answers_path_for, evaluate, load_answers, load_predictions
from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas import llm  # noqa: E402
from rca_mas.single import run_case  # noqa: E402

TASKS = ROOT / "agent_tasks"
BARO = ROOT / "results" / "baro"
DATASETS = ["re1-ob", "re1-ss", "re1-tt", "re3-ob", "re3-ss", "re3-tt"]


class BudgetExceeded(Exception):
    pass


class Budget:
    def __init__(self, limit, spent):
        self.limit = limit
        self.spent = spent
        self.lock = threading.Lock()

    def check(self):
        with self.lock:
            if self.spent >= self.limit:
                raise BudgetExceeded(f"spent ${self.spent:.2f} of ${self.limit:.2f}")

    def add(self, cost):
        with self.lock:
            self.spent += cost


def read_preds(path):
    if not path.exists():
        return []
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]


def spent_on(path):
    return sum((p.get("usage") or {}).get("cost_usd") or 0 for p in read_preds(path))


def score(rows, preds_paths):
    """정답 rows에 포함된 사례만 채점한다 (evaluate는 예측 없는 사례를 오답으로 친다)."""
    answers, predictions = [], {}
    for dataset, case_ids in rows.items():
        all_answers = load_answers(answers_path_for(str(TASKS / dataset)))
        answers += [a for a in all_answers if a["case_id"] in case_ids]
        found = load_predictions(str(preds_paths[dataset]), [a["case_id"] for a in all_answers])
        predictions.update({c: p for c, p in found.items() if c in case_ids})
    summary, _ = evaluate(answers, predictions)
    return summary


def fault_time_errors(predictions):
    """에이전트가 추정한 장애 시각과 실제 주입 시각의 차이(초)."""
    errors = []
    for p in predictions:
        if p.get("fault_time") is None:
            continue
        dataset = p["case_id"].rsplit("-", 1)[0]
        task = json.loads((TASKS / dataset / "cases" / p["case_id"] / "task.json").read_text())
        errors.append(abs(p["fault_time"] - task["inject_time"]))
    if not errors:
        return None
    return {"n": len(errors), "median_s": float(np.median(errors)),
            "within_30s": sum(e <= 30 for e in errors) / len(errors),
            "within_60s": sum(e <= 60 for e in errors) / len(errors)}


def fault_type_scores(predictions):
    """결함 종류 정확도와, 서비스까지 함께 맞힌 비율. 5종이라 찍으면 20%다."""
    answers = {}
    for dataset in {p["case_id"].rsplit("-", 1)[0] for p in predictions}:
        answers.update({a["case_id"]: a for a in load_answers(answers_path_for(str(TASKS / dataset)))})
    hits = joint = 0
    by_fault = defaultdict(lambda: [0, 0])
    confusion = Counter()
    for p in predictions:
        a = answers[p["case_id"]]
        right = p.get("fault_type") == a["fault"]
        service_right = bool(p["ranks"]) and to_service(p["ranks"][0]) == a["service"]
        hits += right
        joint += right and service_right
        by_fault[a["fault"]][0] += right
        by_fault[a["fault"]][1] += 1
        confusion[f"{a['fault']}->{p.get('fault_type')}"] += 1
    return {"n": len(predictions), "type_acc": round(hits / len(predictions), 3),
            "service_and_type_acc": round(joint / len(predictions), 3),
            "by_fault": {f: round(h / n, 2) for f, (h, n) in sorted(by_fault.items())},
            "confusion": dict(confusion.most_common())}


def line(label, summary):
    s, i = summary["service"], summary["indicator"]
    text = f"{label:8} n={s['n']:3}  AC@1 {s['AC@1']:.3f}  AC@3 {s['AC@3']:.3f}  Avg@5 {s['Avg@5']:.3f}"
    return f"{text}  | indicator AC@1 {i['AC@1']:.3f}" if i else text  # RE3 코드 결함은 지표 정답이 없다


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="claude-opus-5-5", choices=list(llm.PRICES))
    ap.add_argument("--effort", default="high", choices=["low", "medium", "high", "xhigh", "max"])
    ap.add_argument("--subset", default=None, help="select_subset.py가 만든 파일 (없으면 전체)")
    ap.add_argument("--datasets", nargs="*", default=None, choices=DATASETS,
                    help="기본: 부분집합에 든 데이터셋, 부분집합이 없으면 RE1")
    ap.add_argument("--limit", type=int, default=None, help="데이터셋별 앞에서 N건만")
    ap.add_argument("--max-steps", type=int, default=30, help="사례당 모델 턴 상한")
    ap.add_argument("--max-cost-usd", type=float, default=1.0, help="사례당 비용 상한")
    ap.add_argument("--budget-usd", type=float, default=20.0, help="이 실행 전체의 비용 상한")
    ap.add_argument("--workers", type=int, default=1)
    ap.add_argument("--name", default=None, help="실행 이름 (기본: 모델_effort_부분집합)")
    ap.add_argument("--blind", action="store_true", help="주입 시각을 숨긴 조건 (src/rca_mas/blind.py)")
    ap.add_argument("--fault-type", action="store_true", help="결함 종류도 제출받아 채점 (--blind 필요, RE1 전용)")
    ap.add_argument("--knowledge", default=None, help="build_knowledge.py가 만든 과거 사례 요약")
    args = ap.parse_args()
    if args.fault_type and not args.blind:
        ap.error("--fault-type needs --blind")
    knowledge = json.loads(Path(args.knowledge).read_text(encoding="utf-8")) if args.knowledge else None

    subset = json.loads(Path(args.subset).read_text(encoding="utf-8")) if args.subset else None
    datasets = args.datasets or (list(subset) if subset else DATASETS[:3])
    scope = Path(args.subset).stem if args.subset else "all"
    default_name = f"{args.model}_{args.effort}_{scope}" + ("_blind" if args.blind else "")
    out_dir = ROOT / "results" / "single" / (args.name or default_name)
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {d: out_dir / f"{d}.preds.jsonl" for d in datasets}

    client = llm.make_client()
    budget = Budget(args.budget_usd, sum(spent_on(p) for p in paths.values()))

    def solve(case_id, case_dir):
        budget.check()
        prediction, records = run_case(case_dir, client, args.model, effort=args.effort, blind=args.blind,
                                       fault_type=args.fault_type, knowledge=knowledge,
                                       max_steps=args.max_steps, max_cost_usd=args.max_cost_usd)
        budget.add(prediction["usage"]["cost_usd"])
        return prediction, records

    stopped = None
    try:
        for dataset in datasets:
            cases = subset[dataset] if subset else None
            if args.limit:
                manifest = json.loads((TASKS / dataset / "manifest.json").read_text())
                cases = (cases or manifest["case_ids"])[: args.limit]
            run_batch(str(TASKS / dataset), str(paths[dataset]), solve, cases=cases, workers=args.workers)
    except BudgetExceeded as e:
        stopped = str(e)
        print(f"budget reached, stopping: {stopped}")

    # 실제로 끝난 사례만 같은 범위로 BARO와 비교한다
    done = {d: {p["case_id"] for p in read_preds(paths[d])} for d in datasets}
    done = {d: cases for d, cases in done.items() if cases}
    if not done:
        print("no finished cases")
        return
    single = score(done, paths)
    baro = score(done, {d: BARO / f"{d}.preds.jsonl" for d in done})
    print(line("single", single))
    print(line("baro", baro))
    predictions = [p for d in done for p in read_preds(paths[d])]
    costs = [p["usage"]["cost_usd"] for p in predictions]
    report = {
        "model": args.model, "effort": args.effort, "scope": scope, "stopped": stopped,
        "single": single, "baro": baro, "cost_usd": round(sum(costs), 4),
        "stop_reasons": {r: sum(p["stop_reason"] == r for p in predictions)
                         for r in {p["stop_reason"] for p in predictions}},
        "fallback_cases": [p["case_id"] for p in predictions if p.get("fallback")],
    }
    if args.blind:
        report["fault_time"] = fault_time_errors(predictions)
        print(f"fault_time error: {report['fault_time']}")
    if args.fault_type:
        report["fault_type"] = fault_type_scores(predictions)
        print(f"fault_type: {report['fault_type']}")
    (out_dir / "summary.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"cost ${sum(costs):.3f} total, ${sum(costs) / len(costs):.3f} per case, "
          f"stop reasons {report['stop_reasons']}, fallback {len(report['fallback_cases'])}")
    print(f"wrote {out_dir / 'summary.json'}")


if __name__ == "__main__":
    main()
