"""RE1 결함 종류가 메트릭만으로 구분되는지 재는 대조 실험 (LLM 없음, 비용 0).

정답 서비스와 주입 시각을 알려 준 최선의 조건에서 분류기를 교차검증한다.
disk · network 지표가 없어도 구분된다면, LLM의 낮은 결함 종류 정확도는 정보 부족이 아니다.
정답을 입력으로 쓰므로 에이전트 비교군이 아니라 달성 가능한 상한을 가늠하는 용도다.

실행: .venv/Scripts/python scripts/fault_type_separability.py
"""
import json
import sys
from pathlib import Path

import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import LeaveOneGroupOut, StratifiedKFold, cross_val_predict

from RCAEval.utility import read_data

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from rca_mas.classifier import DATASETS, DEFECTIVE, FAULTS, TASKS, features  # noqa: E402


def load_cases():
    rows = []
    for dataset in DATASETS:
        with open(TASKS / f"{dataset}.answers.jsonl", encoding="utf-8") as f:
            answers = [json.loads(line) for line in f]
        for a in answers:
            if a["case_id"] in DEFECTIVE:
                continue
            case_dir = TASKS / dataset / "cases" / a["case_id"]
            task = json.loads((case_dir / "task.json").read_text())
            data = read_data(str(case_dir / "metrics.csv"))
            rows.append({"dataset": dataset, "fault": a["fault"], "service": f"{dataset}:{a['service']}",
                         **features(data, task["inject_time"], a["service"])})
    return pd.DataFrame(rows)


def evaluate(label, X, y, cv, groups=None):
    model = RandomForestClassifier(n_estimators=400, random_state=0, n_jobs=-1)
    pred = cross_val_predict(model, X, y, cv=cv, groups=groups)
    per_type = {f: round(float((pred[y == f] == f).mean()), 2) for f in FAULTS if (y == f).any()}
    print(f"{label}: acc {(pred == y).mean():.3f} per-type {per_type}")
    return pred


def main():
    df = load_cases()
    X = df.drop(columns=["dataset", "fault", "service"]).fillna(0)
    y = df["fault"]
    folds = StratifiedKFold(5, shuffle=True, random_state=0)
    for label, cv, groups in (("5-fold", folds, None), ("unseen root service", LeaveOneGroupOut(), df["service"])):
        pred = evaluate(label, X, y, cv, groups)
        print(pd.DataFrame(confusion_matrix(y, pred, labels=FAULTS), index=FAULTS, columns=FAULTS).to_string())
    for dataset in DATASETS:
        mask = df["dataset"] == dataset
        evaluate(f"5-fold {dataset}", X[mask], y[mask], folds)


if __name__ == "__main__":
    main()
