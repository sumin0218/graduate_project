"""감지 → 진단 연결 근사: 실험 3(감지)과 실험 2(주입 시각 비공개 진단)의 사례별 결과를 맞춰 본다 (API 비용 0).

두 실험은 따로 돌렸다. 진단은 경보 시점이 아니라 주입 뒤 2.6~10분 데이터가 든 관측 구간에서 했으므로,
여기 수치는 "경보가 난 사례만 진단에 넘어간다"고 볼 때의 근사다 (경보 직후 데이터만으로 진단한 값이 아님).

입력: results/benchmark/detector_cases.jsonl (scripts/bench_detector.py), results/pipeline/bench_gated_all/
출력: results/benchmark/end_to_end.json, results/benchmark/end_to_end.md
실행: .venv/Scripts/python scripts/end_to_end.py
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from run_pipeline import answers_for, right  # noqa: E402
from run_single import read_preds  # noqa: E402

RE1 = ["re1-ob", "re1-ss", "re1-tt"]
METHOD = "학습 선별 모델 (채택)"


def main():
    detect = {}
    for line in (ROOT / "results" / "benchmark" / "detector_cases.jsonl").read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        if row["method"] == METHOD:
            detect[row["case_id"]] = row
    preds = {p["case_id"]: p for d in RE1
             for p in read_preds(ROOT / "results" / "pipeline" / "bench_gated_all" / f"{d}.preds.jsonl")}
    assert set(detect) == set(preds), "감지와 진단의 사례 목록이 다르다"
    answers = answers_for(list(preds))

    n = len(preds)
    detected = [c for c in preds if detect[c]["detected"]]
    both = {c: all(right(preds[c], answers[c])) for c in preds}
    by_fault = defaultdict(lambda: [0, 0])
    for c in preds:
        by_fault[answers[c]["fault"]][0] += detect[c]["detected"]
        by_fault[answers[c]["fault"]][1] += 1
    delays = [detect[c]["delay_s"] for c in detected]
    times = [preds[c]["usage"]["wall_time_s"] for c in detected]
    report = {
        "n": n,
        "detected": len(detected),
        "detected_rate": round(len(detected) / n, 3),
        "joint_given_detected": round(np.mean([both[c] for c in detected]), 3),
        "joint_overall_missed_as_wrong": round(sum(both[c] for c in detected) / n, 3),
        "joint_missed_cases": round(np.mean([both[c] for c in preds if c not in detected]), 3),
        "detection_rate_by_fault": {f: round(h / t, 2) for f, (h, t) in sorted(by_fault.items())},
        "alert_delay_median_s": float(np.median(delays)),
        "diagnosis_time_median_s": float(np.median(times)),
        "note": "진단은 주입 뒤 2.6~10분(중앙값 3.8분) 데이터가 든 관측 구간에서 했다. 경보 직후 데이터만으로 진단한 값이 아니다.",
    }
    out = ROOT / "results" / "benchmark"
    (out / "end_to_end.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"감지 → 진단 연결 근사 (RE1 {n}건, 감지: {METHOD}, 진단: 주입 시각 비공개 최종 구성)", "",
             f"- 경보가 난 사례: {len(detected)}건 ({report['detected_rate']:.1%})",
             f"- 경보가 난 사례의 동시 정답률: {report['joint_given_detected']:.3f}",
             f"- 미탐지를 오답으로 세면 전체 동시 정답률: {report['joint_overall_missed_as_wrong']:.3f}",
             f"- (참고) 미탐지 사례만의 진단 동시 정답률: {report['joint_missed_cases']:.3f}",
             f"- 결함 유형별 탐지율: {report['detection_rate_by_fault']}",
             f"- 경보 지연 중앙값 {report['alert_delay_median_s']:.0f}초, 진단 처리 시간 중앙값 {report['diagnosis_time_median_s']:.0f}초",
             f"- 주의: {report['note']}"]
    (out / "end_to_end.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
