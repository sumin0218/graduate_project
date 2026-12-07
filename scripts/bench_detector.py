"""실험 3 · 장애 감지(Detector) 전체 평가: RE1 373 스트림, 5겹 분할 (LLM 없음, 비용 0).

  통계 (기준 20)       점수가 기준을 넘으면 바로 경보 (학습 없음)
  엄격 통계 (기준 50)  기준만 높인 비교용 (학습 없음)
  학습 선별 모델       의심 순간을 과거 스트림으로 학습한 랜덤 포레스트가 경보 여부를 정함 (채택 방식).
                       묶음 i의 스트림은 나머지 네 묶음의 의심 순간으로만 학습한 모델로 판단한다.
시작 시각은 경보 지표의 변화 시작점으로 추정한다(Haiku 설명은 쓰지 않음).
의심 순간 표는 계산이 느려 results/detector/filter_all.csv로 캐시한다.
출력: results/benchmark/detector.json, detector.md, detector_cases.jsonl (사례별)
실행: .venv/Scripts/python scripts/bench_detector.py
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "scripts"))

from rca_mas import classifier, detector  # noqa: E402
from run_detector import load, run_one, summarize  # noqa: E402

CACHE = ROOT / "results" / "detector" / "filter_all.csv"


def run_all(cases, judge, answers, threshold=None):
    with ThreadPoolExecutor(2) as pool:
        return list(pool.map(lambda c: run_one(c, judge, answers, threshold), cases))


def main():
    fold_of = json.loads((ROOT / "results" / "benchmark" / "folds.json").read_text(encoding="utf-8"))
    answers = classifier.load_answers()
    cases = sorted(fold_of)
    if CACHE.exists():
        table = pd.read_csv(CACHE)
    else:
        table = detector.training_suspicions(cases, load)
        table.to_csv(CACHE, index=False)
    print(f"suspicion table: {len(table)} moments from {table['case_id'].nunique()} streams")

    rows = {"통계 (기준 20)": run_all(cases, detector.judge_stats, answers),
            "엄격 통계 (기준 50)": run_all(cases, detector.judge_stats, answers, threshold=detector.STRICT_THRESHOLD)}
    learned = []
    for k in sorted(set(fold_of.values())):
        fold = [c for c in cases if fold_of[c] == k]
        model = detector.SuspicionFilter(table[~table["case_id"].isin(fold)])
        learned += run_all(fold, detector.judge_model(model), answers)
        print(f"fold {k}: filter trained on {model.n_train} moments, {len(fold)} streams judged")
    rows["학습 선별 모델 (채택)"] = learned

    report = {name: summarize(r) for name, r in rows.items()}
    out = ROOT / "results" / "benchmark"
    (out / "detector.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    # 사례별 결과: 감지 → 진단 전체 흐름 분석(scripts/end_to_end.py)에 쓴다
    with open(out / "detector_cases.jsonl", "w", encoding="utf-8") as f:
        for name, r in rows.items():
            for row in r:
                f.write(json.dumps({"method": name, **row}, ensure_ascii=False, default=float) + "\n")
    lines = [f"RE1 {len(cases)} 스트림 · 정상 구간 합계 {report['통계 (기준 20)']['normal_hours']}시간 · 학습 선별 모델은 5겹 분할", "",
             "| 방식 | 오경보 난 스트림 | 시간당 오경보 | 탐지율 | 탐지 지연 중앙값 | 시작 시각 오차 중앙값 |",
             "|---|---|---|---|---|---|"]
    for name, s in report.items():
        lines.append(f"| {name} | {s['false_alarm_streams']:.0%} | {s['false_alarms_per_hour']:.1f} | {s['detected']:.0%} "
                     f"| {s['delay_median_s']:.0f}초 | {s['fault_time_error_median_s']:.0f}초 |")
    (out / "detector.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
