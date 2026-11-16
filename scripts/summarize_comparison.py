"""비교 그래프용 수치를 한곳에 모은다 (API 호출 없음).

① 원인 서비스 AC@1: 비교 알고리즘과 LLM 단일 에이전트를 같은 사례 집합(RE1 부분집합 30건, RE3 90건),
   같은 조건(주입 시각 공개)에서 공식 채점기로 채점한다.
② 결함 종류별 정확도: LLM 단독(시각 비공개) vs 진단 결과에 판별 모델을 연결한 경우.

출력: results/comparison/summary.json

실행: .venv/Scripts/python scripts/summarize_comparison.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from run_single import TASKS, fault_type_scores, read_preds, score  # noqa: E402

RE1 = ["re1-ob", "re1-ss", "re1-tt"]
RE3 = ["re3-ob", "re3-ss", "re3-tt"]
# 그래프 순서: 비교 알고리즘 → LLM
METHODS = {
    "NSigma": {"re1": "results/nsigma", "re3": "results/nsigma"},
    "ε-Diagnosis": {"re1": "results/e_diagnosis", "re3": "results/e_diagnosis"},
    # CIRCA는 TT 사례당 약 7분(전체 수 시간), RCD는 설치된 causal-learn과 호환되지 않아 제외
    "BARO": {"re1": "results/baro", "re3": "results/baro"},
    "단순 규칙": {"re1": "results/ratio", "re3": "results/ratio"},
    "Haiku 5.5": {"re1": "results/single/claude-haiku-5-5_high_subset30", "re3": "results/single/haiku_re3"},
    "Opus 5.5": {"re1": "results/single/claude-opus-5-5_high_subset30"},
}


def case_sets():
    subset = json.loads((ROOT / "results" / "subset30.json").read_text(encoding="utf-8"))
    re3 = {d: set(json.loads((TASKS / d / "manifest.json").read_text())["case_ids"]) for d in RE3}
    return {"re1": {d: set(subset[d]) for d in RE1}, "re3": re3}


def service_ac1(folder, cases):
    """모든 사례에 예측이 있을 때만 점수를 낸다 (예측이 빠지면 오답으로 세어 점수가 낮아지므로)."""
    paths = {d: ROOT / folder / f"{d}.preds.jsonl" for d in cases}
    have = {p["case_id"] for d in cases for p in read_preds(paths[d]) if p.get("ranks")}
    missing = sum(len(ids - have) for ids in cases.values())
    if missing:
        return None, missing
    return round(score(cases, paths)["service"]["AC@1"], 3), 0


def fault_types():
    out = {}
    for name, run in (("Opus 단독", "opus_type_re1"), ("Haiku 단독", "haiku_type_re1")):
        preds = [p for d in RE1 for p in read_preds(ROOT / "results" / "single" / run / f"{d}.preds.jsonl")]
        ft = fault_type_scores(preds)
        out[name] = {**ft["by_fault"], "전체": ft["type_acc"]}
    forest = json.loads((ROOT / "results" / "classifier" / "compare.json").read_text())["models"]["random_forest"]["test"]
    for name, key in (("Opus + 판별 모델", "opus"), ("Haiku + 판별 모델", "haiku")):
        t = forest[key]
        out[name] = {f: t[f] for f in ("cpu", "mem", "delay", "disk", "loss")} | {"전체": t["acc"]}
    return out


def main():
    sets = case_sets()
    service = {}
    for method, folders in METHODS.items():
        service[method] = {}
        for group, folder in folders.items():
            value, missing = service_ac1(folder, sets[group])
            service[method][group] = value
            note = f" (예측 없는 사례 {missing}건, 제외)" if missing else ""
            print(f"{method:12} {group}: {value}{note}")
    summary = {"service_ac1": service, "fault_type": fault_types(),
               "cases": {"re1": "subset30 (30건)", "re3": "전체 90건"}}
    out = ROOT / "results" / "comparison"
    out.mkdir(parents=True, exist_ok=True)
    (out / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    for name, values in summary["fault_type"].items():
        print(f"{name:14} {values}")
    print(f"wrote {out / 'summary.json'}")


if __name__ == "__main__":
    main()
