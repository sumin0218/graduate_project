"""비용 확인용 부분집합을 고른다: 시스템 3개 × 결함 5종 × 2건 = 30 사례.

정답 파일은 결함과 서비스로 층화할 때만 쓰고, 출력에는 사례 번호만 남긴다.
사례 번호가 해시 순서라 번호순으로 골라도 무작위 추출과 같다. 데이터 결함 2건은 뺀다.

--exclude로 이미 고른 부분집합을 빼고 고를 수 있다. 개발용 집합(dev30)은 시험 집합(subset30)을 빼고 고른다.

출력: results/subset30.json (기본), results/<--name>.json

실행: .venv/Scripts/python scripts/select_subset.py [--per-fault 2]
      .venv/Scripts/python scripts/select_subset.py --exclude results/subset30.json --name dev30
"""
import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TASKS = ROOT / "agent_tasks"
DATASETS = ["re1-ob", "re1-ss", "re1-tt"]
DEFECTIVE = {"re1-ob-0025", "re1-ob-0095"}  # 장애 구간이 비었거나 주입 시각이 잘못됨


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--per-fault", type=int, default=2)
    ap.add_argument("--exclude", nargs="*", default=[], help="빼고 고를 부분집합 파일")
    ap.add_argument("--name", default=None, help="출력 이름 (기본: subset<사례 수>)")
    args = ap.parse_args()
    excluded = set(DEFECTIVE)
    for path in args.exclude:
        excluded |= {c for cases in json.loads(Path(path).read_text(encoding="utf-8")).values() for c in cases}
    subset = {}
    for dataset in DATASETS:
        by_fault = defaultdict(list)
        with open(TASKS / f"{dataset}.answers.jsonl", encoding="utf-8") as f:
            for line in f:
                answer = json.loads(line)
                if answer["case_id"] not in excluded:
                    by_fault[answer["fault"]].append(answer)
        # 결함마다 지금까지 덜 뽑힌 서비스부터 골라 서비스도 고르게 맞춘다
        picked = []
        services = Counter()
        for fault in sorted(by_fault):
            for _ in range(args.per_fault):
                answer = min(by_fault[fault], key=lambda a: (services[a["service"]], a["case_id"]))
                by_fault[fault].remove(answer)
                services[answer["service"]] += 1
                picked.append(answer["case_id"])
        subset[dataset] = sorted(picked)
    n = sum(len(cases) for cases in subset.values())
    path = ROOT / "results" / f"{args.name or f'subset{n}'}.json"
    path.write_text(json.dumps(subset, indent=2), encoding="utf-8")
    print(f"wrote {path}: {n} cases")


if __name__ == "__main__":
    main()
