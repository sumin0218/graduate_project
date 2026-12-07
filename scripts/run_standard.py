"""실험 1 · 표준 벤치마크: RCAEval RE1 전체(373건), 장애 시각 공개(RCAEval 표준 조건), 공식 지표 AC@1 · AC@3 · Avg@5.

구성: 진단(Haiku, RCAEval 표준 도구 · 프롬프트) + 장애 유형 분류 모델(공개된 주입 시각 기준).
표준 조건에서는 원인 서비스 식별이 진단만으로 포화되고, 재검증 · Supervisor는 시각을 숨긴 조건(실험 2)에서 측정한다.
분류 모델은 5겹 분할(results/benchmark/folds.json)에서 그 묶음을 뺀 네 묶음으로 학습한다. Haiku 래퍼는 쓰지 않는다.
비교 알고리즘(BARO · NSigma · ε-Diagnosis, scripts/run_baselines.py)과 같은 사례로 채점한다.

표 아래에 논문 보고치(results/benchmark/published.json)를 따로 붙인다. 직접 돌린 값과 섞지 않는다.

출력: results/benchmark/standard/<dataset>.preds.jsonl (+ trajectories), summary.json, results/benchmark/standard.md
실행: .venv/Scripts/python scripts/run_standard.py --workers 4
      .venv/Scripts/python scripts/run_standard.py --report-only   (API 없이 표만)
"""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

from RCAEval.agent.batch import run_batch
from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas import classifier, llm, single  # noqa: E402
from run_single import TASKS, Budget, BudgetExceeded, fault_type_scores, read_preds, score, spent_on  # noqa: E402

MODEL = "claude-haiku-5-5"
RE1 = ["re1-ob", "re1-ss", "re1-tt"]
BASELINES = {"BARO": "baro", "NSigma": "nsigma", "ε-Diagnosis": "e_diagnosis"}
PUBLISHED = ROOT / "results" / "benchmark" / "published.json"   # 논문 보고치 (직접 실행 아님)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--budget-usd", type=float, default=5.0)
    ap.add_argument("--limit", type=int, default=None, help="묶음 · 데이터셋별 앞에서 N건만 (시험 실행용)")
    ap.add_argument("--report-only", action="store_true", help="API를 부르지 않고 지금까지 결과로 표만 만든다")
    args = ap.parse_args()

    fold_of = json.loads((ROOT / "results" / "benchmark" / "folds.json").read_text(encoding="utf-8"))
    out = ROOT / "results" / "benchmark" / "standard"
    out.mkdir(parents=True, exist_ok=True)
    paths = {d: out / f"{d}.preds.jsonl" for d in RE1}
    if args.report_only:
        report(fold_of, paths, None)
        return
    budget = Budget(args.budget_usd, sum(spent_on(p) for p in paths.values()))
    client = llm.make_client()

    stopped = None
    try:
        for k in sorted(set(fold_of.values())):
            fold = [c for c, f in fold_of.items() if f == k]
            model = classifier.fit(exclude=fold)
            print(f"fold {k}: classifier trained on {len(model.train_ids)} incidents, {len(fold)} to predict")

            def solve(case_id, case_dir, model=model):
                budget.check()
                pred, records = single.run_case(case_dir, client, MODEL, effort="high")
                inject = json.loads((Path(case_dir) / "task.json").read_text())["inject_time"]
                service = to_service(pred["ranks"][0]) if pred["ranks"] else "unknown"
                cls = classifier.classify(model, case_id, service, inject)
                pred.update(fault_type=cls.fault_type, fault_type_probabilities=cls.probabilities,
                            fault_time=inject, fold=k, model="haiku+classifier (standard)")
                budget.add(pred["usage"]["cost_usd"])
                return pred, records

            for d in RE1:
                cases = sorted(c for c in fold if c.startswith(d + "-"))[: args.limit] if args.limit else \
                    sorted(c for c in fold if c.startswith(d + "-"))
                run_batch(str(TASKS / d), str(paths[d]), solve, cases=cases, workers=args.workers)
    except BudgetExceeded as e:
        stopped = str(e)
        print(f"budget reached, stopping: {stopped}")
    report(fold_of, paths, stopped)


