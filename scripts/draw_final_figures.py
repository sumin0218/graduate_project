"""최종보고서용 그림 (밝은 배경 PNG, 2단 논문의 한 단 폭에 맞춤). 강조 한 색(파랑) + 나머지 회색.

  final_architecture.png  전체 구조: 감지 → 진단 → 결함 종류 판별 → 규칙 관문 → Supervisor(↔ Verifier) → 보고 · 승인
  final_blind_steps.png   실전 조건(장애 시각 숨김) 373건: 단계별 원인 서비스 · 장애 유형 · 둘 다 정답률 (95% 구간)
  final_by_type.png       장애 유형별 정답률: LLM 단독 vs 최종 시스템 (373건)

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


def box(ax, x, y, w, h, title, body, tag=None, strong=False):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.12",
                                linewidth=1.6 if strong else 1.0, edgecolor=OURS if strong else "#AEB6C1",
                                facecolor=OURS_BG if strong else "white"))
    # 한 단 폭(약 8.4cm)으로 줄여 인쇄해도 7pt 이상이 되게 잡은 크기
    ax.text(x + 0.18, y + h - 0.18, title, ha="left", va="top", fontsize=12, fontweight="bold",
            color=OURS if strong else INK)
    ax.text(x + 0.18, y + 0.15, body, ha="left", va="bottom", fontsize=10, color=INK, linespacing=1.3)
    if tag:
        ax.text(x + w - 0.15, y + h - 0.2, tag, ha="right", va="top", fontsize=9.5, color=MUTED)


def arrow(ax, x1, y1, x2, y2, label=None, dashed=False):
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=11, linewidth=1.1,
                                 color="#5A6572", linestyle=(0, (3, 2)) if dashed else "-"))
    if label:
        ax.text(x1 + 0.12, (y1 + y2) / 2, label, ha="left", va="center", fontsize=9.5, color=MUTED)


def fig_architecture():
    fig, ax = plt.subplots(figsize=(4.6, 6.4), dpi=300)
    ax.set_xlim(0, 7.2)
    ax.set_ylim(0, 10.2)
    ax.axis("off")
    W, H, X = 6.4, 1.12, 0.1          # 오른쪽 0.6 폭은 "확실한 사례" 우회 화살표 자리
    mid = X + W / 2
    rows = [
        (8.95, "① 장애 감지 (Detector)", "통계 점수 → 학습한 선별 모델이 경보 결정", "LLM 없음", False),
        (7.45, "② 진단 (Diagnosis)", "지표를 조회해 원인 서비스 · 시각 추정", "Haiku → Opus", False),
        (5.95, "③ 결함 종류 판별 (Classifier)", "과거 장애로 학습한 랜덤 포레스트가 5종 판별", None, True),
        (4.45, "④ 규칙 관문", "확률 ≥ 0.9이고 의문이 없으면 바로 종료", "LLM 없음", False),
    ]
    for y, t, b, tag, strong in rows:
        box(ax, X, y, W, H, t, b, tag, strong)
    arrow(ax, mid, 8.95, mid, 8.57, "경보 · 관측 구간")
    arrow(ax, mid, 7.45, mid, 7.07)
    arrow(ax, mid, 5.95, mid, 5.57)
    # Supervisor ↔ Verifier
    box(ax, X, 2.15, 3.6, 1.9, "⑤ 판단 (Supervisor)", "Sonnet이 종료 · 검증 ·\n재진단 · Opus 승급 ·\n사람 확인 표시 결정")
    box(ax, 4.12, 2.15, 2.38, 1.9, "검증 (Verifier)", "다른 회사\n모델(GPT)이\n지지 · 기각")
    arrow(ax, 1.9, 4.45, 1.9, 4.05, "애매한 사례만")
    ax.add_patch(FancyArrowPatch((3.72, 3.1), (4.1, 3.1), arrowstyle="<|-|>", mutation_scale=10, linewidth=1.1,
                                 color="#5A6572"))
    # 보고 · 승인
    box(ax, X, 0.6, W, 1.12, "⑥ 보고 · 사람 승인", "근거를 보고 운영자가 승인 · 반려", "데스크톱 앱")
    arrow(ax, 1.9, 2.15, 1.9, 1.72)
    # 관문을 통과한 확실한 사례는 오른쪽 길로 바로 보고
    ax.plot([6.5, 6.85, 6.85], [5.0, 5.0, 1.75], color="#5A6572", linewidth=1.1)
    ax.add_patch(FancyArrowPatch((6.85, 1.95), (6.85, 1.72), arrowstyle="-|>", mutation_scale=11, linewidth=1.1,
                                 color="#5A6572"))
    ax.text(6.95, 3.3, "확실한 사례", ha="left", va="center", fontsize=9.5, color=MUTED, rotation=-90)
    ax.text(0.1, 0.25, "재진단 최대 2회 · 사례당 비용 상한은 코드가 강제", fontsize=9.5, color=MUTED)
    fig.savefig(OUT / "final_architecture.png", bbox_inches="tight", pad_inches=0.05, facecolor="white")
    plt.close(fig)


def fig_blind_steps():
    blind = json.loads((ROOT / "results" / "benchmark" / "blind.json").read_text(encoding="utf-8"))["methods"]
    names = list(blind)                     # LLM 단독, 첫 진단 + 분류 모델, 최종 시스템
    labels = ["LLM 단독", "+ 분류 모델", "최종 시스템"]
    panels = [("AC@1", "원인 서비스"), ("type", "장애 유형"), ("both", "둘 다 정답")]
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


def main():
    setup()
    OUT.mkdir(parents=True, exist_ok=True)
    fig_architecture()
    fig_blind_steps()
    print("by type (LLM alone, system, n):", fig_by_type())
    print("wrote", OUT)


if __name__ == "__main__":
    main()
