"""Übernimmt Kartenillustrationen in public/cards/.

Aufruf: python3 -I scripts/import_card_art.py <ordner-mit-bildern>

Erwartet Dateien <slug>.png|.jpg|.webp (slug aus src/data/cards.json),
verkleinert sie auf höchstens 600 × 800 px und speichert sie als WebP.
"""
import json
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "cards"
MAX_SIZE = (600, 800)


def main(src_dir: str) -> None:
    slugs = {c["slug"] for c in json.loads((ROOT / "src/data/cards.json").read_text("utf-8"))["cards"]}
    src = pathlib.Path(src_dir)
    done = set()
    for path in sorted(src.iterdir()):
        if path.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
            continue
        slug = path.stem.lower()
        if slug not in slugs:
            print(f"übersprungen (kein bekannter slug): {path.name}")
            continue
        with Image.open(path) as im:
            im = im.convert("RGB")
            im.thumbnail(MAX_SIZE, Image.LANCZOS)
            im.save(OUT / f"{slug}.webp", "WEBP", quality=82, method=6)
        done.add(slug)
    print(f"{len(done)} Bilder übernommen")
    missing = sorted(slugs - done - {p.stem for p in OUT.glob('*.webp')})
    if missing:
        print("noch ohne Bild:", ", ".join(missing))


if __name__ == "__main__":
    main(sys.argv[1])
