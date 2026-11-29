"""RCA 화면 공용 부품: 쉬운 문장 만들기와 Plotly 그림. 웹 대시보드(dashboard.py)와 데스크톱 앱(desktop.py)이 함께 쓴다.

Streamlit · NiceGUI에 의존하지 않는다. 색은 역할로만 쓴다 (파랑 = 데이터와 답, 주황 = 경고, 초록 = 정상 처리).
"""
import json
import re
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots

from RCAEval.benchmark.scoring import to_service

DATASETS = ["re1-ob", "re1-ss", "re1-tt"]
SYSTEMS = {"re1-ob": "Online Boutique", "re1-ss": "Sock Shop", "re1-tt": "Train Ticket"}
FAULTS = {"cpu": "CPU 과부하", "mem": "메모리 과다 사용", "disk": "디스크 과부하", "delay": "네트워크 지연",
          "loss": "패킷 손실"}
METRIC_NAME = {"latency": "응답 시간", "cpu": "CPU 사용량", "mem": "메모리 사용량", "error": "에러 수"}
STEPS = {"diagnosis:haiku": "1차 진단", "diagnosis:opus": "상위 모델 재진단", "classifier": "장애 유형 분류",
         "supervisor:verify": "재검증 요청", "verifier:support": "재검증: 동의", "verifier:reject": "재검증: 반대",
         "supervisor:escalate": "상위 모델 호출", "supervisor:rediagnose": "재진단", "supervisor:finalize": "최종 판정"}

TEXT, SOFT, MUTED, FAINT = "#E6EAF0", "#C9D1DB", "#8C96A3", "#5C6672"
LINE, GRID = "#262D36", "#1D232B"
DATA, DATA_DIM = "#5B9BEA", "#2A323C"
WARN, GOOD = "#E3A03C", "#4FB286"
HEAT = [[0, "#141920"], [0.15, "#172538"], [0.4, "#1E487D"], [0.7, "#3C7DCF"], [1, "#A9CCFA"]]
FONT = "IBM Plex Sans KR, Malgun Gothic, sans-serif"
BASELINE_GAP, RECENT, ONSET_Z, N_SERVICES = 10, 10, 8.0, 6


# ---------- 데이터 ----------

def load_preds_dir(folder):
    """저장된 파이프라인 결과 폴더의 <dataset>.preds.jsonl을 모두 읽는다."""
    preds = {}
    for d in DATASETS:
        path = Path(folder) / f"{d}.preds.jsonl"
        if path.exists():
            with open(path, encoding="utf-8") as f:
                preds.update({p["case_id"]: p for p in map(json.loads, f)})
    return preds


# ---------- 글 ----------

def batchim(word):
    ch = word.strip()[-1]
    return "가" <= ch <= "힣" and (ord(ch) - 0xAC00) % 28 != 0


def iga(word):
    return f"{word}{'이' if batchim(word) else '가'}"


def ida(word):
    return f"{word}{'이었습니다' if batchim(word) else '였습니다'}"


def euro(word):
    """으로/로: 받침이 있으면 '으로', 없거나 ㄹ 받침이면 '로'."""
    ch = word.strip()[-1]
    final = (ord(ch) - 0xAC00) % 28 if "가" <= ch <= "힣" else 0
    return f"{word}{'으로' if final not in (0, 8) else '로'}"


def short(service):
    s = service[3:] if service.startswith("ts-") else service
    for tail in ("-service", "service"):
        if s.endswith(tail) and len(s) > len(tail):
            return s[: -len(tail)]
    return s


def clock(ts):
    return datetime.fromtimestamp(int(ts)).strftime("%H:%M:%S") if ts else "-"


def readable(text):
    """리포트 원문의 Unix 초를 시:분:초로 바꾼다."""
    return re.sub(r"(?<!\d)(1[5-8]\d{8})(?!\d)(초)?", lambda m: clock(int(m.group(1))), text).replace("(Unix 초)", "")


def top_service(p):
    return to_service(p["ranks"][0]) if p["ranks"] else "알 수 없음"


