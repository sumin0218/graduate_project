"""디자인 수정판 발표 자료의 이미지 자산: 그라데이션 배경과 선형 아이콘 (직접 제작).

  grad_cover.png       표지 · 마무리 전체 배경: 딥 네이비 #10213D → 코발트 블루 #2459DF (대각선)
  grad_soft.png        7장 핵심 성능 영역의 옅은 그라데이션 (모서리 둥근 판)
  icons/<이름>_<색>.png  24격자 선형 아이콘 (선 굵기 2, 둥근 끝): wave(감지) branch(분류) search(검증)
                       check(승인) cross(반려) chart(결과) alert(배경) flow(설계) monitor(구현) flag(결론)
출력: presentation/final/assets/
실행: .venv/Scripts/python presentation/builders/designfix_assets.py
"""
from pathlib import Path

import matplotlib
import numpy as np
from PIL import Image, ImageDraw

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import Circle, FancyBboxPatch, Polygon  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "presentation" / "final" / "assets"
COLORS = {"blue": "#2459DF", "white": "#FFFFFF", "navy": "#10213D", "teal": "#00796B", "amber": "#9A5800"}


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=float)


def linear_gradient(w, h, c0, c1, angle_deg):
    """c0에서 c1로 angle 방향(0 = 왼쪽→오른쪽, 45 = 왼쪽 위→오른쪽 아래)으로 이어지는 그라데이션."""
    a = np.deg2rad(angle_deg)
    yy, xx = np.mgrid[0:h, 0:w]
    t = xx / max(w - 1, 1) * np.cos(a) + yy / max(h - 1, 1) * np.sin(a)
    t = (t - t.min()) / (t.max() - t.min())
    t = t * t * (3 - 2 * t)   # 양 끝을 부드럽게
    rgb = hex_rgb(c0)[None, None, :] * (1 - t[..., None]) + hex_rgb(c1)[None, None, :] * t[..., None]
    return Image.fromarray(rgb.round().astype(np.uint8), "RGB")


def rounded(img, radius):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, img.size[0] - 1, img.size[1] - 1), radius=radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


# ---------- 아이콘 (Lucide식 24격자, y는 아래로) ----------
def _line(ax, pts, color, closed=False):
    xs, ys = zip(*(pts + [pts[0]] if closed else pts))
    ax.plot(xs, ys, color=color, lw=6, solid_capstyle="round", solid_joinstyle="round")


def _circle(ax, cx, cy, r, color, fill=False):
    ax.add_patch(Circle((cx, cy), r, fill=fill, edgecolor=color, facecolor=color if fill else "none", lw=6))


ICONS = {
    "wave": lambda ax, c: _line(ax, [(2, 12), (6, 12), (9, 5), (13, 19), (16, 9), (18, 12), (22, 12)], c),
    "branch": lambda ax, c: (_circle(ax, 6, 5, 2.4, c), _circle(ax, 6, 19, 2.4, c), _circle(ax, 18, 7, 2.4, c),
                             _line(ax, [(6, 7.4), (6, 16.6)], c), _line(ax, [(18, 9.4), (18, 11), (8.2, 16.4)], c)),
    "search": lambda ax, c: (_circle(ax, 10.5, 10.5, 6.5, c), _line(ax, [(15.3, 15.3), (21, 21)], c)),
    "check": lambda ax, c: (_circle(ax, 12, 12, 9.5, c), _line(ax, [(7.5, 12.5), (10.6, 15.6), (16.5, 8.7)], c)),
    "cross": lambda ax, c: (_circle(ax, 12, 12, 9.5, c), _line(ax, [(8.6, 8.6), (15.4, 15.4)], c), _line(ax, [(15.4, 8.6), (8.6, 15.4)], c)),
    "chart": lambda ax, c: (_line(ax, [(3, 21), (21, 21)], c), _line(ax, [(6, 17.5), (6, 12)], c),
                            _line(ax, [(12, 17.5), (12, 5)], c), _line(ax, [(18, 17.5), (18, 9)], c)),
    "alert": lambda ax, c: (_line(ax, [(12, 3), (22, 20), (2, 20)], c, closed=True), _line(ax, [(12, 9), (12, 13.5)], c),
                            _circle(ax, 12, 16.8, 0.6, c, fill=True)),
    "flow": lambda ax, c: (ax.add_patch(FancyBboxPatch((3, 3), 7, 7, boxstyle="round,pad=0,rounding_size=1.5", fill=False, ec=c, lw=6)),
                           ax.add_patch(FancyBboxPatch((14, 14), 7, 7, boxstyle="round,pad=0,rounding_size=1.5", fill=False, ec=c, lw=6)),
                           _line(ax, [(6.5, 10), (6.5, 17.5), (14, 17.5)], c)),
    "monitor": lambda ax, c: (ax.add_patch(FancyBboxPatch((2, 4), 20, 13, boxstyle="round,pad=0,rounding_size=2", fill=False, ec=c, lw=6)),
                              _line(ax, [(8, 21), (16, 21)], c), _line(ax, [(12, 17), (12, 21)], c)),
    "flag": lambda ax, c: (_line(ax, [(5, 22), (5, 3)], c), _line(ax, [(5, 4), (18, 4), (15, 8.5), (18, 13), (5, 13)], c)),
}


def draw_icon(name, color, size=256):
    fig = plt.figure(figsize=(1, 1), dpi=size)
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 24)
    ax.set_ylim(24, 0)
    ax.set_aspect("equal")
    ax.axis("off")
    ICONS[name](ax, color)
    path = OUT / "icons" / f"{name}_{[k for k, v in COLORS.items() if v == color][0]}.png"
    fig.savefig(path, transparent=True)
    plt.close(fig)
    return path


def main():
    (OUT / "icons").mkdir(parents=True, exist_ok=True)
    linear_gradient(1920, 1080, "#10213D", "#2459DF", 32).save(OUT / "grad_cover.png")
    soft = linear_gradient(2426, 650, "#E4EEFF", "#F9FBFF", 0)
    rounded(soft, 28).save(OUT / "grad_soft.png")
    for name in ICONS:
        for color in ("blue", "white", "navy"):
            draw_icon(name, COLORS[color])
    print("wrote", OUT, "icons:", len(list((OUT / "icons").glob("*.png"))))


if __name__ == "__main__":
    main()
