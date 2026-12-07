"""벤치마크용 5겹 분할: RE1 전체(데이터 결함 2건 제외 373건)를 시스템 × 장애 유형 비율이 고르게 다섯 묶음으로 나눈다.

묶음 i의 사례는 나머지 네 묶음으로 학습한 모델(장애 유형 분류 · 경보 선별)로만 예측해, 학습에 쓴 사례로 시험하지 않는다.
출력: results/benchmark/folds.json (사례 → 묶음), results/benchmark/fold{1..5}.json (run_pipeline.py --subset 형식)
실행: .venv/Scripts/python scripts/make_folds.py
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
from rca_mas import classifier  # noqa: E402

K = 5


def main():
    answers = classifier.load_answers()
    groups = defaultdict(list)
    for case_id, a in sorted(answers.items()):
        if case_id not in classifier.DEFECTIVE:
            groups[(a["dataset"], a["fault"])].append(case_id)
    rng = np.random.default_rng(0)
    fold_of = {}
    for key in sorted(groups):
        cases = list(rng.permutation(groups[key]))
        for i, case_id in enumerate(cases):
            fold_of[case_id] = i % K + 1
    out = ROOT / "results" / "benchmark"
    out.mkdir(parents=True, exist_ok=True)
    (out / "folds.json").write_text(json.dumps(fold_of, indent=1), encoding="utf-8")
    for k in range(1, K + 1):
        subset = defaultdict(list)
        for case_id, f in sorted(fold_of.items()):
            if f == k:
                subset[case_id.rsplit("-", 1)[0]].append(case_id)
        (out / f"fold{k}.json").write_text(json.dumps(subset, indent=1), encoding="utf-8")
        print(f"fold{k}: {sum(len(v) for v in subset.values())} cases", {d: len(v) for d, v in subset.items()})


if __name__ == "__main__":
    main()
