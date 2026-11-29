"""RCA 데스크톱 앱 (exe 프로토타입): 운영자가 장애를 고르거나 새로 분석하고, 원인과 근거를 보고 승인 · 반려한다.

설계: design/desktop_app.md. 화면: NiceGUI native 모드(데스크톱 창). 묶기: scripts/build_desktop.py (PyInstaller).
데이터: 묶음 데이터(시연 장애 90건 지표, 판별 모델 학습 특징표, 저장된 분석 결과)와
        사용자 데이터(%LOCALAPPDATA%\\RCA: 새 분석 결과, 승인 · 반려 기록).
API 키는 exe에 넣지 않는다. 설정 창에서 입력하면 Windows 자격 증명 관리자에 저장한다.

개발 실행: .venv/Scripts/python app/desktop.py             데스크톱 창
          .venv/Scripts/python app/desktop.py --browser   브라우저로 (화면 확인 · 스크린샷용)
"""
import multiprocessing
import os
import sys
from pathlib import Path

FROZEN = getattr(sys, "frozen", False)
APP_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
DATA_ROOT = APP_DIR / "rca_data" if FROZEN else APP_DIR.parent
os.environ.setdefault("RCA_ROOT", str(DATA_ROOT))  # 분석 엔진(rca_mas)이 데이터를 찾는 곳
if not FROZEN:
    sys.path.insert(0, str(DATA_ROOT / "src"))
    sys.path.insert(0, str(APP_DIR))

import json  # noqa: E402
import threading  # noqa: E402
import time  # noqa: E402
from datetime import datetime  # noqa: E402

from nicegui import app, run, ui  # noqa: E402

USER_DIR = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "RCA"
ANALYSES, DECISIONS = USER_DIR / "analyses", USER_DIR / "decisions.json"
SAVED_RUN = DATA_ROOT / "results" / "pipeline" / "p3_full_r1"
KEYRING, KEYS = "RCA-desktop", ("ANTHROPIC_API_KEY", "OPENAI_API_KEY")
PORT = int(os.environ.get("RCA_PORT", "8765"))
# 시연 기본 장애: 학습 모델이 의심 신호 4번을 일시적 변동으로 걸러 낸 뒤 실제 장애(디스크 과부하)에서 경보를 내는 사례
DEMO_CASE = "re1-ss-0030"

BG, PANEL, LINE = "#0E1116", "#12161C", "#262D36"
TEXT, SOFT, MUTED, FAINT = "#E6EAF0", "#C9D1DB", "#8C96A3", "#5C6672"
DATA, WARN, GOOD, ALARM = "#5B9BEA", "#E3A03C", "#4FB286", "#E5675F"
# 감시 그래프: 크게 변한 서비스 3개만 색(어두운 배경용 기본 팔레트 1~3번), 나머지는 회색
LINE_COLORS, OTHER_LINE = ["#338CED", "#E76624", "#00A888"], "#3A434F"

