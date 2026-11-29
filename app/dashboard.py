"""RCA 대시보드 (Phase 4 GUI MVP): 장애 하나의 원인과 근거를 쉬운 말로 보여 주고, 사람이 승인 · 반려한다.

이미 돌린 파이프라인 결과(results/pipeline/<실행>/)와 사례 지표(agent_tasks/, 로컬)를 읽는다. API를 부르지 않는다.
운영자가 쓰는 서비스 화면이다. 연구 평가 지표(정답률 · 비교)는 여기 넣지 않고 scripts/draw_week13_figures.py의 그림으로 낸다.
화면: 장애 분석 (결론 · 먼저 변한 서비스 · 장애 종류 · 지표 변화 · 결론까지의 과정) / 장애 목록
디자인: 어두운 관제 화면. 색은 역할로만 쓴다 (파랑 = 데이터와 답, 주황 = 경고, 초록 = 정상 처리).

실행: .venv/Scripts/streamlit run app/dashboard.py
특정 장애 바로 열기: http://localhost:8501/?case=re1-tt-0011
"""
import sys
from pathlib import Path

import pandas as pd
import streamlit as st

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "app"))

from RCAEval.benchmark.scoring import to_service  # noqa: E402

from rca_mas import classifier  # noqa: E402
from rca_mas.blind import BlindToolkit  # noqa: E402
from rca_view import (  # noqa: E402
    DATASETS, SYSTEMS, FAULTS, METRIC_NAME, STEPS, TEXT, SOFT, MUTED, FAINT, LINE, WARN, GOOD, load_preds_dir, iga, ida, euro, short, clock, readable, top_service, changes, change_sentence, review_reason, llm_vs_model, propagation, fig_propagation, fig_types, fig_metrics)

RUN = "p3_full_r1"
VIEWS = ["장애 분석", "장애 목록"]

st.set_page_config(page_title="RCA 대시보드", layout="wide")
st.markdown(f"""
<style>
.block-container {{padding-top: 3.8rem; max-width: 1280px; word-break: keep-all;}}
.eyebrow {{font-size: 13px; color: {MUTED}; letter-spacing: .02em; margin: 0;}}
.title {{font-size: 30px; font-weight: 700; color: {TEXT}; margin: 2px 0 6px; line-height: 1.25;}}
.lede {{font-size: 16px; color: {SOFT}; margin: 0;}}
.status {{font-size: 14px; color: {SOFT}; margin: 10px 0 0; display: flex; gap: 8px; align-items: center;}}
.dot {{width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none;}}
.facts {{display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid {LINE};
         border-bottom: 1px solid {LINE}; margin: 20px 0 6px;}}
.fact {{padding: 14px 18px 14px 0; min-width: 0;}}
.fact + .fact {{padding-left: 18px; border-left: 1px solid {LINE};}}
.fact .k {{font-size: 12.5px; color: {MUTED};}}
.fact .v {{font-size: 24px; font-weight: 600; color: {TEXT}; font-variant-numeric: tabular-nums;
          overflow-wrap: anywhere;}}
.fact .s {{font-size: 13px; color: {MUTED};}}
.q {{font-size: 17px; font-weight: 600; color: {TEXT}; margin: 26px 0 2px;}}
.qs {{font-size: 13.5px; color: {MUTED}; margin: 0 0 6px;}}
.say {{font-size: 15px; color: {SOFT}; line-height: 1.75; margin: 0;}}
.flow {{font-size: 15px; color: {SOFT}; line-height: 1.9;}}
.flow .sep {{color: {FAINT}; margin: 0 8px;}}
.flow .hl {{color: {TEXT}; font-weight: 600;}}
.meta {{font-size: 13px; color: {MUTED}; margin-top: 6px;}}
.decided {{font-size: 13px; color: {MUTED}; text-align: right; margin-top: 4px;}}
</style>
""", unsafe_allow_html=True)


# ---------- 데이터 ----------

@st.cache_data
def load_preds(run):
    return load_preds_dir(ROOT / "results" / "pipeline" / run)


@st.cache_data
def load_metrics(case_id):
    return BlindToolkit(str(classifier.case_dir(case_id))).metrics()


# ---------- 화면 ----------

