"""RE1 결함 종류가 메트릭만으로 구분되는지 재는 대조 실험 (LLM 없음, 비용 0).

정답 서비스와 주입 시각을 알려 준 최선의 조건에서 분류기를 교차검증한다.
disk · network 지표가 없어도 구분된다면, LLM의 낮은 결함 종류 정확도는 정보 부족이 아니다.
정답을 입력으로 쓰므로 에이전트 비교군이 아니라 달성 가능한 상한을 가늠하는 용도다.

실행: .venv/Scripts/python scripts/fault_type_separability.py
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import LeaveOneGroupOut, StratifiedKFold, cross_val_predict

from RCAEval.utility import read_data

ROOT = Path(__file__).resolve().parent.parent
TASKS = ROOT / "agent_tasks"
DATASETS = ["re1-ob", "re1-ss", "re1-tt"]
DEFECTIVE = {"re1-ob-0025", "re1-ob-0095"}  # 장애 구간이 비었거나 주입 시각이 잘못됨
FAULTS = ["cpu", "mem", "disk", "delay", "loss"]
HALF = 600
FLOORS = {"cpu": 1.0, "mem": 1.0, "latency": 1e-3, "workload": 1e-3, "load": 1e-3, "error": 1e-3}


def log_ratio(after, before, floor):
    return float(np.log(max(after, floor) / max(before, floor)))


def features(data, inject, service):
    before = data[data["time"] < inject].tail(HALF)
    after = data[data["time"] >= inject].head(HALF)
    out = {}
    for indicator, floor in FLOORS.items():
        name = "workload" if indicator == "load" else indicator  # OB만 load라는 이름을 쓴다
        column = f"{service}_{indicator}"
        if column not in data.columns:
            continue
        b, a = before[column], after[column]
        out[f"{name}_median"] = log_ratio(a.median(), b.median(), floor)
        out[f"{name}_p95"] = log_ratio(a.quantile(.95), b.quantile(.95), floor)
        out[f"{name}_std"] = log_ratio(a.std(), b.std(), floor)
        out[f"{name}_after_level"] = float(a.median())
    others = [c for c in data.columns if c.endswith("_latency") and not c.startswith(service + "_")]
    if others:
        ratios = np.array([log_ratio(after[c].median(), before[c].median(), 1e-3) for c in others])
        out["others_latency_max"] = float(ratios.max())
        out["others_latency_mean"] = float(ratios.mean())
        out["others_latency_n_up"] = float((ratios > 0.7).mean())
    return out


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
