"""Classifier 정식 평가: 판별 모델 단독과 Haiku 래퍼 전후를 RE1 시험 30건에서 잰다.

판별 모델은 시험 30건과 데이터 결함 사례를 뺀 RE1로 학습한다 (compare_classifiers.py와 같은 조건).
입력은 세 가지다.
  oracle  정답 서비스와 주입 시각 (달성 가능한 상한)
  haiku   Haiku 진단이 낸 서비스와 시각 (run_single.py, 조건 (c))
  opus    Opus 진단이 낸 서비스와 시각
--wrapper를 주면 입력마다 Haiku 래퍼를 돌린다 (API 비용 발생, 30건에 수 센트).

래퍼는 최종 종류를 바꾸지 않으므로, 래퍼의 가치는 "틀린 판별에 의문을 표시했는가"와
"의문 사례에서 래퍼의 대안을 따랐다면 정확도가 어떻게 됐을까"로 잰다.
대조군으로 LLM 없이 최고 확률이 기준보다 낮으면 의문을 표시하는 고정 규칙도 같은 지표로 잰다.
--resummarize는 API를 다시 부르지 않고 저장된 출력으로 요약만 다시 만든다.

출력 (results/classifier/<이름>/): <입력>.outputs.jsonl, summary.json
실행: .venv/Scripts/python scripts/run_classifier.py --wrapper
"""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas import classifier, llm  # noqa: E402
from run_single import Budget, BudgetExceeded  # noqa: E402

DIAGNOSIS_RUNS = {"haiku": "haiku_type_re1", "opus": "opus_type_re1"}


def inputs(source, test_ids, answers):
    """사례별 (서비스, 시각, 진단 메모)."""
    if source == "oracle":
        return {c: (answers[c]["service"],
                    json.loads((classifier.case_dir(c) / "task.json").read_text())["inject_time"], None)
                for c in test_ids}
    out = {}
    for dataset in classifier.DATASETS:
        with open(ROOT / "results" / "single" / DIAGNOSIS_RUNS[source] / f"{dataset}.preds.jsonl") as f:
            for line in f:
                p = json.loads(line)
                service = to_service(p["ranks"][0]) if p["ranks"] else "unknown"
                out[p["case_id"]] = (service, p["fault_time"], p.get("reasoning"))
    return {c: out[c] for c in test_ids}


def rate(hit, total):
    return {"n": int(hit), "of": int(total), "rate": round(hit / total, 3) if total else None}


RULE_THRESHOLDS = (0.5, 0.6, 0.7)


def flag_stats(flags, type_right, service_right):
    return {
        "flagged": sum(flags),
        "flag_on_type_wrong": rate(sum(f and not r for f, r in zip(flags, type_right)), type_right.count(False)),
        "flag_on_type_right": rate(sum(f and r for f, r in zip(flags, type_right)), type_right.count(True)),
        "flag_on_service_wrong": rate(sum(f and not s for f, s in zip(flags, service_right)),
                                      service_right.count(False)),
    }


