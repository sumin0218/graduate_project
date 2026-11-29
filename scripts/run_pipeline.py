"""확정 구조(Diagnosis · Classifier · Verifier · Supervisor · Reporter)를 사례마다 끝까지 돌린다 (Phase 2).

주입 시각을 숨기고 결함 종류까지 맞히는 조건(c)이다. 판별 모델은 평가 대상 사례를 뺀 RE1로 학습한다.
실제 API를 호출하므로 비용이 든다. --budget-usd를 넘으면 새 사례를 시작하지 않고,
끝난 사례는 예측 파일에 남아 다시 실행해도 건너뛴다.

출력 (results/pipeline/<실행 이름>/):
  <dataset>.preds.jsonl                  사례별 최종 예측 (RCAEval 형식 + 리포트 · 행동 · 비용)
  <dataset>.preds.jsonl.trajectories/    사례별 전체 기록 (진단 · 검증 궤적, Supervisor 결정)
  summary.json                           점수, 비용, 행동 통계, 같은 사례의 이전 실행과 비교

실행 예:
  .venv/Scripts/python scripts/run_pipeline.py --limit 1 --name smoke
  .venv/Scripts/python scripts/run_pipeline.py --name supervisor_re1 --workers 4
  .venv/Scripts/python scripts/run_pipeline.py --policy fixed --name fixed_haiku_re1
  .venv/Scripts/python scripts/run_pipeline.py --policy gated --name gated_re1   (최종 구조)
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

from RCAEval.agent.batch import run_batch
from RCAEval.agent.predictions import answers_path_for, load_answers
from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas import classifier, llm, pipeline  # noqa: E402
from run_single import (TASKS, Budget, BudgetExceeded, fault_time_errors, fault_type_scores, line,  # noqa: E402
                        read_preds, score, spent_on)

RE1 = ["re1-ob", "re1-ss", "re1-tt"]
# 같은 사례의 이전 실행 (조건 (c)). 진단은 매번 새로 돌리므로 LLM 편차가 섞인다
BASELINES = {
    "haiku_single": ("single/haiku_type_re1", None),
    "opus_single": ("single/opus_type_re1", None),
    "haiku_verifier": ("verifier/haiku_gpt", "single/haiku_type_re1"),
}


def answers_for(case_ids):
    answers = {}
    for dataset in {c.rsplit("-", 1)[0] for c in case_ids}:
        answers.update({a["case_id"]: a for a in load_answers(answers_path_for(str(TASKS / dataset)))})
    return answers


def right(p, a):
    service = bool(p["ranks"]) and to_service(p["ranks"][0]) == a["service"]
    return service, p.get("fault_type") == a["fault"]


def baseline(done, folder, extra_cost_folder):
    """같은 사례의 이전 실행 점수. 이전 실행이 이 사례들을 모두 다루지 않으면 None."""
    paths = {d: ROOT / "results" / folder / f"{d}.preds.jsonl" for d in done}
    ids = {c for cases in done.values() for c in cases}
    preds = [p for d in done for p in read_preds(paths[d]) if p["case_id"] in ids]
    if len(preds) < len(ids):
        return None
    cost = sum(p["usage"]["cost_usd"] for p in preds)
    if extra_cost_folder:
        cost += sum(p["usage"]["cost_usd"] for d in done
                    for p in read_preds(ROOT / "results" / extra_cost_folder / f"{d}.preds.jsonl") if p["case_id"] in ids)
    return {"service": score(done, paths)["service"], "fault_type": fault_type_scores(preds),
            "cost_per_case_usd": round(cost / len(preds), 4)}


def versus_first(preds, answers):
    """같은 실행의 첫 진단 + Classifier(대조군)와 최종 답 비교: Supervisor 이후 단계의 순효과."""
    first = [right(p["first_diagnosis"], answers[p["case_id"]]) for p in preds]
    final = [right(p, answers[p["case_id"]]) for p in preds]
    n = len(preds)

    def counts(rows):
        return {"service": round(sum(s for s, _ in rows) / n, 3), "type": round(sum(t for _, t in rows) / n, 3),
                "both": round(sum(s and t for s, t in rows) / n, 3)}

    both_first, both_final = [s and t for s, t in first], [s and t for s, t in final]
    return {
        "first_diagnosis": {**counts(first),
                            "cost_per_case_usd": round(sum(p["first_diagnosis"]["cost_usd"] for p in preds) / n, 4)},
        "final": {**counts(final), "cost_per_case_usd": round(sum(p["usage"]["cost_usd"] for p in preds) / n, 4)},
        "corrected": sum(f and not b for b, f in zip(both_first, both_final)),
        "damaged": sum(b and not f for b, f in zip(both_first, both_final)),
    }


def summarize(preds, answers):
    n = len(preds)
    rows = [(p, *right(p, answers[p["case_id"]])) for p in preds]
    wrong = [not (s and t) for _, s, t in rows]
    flagged = [p["needs_human_review"] for p in preds]
    by_role = {}
    for p in preds:
        for role, usd in p["usage"]["by_role"].items():
            by_role[role] = by_role.get(role, 0.0) + usd
    return {
        "cost_per_case_usd": round(sum(p["usage"]["cost_usd"] for p in preds) / n, 4),
        "cost_by_role_per_case_usd": {r: round(v / n, 4) for r, v in sorted(by_role.items())},
        "wall_time_median_s": float(np.median([p["usage"]["wall_time_s"] for p in preds])),
        "actions": {
            "verified": sum(p["actions"]["verify"] > 0 for p in preds),
            "verifier_skipped": sum(p["actions"]["verify"] == 0 for p in preds),
            "rediagnosed": sum(p["actions"]["rediagnose"] > 0 for p in preds),
            "escalated": sum(p["actions"]["escalate"] > 0 for p in preds),
            "adopted_verifier": sum(p["adopted"] == "verifier" for p in preds),
            "forced_finalize": sum(p["forced_finalize"] for p in preds),
        },
        "human_review": {
            "flagged": sum(flagged),
            "flag_on_wrong": f"{sum(f and w for f, w in zip(flagged, wrong))}/{sum(wrong)}",
            "flag_on_right": f"{sum(f and not w for f, w in zip(flagged, wrong))}/{n - sum(wrong)}",
        },
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--policy", default="supervisor", choices=["supervisor", "gated", "fixed", "direct"],
                    help="supervisor: Sonnet 판단 / gated: 확실한 사례는 규칙으로 끝내고 나머지만 Sonnet (최종 구조) / "
                         "fixed: 항상 한 번 검증 / direct: 검증 없이 종료")
    ap.add_argument("--gate", type=float, default=pipeline.supervisor.GATE, help="gated 정책의 관문 확률")
    ap.add_argument("--diagnosis-model", default=pipeline.HAIKU, choices=[pipeline.HAIKU, pipeline.OPUS])
    ap.add_argument("--subset", default=str(ROOT / "results" / "subset30.json"))
    ap.add_argument("--datasets", nargs="*", default=RE1, choices=RE1)
    ap.add_argument("--limit", type=int, default=None, help="데이터셋별 앞에서 N건만")
    ap.add_argument("--max-case-usd", type=float, default=0.6, help="사례당 비용 상한 (코드가 강제)")
    ap.add_argument("--budget-usd", type=float, default=8.0, help="이 실행 전체의 비용 상한")
    ap.add_argument("--holdout", default=str(ROOT / "results" / "subset30.json"),
                    help="판별 모델 학습에서 항상 빼는 시험 집합")
    ap.add_argument("--supervisor-effort", default="medium", choices=["low", "medium", "high"])
    ap.add_argument("--supervisor-prompt", default=pipeline.supervisor.PROMPT_VERSION,
                    choices=list(pipeline.supervisor.SYSTEMS))
    ap.add_argument("--escalation-note", default=None, choices=["full", "guidance", "rejection"],
                    help="승급 메모 방식 (기본: 프롬프트 판의 기본값)")
    ap.add_argument("--no-wrapper", action="store_true", help="Classifier의 Haiku 래퍼를 끈다")
    ap.add_argument("--no-report", action="store_true", help="Reporter를 끈다")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--name", required=True)
    args = ap.parse_args()

    subset = json.loads(Path(args.subset).read_text(encoding="utf-8"))
    holdout = json.loads(Path(args.holdout).read_text(encoding="utf-8"))
    # 평가 대상과 시험 집합은 판별 모델 학습에서 뺀다
    excluded = sorted({c for d in RE1 for c in subset.get(d, []) + holdout.get(d, [])})
    fault_model = classifier.fit(exclude=excluded)
    print(f"classifier trained on {len(fault_model.train_ids)} past incidents ({len(excluded)} excluded)")
    config = pipeline.Config(policy=args.policy, diagnosis_model=args.diagnosis_model,
                             supervisor_effort=args.supervisor_effort, supervisor_prompt=args.supervisor_prompt,
                             escalation_note=args.escalation_note,
                             max_case_usd=args.max_case_usd, gate=args.gate,
                             wrapper=not args.no_wrapper, report=not args.no_report)
    clients = pipeline.Clients(llm.make_client(), llm.make_openai_client())

    out_dir = ROOT / "results" / "pipeline" / args.name
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {d: out_dir / f"{d}.preds.jsonl" for d in args.datasets}
    budget = Budget(args.budget_usd, sum(spent_on(p) for p in paths.values()))

    def solve(case_id, case_dir):
        budget.check()
        prediction, records = pipeline.run_case(case_dir, clients, fault_model, config)
        budget.add(prediction["usage"]["cost_usd"])
        return prediction, records

    stopped = None
    try:
        for dataset in args.datasets:
            cases = subset[dataset][: args.limit] if args.limit else subset[dataset]
            run_batch(str(TASKS / dataset), str(paths[dataset]), solve, cases=cases, workers=args.workers)
    except BudgetExceeded as e:
        stopped = str(e)
        print(f"budget reached, stopping: {stopped}")

    done = {d: {p["case_id"] for p in read_preds(paths[d])} for d in args.datasets}
    done = {d: c for d, c in done.items() if c}
    if not done:
        print("no finished cases")
        return
    preds = [p for d in done for p in read_preds(paths[d])]
    answers = answers_for([p["case_id"] for p in preds])
    report = {
        "config": vars(config), "stopped": stopped, "n": len(preds),
        "pipeline": {"service": score(done, paths)["service"], "fault_type": fault_type_scores(preds),
                     "fault_time": fault_time_errors(preds), **summarize(preds, answers)},
        "versus_first_diagnosis": versus_first(preds, answers) if all("first_diagnosis" in p for p in preds) else None,
        "baselines": {name: b for name, (folder, extra) in BASELINES.items()
                      if (b := baseline(done, folder, extra)) is not None},
    }
    (out_dir / "summary.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    p = report["pipeline"]
    print(line("pipeline", {"service": p["service"], "indicator": None}))
    print(f"  type {p['fault_type']['type_acc']:.3f}  both {p['fault_type']['service_and_type_acc']:.3f}  "
          f"${p['cost_per_case_usd']:.4f}/case  {p['actions']}  review {p['human_review']}")
    if report["versus_first_diagnosis"]:
        v = report["versus_first_diagnosis"]
        print(f"  first dx + classifier {v['first_diagnosis']}  ->  final {v['final']}  "
              f"corrected {v['corrected']} damaged {v['damaged']}")
    for name, b in report["baselines"].items():
        print(line(name[:8], {"service": b["service"], "indicator": None})
              + f"  type {b['fault_type']['type_acc']:.3f}  both {b['fault_type']['service_and_type_acc']:.3f}"
                f"  ${b['cost_per_case_usd']:.4f}/case")
    print(f"wrote {out_dir / 'summary.json'}")


if __name__ == "__main__":
    main()
