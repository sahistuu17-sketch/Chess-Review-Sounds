#!/usr/bin/env python3
"""Draws the extension icons ("!!" on four squares of a chessboard) at 16, 48 and 128 px.

Usage:  python3 tools/make_icons.py        (needs Pillow)
Output: icons/icon16.png, icons/icon48.png, icons/icon128.png
"""
import os

from PIL import Image, ImageDraw

LIGHT = (238, 238, 210, 255)
DARK = (111, 145, 82, 255)
SIGN = (38, 194, 163, 255)
WHITE = (255, 255, 255, 255)
SHADOW = (28, 33, 29, 255)
S = 960  # drawing size, scaled down afterwards for smooth edges


def signs(d, grow, dy, fill):
    """Two exclamation marks; `grow` widens them for the outline."""
    for cx in (315, 645):
        d.polygon([(cx - 118 - grow, 130 - grow + dy), (cx + 118 + grow, 130 - grow + dy),
                   (cx + 66 + grow, 570 + grow + dy), (cx - 66 - grow, 570 + grow + dy)], fill=fill)
        d.rectangle((cx - 92 - grow, 640 - grow + dy, cx + 92 + grow, 815 + grow + dy), fill=fill)


def draw_master():
    img = Image.new("RGBA", (S, S), LIGHT)
    d = ImageDraw.Draw(img)
    d.rectangle((S // 2, 0, S, S // 2 - 1), fill=DARK)
    d.rectangle((0, S // 2, S // 2 - 1, S), fill=DARK)
    signs(d, 52, 34, SHADOW)
    signs(d, 48, 0, WHITE)
    signs(d, 0, 0, SIGN)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=90, fill=255)
    img.putalpha(mask)
    return img


def main():
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(out, exist_ok=True)
    master = draw_master()
    for size, art in ((16, 16), (48, 48), (128, 96)):  # the store wants 16 px of air around the big one
        icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        icon.paste(master.resize((art, art), Image.LANCZOS), ((size - art) // 2, (size - art) // 2))
        icon.save(os.path.join(out, f"icon{size}.png"))
        print("wrote", f"icon{size}.png")


if __name__ == "__main__":
    main()
