"""최종보고서용 그림 (밝은 배경 PNG, 2단 논문의 한 단 폭에 맞춤). 강조 한 색(파랑) + 나머지 회색.

  final_architecture.png  전체 구조: 감지 → 진단 → 결함 유형 판별 → 규칙 관문 → Supervisor(↔ Verifier) → 보고 · 승인
  final_blind_steps.png   주입 시각 비공개 조건 373건: 단계별 원인 서비스 · 결함 유형 · 동시 정답률 (95% 구간)
  final_by_type.png       결함 유형별 정답률: LLM 단독 vs 최종 시스템 (373건)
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


def fig_architecture():
    """한 단 폭의 약 80%(7.2cm)로 넣는다. 그림 크기 3.4인치 기준이라 인쇄 글자는 약 7~8pt."""
    W_IN, H_IN = 3.4, 3.2
    fig, ax = plt.subplots(figsize=(W_IN, H_IN), dpi=300)
    fig.subplots_adjust(0, 0, 1, 1)
    ax.set_xlim(0, W_IN)
    ax.set_ylim(0, H_IN)
    ax.axis("off")
    X, W, H, GAP = 0.02, 2.98, 0.34, 0.2
    mid = X + W / 2
    y = {1: 2.86, 2: 2.32, 3: 1.78, 4: 1.24, 5: 0.54, 6: 0.0}
    box(ax, X, y[1], W, H, "① 장애 감지", "이상 점수 → 선별 모델이 경보")
    box(ax, X, y[2], W, H, "② 진단", "LLM이 원인 서비스 · 시각 추정")
    box(ax, X, y[3], W, H, "③ 결함 유형 판별", "학습 모델이 5종 판별", strong=True)
    box(ax, X, y[4], W, H, "④ 규칙 관문", "확률 ≥ 0.9, 의문 없음")
    box(ax, X, y[5], 1.5, 0.5, "⑤ Supervisor", "검증 · 재진단 · 승급", two_lines=True)
    box(ax, 1.75, y[5], 1.25, 0.5, "독립 검증", "다른 회사 LLM", two_lines=True)
    box(ax, X, y[6], W, H, "⑥ 보고 · 사람 승인", "근거를 보고 승인 · 반려")
    for a, b in ((1, 2), (2, 3), (3, 4)):
        arrow(ax, mid, y[a], mid, y[b] + H)
    arrow(ax, 0.77, y[4], 0.77, y[5] + 0.5, "그 외 사례")
    arrow(ax, 1.52, y[5] + 0.25, 1.75, y[5] + 0.25, both=True)
    arrow(ax, 0.77, y[5], 0.77, y[6] + H)
    # 관문을 통과한 확실한 사례는 오른쪽 길로 바로 보고
    lane = 3.17
    ax.plot([X + W, lane, lane], [y[4] + H / 2, y[4] + H / 2, y[6] + H / 2], color="#5A6572", linewidth=0.9)
    arrow(ax, lane, y[6] + H / 2, X + W, y[6] + H / 2)
    ax.text(lane + 0.07, (y[4] + y[6] + H) / 2, "확실한 사례", ha="left", va="center", fontsize=7.8,
            color=MUTED, rotation=-90)
    fig.savefig(OUT / "final_architecture.png", facecolor="white")
    plt.close(fig)


def fig_blind_steps():
    blind = json.loads((ROOT / "results" / "benchmark" / "blind.json").read_text(encoding="utf-8"))["methods"]
    names = list(blind)                     # LLM 단독, 첫 진단 + 분류 모델, 최종 시스템
    labels = ["LLM 단독", "+ 판별 모델", "최종 시스템"]
    panels = [("AC@1", "원인 서비스"), ("type", "결함 유형"), ("both", "동시 정답")]
    fig, axes = plt.subplots(1, 3, figsize=(3.7, 1.75), dpi=300, sharey=True, gridspec_kw={"wspace": 0.12})
    y = np.arange(len(names))[::-1]
    for ax, (key, title) in zip(axes, panels):
        for yi, name in zip(y, names):
            v, (lo, hi) = blind[name][key], blind[name][key + "_ci95"]
            ours = name.startswith("최종")
            ax.barh(yi, v, height=0.58, color=OURS if ours else OTHER)
            ax.plot([lo, hi], [yi, yi], color=INK, linewidth=0.9)
            ax.text(0.03, yi, f"{v:.2f}", va="center", ha="left", fontsize=7.8, color="white", fontweight="bold")
        ax.set_xlim(0, 1)
        ax.set_xticks([0, 0.5, 1], ["0", "0.5", "1"], fontsize=7.2)
        ax.set_title(title, loc="left", fontsize=8.5, color=INK, fontweight="bold", pad=4)
        clean(ax)
    axes[0].set_yticks(y, labels, fontsize=8.2)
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
    ax.set_yticks(yy, [f"{FAULTS[k]} ({n[k]})" for k in keys], fontsize=8.5)
    ax.set_xlim(0, 1.12)
    ax.set_xticks([0, 0.5, 1], ["0%", "50%", "100%"], fontsize=7.5)
    ax.legend(loc="lower center", frameon=False, fontsize=8, ncol=2, bbox_to_anchor=(0.45, 1.0))
    clean(ax)
    fig.savefig(OUT / "final_by_type.png", bbox_inches="tight", pad_inches=0.04, facecolor="white")
    plt.close(fig)
    return {k: (round(alone[k], 3), round(ours[k], 3), n[k]) for k in keys}


def crop_app():
    """앱 화면(presentation/week13)에서 왼쪽 사례 목록을 빼고 핵심 영역만 남긴다 (한 단 폭에서도 읽히게)."""
    from PIL import Image
    src = ROOT / "presentation" / "week13"
    # 감시: 제목 · 서비스별 변화 그래프 · 경보 상자 / 분석: 판정 · 승인 · 반려 버튼 · 근거 그래프 · 유형 분류
    for name, box in (("app_monitor", (585, 55, 2135, 1195)), ("app_analysis", (585, 55, 2135, 990))):
        Image.open(src / f"{name}.png").crop(box).save(OUT / f"final_{name}.png")


def main():
    setup()
    OUT.mkdir(parents=True, exist_ok=True)
    crop_app()
    fig_architecture()
    fig_blind_steps()
    print("by type (LLM alone, system, n):", fig_by_type())
    print("wrote", OUT)


if __name__ == "__main__":
    main()
