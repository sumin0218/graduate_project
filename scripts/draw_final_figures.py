"""최종보고서용 그림 (밝은 배경 PNG, 2단 논문의 한 단 폭에 맞춤). 강조 한 색(파랑) + 나머지 회색.

  final_architecture.png  전체 구조: 감지 → 진단 → 결함 유형 판별 → 규칙 관문 → Supervisor(↔ Verifier) → 보고 · 승인
  final_blind_steps.png   주입 시각 비공개 조건 373건: 단계별 원인 서비스 · 결함 유형 · 동시 정답률 (95% 구간)
  final_by_type.png       결함 유형별 정답률: LLM 단독 vs 최종 시스템 (373건), 오른쪽에 변화량
  final_tradeoff.png      추가 검증의 효과: 처리 경로별 · 시스템별 동시 정답률 (판별 모델까지 → 최종), 경로별 시간 · 비용
  final_app_monitor.png · final_app_analysis.png  데스크톱 앱 화면에서 핵심 영역만 잘라 낸 것

입력: results/benchmark/blind.json, results/pipeline/bench_gated_all/*.preds.jsonl
출력: reports/figures/
실행: .venv/Scripts/python scripts/draw_final_figures.py
"""
import json
import sys
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from run_pipeline import answers_for  # noqa: E402

OUT = ROOT / "reports" / "figures"
INK, MUTED, LINE = "#18202B", "#5A6572", "#D5DBE2"
OURS, OTHER = "#2F6FD0", "#8B95A3"
OURS_BG = "#EAF1FB"
FAULTS = {"cpu": "CPU 과부하", "mem": "메모리 과다", "disk": "디스크 과부하", "delay": "네트워크 지연", "loss": "패킷 손실"}
RE1 = ["re1-ob", "re1-ss", "re1-tt"]


def setup():
    plt.rcParams.update({"font.family": "Malgun Gothic", "axes.unicode_minus": False, "font.size": 10,
                         "axes.edgecolor": LINE, "xtick.color": MUTED, "ytick.color": INK})


def clean(ax):
    for side in ("top", "right", "left"):
        ax.spines[side].set_visible(False)
    ax.tick_params(axis="y", length=0)


def box(ax, x, y, w, h, title, body, strong=False, two_lines=False):
    """좌표는 인치. 한 줄 상자는 제목(왼쪽) + 설명(오른쪽, 회색), 두 줄 상자는 제목 아래에 설명."""
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.04",
                                linewidth=1.3 if strong else 0.8, edgecolor=OURS if strong else "#AEB6C1",
                                facecolor=OURS_BG if strong else "white"))
    color = OURS if strong else INK
    if two_lines:
        ax.text(x + 0.08, y + h * 0.68, title, ha="left", va="center", fontsize=9.5, fontweight="bold", color=color)
        ax.text(x + 0.08, y + h * 0.28, body, ha="left", va="center", fontsize=8.3, color=MUTED)
    else:
        ax.text(x + 0.08, y + h / 2, title, ha="left", va="center", fontsize=9.5, fontweight="bold", color=color)
        ax.text(x + w - 0.08, y + h / 2, body, ha="right", va="center", fontsize=8.3, color=MUTED)


def arrow(ax, x1, y1, x2, y2, label=None, both=False):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="<|-|>" if both else "-|>", mutation_scale=8,
                                 linewidth=0.9, color="#5A6572", shrinkA=0, shrinkB=0))
    if label:
        ax.text(x1 + 0.06, (y1 + y2) / 2, label, ha="left", va="center", fontsize=7.8, color=MUTED)


KIND = {"llm": ("LLM 에이전트", OURS), "ml": ("학습 모델", "#00796B"), "rule": ("코드 규칙", "#5A6572"),
        "human": ("사람", "#9A5800")}


