"""Rebuilds fonts/*.js from Google Fonts sources.

    pip install fonttools && python tools/build-fonts.py <folder with the variable .ttf files>

Each font becomes two static weights, limited to Latin, Cyrillic and common
symbols, and stored as base64 in a script. A script loads from file:// too,
where browsers block fetch().
"""
import base64
import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = Path(__file__).resolve().parents[1] / "fonts"
UNICODES = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x218, 0x219, 0x21A, 0x21B, 0x2BC, 0x301, *range(0x400, 0x460), 0x490, 0x491, 0x1E9E,
            0x2010, 0x2011, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2032, 0x2033, 0x2039, 0x203A, 0x20AC, 0x20B4, 0x2116, 0x2122, 0x2190, 0x2192, 0x2212, 0xD7]

for source in sorted(Path(sys.argv[1]).glob("*.ttf")):
    weights = {}
    for weight in (400, 700):
        font = TTFont(source)
        limits = {"wght": weight}
        if any(a.axisTag == "opsz" for a in font["fvar"].axes):
            limits["opsz"] = 14
        font = instancer.instantiateVariableFont(font, limits, inplace=True)
        options = subset.Options(layout_features=["kern", "mark", "mkmk", "ccmp", "locl"], hinting=False, notdef_outline=True, name_IDs=["*"])
        tool = subset.Subsetter(options)
        tool.populate(unicodes=UNICODES)
        tool.subset(font)
        buffer = io.BytesIO()
        font.save(buffer)
        weights[weight] = base64.b64encode(buffer.getvalue()).decode()
    body = ",".join(f'{w}:"{d}"' for w, d in weights.items())
    (OUT / f"{source.stem}.js").write_text(f'BrandKit.fonts.data("{source.stem}",{{{body}}});\n')
    print(source.stem, (OUT / f"{source.stem}.js").stat().st_size // 1024, "KB")