CSS = f"""
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap">
<style>
body, .q-page, .q-layout {{background: {BG} !important; color: {TEXT};
  font-family: 'IBM Plex Sans KR', 'Malgun Gothic', sans-serif; word-break: keep-all;}}
.q-drawer {{background: {PANEL} !important; border-right: 1px solid {LINE};}}
.brand {{font-size: 20px; font-weight: 700; color: {TEXT};}}
.brand-sub {{font-size: 12.5px; color: {MUTED};}}
.engine {{font-size: 12px; color: {MUTED};}}
.item {{padding: 9px 12px; border-radius: 6px; cursor: pointer; border: 1px solid transparent; width: 100%;}}
.item:hover {{background: #161B22;}}
.item.sel {{background: #18202A; border-color: {LINE};}}
.item .id {{font-size: 12px; color: {MUTED}; display: flex; justify-content: space-between; gap: 8px;}}
.item .t {{font-size: 14px; color: {TEXT}; margin-top: 1px;}}
.tag {{font-size: 11.5px; font-weight: 600;}}
.eyebrow {{font-size: 13px; color: {MUTED}; letter-spacing: .02em;}}
.title {{font-size: 30px; font-weight: 700; color: {TEXT}; margin: 2px 0 6px; line-height: 1.25;}}
.lede {{font-size: 16px; color: {SOFT};}}
.status {{font-size: 14px; color: {SOFT}; display: flex; gap: 8px; align-items: center;}}
.dot {{width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex: none;}}
.facts {{display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid {LINE};
         border-bottom: 1px solid {LINE}; width: 100%;}}
.fact {{padding: 14px 18px 14px 0; min-width: 0;}}
.fact + .fact {{padding-left: 18px; border-left: 1px solid {LINE};}}
.fact .k {{font-size: 12.5px; color: {MUTED};}}
.fact .v {{font-size: 24px; font-weight: 600; color: {TEXT}; overflow-wrap: anywhere;}}
.fact .s {{font-size: 13px; color: {MUTED};}}
.q {{font-size: 17px; font-weight: 600; color: {TEXT}; margin-top: 18px;}}
.qs {{font-size: 13.5px; color: {MUTED};}}
.say {{font-size: 15px; color: {SOFT}; line-height: 1.75;}}
.flow {{font-size: 15px; color: {SOFT}; line-height: 1.9;}}
.flow .sep {{color: {FAINT}; margin: 0 8px;}}
.flow .hl {{color: {TEXT}; font-weight: 600;}}
.meta {{font-size: 13px; color: {MUTED};}}
.running {{font-size: 14px; color: {SOFT};}}
.alarm {{border: 1px solid {ALARM}; border-radius: 6px; padding: 14px 16px; width: 100%;}}
.alarm .h {{font-size: 17px; font-weight: 700; color: {ALARM};}}
.log {{font-size: 13.5px; color: {SOFT}; line-height: 1.8; font-variant-numeric: tabular-nums;}}
.log .tm {{color: {MUTED}; margin-right: 10px;}}
.q-expansion-item {{border: 1px solid {LINE}; border-radius: 6px;}}
.q-scrollarea__content {{padding: 0 !important;}}
</style>
"""


# ---------- 상태 ----------

class Store:
    """저장된 분석 결과 + 이 앱에서 새로 분석한 결과 + 승인 · 반려 기록."""

    def __init__(self):
        import rca_view as rv
        self.preds = rv.load_preds_dir(SAVED_RUN)
        self.fresh = set()
        for path in ANALYSES.glob("*.json"):
            pred = json.loads(path.read_text(encoding="utf-8"))
            self.preds[pred["case_id"]] = pred
            self.fresh.add(pred["case_id"])
        self.decisions = json.loads(DECISIONS.read_text(encoding="utf-8")) if DECISIONS.exists() else {}
        self.cases = sorted(self.preds)
        self.selected = DEMO_CASE if DEMO_CASE in self.preds else self.cases[0]
        self.running = {}  # 장애 -> 분석 시작 시각

    def decide(self, case_id, decision):
        self.decisions[case_id] = decision
        USER_DIR.mkdir(parents=True, exist_ok=True)
        DECISIONS.write_text(json.dumps(self.decisions, ensure_ascii=False, indent=1), encoding="utf-8")

    def add(self, pred):
        self.preds[pred["case_id"]] = pred
        self.fresh.add(pred["case_id"])
        self.decisions.pop(pred["case_id"], None)


STORE = None
ENGINE, ENGINE_LOCK = {}, threading.Lock()


def engine():
    """분석 엔진과 판별 모델 (처음 한 번만 준비). 시연 장애 90건과 시험 30건은 학습에서 뺀다."""
    with ENGINE_LOCK:
        if "model" not in ENGINE:
            from rca_mas import classifier, pipeline
            sets = [json.loads((DATA_ROOT / "results" / f"{n}.json").read_text()) for n in ("eval90", "subset30")]
            excluded = sorted({c for s in sets for d in s for c in s[d]})
            ENGINE["pipeline"], ENGINE["model"] = pipeline, classifier.fit(exclude=excluded)
    return ENGINE


def held_out():
    sets = [json.loads((DATA_ROOT / "results" / f"{n}.json").read_text()) for n in ("eval90", "subset30")]
    return {c for s in sets for d in s for c in s[d]}


def detector_filter():
    """경보를 정하는 학습 선별 모델 (시연 장애 90건과 시험 30건의 스트림은 학습에서 뺀다)."""
    with ENGINE_LOCK:
        if "filter" not in ENGINE:
            import pandas as pd
            from rca_mas import detector
            table = pd.read_csv(DATA_ROOT / "results" / "detector" / "filter_train.csv")
            ENGINE["filter"] = detector.SuspicionFilter(table[~table["case_id"].isin(held_out())])
    return ENGINE["filter"]


