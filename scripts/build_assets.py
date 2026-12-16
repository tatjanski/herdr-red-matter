#!/usr/bin/env python3
"""Build small tinted RGBA sprites from the supplied transparent masks.

This is a build-time tool. The Herdr mod loads the committed PNGs directly and
has no image-processing or network dependency at runtime.
"""

from pathlib import Path
import math
import shutil

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "red-matter-assets" / "masks"
DEST = ROOT / "mods" / "red-matter" / "assets"
SIGNALS = {
    "agent": "agent-composition-ruby.png",
    "sidebar": "sidebar-composition-ruby.png",
    "attention": "attention-brush-ruby.png",
    "focus": "focus-ring-ruby.png",
}
NEUTRALS = {
    "agent-neutral.png": "agent-composition-neutral.png",
    "sidebar-neutral.png": "sidebar-composition-neutral.png",
    "working-neutral.png": "working-brush-neutral.png",
    "idle-neutral.png": "idle-dot-neutral.png",
    "halftone-neutral.png": "collective-halftone-neutral.png",
}
STATIC = {
    "ruby": ("#B80D40", "#7A0D2F"),
    "red": ("#E32636", "#851C26"),
    "green": ("#A5FF00", "#537D19"),
    "blue": ("#2443F2", "#18267F"),
    "lilac": ("#C6A0F6", "#7951A8"),
}
FRAMES = 72


def oklch(L, chroma, hue):
    h = math.radians(hue)
    C = chroma
    while C >= 0:
        a, b = C * math.cos(h), C * math.sin(h)
        l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
        m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
        s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
        rgb = (
            4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
            -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
            -0.0041960863*l - 0.7034186147*m + 1.707614701*s,
        )
        if all(0 <= x <= 1 for x in rgb):
            def encode(x):
                return 12.92*x if x <= 0.0031308 else 1.055*x**(1/2.4)-0.055
            return tuple(round(encode(x)*255) for x in rgb)
        C -= 0.004
    return (185, 185, 185)


def color(hexcode):
    return tuple(int(hexcode[i:i+2], 16) for i in (1, 3, 5))


def tint(src, rgb, dest):
    alpha = Image.open(src).convert("RGBA").getchannel("A")
    result = Image.new("RGBA", alpha.size, (*rgb, 0))
    result.putalpha(alpha)
    dest.parent.mkdir(parents=True, exist_ok=True)
    result.save(dest, optimize=True)


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    for dest, name in NEUTRALS.items():
        shutil.copyfile(SOURCE / name, DEST / dest)
    for name, (primary, secondary) in STATIC.items():
        for key, filename in SIGNALS.items():
            tint(SOURCE / filename, color(secondary if key == "attention" else primary), DEST / name / f"{key}.png")
    for frame in range(FRAMES):
        hue = frame * 360 / FRAMES
        for key, filename in SIGNALS.items():
            rgb = oklch(0.47, 0.13, hue) if key == "attention" else oklch(0.74, 0.16, hue)
            tint(SOURCE / filename, rgb, DEST / "spectrum" / f"{frame:02d}" / f"{key}.png")
    print(f"Built {len(NEUTRALS) + len(STATIC)*len(SIGNALS) + FRAMES*len(SIGNALS)} sprites in {DEST}")


if __name__ == "__main__":
    main()