def role_box(ax, x, y, w, h, title, kind, model, io, strong=False):
    """역할 상자: 왼쪽 색 띠(종류), 1행 제목 + 종류 · 모델, 2행 입력 → 출력(회색)."""
    color = KIND[kind][1]
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.035",
                                linewidth=1.2 if strong else 0.8, edgecolor=color if strong else "#AEB6C1",
                                facecolor="#E8F3F1" if strong else "white"))
    ax.add_patch(FancyBboxPatch((x, y), 0.05, h, boxstyle="square,pad=0", linewidth=0, facecolor=color))
    ax.text(x + 0.11, y + h - 0.13, title, ha="left", va="center", fontsize=8.6, fontweight="bold", color=INK)
    ax.text(x + w - 0.06, y + h - 0.13, model, ha="right", va="center", fontsize=6.9, color=color, fontweight="bold")
    ax.text(x + 0.11, y + 0.12, io, ha="left", va="center", fontsize=6.9, color=MUTED)


def fig_architecture():
    """한 단 폭(8.6cm)에 1:1로 넣는다. 역할 종류를 색으로 나누고, 상자마다 입력 → 출력, 화살표에는 넘기는 데이터를 적는다."""
    W_IN, H_IN = 3.4, 4.75
    fig, ax = plt.subplots(figsize=(W_IN, H_IN), dpi=300)
    fig.subplots_adjust(0, 0, 1, 1)
    ax.set_xlim(0, W_IN)
    ax.set_ylim(0, H_IN)
    ax.axis("off")
    # 범례: 역할 종류
    lx = 0.24
    for key in ("llm", "ml", "rule", "human"):
        name, color = KIND[key]
        ax.add_patch(FancyBboxPatch((lx, 4.58), 0.09, 0.09, boxstyle="square,pad=0", linewidth=0, facecolor=color))
        ax.text(lx + 0.13, 4.625, name, ha="left", va="center", fontsize=7, color=INK)
        lx += 0.2 + 0.105 * len(name) + 0.1
    X, W, H = 0.24, 2.72, 0.44
    ax_x = X + 0.55                      # 세로 흐름 화살표 위치
    y = {1: 3.9, 2: 3.2, 3: 2.5, 4: 1.85, 5: 0.86, 6: 0.0}
    role_box(ax, X, y[1], W, H, "① 장애 감지", "ml", "학습 모델 · 랜덤 포레스트", "지표 스트림 → 경보 · 의심 서비스")
    role_box(ax, X, y[2], W, H, "② 진단", "llm", "LLM · Haiku 5.5", "지표 조회 → 원인 서비스 순위 · 장애 시각 · 근거")
    role_box(ax, X, y[3], W, H, "③ 결함 유형 판별", "ml", "학습 모델 + LLM 의문 표시", "지목 서비스의 지표 특징 → 5종 확률", strong=True)
    role_box(ax, X, y[4], W, 0.4, "④ 규칙 관문", "rule", "코드 규칙", "최고 확률 ≥ 0.9 이고 의문 표시 없음?")
    role_box(ax, X, y[5], 1.38, 0.6, "⑤ Supervisor", "llm", "", "종료 · 검증 · 재진단 · 승급")
    ax.text(X + 0.11, y[5] + 0.3, "LLM · Sonnet 5.5", ha="left", va="center", fontsize=6.9, color=OURS, fontweight="bold")
    role_box(ax, 1.83, y[5], 1.13, 0.6, "독립 검증", "llm", "", "재조회 → 지지 · 기각")
    ax.text(1.83 + 0.11, y[5] + 0.3, "LLM · GPT-6.1 Sol", ha="left", va="center", fontsize=6.9, color=OURS, fontweight="bold")
    role_box(ax, X, y[6], W, H, "⑥ 보고 · 운영자 승인", "human", "사람 · 데스크톱 앱", "최종 판정 · 근거 → 승인 · 반려 기록")
    arrow(ax, ax_x, y[1], ax_x, y[2] + H, "경보 → 운영자가 분석 시작")
    arrow(ax, ax_x, y[2], ax_x, y[3] + H, "원인 서비스 · 장애 시각")
    arrow(ax, ax_x, y[3], ax_x, y[4] + 0.4, "5종 확률 · 의문 표시")
    arrow(ax, ax_x, y[4], ax_x, y[5] + 0.6, "아니오 (불확실한 사례)")
    arrow(ax, 1.62, y[5] + 0.3, 1.83, y[5] + 0.3, both=True)
    arrow(ax, ax_x, y[5], ax_x, y[6] + H, "최종 판정 · 근거")
    # 예: 확실한 사례는 오른쪽 길로 바로 보고
    lane = 3.1
    ax.plot([X + W, lane, lane], [y[4] + 0.2, y[4] + 0.2, y[6] + H / 2], color="#5A6572", linewidth=0.9)
    arrow(ax, lane, y[6] + H / 2, X + W, y[6] + H / 2)
    ax.text(lane + 0.06, (y[4] + y[6] + H) / 2 + 0.1, "예: 추가 검증 생략", ha="left", va="center", fontsize=7,
            color=MUTED, rotation=-90)
    # 재진단 · 승급: Supervisor에서 진단으로 되돌아가는 길 (왼쪽 여백)
    back = 0.16
    ax.plot([X, back, back], [y[5] + 0.45, y[5] + 0.45, y[2] + H / 2], color=OURS, linewidth=0.9, linestyle=(0, (3, 2)))
    ax.add_patch(FancyArrowPatch((back, y[2] + H / 2), (X, y[2] + H / 2), arrowstyle="-|>", mutation_scale=8,
                                 linewidth=0.9, color=OURS, shrinkA=0, shrinkB=0))
    ax.text(0.075, (y[5] + y[2]) / 2 + 0.25, "재진단 (최대 2회) · Opus 승급", ha="center", va="center", fontsize=6.9,
            color=OURS, rotation=90)
    fig.savefig(OUT / "final_architecture.png", facecolor="white")
    plt.close(fig)