def summarize(outputs, answers):
    rows = [(o, answers[o["case_id"]]) for o in outputs]
    type_right = [o["fault_type"] == a["fault"] for o, a in rows]
    service_right = [o["service"] == a["service"] for o, a in rows]
    summary = {
        "n": len(rows),
        "accuracy": round(sum(type_right) / len(rows), 3),
        "per_type": {f: round(sum(r for r, (_, a) in zip(type_right, rows) if a["fault"] == f)
                              / sum(a["fault"] == f for _, a in rows), 2) for f in classifier.FAULTS},
        "service_right": sum(service_right),
        "rule_flags": {f"max_prob<{t}": flag_stats([max(o["probabilities"].values()) < t for o in outputs],
                                                    type_right, service_right) for t in RULE_THRESHOLDS},
    }
    if not any(o.get("wrapper_model") for o in outputs):
        return summary
    flagged = [o.get("flag") is not None for o in outputs]
    override = [(o["suggested_type"] if o.get("flag") is not None and o.get("suggested_type") else o["fault_type"])
                == a["fault"] for o, a in rows]
    costs = [(o.get("usage") or {}).get("cost_usd") or 0 for o in outputs]
    summary["wrapper"] = {
        **flag_stats(flagged, type_right, service_right),
        "suggested": sum(1 for o in outputs if o.get("flag") is not None and o.get("suggested_type")),
        "accuracy_if_override": round(sum(override) / len(rows), 3),
        "no_review": sum(o.get("flag") == "wrapper gave no review" for o in outputs),
        "cost_usd": round(sum(costs), 4),
        "cost_per_case_usd": round(sum(costs) / len(rows), 5),
    }
    return summary


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--inputs", nargs="*", default=["oracle", "haiku", "opus"])
    ap.add_argument("--wrapper", action="store_true", help="Haiku 래퍼까지 실행 (API 비용)")
    ap.add_argument("--effort", default="high", choices=["low", "medium", "high"])
    ap.add_argument("--name", default="re1_subset30")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--budget-usd", type=float, default=1.0, help="이 실행 전체의 비용 상한")
    ap.add_argument("--refresh-features", action="store_true", help="학습 특징 캐시를 다시 계산")
    ap.add_argument("--resummarize", action="store_true", help="저장된 출력으로 요약만 다시 만든다")
    args = ap.parse_args()

    answers = classifier.load_answers()
    subset = json.loads((ROOT / "results" / "subset30.json").read_text(encoding="utf-8"))
    test_ids = sorted(c for d in classifier.DATASETS for c in subset[d])
    model = classifier.fit(exclude=test_ids, table=classifier.feature_table(refresh=args.refresh_features))
    print(f"trained on {len(model.train_ids)} past incidents, {len(model.columns)} features")

    client = llm.make_client() if args.wrapper and not args.resummarize else None
    budget = Budget(args.budget_usd, 0.0)
    out_dir = ROOT / "results" / "classifier" / args.name
    out_dir.mkdir(parents=True, exist_ok=True)
    report = {"n_train": len(model.train_ids), "wrapper": args.wrapper, "effort": args.effort if args.wrapper else None,
              "wrapper_prompt_version": classifier.WRAPPER_PROMPT_VERSION if args.wrapper else None, "inputs": {}}

    for source in args.inputs:
        cases = inputs(source, test_ids, answers)

        def run(case_id):
            if client is not None:
                budget.check()
            service, fault_time, reasoning = cases[case_id]
            out = classifier.classify(model, case_id, service, fault_time, reasoning, client, args.effort)
            if out.usage:
                budget.add(out.usage["cost_usd"])
            return out.model_dump()

        path = out_dir / f"{source}.outputs.jsonl"
        if args.resummarize:
            with open(path, encoding="utf-8") as f:
                outputs = [json.loads(line) for line in f]
        else:
            try:
                with ThreadPoolExecutor(args.workers) as pool:
                    outputs = list(pool.map(run, test_ids))
            except BudgetExceeded as e:
                print(f"stopped: {e}")
                break
            with open(path, "w", encoding="utf-8") as f:
                for o in outputs:
                    f.write(json.dumps(o, ensure_ascii=False) + "\n")
        report["inputs"][source] = summarize(outputs, answers)
        s = report["inputs"][source]
        w = s.get("wrapper")
        print(f"{source:7} acc {s['accuracy']:.3f} per-type {s['per_type']} service {s['service_right']}/30"
              + (f" | flagged {w['flagged']} (wrong {w['flag_on_type_wrong']['n']}/{w['flag_on_type_wrong']['of']},"
                 f" right {w['flag_on_type_right']['n']}/{w['flag_on_type_right']['of']}) override acc "
                 f"{w['accuracy_if_override']:.3f} ${w['cost_usd']:.4f}" if w else ""))

    (out_dir / "summary.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {out_dir / 'summary.json'}")


if __name__ == "__main__":
    main()
