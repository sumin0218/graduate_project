"""RE1 원본(data/RE1)을 훑어 시스템별 구조와 데이터 품질을 요약한다 (LLM 없음).

원본 폴더를 읽으므로 정답이 보인다. 사람이 데이터를 이해하는 용도로만 쓰고,
이 출력을 에이전트 프롬프트에 넣으면 안 된다.

출력: results/explore/re1_summary.json

실행: .venv/Scripts/python scripts/explore_re1.py [--systems RE1-OB ...]
"""
import argparse
import json
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "RE1"
OUT = ROOT / "results" / "explore"
SYSTEMS = ["RE1-OB", "RE1-SS", "RE1-TT"]


def split_column(column):
    """adservice_cpu -> (adservice, cpu), frontend_latency-90 -> (frontend, latency-90)"""
    service, _, indicator = column.partition("_")
    return service, indicator


def scan_case(case_dir):
    data = pd.read_csv(case_dir / "data.csv")
    inject = int((case_dir / "inject_time.txt").read_text().strip())
    metrics = [c for c in data.columns if c not in ("time", "time.1")]
    values = data[metrics].apply(pd.to_numeric, errors="coerce").replace([np.inf, -np.inf], np.nan)
    before = int((data["time"] < inject).sum())
    after = int((data["time"] >= inject).sum())
    step = data["time"].diff().median() if len(data) > 1 else None
    return {
        "columns": metrics,
        "rows": len(data),
        "before": before,
        "after": after,
        "step_s": None if step is None else float(step),
        "nan_ratio": float(values.isna().mean().mean()),
        "constant_columns": int((values.nunique(dropna=True) <= 1).sum()),
    }


def percentiles(values):
    return {"min": min(values), "median": float(np.median(values)), "max": max(values)}


def scan_system(system):
    cases = sorted(p.parent for p in (DATA / system).glob("*/*/data.csv"))
    faults = Counter()
    root_services = Counter()
    columns = None
    variants = set()
    stats = []
    for case_dir in cases:
        service, _, fault = case_dir.parent.name.rpartition("_")
        faults[fault] += 1
        root_services[service] += 1
        row = scan_case(case_dir)
        row["case"] = f"{case_dir.parent.name}/{case_dir.name}"
        variants.add(tuple(row["columns"]))
        columns = columns or row["columns"]
        stats.append(row)

    parts = [split_column(c) for c in columns]
    empty_windows = [r["case"] for r in stats if r["before"] == 0 or r["after"] == 0]
    return {
        "cases": len(cases),
        "fault_types": dict(faults),
        "root_services": dict(root_services),
        "columns_per_case": len(columns),
        "column_layouts": len(variants),
        "services_in_metrics": sorted({s for s, _ in parts}),
        "indicators": dict(Counter(i for _, i in parts)),
        "rows": percentiles([r["rows"] for r in stats]),
        "step_seconds": dict(Counter(r["step_s"] for r in stats)),
        "rows_before_inject": percentiles([r["before"] for r in stats]),
        "rows_after_inject": percentiles([r["after"] for r in stats]),
        "nan_ratio": percentiles([r["nan_ratio"] for r in stats]),
        "constant_columns": percentiles([r["constant_columns"] for r in stats]),
        "empty_windows": empty_windows,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--systems", nargs="*", default=SYSTEMS, choices=SYSTEMS)
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    summary = {system: scan_system(system) for system in args.systems}
    path = OUT / "re1_summary.json"
    path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    for system, s in summary.items():
        print(f"{system}: {s['cases']} cases, {s['columns_per_case']} columns, "
              f"{len(s['services_in_metrics'])} services, rows {s['rows']}, "
              f"empty windows {len(s['empty_windows'])}")
    print(f"wrote {path}")


if __name__ == "__main__":
    main()