def fig_blind_steps():
    blind = json.loads((ROOT / "results" / "benchmark" / "blind.json").read_text(encoding="utf-8"))["methods"]
    names = list(blind)                     # LLM 단독, 첫 진단 + 분류 모델, 최종 시스템
    labels = ["LLM 단독", "+ 판별 모델", "최종 시스템"]
    panels = [("AC@1", "원인 서비스"), ("type", "결함 유형"), ("both", "동시 정답")]
    fig, axes = plt.subplots(1, 3, figsize=(3.7, 1.9), dpi=300, sharey=True,
                             gridspec_kw={"wspace": 0.12, "width_ratios": [1, 1, 1.25]})
    y = np.arange(len(names))[::-1]
    for ax, (key, title) in zip(axes, panels):
        for yi, name in zip(y, names):
            v, (lo, hi) = blind[name][key], blind[name][key + "_ci95"]
            ours = name.startswith("최종")
            ax.barh(yi, v, height=0.58, color=OURS if ours else OTHER)
            ax.plot([lo, hi], [yi, yi], color=INK, linewidth=0.9)
            ax.text(0.03, yi, f"{v:.2f}", va="center", ha="left", fontsize=8.4, color="white", fontweight="bold")
        ax.set_xlim(0, 1.25 if key == "both" else 1)
        ax.set_xticks([0, 0.5, 1], ["0", "0.5", "1"], fontsize=7.8)
        ax.set_title(title, loc="left", fontsize=9, color=INK, fontweight="bold", pad=4)
        clean(ax)
    # 동시 정답: 단계 사이 증가량을 막대 사이 빈칸에 직접 표시 (첫 증가가 가장 큼)
    both = [blind[n]["both"] for n in names]
    for i, (a, b) in enumerate(zip(both, both[1:])):
        big = i == 0
        axes[2].text(max(a, b) + 0.06, y[i] - 0.5, f"+{(b - a) * 100:.1f}%p", va="center", ha="left",
                     fontsize=8.6 if big else 7.6, color="#00796B", fontweight="bold" if big else "normal")
    axes[0].set_yticks(y, labels, fontsize=8.6)
    fig.savefig(OUT / "final_blind_steps.png", bbox_inches="tight", pad_inches=0.04, facecolor="white")
    plt.close(fig)