def fmt(metric, v):
    if metric == "cpu":
        return f"{v:.1f}%" if v < 10 else f"{v:.0f}%"
    if metric == "mem":
        return f"{v / 1e6:.0f}MB"
    if metric == "latency":
        ms = v * 1000
        if ms >= 1000:
            return f"{ms / 1000:.1f}초"
        return f"{ms:.1f}ms" if ms < 10 else f"{ms:.0f}ms"
    return f"{v:.0f}건"


def changes(data, service, fault_time):
    """원인 서비스 지표별 (변화 크기, 지표, 평소 값, 장애 뒤 값). 큰 변화부터."""
    t = fault_time or int(data["time"].iloc[len(data) // 2])
    out = []
    for m in METRIC_NAME:
        col = f"{service}_{m}"
        if col not in data.columns:
            continue
        before = data.loc[data["time"] < t, col].median()
        after = data.loc[data["time"] >= t, col].median()
        if pd.isna(before) or pd.isna(after):
            continue
        floor = {"cpu": 0.5, "mem": 1e6, "latency": 1e-3, "error": 0.5}[m]
        size = abs(np.log(max(after, floor) / max(before, floor)))
        out.append((size, m, before, after))
    return sorted(out, reverse=True)


def change_sentence(m, before, after):
    subject = iga(METRIC_NAME[m])
    ratio = max(after, 1e-9) / max(before, 1e-9)
    if ratio >= 2:
        times = f"{ratio:.1f}" if ratio < 10 else f"{ratio:.0f}"
        return f"{subject} 평소 {fmt(m, before)}에서 {fmt(m, after)}로 약 {times}배 올랐습니다."
    if ratio >= 1.15:
        return f"{subject} 평소 {fmt(m, before)}에서 {fmt(m, after)}로 {(ratio - 1) * 100:.0f}% 올랐습니다."
    if ratio <= 0.87:
        return f"{subject} 평소 {fmt(m, before)}에서 {fmt(m, after)}로 {(1 - ratio) * 100:.0f}% 줄었습니다."
    return None


def llm_vs_model(p):
    """1차 진단(LLM)이 혼자 말한 장애 유형과 분류 모델 판정을 비교하는 한 줄. LLM 판단이 없으면 None."""
    llm = (p.get("first_diagnosis") or {}).get("fault_type_llm")
    kind = p["fault_type"]
    if llm not in FAULTS or kind not in FAULTS:
        return None
    if llm == kind:
        return f"LLM 단독 판단도 {euro(FAULTS[llm])} 같습니다."
    return f"LLM 단독 판단은 <b>{FAULTS[llm]}</b>, 분류 모델 판정은 <b>{FAULTS[kind]}</b>입니다."


def review_reason(p):
    if p["verdict"] == "reject":
        return "1차 진단과 재검증 결과가 다릅니다."
    if max(p["report"]["probabilities"].values()) < 0.6:
        return "장애 유형 분류의 확신도가 낮습니다."
    return "Supervisor가 추가 검토 대상으로 표시했습니다."


# ---------- 그림 ----------

def style(fig, height):
    fig.update_layout(height=height, margin={"l": 8, "r": 8, "t": 28, "b": 36}, showlegend=False,
                      paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
                      font={"family": FONT, "color": MUTED, "size": 12},
                      hoverlabel={"bgcolor": "#1B222B", "bordercolor": LINE, "font": {"family": FONT, "color": TEXT}})
    fig.update_xaxes(gridcolor=GRID, zeroline=False, linecolor=LINE, tickfont={"color": MUTED})
    fig.update_yaxes(gridcolor=GRID, zeroline=False, linecolor=LINE, tickfont={"color": MUTED})
    return fig


def propagation(data, fault_time):
    """서비스별 '평소와 다른 정도'(장애 전 구간 기준 robust z, 최근 10초 중앙값)와 이상이 시작된 시각."""
    values = data.drop(columns="time").astype(float)
    values.index = data["time"].astype(int).to_numpy()
    end = (fault_time or int(values.index[len(values) // 2])) - BASELINE_GAP
    base = values.loc[:end]
    median = base.median()
    scale = np.maximum(np.maximum((base.quantile(.75) - base.quantile(.25)) / 1.349, 0.05 * median.abs()), 1e-3)
    z = (values.rolling(RECENT, min_periods=1).median() - median).abs() / scale
    alarm = [c for c in z.columns if not c.endswith(("_workload", "_load"))]
    score = z[alarm].T.groupby(lambda c: c.rsplit("_", 1)[0]).max().T
    after = score.index >= end - 60
    onset = {s: score.index[(score[s] > ONSET_Z) & after].min() if ((score[s] > ONSET_Z) & after).any() else np.inf
             for s in score.columns}
    return score, onset


def fig_propagation(score, onset, root, fault_time):
    order = sorted(score.columns, key=lambda s: (onset[s], -score[s].max()))[:N_SERVICES]
    if root in score.columns and root not in order:
        order = order[: N_SERVICES - 1] + [root]
    t0 = score.index.min()
    labels = [f"<span style='color:{TEXT}'><b>{short(s)}</b>  ← 원인</span>" if s == root else short(s) for s in order]
    fig = go.Figure(go.Heatmap(
        z=np.clip(score[order].T.to_numpy(), 0, 40), x=(score.index - t0).to_numpy(), y=labels,
        colorscale=HEAT, zmin=0, zmax=40, showscale=False,
        hovertemplate="%{y}<br>%{x}초<br>평소와 다른 정도 %{z:.0f}<extra></extra>"))
    if fault_time:
        fig.add_vline(x=fault_time - t0, line={"color": TEXT, "width": 1.2, "dash": "dot"}, opacity=0.7)
        fig.add_annotation(x=fault_time - t0, y=1.0, yref="paper", text=f"장애 시작 {clock(fault_time)}",
                           showarrow=False, xanchor="left", yanchor="bottom", xshift=4,
                           font={"color": SOFT, "size": 12})
    fig.update_yaxes(autorange="reversed", showgrid=False, tickfont={"size": 13})
    fig.update_xaxes(title={"text": "분석 시작 후 경과 시간 (초)", "font": {"size": 12, "color": MUTED}}, showgrid=False)
    return style(fig, 300)


def fig_types(probabilities, chosen):
    keys = list(FAULTS)
    vals = [probabilities.get(k, 0.0) for k in keys]
    fig = go.Figure(go.Bar(
        x=vals, y=[FAULTS[k] for k in keys], orientation="h", width=0.5,
        marker={"color": [DATA if k == chosen else DATA_DIM for k in keys], "cornerradius": 3},
        text=[f"{v:.0%}" for v in vals], textposition="outside", cliponaxis=False,
        textfont={"color": [TEXT if k == chosen else MUTED for k in keys], "size": 13},
        hovertemplate="%{y}: %{x:.0%}<extra></extra>"))
    fig.update_xaxes(range=[0, 1.15], visible=False)
    fig.update_yaxes(autorange="reversed", showgrid=False, tickfont={"size": 13, "color": SOFT})
    return style(fig, 270).update_layout(margin={"b": 6})


def fig_metrics(data, service, fault_time, metrics):
    t0 = data["time"].min()
    x = data["time"] - t0
    scale = {"cpu": 1, "mem": 1e-6, "latency": 1000, "error": 1}
    unit = {"cpu": "%", "mem": "MB", "latency": "ms", "error": "건"}
    fig = make_subplots(rows=1, cols=len(metrics), horizontal_spacing=0.07,
                        subplot_titles=[f"{METRIC_NAME[m]} ({unit[m]})" for m in metrics])
    for i, m in enumerate(metrics, start=1):
        fig.add_trace(go.Scatter(x=x, y=data[f"{service}_{m}"] * scale[m], mode="lines",
                                 line={"color": DATA, "width": 1.8},
                                 hovertemplate="%{x}초: %{y:.3g}" + unit[m] + "<extra></extra>"), row=1, col=i)
        if fault_time:
            fig.add_vline(x=fault_time - t0, line={"color": TEXT, "width": 1.2, "dash": "dot"}, opacity=0.7,
                          row=1, col=i)
    fig.update_annotations(font={"color": SOFT, "size": 13})
    return style(fig, 230)
