"""Hugging Face에서 RCAEval RE1 · RE3를 받아 rcaeval-agent export가 읽는 구조로 저장한다.

Zenodo가 느리고 끊겨서 Hugging Face 사본을 쓴다.
HF 사본:  re3ob_adservice_f3_1/{metrics,logs,traces}.parquet + inject_time.txt
저장 구조: data/RE3/RE3-OB/adservice_f3/1/{simple_metrics,logs,traces}.csv + inject_time.txt
           (RE1의 메트릭은 data.csv. export가 기대하는 <service>_<fault>/<n>/ 구조)

아래 FILES에 있는 파일만 받는다. root_cause.txt처럼 정답이 든 파일은 받지 않는다.
parquet는 메모리에서 바로 CSV로 바꾸고 디스크에 남기지 않는다.
메트릭을 마지막에 쓰므로 이미 받은 사례는 건너뛰고, 중간에 끊겨도 다시 실행하면 이어서 받는다.

실행 예:
  .venv/Scripts/python scripts/fetch_hf.py --limit 1 --systems re3ob   # 1건만 (용량 확인용)
  .venv/Scripts/python scripts/fetch_hf.py --systems re3ob re3ss re3tt  # RE3 전체 90 사례
"""
import argparse
import io
import time
from pathlib import Path

import pandas as pd
import requests

REPO = "phamquiluan/RCAEval"
TREE = f"https://huggingface.co/api/datasets/{REPO}/tree/main"
FILE = f"https://huggingface.co/datasets/{REPO}/resolve/main"
SYSTEMS = {"re1ob": "RE1-OB", "re1ss": "RE1-SS", "re1tt": "RE1-TT",
           "re3ob": "RE3-OB", "re3ss": "RE3-SS", "re3tt": "RE3-TT"}
PRIMARY = {"re1": "data.csv", "re3": "simple_metrics.csv"}
FILES = {"logs.parquet": "logs.csv", "traces.parquet": "traces.csv"}
DATA = Path(__file__).resolve().parent.parent / "data"


def get(url, retries=8, timeout=120):
    # 네트워크가 몇 분 끊겨도 버티도록 최대 약 4분까지 기다리며 재시도
    for attempt in range(1, retries + 1):
        try:
            r = requests.get(url, timeout=timeout)
            r.raise_for_status()
            return r
        except requests.RequestException as e:
            if attempt == retries:
                raise
            wait = min(60, 2 ** attempt)
            print(f"  retry {attempt}/{retries} in {wait}s: {e}")
            time.sleep(wait)


def parse(name):
    """re1ob_adservice_cpu_1 -> (re1ob, adservice, cpu, 1)"""
    parts = name.split("_")
    return parts[0], "_".join(parts[1:-2]), parts[-2], parts[-1]


def save_csv(url, path):
    pd.read_parquet(io.BytesIO(get(url).content)).to_csv(path, index=False)


def fetch_case(name, case_dir, primary):
    case_dir.mkdir(parents=True, exist_ok=True)
    files = {f["path"].split("/")[-1] for f in get(f"{TREE}/{name}").json()}
    inject = get(f"{FILE}/{name}/inject_time.txt").text.strip()
    (case_dir / "inject_time.txt").write_text(inject + "\n")
    for source, target in FILES.items():
        if source in files:
            save_csv(f"{FILE}/{name}/{source}", case_dir / target)
    save_csv(f"{FILE}/{name}/metrics.parquet", case_dir / primary)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=None, help="시스템별 최대 사례 수")
    ap.add_argument("--systems", nargs="*", default=list(SYSTEMS), choices=list(SYSTEMS))
    args = ap.parse_args()

    names = [e["path"] for e in get(TREE).json() if e["type"] == "directory"]
    done = skipped = 0
    for prefix in args.systems:
        cases = sorted(n for n in names if n.startswith(prefix + "_"))
        if args.limit:
            cases = cases[: args.limit]
        print(f"{SYSTEMS[prefix]}: {len(cases)} cases")
        primary = PRIMARY[prefix[:3]]
        for name in cases:
            _, service, fault, n = parse(name)
            if "_" in service:
                print(f"  warning: {name}: service name has '_', export cannot parse it")
            folder = SYSTEMS[prefix]
            case_dir = DATA / folder.split("-")[0] / folder / f"{service}_{fault}" / n
            if (case_dir / primary).exists():
                skipped += 1
                continue
            fetch_case(name, case_dir, primary)
            done += 1
            if done % 10 == 0:
                print(f"  {done} downloaded", flush=True)
    print(f"done: {done} downloaded, {skipped} skipped")


if __name__ == "__main__":
    main()
