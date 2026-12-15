"""교수님 보고 · 최종보고서용 결과 그림 (밝은 배경 PNG). 대시보드(서비스 화면)와 따로 둔다.

  fig_result.png   구성별 정답률과 장애 1건당 비용 (두 패널, 축 하나씩)
  fig_by_type.png  장애 종류별 정답률: AI 혼자 vs 이 시스템

정답 = 원인 서비스와 장애 종류를 모두 맞힘. eval90(처음 보는 장애 90건) 실행 기록에서 계산한다.
  AI 혼자: Haiku 첫 진단이 직접 말한 종류 (full · fixed 실행 6회)
  이 시스템: Supervisor 구조 최종 답 (full 실행 3회. 관문 구조는 기록 재현에서 같은 정답률)
  비싼 AI 혼자 · 비싼 AI + 학습 모델: Opus 실행 1회
출력: presentation/weekly/week13/
실행: .venv/Scripts/python scripts/draw_week13_figures.py
"""
import json
import sys
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from summarize_phase3 import load_answers, runs  # noqa: E402

from RCAEval.benchmark.scoring import to_service  # noqa: E402

OUT = ROOT / "presentation" / "weekly" / "week13"
INK, MUTED, LINE = "#18202B", "#5A6572", "#D5DBE2"
OURS, OTHER = "#2F6FD0", "#C5CCD6"
FAULTS = {"cpu": "CPU 과부하", "mem": "메모리 과다", "disk": "디스크 과부하", "delay": "네트워크 지연", "loss": "패킷 손실"}


def right(src, answer, llm=False):
    service = to_service(src["ranks"][0]) if src["ranks"] else None
    kind = src["fault_type_llm"] if llm else src["fault_type"]
    return service == answer["service"] and kind == answer["fault"]


def setup():
    plt.rcParams.update({"font.family": "Malgun Gothic", "axes.unicode_minus": False, "font.size": 10,
                         "axes.edgecolor": LINE, "xtick.color": MUTED, "ytick.color": INK,
                         "axes.labelcolor": MUTED})


def clean(ax):
    for side in ("top", "right", "left"):
        ax.spines[side].set_visible(False)
    ax.tick_params(axis="y", length=0)
    ax.tick_params(axis="x", colors=MUTED)


def fig_result(rates):
    rows = [("AI 혼자\n(Haiku)", rates["haiku"], 0.006), ("비싼 AI 혼자\n(Opus)", rates["opus"], 0.098),
            ("이 시스템", rates["ours"], 0.033), ("비싼 AI\n+ 학습 모델", rates["opus_cls"], 0.099)]
    names = [r[0] for r in rows]
    colors = [OURS if n == "이 시스템" else OTHER for n in names]
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(10, 3.9), dpi=200, gridspec_kw={"wspace": 0.12})
    y = np.arange(len(rows))
    for ax, vals, fmt, lim, title in ((a1, [r[1] for r in rows], "{:.0%}", 1.12, "정답률"),
                                      (a2, [r[2] for r in rows], "${:.3f}", 0.125, "장애 1건당 비용")):
        ax.barh(y, vals, color=colors, height=0.58)
        for yi, v, n in zip(y, vals, names):
            ax.text(v + lim * 0.015, yi, fmt.format(v), va="center", fontsize=11,
                    color=INK if n == "이 시스템" else MUTED, fontweight="bold" if n == "이 시스템" else "normal")
        ax.set_xlim(0, lim)
        ax.invert_yaxis()
        ax.set_title(title, loc="left", fontsize=12, color=INK, fontweight="bold", pad=10)
        clean(ax)
    a1.set_yticks(y, names, fontsize=10.5)
    a2.set_yticks([])
    a1.xaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
    a2.xaxis.set_major_formatter(lambda v, _: f"${v:g}")
    fig.suptitle("처음 보는 장애 90건: 이 시스템은 비싼 AI 수준의 정답률을 1/3 비용으로 낸다",
                 x=0.02, ha="left", fontsize=13, fontweight="bold", color=INK, y=1.02)
    fig.text(0.02, -0.04, "정답 = 고장 난 서비스와 장애 종류를 모두 맞힘. RCAEval RE1, 장애 시각을 숨긴 조건. "
             "AI 혼자 · 이 시스템은 3회 이상 반복 평균, 비싼 AI는 1회.", fontsize=8.5, color=MUTED)
    fig.savefig(OUT / "fig_result.png", bbox_inches="tight", pad_inches=0.2, facecolor="white")
    plt.close(fig)


