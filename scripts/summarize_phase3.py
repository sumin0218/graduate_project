"""Phase 3 결과 정리: 구성별 정확도 · 비용(반복 평균 ± 표준편차), 짝지은 차이의 신뢰구간, 비용 대비 정확도 그래프.

실행 폴더 이름은 results/pipeline/<prefix>_<run>_r<반복>이다.
  full   supervisor 정책 (Haiku 진단, Supervisor 판단)   → "전체 구조"
  fixed  fixed 정책 (Haiku 진단, 항상 한 번 검증)         → "진단 + Classifier + 항상 검증"
  opus   direct 정책 (Opus 진단, 검증 없음)               → "Opus + Classifier"
같은 실행의 첫 진단 기록에서 대조군을 추가 비용 없이 함께 얻는다.
  진단 단독(LLM이 낸 종류) · 진단 + Classifier ← full · fixed 실행의 첫 Haiku 진단
  Opus 단독 ← opus 실행의 첫 진단

짝지은 비교: 사례마다 반복 평균 "둘 다 맞힘"을 구하고, 두 구성의 사례별 차이를 사례 단위로 부트스트랩한다.

출력: results/phase3/<prefix>/summary.json, table.md, cost_accuracy.png
실행: .venv/Scripts/python scripts/summarize_phase3.py --prefix p3
"""
import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

import numpy as np

from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
RE1 = ["re1-ob", "re1-ss", "re1-tt"]

# (표시 이름, 실행 종류, 어디서 읽나)
CONFIGS = [
    ("Haiku 진단 단독", ("full", "fixed"), "first_llm"),
    ("Haiku 진단 + Classifier", ("full", "fixed"), "first"),
    ("+ 항상 검증 (규칙 고정)", ("fixed",), "final"),
    ("전체 구조 (Supervisor)", ("full",), "final"),
    ("Opus 진단 단독", ("opus",), "first_llm"),
    ("Opus 진단 + Classifier", ("opus",), "final"),
]
PAIRS = [
    ("Haiku 진단 + Classifier", "Haiku 진단 단독"),
    ("전체 구조 (Supervisor)", "Haiku 진단 + Classifier"),
    ("전체 구조 (Supervisor)", "+ 항상 검증 (규칙 고정)"),
    ("전체 구조 (Supervisor)", "Opus 진단 + Classifier"),
]


def load_answers():
    answers = {}
    for dataset in RE1:
        with open(ROOT / "agent_tasks" / f"{dataset}.answers.jsonl", encoding="utf-8") as f:
            for line in f:
                a = json.loads(line)
                answers[a["case_id"]] = a
    return answers


def runs(prefix):
    """{실행 종류: [반복별 {case_id: 예측}]}"""
    found = defaultdict(list)
    for folder in sorted((ROOT / "results" / "pipeline").glob(f"{prefix}_*_r*")):
        m = re.fullmatch(rf"{re.escape(prefix)}_(\w+?)_r(\d+)", folder.name)
        if not m:
            continue
        preds = {}
        for dataset in RE1:
            path = folder / f"{dataset}.preds.jsonl"
            if path.exists():
                with open(path) as f:
                    preds.update({p["case_id"]: p for p in map(json.loads, f)})
        found[m.group(1)].append((folder.name, preds))
    # 중간에 멈춘 실행(예: 크레딧 소진)은 빼서 모든 구성을 같은 사례로 비교한다
    full = max(len(p) for reps in found.values() for _, p in reps)
    kept = defaultdict(list)
    for kind, reps in found.items():
        for name, preds in reps:
            if len(preds) < full:
                print(f"skipped incomplete run {name}: {len(preds)}/{full} cases")
            else:
                kept[kind].append(preds)
    return kept


def view(p, source):
    """(top1 서비스, 종류, 비용)을 출처에 맞게 꺼낸다."""
    if source == "final":
        return to_service(p["ranks"][0]) if p["ranks"] else None, p["fault_type"], p["usage"]["cost_usd"]
    first = p["first_diagnosis"]
    service = to_service(first["ranks"][0]) if first["ranks"] else None
    kind = first["fault_type_llm"] if source == "first_llm" else first["fault_type"]
    return service, kind, first["cost_usd"]


def score(preds, source, answers):
    """사례별 (서비스 맞음, 종류 맞음, 비용)."""
    out = {}
    for case_id, p in preds.items():
        service, kind, cost = view(p, source)
        a = answers[case_id]
        out[case_id] = (service == a["service"], kind == a["fault"], cost)
    return out


