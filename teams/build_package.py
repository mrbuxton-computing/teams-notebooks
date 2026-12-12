"""Builds the Teams app zip: python teams/build_package.py https://your-host"""
import json
import sys
import zipfile
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

import jsonschema
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
OUT = HERE / "build"
ACCENT = "#2B5B84"


def icon(size, foreground, background):
    """A </> style mark, drawn large then scaled down for smooth edges."""
    img = Image.new("RGBA", (320, 320), background)
    draw = ImageDraw.Draw(img)
    for points in ([(115, 95), (50, 160), (115, 225)],
                   [(205, 95), (270, 160), (205, 225)],
                   [(180, 75), (140, 245)]):
        draw.line(points, fill=foreground, width=24, joint="curve")
    return img.resize((size, size), Image.LANCZOS)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    url = urlsplit(sys.argv[1])
    if url.scheme != "https" or not url.hostname or url.query or url.fragment:
        sys.exit("Give an https address, e.g. https://name.github.io/teams-notebooks")
    base = f"https://{url.netloc}{url.path.rstrip('/')}"

    text = (HERE / "manifest.template.json").read_text(encoding="utf-8")
    manifest = json.loads(text.replace("{{BASE}}", base).replace("{{HOST}}", url.netloc))
    with urlopen(manifest["$schema"], timeout=30) as response:
        jsonschema.Draft7Validator(json.load(response)).validate(manifest)

    OUT.mkdir(exist_ok=True)
    icon(192, "white", ACCENT).save(OUT / "color.png")
    icon(32, "white", (255, 255, 255, 0)).save(OUT / "outline.png")
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    package = OUT / "python-notebooks.zip"
    with zipfile.ZipFile(package, "w", zipfile.ZIP_DEFLATED) as z:
        for name in ("manifest.json", "color.png", "outline.png"):
            z.write(OUT / name, name)
    print(f"Manifest is valid. Wrote {package}")


if __name__ == "__main__":
    main()
