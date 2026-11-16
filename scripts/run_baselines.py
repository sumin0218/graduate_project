"""RCAEval에 들어 있는 비교 알고리즘(통계 · 인과 기반)을 과제 폴더에서 돌린다 (LLM 없음, 비용 0).

에이전트와 똑같이 정답이 분리된 과제 폴더(agent_tasks/)만 읽는다.
데이터 처리는 RCAEval main.py와 같다: 주입 시각 앞뒤 최대 600행(10분). RE1 사례는 대부분 이보다 짧다.
RCAEval은 알고리즘이 실패하면 컬럼 순서를 그대로 순위로 돌려준다. 그런 사례는 fallback으로 표시한다.
이미 예측한 사례는 건너뛰므로 느린 알고리즘도 끊겼다가 이어서 돌릴 수 있다.

출력 (results/<알고리즘>/):
  <dataset>.preds.jsonl     사례별 예측 순위
  <dataset>.summary.json    전체 사례를 돌린 경우만: AC@1 · AC@3 · AC@5 · Avg@5
  <dataset>.per_case.jsonl  전체 사례를 돌린 경우만: 사례별 정답 순위

실행 예:
  .venv/Scripts/python scripts/run_baselines.py --methods baro                         # RE1 전체
  .venv/Scripts/python scripts/run_baselines.py --methods nsigma circa --subset results/subset30.json
"""
import argparse
import contextlib
import io
import json
import subprocess
import sys
import time
from pathlib import Path

import pandas as pd

from RCAEval.e2e import baro, circa, e_diagnosis, nsigma, rcd
from RCAEval.utility import read_data

ROOT = Path(__file__).resolve().parent.parent
TASKS = ROOT / "agent_tasks"
RE1 = ["re1-ob", "re1-ss", "re1-tt"]
DATASETS = RE1 + ["re3-ob", "re3-ss", "re3-tt"]
METHODS = {"baro": baro, "nsigma": nsigma, "e_diagnosis": e_diagnosis, "circa": circa, "rcd": rcd}
HALF = 20 * 60 // 2  # main.py 기본 --length 20 (분) 의 절반 = 600행


def predict(method, case_dir, dataset):
    task = json.loads((case_dir / "task.json").read_text())
    inject = task["inject_time"]
    data = read_data(str(case_dir / task["files"]["metrics"]))
    normal = data[data["time"] < inject].tail(HALF)
    anomal = data[data["time"] >= inject].head(HALF)
    data = pd.concat([normal, anomal], ignore_index=True)
    log = io.StringIO()
    start = time.perf_counter()
    with contextlib.redirect_stderr(log):
        ranks = METHODS[method](data, inject, dataset=dataset)["ranks"]
    return list(ranks), time.perf_counter() - start, "failed (" in log.getvalue()


def evaluate(out, dataset, preds_path):
    subprocess.run([sys.executable, "-m", "RCAEval.agent", "evaluate",
                    "--tasks", str(TASKS / dataset),
                    "--predictions", str(preds_path),
                    "--json-out", str(out / f"{dataset}.summary.json"),
                    "--per-case-out", str(out / f"{dataset}.per_case.jsonl")], check=True)


def done_cases(path):
    if not path.exists():
        return set()
    with open(path) as f:
        return {json.loads(line)["case_id"] for line in f if line.strip()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--methods", nargs="*", default=["baro"], choices=list(METHODS))
    ap.add_argument("--datasets", nargs="*", default=None, choices=DATASETS,
                    help="기본: 부분집합에 든 데이터셋, 부분집합이 없으면 RE1")
    ap.add_argument("--subset", default=None, help="select_subset.py가 만든 파일 (RE1 부분집합)")
    ap.add_argument("--limit", type=int, default=None, help="데이터셋별 앞에서 N건만 (시간 측정용)")
    args = ap.parse_args()
    subset = json.loads(Path(args.subset).read_text(encoding="utf-8")) if args.subset else {}
    datasets = args.datasets or (list(subset) if subset else RE1)

    for method in args.methods:
        out = ROOT / "results" / method
        out.mkdir(parents=True, exist_ok=True)
        for dataset in datasets:
            all_cases = json.loads((TASKS / dataset / "manifest.json").read_text())["case_ids"]
            cases = subset.get(dataset, all_cases)[: args.limit]
            preds_path = out / f"{dataset}.preds.jsonl"
            done = done_cases(preds_path)
            failed, fallback, seconds = [], [], []
            with open(preds_path, "a") as f:
                for case_id in cases:
                    if case_id in done:
                        continue
                    line = {"case_id": case_id, "model": method}
                    try:
                        ranks, secs, used_fallback = predict(method, TASKS / dataset / "cases" / case_id, dataset)
                        line.update(ranks=ranks, usage={"wall_time_s": round(secs, 3)}, fallback=used_fallback)
                        seconds.append(secs)
                        if used_fallback:
                            fallback.append(case_id)
                    except Exception as e:
                        # 데이터 결함 사례(장애 구간이 비었거나 주입 시각이 잘못됨): 빈 예측 = 오답 처리
                        failed.append(case_id)
                        line.update(ranks=[], error=f"{type(e).__name__}: {e}")
                    f.write(json.dumps(line) + "\n")
                    f.flush()
            mean = sum(seconds) / len(seconds) if seconds else 0
            print(f"== {method} {dataset}: {len(cases)} cases, failed {len(failed)}, fallback {len(fallback)}, "
                  f"{mean:.1f}s per case ==", flush=True)
            if done_cases(preds_path) >= set(all_cases):
                evaluate(out, dataset, preds_path)


if __name__ == "__main__":
    main()
