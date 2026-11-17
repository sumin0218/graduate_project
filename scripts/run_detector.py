"""Detector 평가: 통계만 / 통계 기준 상향 / 고정 확인 규칙 / Haiku 선별 / 학습한 선별 모델 (+ Haiku 설명)을
같은 감시 스트림에서 비교한다. 통계 기준 상향(stats-strict)은 탐지율을 학습 모델과 비슷하게 맞춘 대조군이다.

RE1 사례 하나를 "정상 → 장애 주입" 스트림으로 보고, 주입 전 경보는 오경보, 주입 뒤 첫 경보는 탐지로 센다.
haiku는 의심마다, model+haiku는 경보로 정한 경우에만 Haiku를 부른다 (API 비용).
선별 모델은 시험 · 개발용 집합을 뺀 과거 스트림(train)의 의심 순간으로 학습한다.

지표
  false_alarm_streams   정상 구간에 오경보가 한 번이라도 난 스트림 비율
  false_alarms_per_hour 정상 감시 1시간당 오경보 수
  detected              주입 뒤 경보가 난 비율 (스트림 끝까지)
  delay_median_s        탐지 지연 중앙값 (확인 대기 포함)
  fault_time_error_s    경보가 추정한 시작 시각과 실제 주입 시각의 차이 중앙값
  suspect_top1          경보의 첫 의심 서비스가 정답인 비율

출력 (results/detector/<이름>/): <방식>.jsonl (사례별 경보 · 판단 기록), summary.json
실행 예:
  .venv/Scripts/python scripts/run_detector.py --cases train --modes stats rule --name train
  .venv/Scripts/python scripts/run_detector.py --cases results/dev30.json --name dev
"""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from RCAEval.utility import read_data

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas import classifier, detector, llm  # noqa: E402

HELD_OUT = [ROOT / "results" / "subset30.json", ROOT / "results" / "dev30.json"]


def case_ids(spec):
    answers = classifier.load_answers()
    if spec == "train":  # 시험 · 개발용 집합과 데이터 결함 사례를 뺀 나머지 (규칙 조정용, 비용 0)
        held = {c for f in HELD_OUT for v in json.loads(f.read_text(encoding="utf-8")).values() for c in v}
        return [c for c in sorted(answers) if c not in held and c not in classifier.DEFECTIVE]
    subset = json.loads(Path(spec).read_text(encoding="utf-8"))
    return sorted(c for v in subset.values() for c in v)


def load(case_id):
    case = classifier.case_dir(case_id)
    return read_data(str(case / "metrics.csv")), json.loads((case / "task.json").read_text())["inject_time"]


def filter_table(eval_ids):
    """선별 모델 학습용 의심 순간 (train 스트림). 평가 대상과 겹치지 않게 하고, 계산이 느려 CSV로 캐시한다."""
    if detector.FILTER_CACHE.exists():
        table = __import__("pandas").read_csv(detector.FILTER_CACHE)
    else:
        table = detector.training_suspicions(case_ids("train"), load)
        detector.FILTER_CACHE.parent.mkdir(parents=True, exist_ok=True)
        table.to_csv(detector.FILTER_CACHE, index=False)
    return table[~table["case_id"].isin(set(eval_ids))]


def run_one(case_id, judge, answers, threshold=None):
    case = classifier.case_dir(case_id)
    inject = json.loads((case / "task.json").read_text())["inject_time"]
    stream = detector.Stream(read_data(str(case / "metrics.csv")))
    alerts, history = detector.monitor(stream, judge, inject_time=inject, threshold=threshold)
    false_alarms = [a for a in alerts if a["alert_time"] < inject]
    hit = next((a for a in alerts if a["alert_time"] >= inject), None)
    return {
        "case_id": case_id,
        "inject_time": inject,
        "normal_seconds": max(0, inject - stream.start),
        "false_alarms": len(false_alarms),
        "detected": hit is not None,
        "delay_s": hit["alert_time"] - inject if hit else None,
        "fault_time_error_s": abs(hit["fault_time"] - inject) if hit else None,
        "suspect_top1": bool(hit and hit["suspects"] and hit["suspects"][0] == answers[case_id]["service"]),
        "suspicions": len(history),
        "cost_usd": round(sum((h.get("usage") or {}).get("cost_usd") or 0 for h in history), 6),
        "alerts": alerts,
        "history": [{k: v for k, v in h.items() if k != "usage"} for h in history],
    }