def fig_by_type(alone, ours):
    keys = list(FAULTS)
    y = np.arange(len(keys))
    h, gap = 0.34, 0.02
    fig, ax = plt.subplots(figsize=(8.2, 4.2), dpi=200)
    ax.barh(y - h / 2 - gap, [alone[k] for k in keys], height=h, color=OTHER, label="AI 혼자 (Haiku)")
    ax.barh(y + h / 2 + gap, [ours[k] for k in keys], height=h, color=OURS, label="이 시스템")
    for yi, k in zip(y, keys):
        ax.text(alone[k] + 0.015, yi - h / 2 - gap, f"{alone[k]:.0%}", va="center", fontsize=10, color=MUTED)
        ax.text(ours[k] + 0.015, yi + h / 2 + gap, f"{ours[k]:.0%}", va="center", fontsize=10, color=INK, fontweight="bold")
    ax.set_yticks(y, [FAULTS[k] for k in keys], fontsize=11)
    ax.set_xlim(0, 1.1)
    ax.xaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
    ax.invert_yaxis()
    clean(ax)
    ax.legend(loc="lower right", frameon=False, fontsize=10)
    ax.set_title("장애 종류별 정답률: AI 혼자는 디스크 과부하와 패킷 손실을 한 번도 맞히지 못했다",
                 loc="left", fontsize=12.5, fontweight="bold", color=INK, pad=12)
    fig.text(0.01, -0.02, "종류마다 18건 × 반복 실행. 정답 = 고장 난 서비스와 장애 종류를 모두 맞힘.",
             fontsize=8.5, color=MUTED)
    fig.savefig(OUT / "fig_by_type.png", bbox_inches="tight", pad_inches=0.2, facecolor="white")
    plt.close(fig)


def main():
    setup()
    OUT.mkdir(parents=True, exist_ok=True)
    answers, found = load_answers(), runs("p3")
    haiku_runs = found["full"] + found["fixed"]
    rates = {
        "haiku": np.mean([np.mean([right(p[c]["first_diagnosis"], answers[c], llm=True) for c in p]) for p in haiku_runs]),
        "ours": np.mean([np.mean([right(p[c], answers[c]) for c in p]) for p in found["full"]]),
        "opus": np.mean([np.mean([right(p[c]["first_diagnosis"], answers[c], llm=True) for c in p]) for p in found["opus"]]),
        "opus_cls": np.mean([np.mean([right(p[c], answers[c]) for c in p]) for p in found["opus"]]),
    }
    alone, ours = {}, {}
    for k in FAULTS:
        alone[k] = np.mean([right(p[c]["first_diagnosis"], answers[c], llm=True)
                            for p in haiku_runs for c in p if answers[c]["fault"] == k])
        ours[k] = np.mean([right(p[c], answers[c]) for p in found["full"] for c in p if answers[c]["fault"] == k])
    print({k: round(float(v), 3) for k, v in rates.items()})
    print("alone", {k: round(float(v), 2) for k, v in alone.items()}, "ours", {k: round(float(v), 2) for k, v in ours.items()})
    fig_result(rates)
    fig_by_type(alone, ours)
    print(f"wrote {OUT / 'fig_result.png'}, {OUT / 'fig_by_type.png'}")


if __name__ == "__main__":
    main()
