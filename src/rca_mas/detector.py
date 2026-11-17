"""Detector: 서비스 메트릭을 1초마다 지켜보다가 장애가 시작됐는지 판단한다.

세 단계로 나눈다.
  1. 통계 점수 (항상, 비용 0): 지표마다 최근 10초 중앙값이 직전 120초 기준선에서 얼마나 벗어났는지를
     강건 z 점수로 재고, 서비스 점수는 그 서비스 지표 중 최댓값이다. 처리량(workload)은 평소에도 크게
     출렁여서 경보 점수에서는 빼고 판단 근거로만 쓴다. 점수가 기준을 넘으면 "의심"이다.
  2. 확인 대기: 의심 순간부터 CONFIRM초 뒤까지의 데이터를 더 본다.
  3. 판단 (의심일 때만). 비교를 위해 세 방식을 같은 틀에서 돌린다.
     - stats: 의심이면 바로 경보 (확인 없음)
     - rule: 의심 순간의 기준선을 고정해 두고, CONFIRM초 뒤에도 상위 지표가 그 기준선에서 벗어나 있으면 경보
     - haiku: 의심 전후 지표 흐름과 이 스트림에서 전에 비슷한 출렁임이 있었는지를 Haiku가 보고 판단

평가 스트림: RE1 사례 하나는 "정상 6~8분 → 장애 주입 → 6~8분"이다. 주입 전에 울린 경보는 오경보
(운영자가 기각했다고 보고 감시를 이어 간다), 주입 뒤 첫 경보는 탐지다. 탐지 지연은 경보를 낸 데이터 시각
(확인 대기 포함)에서 주입 시각을 뺀 값이다. 감시는 그 시각까지의 데이터만 쓴다.
"""
import json

import numpy as np
import pandas as pd

from rca_mas import llm

BASELINE = 120     # 기준선 창 (초)
RECENT = 10        # 최근 창 (초). 한두 점짜리 튐에 덜 민감하게 중앙값을 쓴다
WARMUP = BASELINE + RECENT
CONFIRM = 30       # 의심 뒤 더 지켜보는 시간 (초)
COOLDOWN = 30      # 한 번 판단한 뒤 다음 의심까지 쉬는 시간 (초)
THRESHOLD = 20     # 의심 기준 (서비스 점수)
CONFIRM_THRESHOLD = 10  # rule 방식: 고정 기준선 대비 확인 기준
TOP_METRICS = 6
REL_FLOOR = 0.05   # 거의 일정한 지표가 작은 변화로 큰 점수를 받지 않게 하는 상대 하한
ABS_FLOOR = 1e-3
TRAFFIC = ("_workload", "_load")
TRIAGE_MODEL = "claude-haiku-5-5"
TRIAGE_PROMPT_VERSION = "detector-triage-1"


def service_of(column):
    return column.rsplit("_", 1)[0]