def summarize(rows):
    n = len(rows)
    hours = sum(r["normal_seconds"] for r in rows) / 3600
    hits = [r for r in rows if r["detected"]]
    return {
        "n": n,
        "normal_hours": round(hours, 2),
        "false_alarm_streams": round(sum(r["false_alarms"] > 0 for r in rows) / n, 3),
        "false_alarms_per_hour": round(sum(r["false_alarms"] for r in rows) / hours, 2),
        "detected": round(len(hits) / n, 3),
        "delay_median_s": float(np.median([r["delay_s"] for r in hits])) if hits else None,
        "fault_time_error_median_s": float(np.median([r["fault_time_error_s"] for r in hits])) if hits else None,
        "suspect_top1": round(sum(r["suspect_top1"] for r in rows) / n, 3),
        "suspicions_per_stream": round(sum(r["suspicions"] for r in rows) / n, 2),
        "cost_per_stream_usd": round(sum(r["cost_usd"] for r in rows) / n, 5),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cases", required=True, help="train 또는 부분집합 파일 (results/dev30.json 등)")
    ap.add_argument("--modes", nargs="*", default=["stats", "stats-strict", "rule", "haiku", "model", "model+haiku"],
                    choices=["stats", "stats-strict", "rule", "haiku", "model", "model+haiku"])
    ap.add_argument("--filter-threshold", type=float, default=detector.FILTER_THRESHOLD)
    ap.add_argument("--name", required=True)
    ap.add_argument("--effort", default="medium", choices=["low", "medium", "high"])
    ap.add_argument("--workers", type=int, default=6)
    args = ap.parse_args()

    ids = case_ids(args.cases)
    answers = classifier.load_answers()
    out_dir = ROOT / "results" / "detector" / args.name
    out_dir.mkdir(parents=True, exist_ok=True)
    previous = out_dir / "summary.json"
    kept = json.loads(previous.read_text(encoding="utf-8"))["modes"] if previous.exists() else {}
    report = {"cases": args.cases, "threshold": detector.THRESHOLD, "confirm_s": detector.CONFIRM,
              "confirm_threshold": detector.CONFIRM_THRESHOLD, "triage_prompt": detector.TRIAGE_PROMPT_VERSION,
              "filter_threshold": args.filter_threshold, "strict_threshold": detector.STRICT_THRESHOLD,
              "modes": kept}  # 이번에 돌리지 않은 방식은 이전 결과를 유지한다
    if any(m.startswith("model") for m in args.modes):
        model = detector.SuspicionFilter(filter_table(ids))
        report["filter_n_train"] = model.n_train
    for mode in args.modes:
        if mode == "haiku":
            judge = detector.judge_haiku(llm.make_client(), args.effort)
        elif mode == "model":
            judge = detector.judge_model(model, args.filter_threshold)
        elif mode == "model+haiku":
            judge = detector.judge_model(model, args.filter_threshold, detector.judge_haiku(llm.make_client(), args.effort))
        else:
            judge = {"stats": detector.judge_stats, "stats-strict": detector.judge_stats,
                     "rule": detector.judge_rule}[mode]
        threshold = detector.STRICT_THRESHOLD if mode == "stats-strict" else None
        with ThreadPoolExecutor(args.workers if "haiku" in mode else 1) as pool:
            rows = list(pool.map(lambda c: run_one(c, judge, answers, threshold), ids))
        with open(out_dir / f"{mode}.jsonl", "w", encoding="utf-8") as f:
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False, default=str) + "\n")
        report["modes"][mode] = summarize(rows)
        print(mode, json.dumps(report["modes"][mode]), flush=True)
    (out_dir / "summary.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {out_dir / 'summary.json'}")


if __name__ == "__main__":
    main()
