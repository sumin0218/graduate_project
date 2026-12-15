"""실행 중인 RCA 대시보드(localhost:8501)의 서비스 화면을 PNG로 저장한다. 보고서 · 발표에 화면 예시로 쓴다.

설치된 Edge를 Playwright로 띄워, 그래프가 다 그려진 뒤에 찍는다 (브라우저 내려받기 없음).
먼저 대시보드를 켠다: .venv/Scripts/streamlit run app/dashboard.py
실행: .venv/Scripts/python scripts/screenshot_dashboard.py [--case re1-tt-0011] [--out presentation/weekly/week13]
"""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
VIEWS = {  # 파일 이름: (주소 뒤쪽, 기다릴 글자, 그래프 수, 화면 높이)
    "dashboard_detail": ("view=detail&case={case}", "분석 과정", 3, 1420),
    "dashboard_list": ("view=list", "장애 목록", 0, 900),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--case", default="re1-tt-0011")
    ap.add_argument("--url", default="http://localhost:8501")
    ap.add_argument("--out", default=str(ROOT / "presentation" / "weekly" / "week13"))
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        for name, (query, text, charts, height) in VIEWS.items():
            page = browser.new_page(viewport={"width": 1440, "height": height}, device_scale_factor=1.5,
                                    color_scheme="dark")
            page.goto(f"{args.url}/?{query.format(case=args.case)}")
            page.get_by_text(text).first.wait_for(timeout=60000)
            if charts:
                page.wait_for_function(f"document.querySelectorAll('.js-plotly-plot').length >= {charts}",
                                       timeout=60000)
            if name == "dashboard_list":
                page.locator("[data-testid=stDataFrame] canvas").first.wait_for(timeout=60000)
            page.wait_for_timeout(3000)
            path = out / f"{name}.png"
            page.screenshot(path=str(path))
            print(f"wrote {path}")
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
