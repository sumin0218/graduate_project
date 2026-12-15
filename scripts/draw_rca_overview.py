"""핵심 도식: 장애 감지 → 원인 분석(RCA: 어디서 · 무엇이 · 맞나) → 리포트 · 사람 승인, 핵심 결과 한 줄.

12주차 교수 피드백("RCA 중심으로 단순하게")을 반영한 보고 · 발표용 그림이다.
출력: presentation/weekly/week13/rca_overview.png
실행: .venv/Scripts/python scripts/draw_rca_overview.py
"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "presentation" / "weekly" / "week13" / "rca_overview.png"

INK, MUTED, LINE, PAPER = "#18202B", "#5A6572", "#C9D0D8", "#FFFFFF"
ACCENT, ACCENT_SOFT = "#2F6FD0", "#EAF1FB"
BLUE = "#257DE0"


def box(ax, x, y, w, h, face, edge, lw=1.4):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.18",
                                facecolor=face, edgecolor=edge, linewidth=lw))


def arrow(ax, x1, x2, y):
    ax.add_patch(FancyArrowPatch((x1, y), (x2, y), arrowstyle="-|>", mutation_scale=16,
                                 color=MUTED, linewidth=1.6))


def main():
    plt.rcParams.update({"font.family": "Malgun Gothic", "axes.unicode_minus": False})
    fig, ax = plt.subplots(figsize=(12, 5.2), dpi=200)
    ax.set_xlim(0, 24)
    ax.set_ylim(0, 10.4)
    ax.axis("off")
    fig.patch.set_facecolor(PAPER)

    ax.text(0.3, 9.9, "마이크로서비스 장애 원인 분석(RCA) 시스템", fontsize=15, fontweight="bold", color=INK, va="top")
    ax.text(0.3, 9.15, "장애가 나면 고장 난 서비스와 장애 종류를 찾아 근거와 함께 사람에게 보여 준다",
            fontsize=10.5, color=MUTED, va="top")

    # 왼쪽: 장애 감지
    box(ax, 0.3, 3.6, 4.2, 3.4, PAPER, LINE)
    ax.text(2.4, 5.75, "장애 감지", fontsize=13, fontweight="bold", color=INK, ha="center")
    ax.text(2.4, 4.95, "지표를 상시 감시해", fontsize=9.5, color=MUTED, ha="center")
    ax.text(2.4, 4.4, "이상이 확실할 때만 경보", fontsize=9.5, color=MUTED, ha="center")
    arrow(ax, 4.6, 5.9, 5.3)

    # 가운데: 원인 분석 (핵심)
    box(ax, 6.0, 2.3, 11.6, 6.0, ACCENT_SOFT, ACCENT, lw=2.0)
    ax.text(6.45, 7.75, "원인 분석 (RCA)", fontsize=14, fontweight="bold", color=ACCENT, va="center")
    rows = [
        ("원인 위치", "원인 서비스와 시작 시각", "LLM 진단"),
        ("장애 종류", "5가지 중 하나로 판별", "과거 사례로 학습한 모델"),
        ("교차 확인", "애매할 때만 확인", "Supervisor + 다른 회사 LLM"),
    ]
    for i, (q, what, who) in enumerate(rows):
        y = 6.55 - i * 1.5
        box(ax, 6.45, y - 0.62, 10.7, 1.24, PAPER, LINE, lw=1.0)
        ax.text(6.85, y, q, fontsize=13, fontweight="bold", color=INK, va="center")
        ax.text(9.0, y, what, fontsize=11, color=INK, va="center")
        ax.text(16.9, y, who, fontsize=9.5, color=MUTED, va="center", ha="right")
    arrow(ax, 17.7, 19.0, 5.3)

    # 오른쪽: 리포트 · 사람 승인
    box(ax, 19.1, 3.6, 4.6, 3.4, PAPER, LINE)
    ax.text(21.4, 5.75, "리포트 · 사람 승인", fontsize=13, fontweight="bold", color=INK, ha="center")
    ax.text(21.4, 4.95, "대시보드에서 근거를 보고", fontsize=9.5, color=MUTED, ha="center")
    ax.text(21.4, 4.4, "승인 또는 반려", fontsize=9.5, color=MUTED, ha="center")

    # 핵심 결과 한 줄
    ax.text(0.3, 1.6, "원인 서비스와 장애 종류를 모두 맞힌 비율", fontsize=10, color=MUTED, va="center")
    ax.text(0.3, 0.9, "LLM 단독 0.49", fontsize=12, color=INK, va="center")
    ax.annotate("", xy=(4.6, 0.9), xytext=(3.25, 0.9),
                arrowprops={"arrowstyle": "-|>", "color": ACCENT, "lw": 1.8, "mutation_scale": 14})
    ax.text(4.8, 0.9, "이 시스템 0.82", fontsize=14, fontweight="bold", color=ACCENT, va="center")
    ax.text(8.6, 0.9, "비싼 LLM 단독 0.54  ·  비용은 비싼 LLM의 1/3 (사례당 $0.033)",
            fontsize=10, color=MUTED, va="center")
    ax.text(0.3, 0.2, "RCAEval RE1 새 평가 90건 × 3회, 장애 시각을 숨긴 조건", fontsize=8.5, color=MUTED, va="center")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT, facecolor=PAPER, bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
