"""RCA 데스크톱 앱(app/desktop.py)을 Windows exe로 묶는다 (PyInstaller, 폴더형).

1) 묶음 데이터 준비 (build/rca_data): 시연 장애 90건 지표, 판별 모델 학습 특징표, 집합 정의, 저장된 분석 결과.
   정답 파일 · .env(API 키)는 넣지 않는다.
2) PyInstaller: 실행 중 쓰지 않는 무거운 패키지(PyTorch 등)는 뺀다.
결과: dist/RCA/RCA.exe (폴더째 압축해 전달)

실행: .venv/Scripts/python scripts/build_desktop.py
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
DATA = BUILD / "rca_data"
RUN = "p3_full_r1"
EXCLUDE = ["torch", "torchvision", "torchaudio", "causallearn", "tigramite", "pingouin", "sknetwork",
           "statsmodels", "matplotlib", "streamlit", "playwright", "IPython", "pytest", "tensorflow", "jax",
           "notebook", "jupyter_client"]


def prepare_data():
    if DATA.exists():
        shutil.rmtree(DATA)
    eval90 = json.loads((ROOT / "results" / "eval90.json").read_text())
    for dataset, cases in eval90.items():
        for case in cases:
            src = ROOT / "agent_tasks" / dataset / "cases" / case
            dst = DATA / "agent_tasks" / dataset / "cases" / case
            dst.mkdir(parents=True)
            for name in ("metrics.csv", "task.json"):
                shutil.copy2(src / name, dst / name)
        shutil.copy2(ROOT / "agent_tasks" / dataset / "manifest.json", DATA / "agent_tasks" / dataset / "manifest.json")
    (DATA / "results" / "classifier").mkdir(parents=True)
    shutil.copy2(ROOT / "results" / "classifier" / "features_re1.csv", DATA / "results" / "classifier")
    (DATA / "results" / "detector").mkdir(parents=True)  # 실시간 감시의 경보 선별 모델 학습 데이터
    shutil.copy2(ROOT / "results" / "detector" / "filter_train.csv", DATA / "results" / "detector")
    for name in ("eval90.json", "subset30.json"):
        shutil.copy2(ROOT / "results" / name, DATA / "results" / name)
    (DATA / "results" / "pipeline" / RUN).mkdir(parents=True)
    for path in (ROOT / "results" / "pipeline" / RUN).glob("*.preds.jsonl"):
        shutil.copy2(path, DATA / "results" / "pipeline" / RUN / path.name)
    leaked = [p for p in DATA.rglob("*") if p.name == ".env" or p.name.endswith(".answers.jsonl")]
    assert not leaked, f"secret or answer files in bundle: {leaked}"
    size = sum(p.stat().st_size for p in DATA.rglob("*") if p.is_file())
    print(f"bundle data: {size / 1e6:.0f} MB")


def build():
    import nicegui
    sep = os.pathsep
    args = [sys.executable, "-m", "PyInstaller", str(ROOT / "app" / "desktop.py"), "--name", "RCA", "--windowed",
            "--noconfirm", "--clean", "--distpath", str(ROOT / "dist"), "--workpath", str(BUILD / "pyinstaller"),
            "--specpath", str(BUILD), "--paths", str(ROOT / "src"), "--paths", str(ROOT / "app"),
            "--add-data", f"{DATA}{sep}rca_data",
            "--add-data", f"{Path(nicegui.__file__).parent}{sep}nicegui",
            "--hidden-import", "keyring.backends.Windows", "--copy-metadata", "keyring",
            "--collect-submodules", "webview"]
    for module in EXCLUDE:
        args += ["--exclude-module", module]
    subprocess.run(args, check=True, cwd=ROOT)
    exe = ROOT / "dist" / "RCA" / "RCA.exe"
    size = sum(p.stat().st_size for p in exe.parent.rglob("*") if p.is_file())
    print(f"built {exe} (folder {size / 1e6:.0f} MB)")


if __name__ == "__main__":
    prepare_data()
    build()
