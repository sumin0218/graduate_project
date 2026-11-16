"""RCAEval RE1 데이터셋(메트릭만, 375 사례)을 data/ 아래로 내려받는다.

실행: .venv/Scripts/python scripts/download_re1.py
RE2·RE3는 용량이 커서 받지 않는다.
"""
from pathlib import Path

from RCAEval.utility import download_re1_dataset

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


def main():
    DATA.mkdir(exist_ok=True)
    # data/RE1/ 아래에 re1-ob · re1-ss · re1-tt 를 받는다 (이미 있으면 건너뜀)
    download_re1_dataset(local_path=str(DATA))
    print("downloaded under:", DATA / "RE1")


if __name__ == "__main__":
    main()