def view_detail(case_id, p):
    dataset = case_id.rsplit("-", 1)[0]
    root, kind = top_service(p), p["fault_type"]
    probs = p["report"]["probabilities"]
    decisions = st.session_state.setdefault("decisions", {})

    head, b1, b2 = st.columns([8, 1.1, 1.1], vertical_alignment="bottom")
    with head:
        st.markdown(f'<div class="eyebrow">{SYSTEMS[dataset]} · 장애 {case_id}</div>'
                    f'<div class="title">{root}의 {FAULTS[kind]}</div>'
                    f'<div class="lede">{clock(p["fault_time"])}에 {short(root)} 서비스에서 '
                    f'{iga(FAULTS[kind])} 시작된 것으로 추정됩니다.</div>', unsafe_allow_html=True)
    if b1.button("승인", type="primary", width="stretch"):
        decisions[case_id] = "승인함"
        st.rerun()
    if b2.button("반려", width="stretch"):
        decisions[case_id] = "반려함"
        st.rerun()

    if p["needs_human_review"]:
        status = f'<span class="dot" style="background:{WARN}"></span>추가 검토 필요 · {review_reason(p)}'
    else:
        status = f'<span class="dot" style="background:{GOOD}"></span>자동 판정 · 추가 검토 대상 아님'
    st.markdown(f'<div class="status">{status}<span style="margin-left:auto;color:{MUTED}">'
                f'처리 상태: {decisions.get(case_id, "승인 대기")}</span></div>', unsafe_allow_html=True)

    st.markdown(
        '<div class="facts">'
        f'<div class="fact"><div class="k">원인 서비스</div><div class="v">{short(root)}</div><div class="s">{root}</div></div>'
        f'<div class="fact"><div class="k">장애 유형</div><div class="v">{FAULTS[kind]}</div>'
        f'<div class="s">확신도 {probs.get(kind, 0):.0%}</div></div>'
        f'<div class="fact"><div class="k">장애 시작</div><div class="v">{clock(p["fault_time"])}</div>'
        f'<div class="s">추정 시점</div></div>'
        '</div>', unsafe_allow_html=True)

    data = load_metrics(case_id)
    score, onset = propagation(data, p["fault_time"])
    left, right = st.columns([3, 2], gap="large")
    with left:
        st.markdown('<div class="q">서비스별 이상 발생 순서</div>'
                    '<div class="qs">밝을수록 평소 대비 변화가 큽니다. 이상이 먼저 나타난 서비스부터 위에 표시합니다.</div>',
                    unsafe_allow_html=True)
        st.plotly_chart(fig_propagation(score, onset, root, p["fault_time"]), width="stretch",
                        config={"displayModeBar": False})
    with right:
        st.markdown('<div class="q">장애 유형 분류</div>'
                    '<div class="qs">과거 장애 데이터로 학습한 분류 모델의 결과입니다.</div>', unsafe_allow_html=True)
        st.plotly_chart(fig_types(probs, kind), width="stretch", config={"displayModeBar": False})
        similar = p["report"].get("similar_cases") or []
        if similar:
            same = sum(s["fault_type"] == kind for s in similar)
            st.markdown(f'<div class="say">유사한 과거 장애 {len(similar)}건 중 {same}건이 '
                        f'{ida(FAULTS[kind])}.</div>', unsafe_allow_html=True)
        compare = llm_vs_model(p)
        if compare:
            st.markdown(f'<div class="say">{compare}</div>', unsafe_allow_html=True)

    st.markdown(f'<div class="q">{short(root)} 서비스 지표 변화</div>'
                '<div class="qs">점선은 추정 장애 시작 시점입니다.</div>', unsafe_allow_html=True)
    found = changes(data, root, p["fault_time"])
    sentences = [s for _, m, b, a in found[:2] if (s := change_sentence(m, b, a))]
    for s in sentences or ["원인 서비스 자체의 지표 변화는 작습니다. 주변 서비스의 변화를 함께 근거로 사용했습니다."]:
        st.markdown(f'<div class="say">{s}</div>', unsafe_allow_html=True)
    if found:
        st.plotly_chart(fig_metrics(data, root, p["fault_time"], [m for _, m, _, _ in found[:3]]), width="stretch",
                        config={"displayModeBar": False})

    st.markdown('<div class="q">분석 과정</div>', unsafe_allow_html=True)
    steps, seen = [], set()
    for t in p["trace"]:
        if t == "reporter" or (t == "classifier" and t in seen):
            continue
        seen.add(t)
        label = STEPS.get(t, t)
        steps.append(f'<span class="hl">{label}</span>' if t in ("verifier:reject", "supervisor:finalize") else label)
    st.markdown('<div class="flow">' + '<span class="sep">›</span>'.join(steps) + "</div>", unsafe_allow_html=True)
    first = p["first_diagnosis"]
    first_svc = to_service(first["ranks"][0]) if first["ranks"] else "알 수 없음"
    if first_svc != root:
        st.markdown(f'<div class="say">1차 진단은 {short(first_svc)} 서비스였으나, 재검증 과정에서 '
                    f'{short(root)} 서비스로 수정했습니다.</div>', unsafe_allow_html=True)
    elif first["fault_type"] != kind:
        st.markdown(f'<div class="say">1차 진단에서는 장애 유형을 {euro(FAULTS[first["fault_type"]])} 분류했으나, 재검증에서 '
                    f'시작 시점이 수정되어 {euro(FAULTS[kind])} 바뀌었습니다.</div>', unsafe_allow_html=True)
    u = p["usage"]
    st.markdown(f'<div class="meta">분석 소요 시간 {u["wall_time_s"]:.0f}초</div>',
                unsafe_allow_html=True)
    with st.expander("분석 리포트 원문 (Reporter)"):
        rep = p["report"]
        st.markdown(f"**{readable(rep['headline'])}**\n\n{readable(rep.get('summary', ''))}")
        for e in rep.get("evidence", []):
            st.markdown(f"- {readable(e)}")


