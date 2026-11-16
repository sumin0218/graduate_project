"""과거 장애 사례의 패턴을 요약해 에이전트에게 줄 참고 자료를 만든다.

시험에 쓰는 부분집합과 데이터 결함 사례는 제외하고, 나머지 사례의 정답으로 시스템 × 결함별
원인 서비스의 전형적인 변화(중앙값)를 계산한다. 시험 사례의 정보는 들어가지 않는다.

출력: results/knowledge_re1.json  ({데이터셋: 프롬프트에 넣을 글})

실행: .venv/Scripts/python scripts/build_knowledge.py
"""
import json
from collections import defaultdict
from pathlib import Path

import numpy as np

from RCAEval.utility import read_data

ROOT = Path(__file__).resolve().parent.parent
TASKS = ROOT / "agent_tasks"
DATASETS = ["re1-ob", "re1-ss", "re1-tt"]
DEFECTIVE = {"re1-ob-0025", "re1-ob-0095"}
FAULTS = ["cpu", "mem", "disk", "delay", "loss"]
HALF = 600


def before_after(data, inject, column):
    if column not in data.columns:
        return None
    before = data[data["time"] < inject].tail(HALF)[column].median()
    after = data[data["time"] >= inject].head(HALF)[column].median()
    return float(before), float(after)


def service_change(data, inject, service):
    workload = "load" if f"{service}_load" in data.columns else "workload"
    return {name: before_after(data, inject, f"{service}_{indicator}")
            for name, indicator in (("cpu", "cpu"), ("mem", "mem"), ("latency", "latency"), ("workload", workload))}


def summarize(rows):
    """[(전, 후), ...] -> '전 -> 후 (x배)' 중앙값 글"""
    rows = [r for r in rows if r is not None]
    before = float(np.median([b for b, _ in rows]))
    after = float(np.median([a for _, a in rows]))
    ratio = float(np.median([max(a, 1e-3) / max(b, 1e-3) for b, a in rows]))
    return f"{before:.3g} -> {after:.3g} (x{ratio:.2f})"


def knowledge_for(dataset, excluded):
    table = defaultdict(lambda: defaultdict(list))
    with open(TASKS / f"{dataset}.answers.jsonl", encoding="utf-8") as f:
        answers = [json.loads(line) for line in f]
    for a in answers:
        if a["case_id"] in excluded:
            continue
        case_dir = TASKS / dataset / "cases" / a["case_id"]
        task = json.loads((case_dir / "task.json").read_text())
        data = read_data(str(case_dir / "metrics.csv"))
        for name, change in service_change(data, task["inject_time"], a["service"]).items():
            table[a["fault"]][name].append(change)
    lines = ["Reference from past incidents in this system. Each row gives the typical change at the "
             "root-cause service when that fault type started (median before -> after, with the ratio):"]
    for fault in FAULTS:
        cells = ", ".join(f"{name} {summarize(table[fault][name])}" for name in ("cpu", "mem", "latency", "workload"))
        lines.append(f"- {fault}: {cells}")
    return "\n".join(lines)


def main():
    subset = json.loads((ROOT / "results" / "subset30.json").read_text(encoding="utf-8"))
    knowledge = {d: knowledge_for(d, DEFECTIVE | set(subset[d])) for d in DATASETS}
    path = ROOT / "results" / "knowledge_re1.json"
    path.write_text(json.dumps(knowledge, indent=2, ensure_ascii=False), encoding="utf-8")
    for dataset, text in knowledge.items():
        print(f"== {dataset}\n{text}")
    print(f"wrote {path}")


if __name__ == "__main__":
    main()
