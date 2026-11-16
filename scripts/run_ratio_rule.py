"""LLM 없이 변화 배율만 보는 단순 규칙. 벤치마크가 얼마나 쉬운지 가늠하는 대조군이다.

cpu · mem · latency · diskio · socket 컬럼마다 주입 전후 중앙값의 로그 비율 절댓값을 점수로 삼아 큰 순서로 나열한다.
규칙은 튜닝하지 않았다. 과제 폴더만 읽고, 창은 run_baselines.py와 같다.

출력 (results/ratio/): <dataset>.preds.jsonl, <dataset>.summary.json, <dataset>.per_case.jsonl

실행: .venv/Scripts/python scripts/run_ratio_rule.py [--datasets re1-ob ...]
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

from RCAEval.utility import read_data

ROOT = Path(__file__).resolve().parent.parent
TASKS = ROOT / "agent_tasks"
OUT = ROOT / "results" / "ratio"
RE1 = ["re1-ob", "re1-ss", "re1-tt"]
DATASETS = RE1 + ["re3-ob", "re3-ss", "re3-tt"]
HALF = 600
# 0에 가까운 값이 배율을 부풀리지 않게 막는다. diskio · socket은 RE1에는 없는 컬럼이다
FLOORS = {"_cpu": 1.0, "_mem": 1.0, "_latency": 1e-3, "_diskio": 1.0, "_socket": 1.0}


def rank_columns(data, inject):
    before = data[data["time"] < inject].tail(HALF)
    after = data[data["time"] >= inject].head(HALF)
    if before.empty or after.empty:
        return []
    scores = {}
    for column in data.columns:
        floor = next((v for k, v in FLOORS.items() if column.endswith(k)), None)
        if floor is None:
            continue
        b, a = before[column].median(), after[column].median()
        if np.isfinite(b) and np.isfinite(a):
            scores[column] = abs(np.log(max(a, floor) / max(b, floor)))
    return sorted(scores, key=scores.get, reverse=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--datasets", nargs="*", default=RE1, choices=DATASETS)
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for dataset in args.datasets:
        manifest = json.loads((TASKS / dataset / "manifest.json").read_text())
        preds_path = OUT / f"{dataset}.preds.jsonl"
        with open(preds_path, "w") as f:
            for case_id in manifest["case_ids"]:
                case_dir = TASKS / dataset / "cases" / case_id
                task = json.loads((case_dir / "task.json").read_text())
                ranks = rank_columns(read_data(str(case_dir / task["files"]["metrics"])), task["inject_time"])
                f.write(json.dumps({"case_id": case_id, "ranks": ranks, "model": "ratio-rule"}) + "\n")
        subprocess.run([sys.executable, "-m", "RCAEval.agent", "evaluate",
                        "--tasks", str(TASKS / dataset),
                        "--predictions", str(preds_path),
                        "--json-out", str(OUT / f"{dataset}.summary.json"),
                        "--per-case-out", str(OUT / f"{dataset}.per_case.jsonl")], check=True)


if __name__ == "__main__":
    main()
