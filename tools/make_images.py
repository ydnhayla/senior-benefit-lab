#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""어르신 혜택·경로우대 진단소 이미지 — og.png(1200×630), 아이콘, 파비콘.

외부 API·유료 폰트 없이 시스템 폰트와 직접 그린 도형만 씁니다.
"""
import pathlib

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
IMG.mkdir(parents=True, exist_ok=True)

SANS = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
BOLD = "/workspace/work/bookk-folklore/ref/noto/NanumGothic-Bold.ttf"
SERIF_B = "/workspace/work/bookk-folklore/ref/noto/NanumMyeongjo-ExtraBold.ttf"

RED = (168, 63, 44)
GOLD = (193, 145, 58)
INK = (30, 36, 52)
INK2 = (77, 86, 108)
GREEN = (42, 88, 92)
CREAM = (252, 246, 234)


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype(SANS, size)


def hanji(w, h):
    im = Image.new("RGB", (w, h), (247, 241, 227))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line((0, y, w, y), fill=(int(250 - 14 * t), int(245 - 13 * t), int(233 - 14 * t)))
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-w * 0.25, -h * 0.6, w * 0.55, h * 0.75), fill=(193, 145, 58, 30))
    gd.ellipse((w * 0.62, -h * 0.35, w * 1.25, h * 0.9), fill=(42, 88, 92, 24))
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    return Image.alpha_composite(im.convert("RGBA"), glow)


def dancheong(d, cx, cy, r, color=GOLD, width=3):
    """단청 문양 — 겹친 원과 사잇각 선(직접 그림)."""
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=color, width=width)
    d.ellipse((cx - r * 0.62, cy - r * 0.62, cx + r * 0.62, cy + r * 0.62), outline=color, width=width)
    for i in range(8):
        import math
        a = math.pi * 2 * i / 8
        d.line((cx + math.cos(a) * r * 0.62, cy + math.sin(a) * r * 0.62,
                cx + math.cos(a) * r, cy + math.sin(a) * r), fill=color, width=width)


def seal(d, cx, cy, r, text="복"):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=RED)
    f = font(SERIF_B, int(r * 1.05))
    tw = d.textlength(text, font=f)
    d.text((cx - tw / 2, cy - r * 0.58), text, font=f, fill=CREAM)


def rounded(d, box, r, fill=None, outline=None, width=2):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def make_og():
    w, h = 1200, 630
    im = hanji(w, h)
    d = ImageDraw.Draw(im)
    rounded(d, (40, 40, w - 40, h - 40), 26, outline=(168, 63, 44, 90), width=3)
    dancheong(d, w - 150, 148, 58, (193, 145, 58, 120), 2)
    dancheong(d, w - 92, h - 96, 34, (42, 88, 92, 90), 2)

    seal(d, 112, 128, 40)
    f_eyebrow = font(BOLD, 22)
    d.text((170, 108), "SENIOR BENEFIT LAB · 2026", font=f_eyebrow, fill=RED)

    f_title = font(SERIF_B, 62)
    d.text((100, 186), "부모님이 받을 수 있는 혜택,", font=f_title, fill=INK)
    d.text((100, 262), "한 해 얼마일까", font=f_title, fill=RED)

    f_sub = font(BOLD, 27)
    d.text((102, 372), "지하철·KTX 경로 할인 · 통신비 감면 · 문화누리카드", font=f_sub, fill=INK2)
    d.text((102, 412), "에너지바우처 · 치매치료관리비 · 노인일자리까지 한 번에", font=f_sub, fill=INK2)

    chips = ["지하철 무료", "KTX 30%", "통신비 11,000원", "문화누리 15만원", "노인일자리 29만원"]
    x = 100
    f_chip = font(BOLD, 22)
    for c in chips:
        tw = d.textlength(c, font=f_chip)
        rounded(d, (x, 480, x + tw + 34, 524), 22, fill=(255, 253, 248), outline=(168, 63, 44, 110), width=2)
        d.text((x + 17, 489), c, font=f_chip, fill=(138, 48, 33))
        x += tw + 48
        if x > w - 220:
            break

    f_foot = font(SANS, 21)
    d.text((102, h - 92), "ydnhayla.github.io/senior-benefit-lab  ·  회원가입·광고 없이 무료", font=f_foot, fill=INK2)
    im.convert("RGB").save(IMG / "og.png", optimize=True)
    print("og.png", im.size)


def make_icon(size, name):
    im = Image.new("RGB", (size, size), CREAM)
    d = ImageDraw.Draw(im)
    pad = max(2, size // 14)
    rounded(d, (pad, pad, size - pad, size - pad), size // 6, fill=RED)
    inner = size // 8
    rounded(d, (inner, inner, size - inner, size - inner), size // 8, fill=CREAM)
    d.rounded_rectangle((inner + size // 26, inner + size // 26, size - inner - size // 26, size // 1.4), radius=size // 12,
                        outline=GOLD, width=max(2, size // 60))
    f = font(SERIF_B, int(size * 0.42))
    tw = d.textlength("복", font=f)
    d.text(((size - tw) / 2, size * 0.24), "복", font=f, fill=RED)
    im.save(IMG / name, optimize=True)
    print(name, im.size)


def make_favicon():
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="어르신 혜택·경로우대 진단소">
  <rect width="64" height="64" rx="14" fill="#a8432c"/>
  <rect x="6" y="6" width="52" height="52" rx="10" fill="#fcf6ea"/>
  <rect x="10" y="10" width="44" height="44" rx="8" fill="#a8432c"/>
  <rect x="13" y="13" width="38" height="38" rx="6" fill="none" stroke="#c1913a" stroke-width="2"/>
  <text x="32" y="43" text-anchor="middle" font-family="Noto Serif CJK KR,Apple SD Gothic Neo,Malgun Gothic,serif" font-size="24" font-weight="700" fill="#fcf6ea">福</text>
</svg>
"""
    (IMG / "favicon.svg").write_text(svg, encoding="utf-8")
    print("favicon.svg")


if __name__ == "__main__":

    make_og()
    make_icon(192, "icon-192.png")
    make_icon(512, "icon-512.png")
    make_icon(180, "icon-180.png")
    make_icon(180, "apple-touch-icon.png")
    make_favicon()
