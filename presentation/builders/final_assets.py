"""최종 발표 자료용 앱 화면 조각을 원본 캡처(보고서 그림 2 · 3의 원본)에서 잘라 낸다.

원본: presentation/weekly/week13/app_monitor.png, app_analysis.png (2220 x 1410)
출력: presentation/final/assets/
실행: .venv/Scripts/python presentation/builders/final_assets.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "presentation" / "weekly" / "week13"
OUT = ROOT / "presentation" / "final" / "assets"

CROPS = {
    # 문제 정의: 여러 서비스의 이상이 차례로 나타난 모습 (분석 화면의 "서비스별 이상 발생 순서")
    "anomaly_order.png": ("app_analysis.png", (592, 465, 1480, 985)),
    # 데스크톱 앱: 감시 그래프와 경보 상자
    "monitor_alert.png": ("app_monitor.png", (592, 380, 2128, 1192)),
    # 데스크톱 앱: 경보 상자만 (시작 추정 · 의심 서비스 · 원인 분석 시작 버튼)
    "alert.png": ("app_monitor.png", (592, 962, 2128, 1194)),
    # 데스크톱 앱: 최종 판정과 승인 · 반려 · 재분석 버튼
    "verdict.png": ("app_analysis.png", (592, 60, 2130, 418)),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (src, box) in CROPS.items():
        image = Image.open(SRC / src).convert("RGB").crop(box)
        image.save(OUT / name)
        print(name, image.size)


if __name__ == "__main__":
    main()