def fig_by_type():
    preds = [json.loads(line) for d in RE1
             for line in (ROOT / "results" / "pipeline" / "bench_gated_all" / f"{d}.preds.jsonl").read_text(
                 encoding="utf-8").splitlines() if line.strip()]
    answers = answers_for([p["case_id"] for p in preds])
    keys = list(FAULTS)
    alone, ours, n = {}, {}, {}
    for k in keys:
        rows = [p for p in preds if answers[p["case_id"]]["fault"] == k]
        n[k] = len(rows)
        alone[k] = np.mean([p["first_diagnosis"].get("fault_type_llm") == k for p in rows])
        ours[k] = np.mean([p["fault_type"] == k for p in rows])
    fig, ax = plt.subplots(figsize=(3.6, 2.4), dpi=300)
    yy = np.arange(len(keys))[::-1]
    h = 0.36
    for yi, k in zip(yy, keys):
        ax.barh(yi + h / 2 + 0.02, alone[k], height=h, color=OTHER, label="LLM 단독 (Haiku)" if k == keys[0] else None)
        ax.barh(yi - h / 2 - 0.02, ours[k], height=h, color=OURS, label="최종 시스템" if k == keys[0] else None)
        ax.text(alone[k] + 0.015, yi + h / 2 + 0.02, f"{alone[k]:.0%}", va="center", fontsize=8, color=MUTED)
        ax.text(ours[k] + 0.015, yi - h / 2 - 0.02, f"{ours[k]:.0%}", va="center", fontsize=8, color=INK,
                fontweight="bold")
    # 오른쪽 끝: 변화량 (개선은 청록, 하락은 호박색)
    for yi, k in zip(yy, keys):
        d = round((ours[k] - alone[k]) * 100)
        color = "#00796B" if d > 0 else ("#9A5800" if d < 0 else MUTED)
        ax.text(1.27, yi, f"{d:+d}%p".replace("-", "−") if d else "0", va="center", ha="right", fontsize=8.2, color=color,
                fontweight="bold" if abs(d) >= 5 else "normal")
    ax.set_yticks(yy, [f"{FAULTS[k]} ({n[k]})" for k in keys], fontsize=8.5)
    ax.set_xlim(0, 1.28)
    ax.set_xticks([0, 0.5, 1], ["0%", "50%", "100%"], fontsize=7.5)
    ax.text(1.27, len(keys) - 0.35, "변화", va="center", ha="right", fontsize=7.5, color=MUTED)
    ax.legend(loc="lower center", frameon=False, fontsize=8, ncol=2, bbox_to_anchor=(0.45, 1.0))
    clean(ax)
    fig.savefig(OUT / "final_by_type.png", bbox_inches="tight", pad_inches=0.04, facecolor="white")
    plt.close(fig)
    return {k: (round(alone[k], 3), round(ours[k], 3), n[k]) for k in keys}


def fig_tradeoff():
    """추가 검증이 어디서 효과를 냈는가: (a) 처리 경로별, (b) 시스템별 동시 정답률 (판별 모델까지 → 최종).
    경로 이름 아래에 처리 시간 중앙값과 장애당 API 비용을 적어 정확도 · 시간 · 비용을 함께 보이게 한다."""
    import csv
    import statistics as st
    rows = list(csv.DictReader((ROOT / "results" / "benchmark" / "cases.csv").open(encoding="utf-8-sig")))
    acc = lambda g, col: sum(int(r[col]) for r in g) / len(g)  # noqa: E731
    paths = [("gate", "관문 통과"), ("supervisor", "Supervisor"), ("verified", "독립 검증")]
    systems = [("re1-ob", "OB"), ("re1-ss", "SS"), ("re1-tt", "TT")]
    fig, axes = plt.subplots(1, 2, figsize=(3.7, 2.15), dpi=300, sharey=True, gridspec_kw={"wspace": 0.08, "width_ratios": [1.15, 1]})
    w = 0.36
    out = {}
    for ax, groups, key, title in ((axes[0], paths, "blind_path", "(a) 처리 경로별"), (axes[1], systems, "system", "(b) 시스템별")):
        ticks = []
        for i, (gid, name) in enumerate(groups):
            g = [r for r in rows if r[key] == gid]
            before, after = acc(g, "blind_with_classifier_joint_ok"), acc(g, "blind_final_joint_ok")
            ax.bar(i - w / 2 - 0.01, before, w, color=OTHER, label="판별 모델까지" if i == 0 else None)
            ax.bar(i + w / 2 + 0.01, after, w, color=OURS, label="최종 구성" if i == 0 else None)
            gain = (after - before) * 100
            if gain > 0.05:
                ax.text(i + w / 2 + 0.01, after + 0.03, f"+{gain:.1f}%p", ha="center", va="bottom", fontsize=7.4,
                        color="#00796B", fontweight="bold" if gain >= 5 else "normal")
            if key == "blind_path":
                t = st.median(float(r["blind_wall_time_s"]) for r in g)
                c = st.mean(float(r["blind_cost_usd"]) for r in g)
                ticks.append(f"{name}\n{len(g)}건\n{t:.0f}초\n${c:.3f}")
            else:
                ticks.append(f"{name}\n{len(g)}건")
            out[gid] = (len(g), round(before, 3), round(after, 3))
        ax.set_xticks(range(len(groups)), ticks, fontsize=6.6, linespacing=1.15)
        ax.tick_params(axis="x", length=0)
        ax.set_ylim(0, 1.12)
        ax.set_title(title, loc="left", fontsize=8.5, color=INK, fontweight="bold", pad=4)
        clean(ax)
    axes[0].set_yticks([0, 0.5, 1], ["0", "0.5", "1"], fontsize=7.5)
    axes[0].set_ylabel("동시 정답률", fontsize=7.8, color=INK)
    axes[0].legend(loc="lower left", bbox_to_anchor=(0.0, 1.1), ncol=2, frameon=False, fontsize=7.6)
    fig.savefig(OUT / "final_tradeoff.png", bbox_inches="tight", pad_inches=0.04, facecolor="white")
    plt.close(fig)
    return out