def prepare_watch(case_id):
    """장애 구간 기록 하나를 감시 재생용으로 준비한다. Detector는 매 시점 그때까지의 값만 보고 판단하므로
    미리 계산한 판단을 그 시각에 보여 주면 실시간 감시와 같다."""
    from RCAEval.utility import read_data
    from rca_mas import classifier, detector
    data = read_data(str(classifier.case_dir(case_id) / "metrics.csv"))
    stream = detector.Stream(data)
    alerts, history = detector.monitor(stream, detector.judge_model(detector_filter()))
    score = stream.service_score.clip(upper=60)
    services = list(score.max().sort_values(ascending=False).index[:6])
    times = score.index.to_numpy()
    series = {svc: [[int(t) * 1000, round(float(v), 1)] for t, v in zip(times, score[svc].to_numpy()) if v == v]
              for svc in services}
    alert_at = {a["alert_time"]: a for a in alerts}
    events = []
    for h in history:
        first = detector.service_of(h["top"].split(", ")[0]) if h["top"] else ""
        events.append({"t": h["time"], "kind": "suspect", "service": first})
        if h["incident"]:
            events.append({"t": h["decided_at"], "kind": "alarm", "probability": h["probability"],
                           **alert_at.get(h["decided_at"], {})})
        else:
            events.append({"t": h["decided_at"], "kind": "dismiss", "probability": h["probability"]})
    return {"case_id": case_id, "start": int(times.min()), "end": int(times.max()), "services": services,
            "series": series, "events": sorted(events, key=lambda e: e["t"])}


def warm_up():
    try:
        detector_filter()
        engine()
    except Exception as e:  # 준비 실패는 분석 버튼을 누를 때 다시 시도하고 그때 알린다
        ENGINE["error"] = str(e)


def have_keys():
    try:
        import keyring
        for k in KEYS:
            value = keyring.get_password(KEYRING, k)
            if value:
                os.environ[k] = value
    except Exception:
        pass
    if not FROZEN:  # 개발 중에는 저장소의 .env도 읽는다 (exe에는 .env를 넣지 않는다)
        from dotenv import load_dotenv
        load_dotenv(DATA_ROOT / ".env")
    return all(os.environ.get(k) for k in KEYS)


def save_keys(values):
    import keyring
    for k, v in values.items():
        if v:
            keyring.set_password(KEYRING, k, v.strip())
            os.environ[k] = v.strip()


def analyze(case_id):
    """장애 하나를 최종 구조(관문 + Supervisor)로 새로 분석하고 사용자 데이터에 저장한다."""
    from rca_mas import classifier, llm
    e = engine()
    pipeline = e["pipeline"]
    clients = pipeline.Clients(llm.make_client(), llm.make_openai_client())
    pred, _ = pipeline.run_case(classifier.case_dir(case_id), clients, e["model"], pipeline.Config(policy="gated"))
    pred["analyzed_at"] = datetime.now().isoformat(timespec="seconds")
    ANALYSES.mkdir(parents=True, exist_ok=True)
    (ANALYSES / f"{case_id}.json").write_text(json.dumps(pred, ensure_ascii=False), encoding="utf-8")
    return pred


def plain_error(e):
    text = str(e)
    if "401" in text or "authentication" in text.lower() or "api_key" in text.lower():
        return "API 키가 올바르지 않습니다. 설정에서 키를 다시 입력해 주세요."
    if "credit" in text.lower() or "quota" in text.lower():
        return "API 사용 한도를 넘었습니다. 결제 정보를 확인해 주세요."
    if "connect" in text.lower() or "timeout" in text.lower():
        return "인터넷 연결을 확인해 주세요."
    return f"분석 중 문제가 생겼습니다: {text[:160]}"


# ---------- 화면 ----------

def status_tag(case_id, p):
    decision = STORE.decisions.get(case_id)
    if case_id in STORE.running:
        return f'<span class="tag" style="color:{DATA}">분석 중</span>'
    if decision:
        return f'<span class="tag" style="color:{MUTED}">{decision}</span>'
    if p["needs_human_review"]:
        return f'<span class="tag" style="color:{WARN}">추가 검토</span>'
    return ""


