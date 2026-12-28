"""Cuts the font Anek Bangla into small files and writes frontend/app/fonts.css for them.
Only needed when the font or the letters it covers change:

  docker run --rm -v "$PWD":/w -w /w python:3.12-slim sh -c \
    "pip install -q fonttools==4.60.1 brotli==1.1.0 && python scripts/fonts.py && chown -R $(id -u):$(id -g) frontend/public/fonts frontend/app/fonts.css"

Google's own Bangla file weighs 448 KB, and the Taka sign alone makes every page load it. Here an English
page loads one file of 59 KB. Browsers keep these files for a year, so raise VERSION with every change.
"""

import io
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

VERSION = 1
SOURCE = "https://raw.githubusercontent.com/google/fonts/60d08bb25d216d2394094e3ab5e61f92d354bbd8/ofl/anekbangla/"
FOLDER = Path("frontend/public/fonts")
FEATURES = "kern mark mkmk abvm blwm dist ccmp liga locl rvrn tnum akhn blwf blws cjct half haln init nukt pres pstf psts rphf vatu abvs"

WEIGHTS = {"wght": (400, 500, 800)}
ALL_WIDTHS = {"wdth": (78, 100, 112), **WEIGHTS}
ONE_WIDTH = {"wdth": 100, **WEIGHTS}


def fetch(name: str) -> bytes:
    with urllib.request.urlopen(SOURCE + name, timeout=60) as answer:  # noqa: S310
        return answer.read()


raw = fetch("AnekBangla%5Bwdth%2Cwght%5D.ttf")
covered = set(TTFont(io.BytesIO(raw)).getBestCmap())

taka = [0x9F3]
digits = list(range(0x9E6, 0x9F0))
latin = [*range(0x20, 0x7F), 0xA0, 0xA9, 0xB7, 0xD7, *range(0x2010, 0x2015), 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2212, *taka]
bangla = [c for c in (0x964, 0x965, *range(0x980, 0x9FF), 0x200C, 0x200D, 0x25CC) if c not in digits + taka]
accents = [c for c in range(0xA1, 0x2300) if c not in latin + bangla and not 0x900 <= c < 0xA00]

# name, letters, axes, the widths it may be used for
FILES = [
    ("latin", latin, ALL_WIDTHS, "78% 112%"),
    ("bangla-digits", digits, ALL_WIDTHS, "78% 112%"),
    ("bangla", bangla, ONE_WIDTH, "78% 112%"),
    ("latin-ext", accents, ONE_WIDTH, "78% 112%"),
]


def ranges(letters: list[int]) -> str:
    parts, start = [], None
    letters = sorted(covered.intersection(letters))
    for i, c in enumerate(letters):
        start = c if start is None else start
        if i + 1 == len(letters) or letters[i + 1] != c + 1:
            parts.append(f"U+{start:X}" + (f"-{c:X}" if c != start else ""))
            start = None
    return ", ".join(parts)


def cut(letters: list[int], axes: dict) -> TTFont:
    options = subset.Options()
    options.layout_features = FEATURES.split()
    options.name_IDs = [0, 1, 2, 13, 14]
    options.hinting = False
    font = TTFont(io.BytesIO(raw))
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=letters)
    cutter.subset(font)
    buffer = io.BytesIO()
    font.save(buffer)
    buffer.seek(0)
    return instantiateVariableFont(TTFont(buffer), axes, optimize=True)


def stand_in() -> str:
    """Arial, stretched to the same measures, so nothing jumps when the real font arrives."""
    font = instantiateVariableFont(TTFont(io.BytesIO(raw)), {"wght": 400, "wdth": 100})
    sample = "aaabcdeeeefghiijklmnnoopqrrssttuvwxyz      "
    em, names, widths = font["head"].unitsPerEm, font.getBestCmap(), font["hmtx"]
    ours = sum(widths[names[ord(c)]][0] for c in sample) / len(sample) / em
    size = ours / (934.5116279069767 / 2048)
    line = font["hhea"]
    return (
        '@font-face {\n  font-family: "Anek Bangla Fallback";\n  src: local("Arial"), local("Roboto");\n'
        f"  size-adjust: {size:.2%};\n  ascent-override: {line.ascent / em / size:.2%};\n"
        f"  descent-override: {-line.descent / em / size:.2%};\n  line-gap-override: {line.lineGap / em / size:.2%};\n}}\n"
    )


FOLDER.mkdir(parents=True, exist_ok=True)
for old in FOLDER.glob("anek-*.woff2"):
    old.unlink()
(FOLDER / "OFL.txt").write_bytes(fetch("OFL.txt"))
css = ["/* Written by scripts/fonts.py. Do not edit by hand. */\n"]
for name, letters, axes, widths in FILES:
    font = cut(letters, axes)
    font.flavor = "woff2"
    file = FOLDER / f"anek-{name}-v{VERSION}.woff2"
    font.save(file)
    print(f"{file.name}  {file.stat().st_size / 1024:.0f} KB")
    css.append(
        f'@font-face {{\n  font-family: "Anek Bangla";\n  src: url("/fonts/{file.name}") format("woff2");\n  font-weight: 400 800;\n'
        f"  font-stretch: {widths};\n  font-display: swap;\n  unicode-range: {ranges(letters)};\n}}\n"
    )
css.append(stand_in())
Path("frontend/app/fonts.css").write_text("\n".join(css))
