#!/usr/bin/env python3
"""Make backdrops and read colour from pictures, with Pillow alone.

  plate.py glass --out backdrop.jpg [--from photo.jpg] [--colors "#223,#c84,#3a8"] [--size 2400x1500] [--seed 7]
      A soft field for glass to sit on: from a real picture when you have one, which is what the
      user's widget does with the wallpaper, or from colours. Grain stops it banding.

  plate.py grain --out grain.png [--size 512] [--light]
      A tiling alpha grain, for use at opacity .08 or under, only when the subject earns it.

  plate.py palette photo.jpg [--count 6]
      Dominant colours as hex and OKLCH-ready, plus mean luminance and the text colour to use on it.
"""
import argparse
import random
import sys

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps, ImageStat


def size_of(text):
    w, h = text.lower().split("x")
    return int(w), int(h)


def hex_rgb(c):
    c = c.strip().lstrip("#")
    if len(c) == 3:
        c = "".join(x * 2 for x in c)
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def add_grain(im, amount=4.0):
    noise = Image.effect_noise(im.size, 24).convert("L")
    noise = Image.merge("RGB", (noise, noise, noise))
    return ImageChops.overlay(im, Image.blend(Image.new("RGB", im.size, (128, 128, 128)), noise, amount / 24))


def glass(a):
    w, h = size_of(a.size)
    rng = random.Random(a.seed)
    small = (w // 4, h // 4)
    if a.source:
        im = ImageOps.fit(Image.open(a.source).convert("RGB"), small, Image.LANCZOS)
        im = im.filter(ImageFilter.GaussianBlur(a.blur / 4))
        im = ImageEnhance.Color(im).enhance(1.3)
    else:
        colors = [hex_rgb(c) for c in a.colors.split(",")]
        im = Image.new("RGB", small, colors[0])
        draw = ImageDraw.Draw(im)
        for _ in range(a.shapes):
            cx, cy = rng.uniform(-.1, 1.1) * small[0], rng.uniform(-.1, 1.1) * small[1]
            rx, ry = rng.uniform(.18, .5) * small[0], rng.uniform(.18, .55) * small[1]
            draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=rng.choice(colors))
        im = im.filter(ImageFilter.GaussianBlur(small[0] * .09))
    im = im.resize((w, h), Image.BICUBIC)
    add_grain(im).save(a.out, quality=92)
    print(f"{a.out}  {w}x{h}  luminance {ImageStat.Stat(im.convert('L')).mean[0] / 255:.2f}")


def grain(a):
    n = int(a.size.split("x")[0])
    noise = Image.effect_noise((n, n), 90).convert("L")
    speck = noise.point(lambda v: min(255, max(0, (v - 128) * 3)))
    base = Image.new("L", (n, n), 255 if a.light else 0)
    Image.merge("LA", (base, speck)).save(a.out)
    print(f"{a.out}  {n}x{n}")


def palette(a):
    im = Image.open(a.source).convert("RGB")
    im.thumbnail((400, 400))
    quant = im.quantize(colors=a.count, method=Image.MEDIANCUT, dither=Image.NONE)
    pal = quant.getpalette()[:a.count * 3]
    counts = sorted(quant.getcolors(), reverse=True)
    total = sum(c for c, _ in counts)
    for c, i in counts:
        rgb = tuple(pal[i * 3:i * 3 + 3])
        print(f"#{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}  {100 * c / total:4.0f}%")
    mean = ImageStat.Stat(im.convert("L")).mean[0] / 255
    print(f"mean luminance {mean:.2f}: use {'dark' if mean > .66 else 'light'} text on glass over this")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("glass")
    g.add_argument("--out", required=True)
    g.add_argument("--from", dest="source")
    g.add_argument("--colors", default="#14161c,#2d4a63,#b98a5e,#39514a")
    g.add_argument("--size", default="2400x1500")
    g.add_argument("--blur", type=float, default=60)
    g.add_argument("--shapes", type=int, default=9)
    g.add_argument("--seed", type=int, default=1)
    r = sub.add_parser("grain")
    r.add_argument("--out", required=True)
    r.add_argument("--size", default="512")
    r.add_argument("--light", action="store_true")
    p = sub.add_parser("palette")
    p.add_argument("source")
    p.add_argument("--count", type=int, default=6)
    a = ap.parse_args()
    {"glass": glass, "grain": grain, "palette": palette}[a.cmd](a)


main()