def build_page():
    import rca_view as rv
    ui.add_head_html(CSS)
    ui.colors(primary=DATA)
    settings = settings_dialog()

    @ui.refreshable
    def case_list():
        for c in STORE.cases:
            p = STORE.preds[c]
            sel = " sel" if c == STORE.selected else ""
            new = f' <span class="tag" style="color:{DATA}">재분석</span>' if c in STORE.fresh else ""
            html = (f'<div class="id"><span>{c}{new}</span>{status_tag(c, p)}</div>'
                    f'<div class="t">{rv.short(rv.top_service(p))} · {rv.FAULTS.get(p["fault_type"], p["fault_type"])}</div>')
            ui.html(f'<div class="item{sel}">{html}</div>', sanitize=False).on(
                "click", lambda _, c=c: select(c)).classes("w-full")

    async def select(case_id):
        STORE.selected = case_id
        case_list.refresh()
        detail.refresh()
        if mode.value == "실시간 감시":
            await load_watch(case_id)

    def decide(decision):
        STORE.decide(STORE.selected, decision)
        case_list.refresh()
        detail.refresh()
        ui.notify(f"{STORE.selected}: {decision}", position="bottom-right")

    async def reanalyze():
        case_id = STORE.selected
        if not have_keys():
            settings.open()
            ui.notify("먼저 API 키를 입력해 주세요.", position="bottom-right")
            return
        STORE.running[case_id] = time.time()
        case_list.refresh()
        detail.refresh()
        message, kind = f"{case_id} 분석이 끝났습니다.", "positive"
        try:
            STORE.add(await run.io_bound(analyze, case_id))
        except Exception as e:
            message, kind = plain_error(e), "negative"
        STORE.running.pop(case_id, None)
        with main_area:
            ui.notify(message, type=kind, position="bottom-right", multi_line=True)
            case_list.refresh()
            detail.refresh()

    @ui.refreshable
    def detail():
        case_id = STORE.selected
        p = STORE.preds[case_id]
        dataset = case_id.rsplit("-", 1)[0]
        root, kind = rv.top_service(p), p["fault_type"]
        probs = p["report"]["probabilities"]
        decision = STORE.decisions.get(case_id, "승인 대기")

        with ui.row().classes("w-full items-end justify-between no-wrap"):
            fresh = (f' · 방금 분석한 결과 ({p["analyzed_at"][11:16]})' if case_id in STORE.fresh
                     and p.get("analyzed_at") else "")
            ui.html(f'<div class="eyebrow">{rv.SYSTEMS[dataset]} · 장애 {case_id}{fresh}</div>'
                    f'<div class="title">{root}의 {rv.FAULTS[kind]}</div>'
                    f'<div class="lede">{rv.clock(p["fault_time"])}에 {rv.short(root)} 서비스에서 '
                    f'{rv.iga(rv.FAULTS[kind])} 시작된 것으로 추정됩니다.</div>', sanitize=False)
            with ui.row().classes("gap-2 no-wrap"):
                busy = case_id in STORE.running
                ui.button("재분석", on_click=reanalyze).props("outline no-caps").set_enabled(not busy)
                ui.button("승인", on_click=lambda: decide("승인함")).props("unelevated no-caps")
                ui.button("반려", on_click=lambda: decide("반려함")).props("outline no-caps color=grey-5")

        if p["needs_human_review"]:
            status = f'<span class="dot" style="background:{WARN}"></span>추가 검토 필요 · {rv.review_reason(p)}'
        else:
            status = f'<span class="dot" style="background:{GOOD}"></span>자동 판정 · 추가 검토 대상 아님'
        ui.html(f'<div class="status">{status}<span style="margin-left:auto;color:{MUTED}">처리 상태: {decision}'
                f'</span></div>', sanitize=False).classes("w-full")

        if case_id in STORE.running:
            with ui.row().classes("items-center gap-3"):
                ui.spinner(size="md", color="primary")
                elapsed = ui.html("", sanitize=False)
                ui.timer(1.0, lambda: elapsed.set_content(
                    f'<span class="running">재분석 중 · '
                    f'{time.time() - STORE.running.get(case_id, time.time()):.0f}초 경과 (보통 30초~3분)</span>'))

        ui.html('<div class="facts">'
                f'<div class="fact"><div class="k">원인 서비스</div><div class="v">{rv.short(root)}</div>'
                f'<div class="s">{root}</div></div>'
                f'<div class="fact"><div class="k">장애 유형</div><div class="v">{rv.FAULTS[kind]}</div>'
                f'<div class="s">확신도 {probs.get(kind, 0):.0%}</div></div>'
                f'<div class="fact"><div class="k">장애 시작</div><div class="v">{rv.clock(p["fault_time"])}</div>'
                f'<div class="s">추정 시점</div></div></div>', sanitize=False).classes("w-full")

        from rca_mas import classifier
        from rca_mas.blind import BlindToolkit
        data = BlindToolkit(str(classifier.case_dir(case_id))).metrics()
        score, onset = rv.propagation(data, p["fault_time"])
        with ui.row().classes("w-full no-wrap gap-8"):
            with ui.column().classes("gap-1").style("flex: 3; min-width: 0"):
                ui.html('<div class="q">서비스별 이상 발생 순서</div><div class="qs">밝을수록 평소 대비 '
                        '변화가 큽니다. 이상이 먼저 나타난 서비스부터 위에 표시합니다.</div>', sanitize=False)
                ui.plotly(rv.fig_propagation(score, onset, root, p["fault_time"])).classes("w-full").style("height:300px")
            with ui.column().classes("gap-1").style("flex: 2; min-width: 0"):
                ui.html('<div class="q">장애 유형 분류</div>'
                        '<div class="qs">과거 장애 데이터로 학습한 분류 모델의 결과입니다.</div>', sanitize=False)
                ui.plotly(rv.fig_types(probs, kind)).classes("w-full").style("height:270px")
                similar = p["report"].get("similar_cases") or []
                if similar:
                    same = sum(s["fault_type"] == kind for s in similar)
                    ui.html(f'<div class="say">유사한 과거 장애 {len(similar)}건 중 {same}건이 '
                            f'{rv.ida(rv.FAULTS[kind])}.</div>', sanitize=False)
                compare = rv.llm_vs_model(p)
                if compare:
                    ui.html(f'<div class="say">{compare}</div>', sanitize=False)

        ui.html(f'<div class="q">{rv.short(root)} 서비스 지표 변화</div>'
                '<div class="qs">점선은 추정 장애 시작 시점입니다.</div>', sanitize=False)
        found = rv.changes(data, root, p["fault_time"])
        sentences = [s for _, m, b, a in found[:2] if (s := rv.change_sentence(m, b, a))]
        for s in sentences or ["원인 서비스 자체의 지표 변화는 작습니다. 주변 서비스의 변화를 함께 근거로 사용했습니다."]:
            ui.html(f'<div class="say">{s}</div>', sanitize=False)
        if found:
            ui.plotly(rv.fig_metrics(data, root, p["fault_time"], [m for _, m, _, _ in found[:3]])).classes(
                "w-full").style("height:230px")

        ui.html('<div class="q">분석 과정</div>', sanitize=False)
        steps, seen = [], set()
        for t in p["trace"]:
            if t == "reporter" or (t == "classifier" and t in seen):
                continue
            seen.add(t)
            gated = t == "supervisor:finalize" and str(p["report"].get("review_reason", "")).startswith("gate:")
            label = "고신뢰 판정 · 재검증 생략" if gated else rv.STEPS.get(t, t)
            steps.append(f'<span class="hl">{label}</span>' if t in ("verifier:reject", "supervisor:finalize") else label)
        ui.html('<div class="flow">' + '<span class="sep">›</span>'.join(steps) + "</div>", sanitize=False)
        first = p["first_diagnosis"]
        first_svc = rv.top_service(first)
        if first_svc != root:
            ui.html(f'<div class="say">1차 진단은 {rv.short(first_svc)} 서비스였으나, 재검증 과정에서 '
                    f'{rv.short(root)} 서비스로 수정했습니다.</div>', sanitize=False)
        elif first["fault_type"] != kind:
            ui.html(f'<div class="say">1차 진단에서는 장애 유형을 {rv.euro(rv.FAULTS[first["fault_type"]])} 분류했으나, 재검증에서 '
                    f'시작 시점이 수정되어 {rv.euro(rv.FAULTS[kind])} 바뀌었습니다.</div>', sanitize=False)
        ui.html(f'<div class="meta">분석 소요 시간 {p["usage"]["wall_time_s"]:.0f}초</div>', sanitize=False)
        with ui.expansion("분석 리포트 원문 (Reporter)").classes("w-full"):
            rep = p["report"]
            ui.markdown(f"**{rv.readable(rep['headline'])}**\n\n{rv.readable(rep.get('summary', ''))}\n\n"
                        + "\n".join(f"- {rv.readable(e)}" for e in rep.get("evidence", [])))

    # ---------- 실시간 감시 ----------
    watch = {"data": None, "cursor": 0, "playing": False, "speed": 20, "log": [], "alarm": None,
             "pending": False, "ended": False, "analyzing": None}

    def chart_options(w):
        series = []
        for i, svc in enumerate(w["services"]):
            main = i < len(LINE_COLORS)
            series.append({"name": rv.short(svc) if main else "그 밖의 서비스", "type": "line", "showSymbol": False,
                           "data": [], "color": LINE_COLORS[i] if main else OTHER_LINE, "z": 3 if main else 1,
                           "lineStyle": {"width": 2 if main else 1.2}})
        series[0]["markLine"] = {"silent": True, "symbol": "none", "data": [{"yAxis": 20}],
                                 "lineStyle": {"color": SOFT, "type": "dashed", "width": 1, "opacity": 0.6},
                                 "label": {"formatter": "의심 기준", "color": SOFT, "position": "insideEndTop"}}
        legend = [rv.short(x) for x in w["services"][:len(LINE_COLORS)]]
        legend += ["그 밖의 서비스"] if len(w["services"]) > len(LINE_COLORS) else []
        return {"backgroundColor": "transparent", "animation": False,
                "grid": {"left": 48, "right": 24, "top": 44, "bottom": 32},
                "legend": {"data": legend, "top": 0, "left": 0, "textStyle": {"color": SOFT, "fontSize": 13},
                           "itemHeight": 3, "itemWidth": 18},
                "tooltip": {"trigger": "axis", "backgroundColor": "#1B222B", "borderColor": LINE,
                            "textStyle": {"color": TEXT}},
                "xAxis": {"type": "time", "min": w["start"] * 1000, "max": w["end"] * 1000,
                          "axisLabel": {"color": MUTED, "formatter": "{HH}:{mm}"},
                          "axisLine": {"lineStyle": {"color": LINE}},
                          "splitLine": {"show": False}},
                "yAxis": {"type": "value", "min": 0, "max": 60, "axisLabel": {"color": MUTED},
                          "splitLine": {"lineStyle": {"color": "#1D232B"}}},
                "series": series}

    async def load_watch(case_id):
        watch.update(data=None, cursor=0, playing=False, log=[], alarm=None, pending=False, ended=False)
        monitor_head.refresh()
        alarm_box.refresh()
        log_box.refresh()
        w = await run.io_bound(prepare_watch, case_id)
        if case_id != STORE.selected:  # 준비하는 동안 다른 장애를 골랐다
            return
        watch.update(data=w, cursor=w["start"], playing=True)
        chart.options.clear()
        chart.options.update(chart_options(w))
        chart.update()
        monitor_head.refresh()

    def note(t, text):
        watch["log"].append((t, text))

    def handle(e):
        if e["kind"] == "suspect":
            watch["pending"] = True
            note(e["t"], f"의심 신호 · {rv.short(e['service'])} 서비스 지표가 크게 변해 30초간 관찰합니다.")
        elif e["kind"] == "dismiss":
            watch["pending"] = False
            note(e["t"], f"일시적 변동으로 판정해 경보를 내지 않았습니다 (장애 가능성 {e['probability']:.0%}).")
        else:
            watch.update(pending=False, alarm=e, playing=False)
            suspects = ", ".join(rv.short(x) for x in e.get("suspects", [])[:3])
            note(e["t"], f"장애 경보 · 의심 서비스 {suspects} "
                         f"(시작 추정 {rv.clock(e.get('fault_time'))})")
        log_box.refresh()
        alarm_box.refresh()

    def tick():
        w = watch["data"]
        if not w or not watch["playing"]:
            return
        prev = watch["cursor"]
        cur = min(prev + watch["speed"] * 0.5, w["end"])
        for e in w["events"]:
            if prev < e["t"] <= cur:
                handle(e)
                if e["kind"] == "alarm":
                    cur = e["t"]
                    break
        lo, hi = prev * 1000, cur * 1000
        for i, svc in enumerate(w["services"]):
            chart.options["series"][i]["data"].extend(pt for pt in w["series"][svc] if lo < pt[0] <= hi)
        watch["cursor"] = cur
        if cur >= w["end"]:
            watch.update(playing=False, ended=True)
        chart.update()
        monitor_head.refresh()

    def toggle_play():
        if watch["data"] and not watch["ended"]:
            watch["playing"] = not watch["playing"]
            if watch["playing"]:
                watch["alarm"] = None
                alarm_box.refresh()
            monitor_head.refresh()

    async def start_rca():
        case_id = watch["data"]["case_id"]
        if not have_keys():
            settings.open()
            ui.notify("먼저 API 키를 입력해 주세요.", position="bottom-right")
            return
        watch["analyzing"] = time.time()
        STORE.running[case_id] = time.time()
        alarm_box.refresh()
        case_list.refresh()
        message, kind, done = "원인 분석이 끝났습니다.", "positive", False
        try:
            STORE.add(await run.io_bound(analyze, case_id))
            STORE.selected, done = case_id, True
        except Exception as e:
            message, kind = plain_error(e), "negative"
        watch["analyzing"] = None
        STORE.running.pop(case_id, None)
        with main_area:
            ui.notify(message, type=kind, position="bottom-right", multi_line=True)
            alarm_box.refresh()
            case_list.refresh()
            detail.refresh()
            if done:
                mode.value = "장애 분석"

    @ui.refreshable
    def monitor_head():
        w = watch["data"]
        case_id = w["case_id"] if w else STORE.selected
        if watch["alarm"]:
            dot, text = ALARM, "장애 경보"
        elif watch["pending"]:
            dot, text = WARN, "의심 신호 · 30초 관찰 중"
        elif watch["ended"]:
            dot, text = FAINT, "재생 종료"
        elif watch["playing"]:
            dot, text = GOOD, "정상 · 감시 중"
        else:
            dot, text = FAINT, "일시정지" if w else "감시 준비 중..."
        now = rv.clock(watch["cursor"]) if w else "-"
        system = rv.SYSTEMS[case_id.rsplit("-", 1)[0]]
        ui.html(f'<div class="eyebrow">{system} · 저장된 지표 재생 · {watch["speed"]}배속</div>'
                f'<div class="title">실시간 감시</div>'
                f'<div class="lede">서비스 지표를 1초 단위로 확인하고, 평소와 크게 달라진 서비스가 있으면 '
                f'학습 모델이 장애 여부를 판정해 경보를 냅니다.</div>', sanitize=False)
        ui.html(f'<div class="status"><span class="dot" style="background:{dot}"></span>{text}'
                f'<span style="margin-left:auto;color:{MUTED}">현재 시각 {now}</span></div>',
                sanitize=False).classes("w-full")

    @ui.refreshable
    def alarm_box():
        a = watch["alarm"]
        if not a:
            return
        with ui.element("div").classes("alarm"):
            suspects = ", ".join(rv.short(x) for x in a.get("suspects", [])[:3])
            ui.html(f'<div class="h">장애 경보 · {rv.clock(a["t"])}</div>'
                    f'<div class="say">장애 시작 추정 {rv.clock(a.get("fault_time"))} · 의심 서비스 {suspects}</div>'
                    f'<div class="qs">감지 단계의 추정값입니다. 원인 서비스와 장애 유형은 원인 분석에서 확정합니다.</div>',
                    sanitize=False)
            with ui.row().classes("items-center gap-3 q-mt-sm"):
                if watch["analyzing"]:
                    ui.spinner(size="md", color="primary")
                    elapsed = ui.html("", sanitize=False)
                    ui.timer(1.0, lambda: elapsed.set_content(
                        f'<span class="running">원인 분석 중 · '
                        f'{time.time() - (watch["analyzing"] or time.time()):.0f}초 경과 (보통 30초~3분)</span>'))
                else:
                    ui.button("원인 분석 시작", on_click=start_rca).props("unelevated no-caps")
                    ui.button("계속 감시", on_click=toggle_play).props("outline no-caps color=grey-5")

    @ui.refreshable
    def log_box():
        if not watch["log"]:
            ui.html('<div class="qs">아직 감지된 신호가 없습니다.</div>', sanitize=False)
        for t, text in reversed(watch["log"][-8:]):
            ui.html(f'<div class="log"><span class="tm">{rv.clock(t)}</span>{text}</div>', sanitize=False)

    # ---------- 배치 ----------

    async def show(name):
        monitor_box.set_visibility(name == "실시간 감시")
        detail_box.set_visibility(name == "장애 분석")
        if name == "실시간 감시" and (not watch["data"] or watch["data"]["case_id"] != STORE.selected):
            await load_watch(STORE.selected)

    with ui.left_drawer(value=True, fixed=True).props("width=330 :breakpoint=0").classes("q-pa-md gap-2"):
        with ui.row().classes("w-full items-start justify-between no-wrap"):
            ui.html('<div class="brand">RCA</div><div class="brand-sub">마이크로서비스 장애 원인 분석</div>',
                    sanitize=False)
            ui.button(icon="settings", on_click=settings.open).props("flat round color=grey-5").tooltip("API 키 설정")
        mode = ui.toggle(["실시간 감시", "장애 분석"], value="실시간 감시", on_change=lambda e: show(e.value)).props(
            "no-caps spread unelevated toggle-color=primary color=grey-10 text-color=grey-5").classes("w-full")
        engine_state = ui.html("", sanitize=False)
        ui.timer(1.0, lambda: engine_state.set_content(
            f'<div class="engine">{"분석 엔진 준비됨" if "model" in ENGINE else "분석 엔진 준비 중..."}'
            f' · 최근 장애 {len(STORE.cases)}건</div>'))
        with ui.scroll_area().classes("w-full").style("height: calc(100vh - 170px)"):
            with ui.column().classes("w-full gap-1"):
                case_list()

    with ui.column().classes("w-full q-px-xl q-py-lg gap-3").style("max-width: 1240px; margin: 0 auto") as main_area:
        with ui.column().classes("w-full gap-3") as monitor_box:
            monitor_head()
            with ui.row().classes("items-center gap-2"):
                ui.button("재생 / 일시정지", on_click=toggle_play).props("outline no-caps")
                ui.button("처음부터", on_click=lambda: load_watch(STORE.selected)).props("flat no-caps color=grey-5")
                ui.toggle({10: "10배속", 20: "20배속", 40: "40배속"}, value=20,
                          on_change=lambda e: watch.update(speed=e.value)).props(
                    "no-caps unelevated toggle-color=primary color=grey-10 text-color=grey-5")
            ui.html('<div class="qs">서비스별 평소 대비 변화 정도입니다. 점선(20)을 넘으면 의심 신호로 보고 30초간 '
                    '관찰한 뒤 경보 여부를 판정합니다. 변화가 큰 서비스 3개만 색으로 표시합니다.</div>', sanitize=False)
            chart = ui.echart({"series": []}).classes("w-full").style("height: 380px")
            alarm_box()
            ui.html('<div class="q" style="margin-top:6px">감지 기록</div>', sanitize=False)
            log_box()
        with ui.column().classes("w-full gap-3") as detail_box:
            detail()
        detail_box.set_visibility(False)
    ui.timer(0.5, tick)
    ui.timer(0.2, lambda: load_watch(STORE.selected), once=True)


