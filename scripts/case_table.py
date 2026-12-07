"""보고서 수치를 사례 단위로 추적할 수 있게 RE1 373건의 결과를 한 표로 모은다 (API 비용 0).

열: 사례 · 시스템 · 정답(서비스 · 결함 유형) · 평가 집합(test30 / dev30 / eval90) · 5겹 묶음
    표준 조건(실험 1): 서비스 · 유형 정오
    비공개 조건(실험 2): LLM 단독 / + 판별 모델 / 최종 구성의 동시 정오, 처리 경로, API 비용, 처리 시간
    감지(실험 3, 학습 선별 모델): 탐지 여부, 경보 지연
출력: results/benchmark/cases.csv, 결함 유형 혼동 요약 results/benchmark/confusion.json
실행: .venv/Scripts/python scripts/case_table.py
"""
import csv
import json
import sys
from collections import Counter
from pathlib import Path

from RCAEval.benchmark.scoring import to_service

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from run_pipeline import answers_for, right  # noqa: E402
from run_single import read_preds  # noqa: E402

RE1 = ["re1-ob", "re1-ss", "re1-tt"]
OUT = ROOT / "results" / "benchmark"


def preds(folder):
    return {p["case_id"]: p for d in RE1 for p in read_preds(ROOT / folder / f"{d}.preds.jsonl")}


def sets():
    out = {}
    for name, path in (("test30", "subset30.json"), ("dev30", "dev30.json"), ("eval90", "eval90.json")):
        for cases in json.loads((ROOT / "results" / path).read_text(encoding="utf-8")).values():
            out.update({c: name for c in cases})
    return out


def path_of(p):
    if p["usage"]["by_role"].get("supervisor", 0) == 0:
        return "gate"
    return "verified" if p["actions"]["verify"] > 0 else "supervisor"


def main():
    folds = json.loads((OUT / "folds.json").read_text(encoding="utf-8"))
    standard, blind = preds("results/benchmark/standard"), preds("results/pipeline/bench_gated_all")
    detect = {r["case_id"]: r for r in map(json.loads, (OUT / "detector_cases.jsonl").read_text(encoding="utf-8").splitlines())
              if r["method"] == "학습 선별 모델 (채택)"}
    answers = answers_for(list(folds))
    member = sets()
    rows = []
    confusion = {"standard": Counter(), "blind_final": Counter()}
    for c in sorted(folds):
        a, s, b, d = answers[c], standard[c], blind[c], detect[c]
        first = b["first_diagnosis"]
        alone = {"ranks": first["ranks"], "fault_type": first.get("fault_type_llm")}
        s_service, s_type = right(s, a)
        if not s_type:
            confusion["standard"][f"{a['fault']}->{s['fault_type']}"] += 1
        if b["fault_type"] != a["fault"]:
            confusion["blind_final"][f"{a['fault']}->{b['fault_type']}"] += 1
        rows.append({
            "case_id": c, "system": c.rsplit("-", 1)[0], "answer_service": a["service"], "answer_fault": a["fault"],
            "eval_set": member.get(c, ""), "fold": folds[c],
            "standard_service_ok": int(s_service), "standard_type_ok": int(s_type),
            "standard_cost_usd": round(s["usage"]["cost_usd"], 5),
            "blind_llm_alone_joint_ok": int(all(right(alone, a))),
            "blind_with_classifier_joint_ok": int(all(right(first, a))),
            "blind_final_joint_ok": int(all(right(b, a))),
            "blind_final_service": to_service(b["ranks"][0]) if b["ranks"] else "",
            "blind_final_fault": b["fault_type"],
            "blind_path": path_of(b), "blind_needs_review": int(b["needs_human_review"]),
            "blind_cost_usd": round(b["usage"]["cost_usd"], 5), "blind_wall_time_s": b["usage"]["wall_time_s"],
            "detected": int(d["detected"]), "alert_delay_s": d["delay_s"] if d["detected"] else "",
        })
    with open(OUT / "cases.csv", "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

    def delay_loss(counter):
        return counter["delay->loss"] + counter["loss->delay"]

    summary = {name: {"errors": sum(c.values()), "delay_loss": delay_loss(c), "pairs": dict(c.most_common())}
               for name, c in confusion.items()}
    (OUT / "confusion.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    for name, s in summary.items():
        print(f"{name}: fault-type errors {s['errors']}, delay<->loss {s['delay_loss']}, {s['pairs']}")
    print(f"wrote {OUT / 'cases.csv'} ({len(rows)} rows)")


if __name__ == "__main__":
    main()