def published_rows():
    """results/benchmark/published.json의 논문 보고치. 시스템별 값만 있으면 세 시스템 평균(각 125건이라 전체와 같다)."""
    data = json.loads(PUBLISHED.read_text(encoding="utf-8"))
    rows = []
    for e in data["entries"]:
        values = e.get("overall") or {k: round(sum(e["per_system"][d][k] for d in RE1) / len(RE1), 3)
                                      for k in e["per_system"]["re1-ob"]}
        rows.append({**e, "values": values, "source": data["sources"][e["source"]]})
    return data["note"], rows


def report(fold_of, paths, stopped):
    """시스템이 끝낸 사례로 시스템과 비교 알고리즘을 채점한다. 끝낸 사례가 없으면 비교 알고리즘만 373건 전체로."""
    done = {d: {p["case_id"] for p in read_preds(paths[d])} for d in RE1}
    done = {d: c for d, c in done.items() if c}
    preds = [p for d in done for p in read_preds(paths[d])]
    if not preds:
        done = {d: {c for c in fold_of if c.startswith(d + "-")} for d in RE1}
    n = sum(len(c) for c in done.values())
    summary = {"n": n, "stopped": stopped, "condition": "inject time given (RCAEval standard)", "system": None,
               "baselines": {}}
    if preds:
        summary["system"] = {"service": score(done, paths)["service"], "fault_type": fault_type_scores(preds),
                             "cost_per_case_usd": round(sum(p["usage"]["cost_usd"] for p in preds) / len(preds), 4)}
    for name, folder in BASELINES.items():
        bpaths = {d: ROOT / "results" / folder / f"{d}.preds.jsonl" for d in done}
        have = {d: {p["case_id"] for p in read_preds(bpaths[d])} for d in done}
        if all(done[d] <= have[d] for d in done):
            summary["baselines"][name] = {"service": score(done, bpaths)["service"]}
        else:
            summary["baselines"][name] = "missing cases"
    note, published = published_rows()
    summary["published"] = published
    out = ROOT / "results" / "benchmark"
    if preds:
        (out / "standard" / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False),
                                                       encoding="utf-8")

    def row(name, s, ft=None, cost=None):
        t = f"{ft['type_acc']:.3f} | {ft['service_and_type_acc']:.3f}" if ft else "- | -"
        c = f"${cost:.4f}" if cost is not None else "$0"
        return f"| {name} | {s['AC@1']:.3f} | {s['AC@3']:.3f} | {s['Avg@5']:.3f} | {t} | {c} |"

    lines = [f"## 직접 실행 · RCAEval RE1 {n}건, 장애 시각 공개(표준 조건)", "",
             "| 방법 | AC@1 | AC@3 | Avg@5 | 장애 유형 | 둘 다 | 장애당 비용 |", "|---|---|---|---|---|---|---|"]
    for name, b in summary["baselines"].items():
        if isinstance(b, dict):
            lines.append(row(name, b["service"]))
    missing = [name for name, b in summary["baselines"].items() if not isinstance(b, dict)]
    if summary["system"]:
        s = summary["system"]
        lines.append(row("이 시스템 (Haiku 진단 + 분류 모델)", s["service"], s["fault_type"], s["cost_per_case_usd"]))
    else:
        lines.append("| 이 시스템 (Haiku 진단 + 분류 모델) | 실행 전 | | | | | |")
    if missing:
        lines += ["", f"아직 전체 사례를 끝내지 못해 빠진 비교 알고리즘: {', '.join(missing)}"]

    lines += ["", "## 논문 보고치 (우리가 돌린 값 아님)", "", note, "",
              "| 방법 | 출처 | AC@1 | AC@3 | Avg@5 | 장애 유형 | 장애당 비용 | 장애 시각 |",
              "|---|---|---|---|---|---|---|---|"]
    for e in published:
        v, src = e["values"], e["source"]
        kind = f"{v['type_acc']:.3f}" if "type_acc" in v else "채점 안 함"
        cost = f"${e['cost_per_case_usd']:.3f}" if "cost_per_case_usd" in e else "-"
        lines.append(f"| {e['method']} | [{src['arxiv']}]({src['url']}) | {v['AC@1']:.3f} | {v['AC@3']:.3f} "
                     f"| {v['Avg@5']:.3f} | {kind} | {cost} | {src['fault_time']} |")
    lines += ["", "출처별 조건:"]
    for src in {e["source"]["arxiv"]: e["source"] for e in published}.values():
        lines.append(f"- {src['title']} ({src['arxiv']}): {src['setup']}. {src['status']}. 확인: {src['checked']}.")
    (out / "standard.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