def settings_dialog():
    with ui.dialog() as dialog, ui.card().style(f"background:{PANEL}; min-width: 460px; border: 1px solid {LINE}"):
        ui.html(f'<div class="q" style="margin-top:0">API 키 설정</div><div class="qs">재분석 시 Anthropic · OpenAI API '
                f'호출에 사용합니다. 키는 이 PC의 Windows 자격 증명 관리자에만 저장됩니다.</div>', sanitize=False)
        anthropic_key = ui.input("Anthropic API 키", password=True, password_toggle_button=True).classes("w-full")
        openai_key = ui.input("OpenAI API 키", password=True, password_toggle_button=True).classes("w-full")

        def save():
            try:
                save_keys({"ANTHROPIC_API_KEY": anthropic_key.value, "OPENAI_API_KEY": openai_key.value})
                ui.notify("저장했습니다.", type="positive", position="bottom-right")
                dialog.close()
            except Exception as e:
                ui.notify(f"저장하지 못했습니다: {e}", type="negative", position="bottom-right")

        with ui.row().classes("w-full justify-end gap-2"):
            ui.button("닫기", on_click=dialog.close).props("flat no-caps color=grey-5")
            ui.button("저장", on_click=save).props("unelevated no-caps")
    return dialog


@ui.page("/")
def index():
    build_page()


def main():
    global STORE
    STORE = Store()
    app.on_startup(lambda: threading.Thread(target=warm_up, daemon=True).start())
    browser = "--browser" in sys.argv
    ui.run(title="RCA 장애 원인 분석", dark=True, reload=False, host="127.0.0.1", port=PORT, show=False,
           language="ko-KR",
           native=not browser, window_size=None if browser else (1480, 940))


if __name__ == "__main__":
    multiprocessing.freeze_support()
    main()