# 앱 화면에서 잘라 낼 영역과 핵심 위치 (원본 화면 좌표 x0, y0, x1, y1). 번호의 뜻은 보고서 그림 설명에 적는다.
# 번호 표시는 상자 오른쪽 위 안쪽(빈 곳)에, "left"이면 상자 왼쪽 바깥에 둔다.
APP_CROPS = {
    "app_monitor": ((585, 55, 2135, 1195), [
        ((600, 380, 2095, 935), "1", "inside"),      # 서비스별 변화와 의심 기준
        ((592, 968, 2124, 1190), "2", "inside"),     # 경보와 원인 분석 시작
    ]),
    "app_analysis": ((585, 55, 2135, 990), [
        ((592, 262, 2124, 418), "1", "inside"),      # 최종 판정
        ((1820, 132, 2130, 200), "2", "left"),       # 승인 · 반려
        ((592, 465, 1480, 985), "3", "inside"),      # 근거: 서비스별 이상 발생 순서
        ((1525, 465, 2105, 985), "4", "inside"),     # 결함 유형 확률
    ]),
}
MARK = (255, 176, 32)   # 어두운 화면에서 잘 보이는 주황


def crop_app():
    """앱 화면에서 왼쪽 사례 목록을 빼고 핵심 영역만 남긴 뒤, 핵심 위치에 얇은 테두리와 번호를 단다."""
    from PIL import Image, ImageDraw, ImageFont
    src = ROOT / "presentation" / "weekly" / "week13"
    font = ImageFont.truetype("malgunbd.ttf", 46)
    r = 32
    for name, (crop, marks) in APP_CROPS.items():
        image = Image.open(src / f"{name}.png").convert("RGB").crop(crop)
        draw = ImageDraw.Draw(image)
        ox, oy = crop[0], crop[1]
        for (x0, y0, x1, y1), number, where in marks:
            box = (x0 - ox, y0 - oy, x1 - ox, y1 - oy)
            draw.rounded_rectangle(box, radius=10, outline=MARK, width=4)
            if where == "left":
                cx, cy = box[0] - r - 10, (box[1] + box[3]) / 2
            else:
                cx, cy = box[2] - r - 14, box[1] + r + 14
            draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=MARK)
            draw.text((cx, cy), number, font=font, fill=(20, 20, 20), anchor="mm")
        image.save(OUT / f"final_{name}.png")


def main():
    setup()
    OUT.mkdir(parents=True, exist_ok=True)
    crop_app()
    fig_architecture()
    fig_blind_steps()
    print("by type (LLM alone, system, n):", fig_by_type())
    print("tradeoff (n, before, after):", fig_tradeoff())
    print("wrote", OUT)


if __name__ == "__main__":
    main()