def view_list(preds):
    decisions = st.session_state.setdefault("decisions", {})
    rows = []
    for c, p in sorted(preds.items()):
        row = {"장애": c, "시스템": SYSTEMS[c.rsplit("-", 1)[0]], "원인 서비스": top_service(p),
               "장애 종류": FAULTS.get(p["fault_type"], p["fault_type"]),
               "확신도": max(p["report"]["probabilities"].values()),
               "추가 검토": "필요" if p["needs_human_review"] else "", "처리 상태": decisions.get(c, "승인 대기")}
        rows.append(row)
    df = pd.DataFrame(rows)
    st.markdown(f'<div class="title">장애 목록</div><div class="lede">{len(df)}건 중 추가 검토 대상 '
                f'{int((df["추가 검토"] == "필요").sum())}건. 줄을 누르면 분석 화면이 열립니다.</div>',
                unsafe_allow_html=True)
    event = st.dataframe(df, hide_index=True, width="stretch", height=640, on_select="rerun",
                         selection_mode="single-row",
                         column_config={"확신도": st.column_config.ProgressColumn("확신도", min_value=0, max_value=1,
                                                                              format="percent")})
    if event.selection.rows:
        st.session_state["jump"] = df.iloc[event.selection.rows[0]]["장애"]
        st.rerun()


def main():
    preds = load_preds(RUN)
    cases = sorted(preds)
    state, query = st.session_state, st.query_params
    if "view" not in state:
        state["view"] = VIEWS[1] if query.get("view") == "list" else VIEWS[0]
        state["case"] = query.get("case") if query.get("case") in preds else cases[0]
    if "jump" in state:  # 목록에서 고른 장애를 분석 화면으로 연다 (위젯을 만들기 전에 바꾼다)
        state["case"], state["view"] = state.pop("jump"), VIEWS[0]

    with st.sidebar:
        st.markdown(f'<div class="title" style="font-size:22px">RCA 대시보드</div>'
                    f'<div class="qs">마이크로서비스 장애 원인 분석</div>', unsafe_allow_html=True)
        st.radio("화면", VIEWS, key="view")
        st.selectbox("장애 선택", cases, key="case",
                     format_func=lambda c: f"{c} · {short(top_service(preds[c]))}"
                                           f"{'  (추가 검토)' if preds[c]['needs_human_review'] else ''}")
        st.markdown(f'<div class="qs" style="margin-top:18px">최근 장애 90건 (시연용 데이터)</div>',
                    unsafe_allow_html=True)

    if state["view"] == VIEWS[0]:
        view_detail(state["case"], preds[state["case"]])
    else:
        view_list(preds)


main()
