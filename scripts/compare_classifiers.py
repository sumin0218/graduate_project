"""Classifier의 판별 모델 후보 4개를 비교한다 (LLM 없음, 비용 0).

학습 사례(시험 30건과 데이터 결함 사례를 뺀 RE1)로 서비스 단위 교차검증을 해서 고르고,
시험 30건은 마지막 확인에만 쓴다. 시험 사례로 모델을 고르면 수치가 부풀려진다.
특징은 실제 파이프라인과 같게, 에이전트가 보는 잘린 구간(blind.py)에서 계산한다.
학습에는 정답 서비스와 주입 시각을, 시험에는 진단 에이전트가 낸 서비스와 시각도 함께 쓴다.

출력: results/classifier/compare.json

실행: .venv/Scripts/python scripts/compare_classifiers.py
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import LeaveOneGroupOut, cross_val_predict
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from fault_type_separability import DEFECTIVE, FAULTS, features  # noqa: E402
from rca_mas.blind import BlindToolkit  # noqa: E402

TASKS = ROOT / "agent_tasks"
DATASETS = ["re1-ob", "re1-ss", "re1-tt"]
DIAGNOSIS_RUNS = {"haiku": "haiku_type_re1", "opus": "opus_type_re1"}


def candidates():
    # 하이퍼파라미터는 튜닝하지 않고 기본값에 가깝게 고정한다
    return {
        "random_forest": RandomForestClassifier(n_estimators=400, random_state=0, n_jobs=-1),
        "gradient_boosting": HistGradientBoostingClassifier(random_state=0),
        "logistic_regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000)),
        "knn": make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=5, weights="distance")),
    }


def load_answers():
    answers = {}
    for dataset in DATASETS:
        with open(TASKS / f"{dataset}.answers.jsonl", encoding="utf-8") as f:
            for line in f:
                a = json.loads(line)
                answers[a["case_id"]] = a
    return answers


def case_features(case_id, service, fault_time):
    dataset = case_id.rsplit("-", 1)[0]
    toolkit = BlindToolkit(str(TASKS / dataset / "cases" / case_id))
    return features(toolkit.metrics(), fault_time, service)


def inject_time(case_id):
    dataset = case_id.rsplit("-", 1)[0]
    return json.loads((TASKS / dataset / "cases" / case_id / "task.json").read_text())["inject_time"]


def diagnosis_inputs(run):
    inputs = {}
    for dataset in DATASETS:
        with open(ROOT / "results" / "single" / run / f"{dataset}.preds.jsonl") as f:
            for line in f:
                p = json.loads(line)
                inputs[p["case_id"]] = (to_service(p["ranks"][0]), p["fault_time"])
    return inputs


def accuracy(pred, truth):
    pred, truth = np.asarray(pred), np.asarray(truth)
    return {"acc": round(float((pred == truth).mean()), 3),
            **{f: round(float((pred[truth == f] == f).mean()), 2) for f in FAULTS if (truth == f).any()}}


def main():
    answers = load_answers()
    subset = json.loads((ROOT / "results" / "subset30.json").read_text(encoding="utf-8"))
    test_ids = sorted(c for cases in subset.values() for c in cases)
    train_ids = sorted(c for c in answers if c not in set(test_ids) and c not in DEFECTIVE)

    started = time.time()
    X = pd.DataFrame([case_features(c, answers[c]["service"], inject_time(c)) for c in train_ids]).fillna(0)
    y = np.array([answers[c]["fault"] for c in train_ids])
    groups = [f"{answers[c]['dataset']}:{answers[c]['service']}" for c in train_ids]
    test_sets = {"oracle": {c: (answers[c]["service"], inject_time(c)) for c in test_ids}}
    test_sets.update({name: diagnosis_inputs(run) for name, run in DIAGNOSIS_RUNS.items()})
    X_test = {name: pd.DataFrame([case_features(c, *inputs[c]) for c in test_ids]).reindex(columns=X.columns).fillna(0)
              for name, inputs in test_sets.items()}
    y_test = np.array([answers[c]["fault"] for c in test_ids])
    print(f"features ready: {len(train_ids)} train, {len(test_ids)} test, {X.shape[1]} features, "
          f"{time.time() - started:.0f}s")

    report = {"n_train": len(train_ids), "n_test": len(test_ids), "n_groups": len(set(groups)), "models": {}}
    for name, model in candidates().items():
        t = time.time()
        cv_pred = cross_val_predict(model, X, y, cv=LeaveOneGroupOut(), groups=groups)
        model.fit(X, y)
        result = {"cv_unseen_service": accuracy(cv_pred, y),
                  "test": {s: accuracy(model.predict(X_test[s]), y_test) for s in test_sets},
                  "seconds": round(time.time() - t, 1)}
        report["models"][name] = result
        print(f"{name:20} cv(unseen service) {result['cv_unseen_service']['acc']:.3f}  "
              + "  ".join(f"test[{s}] {v['acc']:.2f}" for s, v in result["test"].items()))

    # 설명 예시: k-최근접 이웃이 고른 과거 사례
    knn = candidates()["knn"].fit(X, y)
    scaler, neighbors = knn.named_steps["standardscaler"], knn.named_steps["kneighborsclassifier"]
    example = test_ids[0]
    dist, idx = neighbors.kneighbors(scaler.transform(X_test["oracle"].iloc[[0]]), n_neighbors=3)
    report["knn_example"] = {"case": example, "truth": answers[example]["fault"],
                             "neighbors": [{"case": train_ids[i], "fault": y[i], "distance": round(float(d), 2)}
                                           for d, i in zip(dist[0], idx[0])]}
    forest = candidates()["random_forest"].fit(X, y)
    order = np.argsort(forest.feature_importances_)[::-1][:6]
    report["forest_top_features"] = {X.columns[i]: round(float(forest.feature_importances_[i]), 3) for i in order}

    out = ROOT / "results" / "classifier"
    out.mkdir(parents=True, exist_ok=True)
    (out / "compare.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("knn_example", "forest_top_features")}, indent=1))
    print(f"wrote {out / 'compare.json'}")


if __name__ == "__main__":
    main()