def bootstrap(diff, n=10000, seed=0):
    rng = np.random.default_rng(seed)
    means = rng.choice(diff, size=(n, len(diff)), replace=True).mean(axis=1)
    return float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prefix", default="p3")
    args = ap.parse_args()
    answers = load_answers()
    found = runs(args.prefix)
    if not found:
        raise SystemExit(f"no runs named results/pipeline/{args.prefix}_<run>_r<k>")
    common = set.intersection(*(set(p) for reps in found.values() for p in reps))

    table, per_case = {}, {}
    for name, kinds, source in CONFIGS:
        reps = [score({c: p[c] for c in common}, source, answers) for kind in kinds for p in found.get(kind, [])]
        if not reps:
            continue
        stats = {key: [np.mean([r[c][i] if i < 2 else r[c][2] for c in common]) for r in reps]
                 for i, key in enumerate(("service", "type", "cost"))}
        stats["both"] = [np.mean([r[c][0] and r[c][1] for c in common]) for r in reps]
        table[name] = {k: {"mean": round(float(np.mean(v)), 4), "sd": round(float(np.std(v)), 4)}
                       for k, v in stats.items()}
        table[name]["repeats"] = len(reps)
        per_case[name] = {c: np.mean([r[c][0] and r[c][1] for r in reps]) for c in common}

    order = sorted(common)
    paired = {}
    for a, b in PAIRS:
        if a in per_case and b in per_case:
            diff = np.array([per_case[a][c] - per_case[b][c] for c in order])
            low, high = bootstrap(diff)
            paired[f"{a} - {b}"] = {"diff": round(float(diff.mean()), 4), "ci95": [round(low, 4), round(high, 4)]}

    review = None
    if "full" in found:
        flags = [(p[c]["needs_human_review"], not all(score({c: p[c]}, "final", answers)[c][:2]))
                 for p in found["full"] for c in common]
        review = {"flag_on_wrong": round(sum(f and w for f, w in flags) / max(1, sum(w for _, w in flags)), 3),
                  "flag_on_right": round(sum(f and not w for f, w in flags) / max(1, sum(not w for _, w in flags)), 3)}

    out = ROOT / "results" / "phase3" / args.prefix
    out.mkdir(parents=True, exist_ok=True)
    report = {"n_cases": len(common), "runs": {k: len(v) for k, v in found.items()}, "table": table,
              "paired_both_diff": paired, "human_review_full": review}
    (out / "summary.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    lines = [f"사례 {len(common)}건, 반복 {dict(report['runs'])}", "",
             "| 구성 | 원인 서비스 | 결함 종류 | 둘 다 | 사례당 비용 |", "|---|---|---|---|---|"]
    for name, s in table.items():
        cell = lambda k: f"{s[k]['mean']:.3f} ± {s[k]['sd']:.3f}"  # noqa: E731
        lines.append(f"| {name} | {cell('service')} | {cell('type')} | {cell('both')} | ${s['cost']['mean']:.4f} |")
    lines += ["", "| 비교 (둘 다 맞힘 차이) | 차이 | 95% 신뢰구간 |", "|---|---|---|"]
    lines += [f"| {k} | {v['diff']:+.3f} | [{v['ci95'][0]:+.3f}, {v['ci95'][1]:+.3f}] |" for k, v in paired.items()]
    (out / "table.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    plot(table, out / "cost_accuracy.png")
    print(f"wrote {out}")


# 점이 가까운 구성은 이름이 겹치지 않게 위아래로 나눈다 (x, y 오프셋, 정렬)
LABELS = {"전체 구조 (Supervisor)": (0, 9, "center"), "+ 항상 검증 (규칙 고정)": (0, -14, "center"),
          "Opus 진단 + Classifier": (4, 9, "right"), "Opus 진단 단독": (4, -14, "right")}


def plot(table, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    plt.rcParams.update({"font.family": "Malgun Gothic", "font.size": 8, "axes.unicode_minus": False})
    fig, ax = plt.subplots(figsize=(4.6, 3.2), dpi=200)
    for name, s in table.items():
        main = name.startswith("전체")
        ax.errorbar(s["cost"]["mean"], s["both"]["mean"], yerr=s["both"]["sd"], fmt="o",
                    color="#C2552B" if main else "#2E6FD6" if "Haiku" in name or "검증" in name else "#5B6672",
                    markersize=7 if main else 5, capsize=2)
        dx, dy, ha = LABELS.get(name, (5, -9, "left"))
        ax.annotate(name, (s["cost"]["mean"], s["both"]["mean"]), textcoords="offset points", xytext=(dx, dy),
                    ha=ha, fontsize=6.5, fontweight="bold" if main else "normal")
    ax.set_xscale("log")
    from matplotlib.ticker import FixedLocator, NullFormatter
    ax.xaxis.set_major_locator(FixedLocator([0.005, 0.01, 0.02, 0.05, 0.1, 0.2]))
    ax.xaxis.set_major_formatter(lambda v, _: f"${v:g}")
    ax.xaxis.set_minor_formatter(NullFormatter())
    ax.set_xlabel("사례당 비용 (USD, 로그 축)")
    ax.set_ylabel("원인 서비스와 결함 종류를 모두 맞힌 비율")
    ax.set_ylim(0, 1.05)
    ax.grid(True, color="#E3E8EE", linewidth=0.5)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    fig.tight_layout()
    fig.savefig(path)
    plt.close(fig)


if __name__ == "__main__":
    main()
