"""Classifier: 진단이 지목한 서비스와 시각에서 결함 종류(cpu · mem · disk · delay · loss)를 판별한다.

판별 모델(랜덤 포레스트)이 종류를 정하고, Haiku 래퍼는 근거를 읽어 의문이 있을 때만 표시한다.
최종 종류는 항상 판별 모델의 답이고, 래퍼가 든 대안은 기록만 한다 (래퍼 전후 비교용).

학습 사례는 과거 장애(RE1 정답)에서 평가 대상 사례와 데이터 결함 사례를 뺀 것이다.
특징은 진단 에이전트가 보는 잘린 구간(blind.py)에서 계산한다. 학습 때는 정답 서비스와 주입 시각을,
판별 때는 진단이 낸 서비스와 시각을 쓴다.
"""
import json
import math
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

from rca_mas import llm
from rca_mas.blind import FAULT_TYPES, BlindToolkit
from rca_mas.schemas import ClassifierOutput

TASKS = llm.ROOT / "agent_tasks"
DATASETS = ["re1-ob", "re1-ss", "re1-tt"]
DEFECTIVE = {"re1-ob-0025", "re1-ob-0095"}  # 장애 구간이 비었거나 주입 시각이 잘못됨
FAULTS = FAULT_TYPES
HALF = 600
FLOORS = {"cpu": 1.0, "mem": 1.0, "latency": 1e-3, "workload": 1e-3, "load": 1e-3, "error": 1e-3}
FEATURE_CACHE = llm.ROOT / "results" / "classifier" / "features_re1.csv"
N_SIMILAR = 3
WRAPPER_MODEL = "claude-haiku-5-5"
WRAPPER_PROMPT_VERSION = "classifier-wrapper-1"


# ---------- 특징 ----------

def log_ratio(after, before, floor):
    return float(np.log(max(after, floor) / max(before, floor)))


def features(data, inject, service):
    """service의 지표가 inject 전후로 얼마나 변했는지, 다른 서비스 지연이 함께 올랐는지."""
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


def case_dir(case_id):
    return TASKS / case_id.rsplit("-", 1)[0] / "cases" / case_id


def case_features(case_id, service, fault_time):
    return features(BlindToolkit(str(case_dir(case_id))).metrics(), fault_time, service)


def load_answers(datasets=DATASETS):
    answers = {}
    for dataset in datasets:
        with open(TASKS / f"{dataset}.answers.jsonl", encoding="utf-8") as f:
            for line in f:
                a = json.loads(line)
                answers[a["case_id"]] = a
    return answers


def feature_table(refresh=False):
    """RE1 전체 사례의 학습 특징 (정답 서비스와 주입 시각 기준). 계산이 느려 CSV로 캐시한다."""
    if FEATURE_CACHE.exists() and not refresh:
        return pd.read_csv(FEATURE_CACHE, index_col="case_id")
    rows = []
    for case_id, a in sorted(load_answers().items()):
        if case_id in DEFECTIVE:
            continue
        inject = json.loads((case_dir(case_id) / "task.json").read_text())["inject_time"]
        rows.append({"case_id": case_id, "fault": a["fault"], "group": f"{a['dataset']}:{a['service']}",
                     **case_features(case_id, a["service"], inject)})
    table = pd.DataFrame(rows).set_index("case_id")
    FEATURE_CACHE.parent.mkdir(parents=True, exist_ok=True)
    table.to_csv(FEATURE_CACHE)
    return table


# ---------- 판별 모델 ----------

@dataclass
class FaultModel:
    forest: RandomForestClassifier
    columns: list
    train_ids: list
    train_faults: np.ndarray
    train_leaves: np.ndarray  # 학습 사례가 트리마다 떨어지는 잎. 비슷한 과거 사례를 찾는 데 쓴다

    def vector(self, feats):
        return pd.DataFrame([feats]).reindex(columns=self.columns).fillna(0)

    def predict(self, feats):
        """(종류, 종류별 확률, 비슷한 과거 사례)를 돌려준다."""
        x = self.vector(feats)
        proba = dict(zip(self.forest.classes_, self.forest.predict_proba(x)[0]))
        probabilities = {f: round(float(proba.get(f, 0.0)), 3) for f in FAULTS}
        fault_type = max(proba, key=proba.get)
        # 같은 잎에 떨어진 트리 비율(랜덤 포레스트 근접도)이 높을수록 판별 모델이 비슷하게 보는 사례다
        proximity = (self.train_leaves == self.forest.apply(x)[0]).mean(axis=1)
        top = np.argsort(-proximity, kind="stable")[:N_SIMILAR]
        similar = [{"case_id": self.train_ids[i], "fault_type": str(self.train_faults[i]),
                    "proximity": round(float(proximity[i]), 2)} for i in top]
        return str(fault_type), probabilities, similar


def fit(exclude=(), table=None):
    """exclude(평가 대상 사례)를 뺀 RE1로 판별 모델을 학습한다. 하이퍼파라미터는 후보 비교 때와 같다."""
    table = feature_table() if table is None else table
    train = table.drop(index=[c for c in exclude if c in table.index])
    X = train.drop(columns=["fault", "group"]).fillna(0)
    y = train["fault"].to_numpy()
    forest = RandomForestClassifier(n_estimators=400, random_state=0, n_jobs=-1).fit(X, y)
    forest.set_params(n_jobs=1)  # 판별은 한 건씩이고 사례 단위로 스레드를 돌리므로 내부 병렬은 끈다
    return FaultModel(forest, list(X.columns), list(train.index), y, forest.apply(X))


