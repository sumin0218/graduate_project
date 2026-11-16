"""RE1 · RE3 원본(data/)을 정답이 분리된 과제 폴더(agent_tasks/)로 내보낸다.

원본 폴더 이름(adservice_cpu/1)에는 정답이 들어 있어서 에이전트에게 보여주면 안 된다.
export는 사례 번호를 해시로 섞은 과제 폴더(agent_tasks/re1-ob/cases/re1-ob-0001 ...)와
정답 파일(agent_tasks/re1-ob.answers.jsonl)을 따로 만든다. 데이터는 하드링크라 용량을 더 쓰지 않는다.

실행: .venv/Scripts/python scripts/export_tasks.py --datasets re3-ob re3-ss re3-tt
"""
import argparse
from pathlib import Path

from RCAEval.agent.export import export

ROOT = Path(__file__).resolve().parent.parent
DATASETS = {"re1-ob": "RE1-OB", "re1-ss": "RE1-SS", "re1-tt": "RE1-TT",
            "re3-ob": "RE3-OB", "re3-ss": "RE3-SS", "re3-tt": "RE3-TT"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--datasets", nargs="*", default=list(DATASETS), choices=list(DATASETS))
    args = ap.parse_args()
    for dataset in args.datasets:
        folder = DATASETS[dataset]
        task_dir, answers = export(
            dataset,
            out_dir=str(ROOT / "agent_tasks"),
            data_root=str(ROOT / "data" / folder.split("-")[0] / folder),
            force=True,
        )
        print(f"{dataset}: {task_dir}  (answers: {answers})")


if __name__ == "__main__":
    main()
