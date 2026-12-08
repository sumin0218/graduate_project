"""발표 자료(메시지 수정판)에 넣을 공식 로고를 받아 발표용 PNG로 정리한다.

  경희대학교  https://www.khu.ac.kr/kor/user/contents/view.do?menuNo=200029 (UI > 시그니처 > 좌우 조합 PNG, 국문)
  OpenAI      https://openai.com/brand/ 의 Download logos (cdn.openai.com/brand/openai-logos.zip, 워드마크 검정)
  Claude      https://claude.com/ 머리글의 Claude 워드마크 SVG (글자 #141413 = 사이트 기본 글자색, 별 #D97757)

로고의 비율 · 색은 바꾸지 않고 바깥 투명 여백만 잘라 낸다. 원본 내려받기는 presentation/final/build/logo_src/ (git 제외)에 둔다.
출력: presentation/final/assets/logos/{khu_signature,openai_wordmark,claude_wordmark}.png
실행: .venv/Scripts/python presentation/builders/message_assets.py
"""
import io
import re
import urllib.request
import zipfile
from pathlib import Path

import fitz  # PyMuPDF: SVG 래스터화
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "presentation" / "final" / "build" / "logo_src"
OUT = ROOT / "presentation" / "final" / "assets" / "logos"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"}
KHU_ZIP = "https://www.khu.ac.kr/resources/user/download/University_Seal_03_PNG.zip"
OPENAI_ZIP = "https://cdn.openai.com/brand/openai-logos.zip"
CLAUDE_PAGE = "https://claude.com/"


def fetch(url, name):
    path = SRC / name
    if not path.exists():
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            path.write_bytes(r.read())
    return path.read_bytes()


def trim(im):
    return im.crop(im.getbbox())


def khu():
    with zipfile.ZipFile(io.BytesIO(fetch(KHU_ZIP, "khu_signature_lr.zip"))) as zf:
        # 좌우 조합 네 종(국문 · 국영문 · 영문 · 한문) 중 국문. 파일명이 EUC-KR이라 크기(1749×424)로 고른다.
        for info in zf.infolist():
            im = Image.open(io.BytesIO(zf.read(info))) if info.filename.lower().endswith(".png") else None
            if im is not None and im.size == (1749, 424):
                return trim(im.convert("RGBA"))
    raise RuntimeError("경희대 국문 시그니처를 찾지 못함")


def openai():
    with zipfile.ZipFile(io.BytesIO(fetch(OPENAI_ZIP, "openai-logos.zip"))) as zf:
        data = zf.read("OpenAI-logos/PNGs/OAI_OpenAI_Wordmark_Black.png")
    return trim(Image.open(io.BytesIO(data)).convert("RGBA"))


def claude():
    page = fetch(CLAUDE_PAGE, "claude_home.html").decode("utf-8", "ignore")
    svg = next(s for s in re.findall(r"<svg[^>]*>.*?</svg>", page, flags=re.S) if 'aria-label="Claude"' in s)
    svg = svg.replace('fill="currentColor"', 'fill="#141413"')
    if "xmlns=" not in svg:
        svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"', 1)
    (SRC / "claude_wordmark.svg").write_text(svg, encoding="utf-8")
    doc = fitz.open(stream=svg.encode("utf-8"), filetype="svg")
    pix = doc[0].get_pixmap(matrix=fitz.Matrix(6, 6), alpha=True)
    return trim(Image.frombytes("RGBA", (pix.width, pix.height), pix.samples))


def main():
    SRC.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in (("khu_signature", khu), ("openai_wordmark", openai), ("claude_wordmark", claude)):
        im = fn()
        im.save(OUT / f"{name}.png")
        print(name, im.size, f"aspect {im.size[0] / im.size[1]:.3f}")


if __name__ == "__main__":
    main()