class Stream:
    """사례 하나의 메트릭을 감시 스트림으로 본다. 통계는 미리 계산하되 시각 t에는 t까지의 값만 쓴다."""

    def __init__(self, data):
        values = data.drop(columns="time").astype(float)
        values.index = data["time"].astype(int).to_numpy()
        self.values = values
        self.recent = values.rolling(RECENT, min_periods=RECENT).median()
        base = values.shift(RECENT).rolling(BASELINE, min_periods=BASELINE // 2)  # 최근 창 바로 앞에서 끝나는 기준선
        self.median = base.median()
        iqr = base.quantile(0.75) - base.quantile(0.25)
        self.scale = np.maximum(np.maximum(iqr / 1.349, REL_FLOOR * self.median.abs()), ABS_FLOOR)
        self.z = (self.recent - self.median).abs() / self.scale
        alarm = [c for c in self.z.columns if not c.endswith(TRAFFIC)]
        self.service_score = self.z[alarm].T.groupby(service_of).max().T
        self.score = self.service_score.max(axis=1)
        self.start = int(values.index.min()) + WARMUP
        self.end = int(values.index.max())

    def suspicions(self, after, threshold=None):
        """after 이후 점수가 threshold(기본: THRESHOLD)를 넘은 첫 시각. 감시 시작 전과 확인 대기가 끝나지 않는 끝부분은 뺀다."""
        threshold = THRESHOLD if threshold is None else threshold
        s = self.score[(self.score.index > after) & (self.score.index >= self.start)
                       & (self.score.index <= self.end - CONFIRM)]
        hit = s[s > threshold]
        return int(hit.index[0]) if len(hit) else None

    def top_metrics(self, t, n=TOP_METRICS, until=None):
        """t부터 until까지(기본: t 한 시점) 점수가 가장 높았던 지표. 확인 대기 동안 원인 지표가 더 커질 수 있다."""
        alarm = [c for c in self.z.columns if not c.endswith(TRAFFIC)]
        return list(self.z.loc[t:until or t, alarm].max().sort_values(ascending=False).index[:n])

    def still_off(self, t, metrics):
        """고정 기준선(시각 t의 기준선) 대비 t+CONFIRM 시점의 z. rule 방식의 확인 근거."""
        later = self.recent.loc[t + CONFIRM, metrics]
        return ((later - self.median.loc[t, metrics]).abs() / self.scale.loc[t, metrics])

    def onset(self, t, metric, threshold=THRESHOLD / 2):
        """의심 시각 직전에 metric 점수가 처음 threshold/2를 넘은 시각 (장애 시작 추정)."""
        z = self.z[metric].loc[t - 60:t]
        below = z[z <= threshold]
        first = below.index.max() + 1 if len(below) else t - 60
        return int(min(first, t))


# ---------- 판단 방식 ----------

def judge_stats(stream, t, history):
    return {"incident": True, "reason": "statistical threshold"}


judge_stats.wait = 0  # 확인 대기 없이 바로 경보


def judge_rule(stream, t, history):
    metrics = stream.top_metrics(t, 3)
    off = stream.still_off(t, metrics)
    return {"incident": bool((off > CONFIRM_THRESHOLD).any()),
            "reason": f"still off after {CONFIRM}s: " + ", ".join(f"{m} z={v:.1f}" for m, v in off.items())}


TRIAGE_SYSTEM = """You watch the metrics of a microservice system and decide whether a statistical \
alarm is the start of a real failure or a harmless fluctuation.

Normal traffic in these systems has short bursts: latency, CPU or request counts can jump for a few \
seconds to a minute and then return to their usual level, sometimes repeatedly. A failure of a \
service (CPU or memory stress, disk stress, network delay or packet loss) usually changes its own \
metrics and its callers' metrics and keeps them changed: the level shifts and stays shifted, or \
errors appear. You see each metric from before the alarm until a short time after it, and whether \
the same metrics fluctuated earlier in this stream.

Call submit_triage once. If it is a failure, give your best estimate of when it started and the \
services most likely to be the origin, most likely first."""

TRIAGE_TOOL = {
    "name": "submit_triage",
    "description": "Decide whether the alarm is a real failure.",
    "input_schema": {
        "type": "object",
        "properties": {
            "incident": {"type": "boolean"},
            "fault_time": {"type": "integer", "description": "For an incident: when it started (Unix seconds)."},
            "suspects": {"type": "array", "items": {"type": "string"},
                         "description": "For an incident: likely origin services, most likely first."},
            "reason": {"type": "string", "description": "One or two sentences."},
        },
        "required": ["incident", "reason"],
    },
}
NUDGE = "Call submit_triage now."


def fmt(v):
    return f"{v:.3g}"


def evidence(stream, t, history):
    """Haiku에게 줄 요약: 상위 지표의 기준선, 5초 평균 흐름(t-60 ~ t+CONFIRM), 이전 출렁임 횟수, 처리량 변화."""
    metrics = stream.top_metrics(t, until=t + CONFIRM)
    services = {service_of(m) for m in metrics[:3]}
    traffic = [c for c in stream.values.columns if c.endswith(TRAFFIC) and service_of(c) in services]
    lines = [f"Alarm at {t}. Data shown up to {t + CONFIRM}. Monitoring began at {stream.start}.",
             "Each row: metric | baseline median (IQR) before the alarm | 5-second means from "
             f"{t - 60} to {t + CONFIRM} (the alarm is at the marked |) | earlier alarms on this metric"]
    for m in metrics + traffic:
        base = stream.values[m].loc[t - BASELINE - RECENT:t - RECENT]
        series = stream.values[m].loc[t - 60:t + CONFIRM]
        means = series.groupby((series.index - (t - 60)) // 5).mean()
        cut = 12  # t-60 ~ t 구간이 5초 묶음 12개
        flow = " ".join(fmt(v) for v in means.iloc[:cut]) + " | " + " ".join(fmt(v) for v in means.iloc[cut:])
        earlier = int((stream.z[m].loc[stream.start:t - 60] > THRESHOLD).astype(int).diff().eq(1).sum())
        lines.append(f"- {m} | {fmt(base.median())} ({fmt(base.quantile(.25))}-{fmt(base.quantile(.75))}) | "
                     f"{flow} | {earlier}")
    if history:
        lines.append("Earlier alarms in this stream and their outcome: " +
                     "; ".join(f"{h['time']}: {'incident' if h['incident'] else 'dismissed'} ({h['top']})"
                               for h in history))
    return "\n".join(lines)


def judge_haiku(client, effort="medium"):
    def judge(stream, t, history):
        meter = llm.Meter(TRIAGE_MODEL)
        messages = [{"role": "user", "content": evidence(stream, t, history)}]
        verdict = None
        for _ in range(2):
            response = llm.create(client, TRIAGE_MODEL, effort, TRIAGE_SYSTEM, messages, [TRIAGE_TOOL])
            meter.add(response)
            calls = [b for b in response.content if b.type == "tool_use" and b.name == "submit_triage"]
            if calls:
                verdict = calls[0].input
                break
            if response.stop_reason in ("refusal", "max_tokens"):
                break
            messages += [{"role": "assistant", "content": response.content}, {"role": "user", "content": NUDGE}]
        if verdict is None:  # 판단을 못 받으면 놓치지 않는 쪽(경보)으로 둔다
            verdict = {"incident": True, "reason": "triage gave no answer"}
        verdict["incident"] = bool(verdict.get("incident"))
        verdict["usage"] = meter.as_dict()
        return verdict
    return judge


# ---------- 학습한 선별 모델 ----------
# 개발용 실험에서 Haiku는 정상 구간 의심 42건 중 40건을 장애로 판정했다. RE1의 정상 구간에도 CPU가 두 배로
# 올라 머무는 등 30초 안에서는 장애와 같아 보이는 변화가 많기 때문이다. 결함 종류와 같은 상황이므로,
# 과거 스트림의 의심 순간(정상 · 장애 라벨)으로 학습한 랜덤 포레스트가 경보 여부를 정하게 한다.

# train 313개 스트림의 5겹 교차검증에서 골랐다: 탐지 87%, 오경보 스트림 17%, 시간당 1.78회.
# 같은 탐지율을 통계 기준만 올려 맞추면(기준 50) 오경보 스트림 26%, 시간당 3.85회다.
FILTER_THRESHOLD = 0.3
STRICT_THRESHOLD = 50  # 비교용: 통계 기준만 올려 탐지율을 학습 모델과 비슷하게 맞춘 값
FILTER_CACHE = llm.ROOT / "results" / "detector" / "filter_train.csv"


def suspicion_features(stream, t):
    """의심 시각 t와 확인 대기(CONFIRM초) 동안의 모양: 크기, 지속, 범위, 이 지표가 전에도 튀었는지."""
    top = stream.top_metrics(t, 3, t + CONFIRM)
    window = stream.z.loc[t:t + CONFIRM]
    alarm = [c for c in stream.z.columns if not c.endswith(TRAFFIC)]
    still = stream.still_off(t, top)
    out = {}
    for i, m in enumerate(top):
        base, now = stream.median.loc[t, m], stream.recent.loc[t + CONFIRM, m]
        out[f"z{i}"] = float(np.log1p(window[m].max()))
        out[f"still{i}"] = float(np.log1p(still[m]))
        out[f"ratio{i}"] = float(np.log((abs(now) + 1e-3) / (abs(base) + 1e-3)))
        out[f"above{i}"] = float((window[m] > THRESHOLD).mean())
        out[f"earlier{i}"] = int((stream.z[m].loc[stream.start:t - 60] > THRESHOLD).astype(int).diff().eq(1).sum())
        for indicator in ("cpu", "mem", "latency", "error"):
            out[f"is_{indicator}{i}"] = float(m.endswith("_" + indicator))
    services = stream.service_score.loc[t + CONFIRM]
    out["n_services"] = int((services > THRESHOLD).sum())
    out["n_services_10"] = int((services > 10).sum())
    out["n_metrics"] = int((stream.z.loc[t + CONFIRM, alarm] > THRESHOLD).sum())
    out["frac_metrics"] = out["n_metrics"] / len(alarm)
    return out


def training_suspicions(case_ids, load):
    """과거 스트림에서 의심 순간을 모아 라벨을 붙인다 (주입 5초 전 이후면 장애). load(case_id) -> (data, inject)."""
    rows = []
    for case_id in case_ids:
        data, inject = load(case_id)
        stream = Stream(data)
        cursor = stream.start - 1
        for _ in range(8):
            t = stream.suspicions(cursor)
            if t is None:
                break
            rows.append({"case_id": case_id, "label": int(t >= inject - 5), **suspicion_features(stream, t)})
            if t >= inject:
                break
            cursor = t + COOLDOWN
    return pd.DataFrame(rows)


class SuspicionFilter:
    def __init__(self, table):
        X = table.drop(columns=["case_id", "label"]).fillna(0)
        from sklearn.ensemble import RandomForestClassifier
        self.columns = list(X.columns)
        self.forest = RandomForestClassifier(n_estimators=400, min_samples_leaf=2, random_state=0, n_jobs=-1)
        self.forest.fit(X, table["label"])
        self.forest.set_params(n_jobs=1)
        self.n_train = len(table)

    def probability(self, feats):
        x = pd.DataFrame([feats]).reindex(columns=self.columns).fillna(0)
        return float(self.forest.predict_proba(x)[0][list(self.forest.classes_).index(1)])


def judge_model(model, threshold=FILTER_THRESHOLD, explain=None):
    """학습한 선별 모델이 경보 여부를 정한다. explain(Haiku)이 있으면 경보로 정한 경우에만 시작 시각과 의심 서비스를 묻는다."""
    def judge(stream, t, history):
        p = model.probability(suspicion_features(stream, t))
        verdict = {"incident": p >= threshold, "probability": round(p, 3), "reason": f"filter p={p:.2f}"}
        if verdict["incident"] and explain is not None:
            detail = explain(stream, t, history)
            verdict.update({k: detail[k] for k in ("fault_time", "suspects", "usage") if detail.get(k)})
            verdict["reason"] = f"filter p={p:.2f}; {detail.get('reason')}"
        return verdict
    return judge


# ---------- 스트림 감시 ----------

def monitor(stream, judge, inject_time=None, max_alarms=8, threshold=None):
    """스트림을 처음부터 감시한다. 경보 목록과 판단 기록을 돌려준다.

    inject_time이 주어지면(평가용) 주입 뒤 첫 경보에서 멈춘다. 주입 전 경보는 오경보로 남기고 이어 간다.
    threshold는 의심 기준이다 (기본: THRESHOLD).
    """
    history, alerts, cursor = [], [], stream.start - 1
    wait = getattr(judge, "wait", CONFIRM)
    while len(history) < max_alarms:
        t = stream.suspicions(cursor, threshold)
        if t is None:
            break
        top = stream.top_metrics(t, 3, t + wait)
        verdict = judge(stream, t, history)
        decided_at = t + wait
        record = {"time": t, "decided_at": decided_at, "top": ", ".join(top), **verdict}
        history.append(record)
        if verdict["incident"]:
            alert = {"alert_time": decided_at, "suspicion_time": t,
                     "fault_time": verdict.get("fault_time") or stream.onset(t, top[0]),
                     "suspects": verdict.get("suspects") or list(dict.fromkeys(service_of(m) for m in top)),
                     "signals": top, "triage": verdict.get("reason")}
            alerts.append(alert)
            if inject_time is not None and decided_at >= inject_time:
                break
        cursor = max(decided_at, t + COOLDOWN)  # 같은 출렁임으로 매초 다시 울리지 않게 쉰 뒤 다시 의심을 찾는다
    return alerts, history
