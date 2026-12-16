#!/usr/bin/env python3
"""Build the lunar albedo and bump maps from NASA's public-domain LROC color map.

Source: NASA Solar System Exploration, CGI Moon Kit (LROC color map, 4K).
https://svs.gsfc.nasa.gov/4720
"""

from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image, ImageEnhance

SOURCE_URL = "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_4k.tif"
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "textures"
SIZE = (4096, 2048)


def main():
    request = Request(SOURCE_URL, headers={"User-Agent": "mine-the-asteroids texture build"})
    with urlopen(request, timeout=180) as response:
        image = Image.open(BytesIO(response.read())).convert("RGB")

    if image.size != SIZE:
        image = image.resize(SIZE, Image.Resampling.LANCZOS)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    albedo = ImageEnhance.Contrast(image).enhance(1.08)
    albedo.save(OUTPUT_DIR / "moon_albedo.jpg", quality=82, optimize=True, progressive=True)

    bump = ImageEnhance.Contrast(image.convert("L")).enhance(1.08)
    bump.save(OUTPUT_DIR / "moon_bump.jpg", quality=80, optimize=True, progressive=True)
    print(f"Wrote {OUTPUT_DIR / 'moon_albedo.jpg'} and {OUTPUT_DIR / 'moon_bump.jpg'}")


if __name__ == "__main__":
    main()