# ---------- Haiku 래퍼 ----------

WRAPPER_SYSTEM = """You review the output of a fault-type classifier for a microservice incident.

A diagnosis agent named the root-cause service and when the fault started. A random forest trained \
on past incidents then classified the fault on that service as one of: cpu (CPU stress), mem \
(memory stress), disk (disk I/O stress), delay (network delay), loss (packet loss). The systems have \
no disk or network metrics, so disk, delay and loss can only be told apart by their pattern of \
effects on CPU, memory, latency, workload and errors.

The classifier is right about 85% of the time on services it has never seen. Language models reading \
these metrics are worse: they tend to call disk stress cpu and packet loss delay. So do not \
second-guess the classifier from intuition about what a fault "should" look like. Raise doubt only \
for a concrete reason, for example:
- the probabilities are split between two types,
- the most similar past incidents mostly have a different type than the prediction,
- the named service barely changed at the fault time, so the diagnosis may have named the wrong \
service or time and the classification is built on the wrong input.

Call submit_review once. Keep the explanation to one or two sentences a site reliability engineer \
can check against the numbers."""

REVIEW_TOOL = {
    "name": "submit_review",
    "description": "Submit your review of the classifier output.",
    "input_schema": {
        "type": "object",
        "properties": {
            "doubt": {"type": "boolean", "description": "True only if there is a concrete reason to doubt "
                                                        "the classification or its input."},
            "reason": {"type": "string", "description": "Why you doubt it. Empty if doubt is false."},
            "suggested_type": {"type": "string", "enum": FAULTS + ["none"],
                               "description": "A different type you find more likely, or none."},
            "explanation": {"type": "string", "description": "One or two sentences on the evidence for "
                                                             "the classifier's answer."},
        },
        "required": ["doubt", "reason", "suggested_type", "explanation"],
    },
}
NUDGE = "Call submit_review now."


def times(value):
    return f"x{math.exp(value):.2f}"


def describe(feats, service):
    """특징을 사람이 읽을 수 있는 변화 배율로 바꾼다."""
    lines = []
    for name in ("cpu", "mem", "latency", "workload", "error"):
        if f"{name}_median" not in feats:
            continue
        lines.append(f"- {service}_{name}: median {times(feats[f'{name}_median'])}, "
                     f"p95 {times(feats[f'{name}_p95'])}, std {times(feats[f'{name}_std'])}, "
                     f"level after {feats[f'{name}_after_level']:.4g}")
    if "others_latency_max" in feats:
        lines.append(f"- other services' latency: max {times(feats['others_latency_max'])}, "
                     f"mean {times(feats['others_latency_mean'])}, "
                     f"{feats['others_latency_n_up']:.0%} of them more than doubled")
    return "\n".join(lines) or f"- no metrics found for {service}"


def wrapper_prompt(case_id, service, fault_time, reasoning, feats, fault_type, probabilities, similar):
    probs = ", ".join(f"{f} {p:.2f}" for f, p in probabilities.items())
    near = ", ".join(f"{s['case_id']} ({s['fault_type']}, proximity {s['proximity']:.2f})" for s in similar)
    notes = (reasoning or "none")[:1500]
    return (f"Case {case_id}. The diagnosis named {service} as the root-cause service, fault start at "
            f"{fault_time} (Unix seconds).\nDiagnosis notes: {notes}\n\n"
            f"Change after the fault start versus before (ratio after/before):\n{describe(feats, service)}\n\n"
            f"Classifier prediction: {fault_type}\nProbabilities: {probs}\n"
            f"Most similar past incidents: {near}")


def review(client, prompt, effort="high"):
    """래퍼 한 번 호출. (리뷰 입력값 또는 None, 사용량)을 돌려준다."""
    meter = llm.Meter(WRAPPER_MODEL)
    messages = [{"role": "user", "content": prompt}]
    for _ in range(2):
        response = llm.create(client, WRAPPER_MODEL, effort, WRAPPER_SYSTEM, messages, [REVIEW_TOOL])
        meter.add(response)
        calls = [b for b in response.content if b.type == "tool_use" and b.name == "submit_review"]
        if calls:
            return calls[0].input, meter.as_dict()
        if response.stop_reason in ("refusal", "max_tokens"):
            break
        messages += [{"role": "assistant", "content": response.content}, {"role": "user", "content": NUDGE}]
    return None, meter.as_dict()


def classify(model, case_id, service, fault_time, reasoning=None, client=None, effort="high"):
    """ClassifierOutput 하나를 만든다. client가 있으면 Haiku 래퍼까지 돌린다."""
    feats = case_features(case_id, service, fault_time)
    fault_type, probabilities, similar = model.predict(feats)
    out = {"case_id": case_id, "service": service, "fault_time": fault_time, "fault_type": fault_type,
           "probabilities": probabilities, "similar_cases": similar}
    if client is not None:
        verdict, usage = review(client, wrapper_prompt(case_id, service, fault_time, reasoning, feats,
                                                       fault_type, probabilities, similar), effort)
        out.update(wrapper_model=WRAPPER_MODEL, usage=usage)
        if verdict is None:
            out["flag"] = "wrapper gave no review"
        else:
            if verdict.get("doubt"):
                out["flag"] = verdict.get("reason") or "doubt without a stated reason"
            suggested = verdict.get("suggested_type")
            if suggested in FAULTS and suggested != fault_type:
                out["suggested_type"] = suggested
            out["explanation"] = verdict.get("explanation")
    return ClassifierOutput.model_validate(out)
