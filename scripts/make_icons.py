"""Erzeugt die Symbole in public/icons/ mit FLUX.2 [klein] 9B (lokales ComfyUI) und stellt sie frei.

Aufruf:
  python scripts/make_icons.py gen <rohordner> [name ...]   # fehlende (oder genannte) Bilder neu erzeugen
  python scripts/make_icons.py cut <rohordner> [sheet.png]  # freistellen, WebP + README schreiben

Braucht Pillow, numpy, scipy; "gen" zusätzlich ein laufendes ComfyUI auf 127.0.0.1:8188.
Die Rohbilder (1024 px, schwarzer Grund) und seeds.json bleiben im Rohordner, nicht im Repo.
Lizenz des Modells: FLUX Non-Commercial.
"""
import io
import json
import pathlib
import random
import sys
import time
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

API = "http://127.0.0.1:8188"
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "icons"
STYLE = ("hand-painted game UI icon, ancient Greek style, polished gold and bronze with dark outline, "
         "soft highlights, centered single object, on a plain solid pure black background, no text, no frame")

MOTIFS = {
    "gott": "the golden lightning bolt of Zeus, a single jagged thunderbolt",
    "held": "a single round bronze hoplite shield, seen from the front",
    "monster": "a single coiled green serpent with raised head",
    "titan": "a single rocky grey mountain peak with a white snowcap",
    "kreatur": "a single outspread white eagle wing",
    "himmel": "a single fluffy white cloud",
    "meer": "stylized curling blue ocean waves",
    "erde": "a single fresh green leaf",
    "unterwelt": "a single bright orange flame",
    "strength": "a single clenched fist, strong arm",
    "magic": "a single magical golden star with swirling sparkles",
    "cunning": "a single owl face, head only, clever golden eyes",
    "speed": "swirling wind speed lines, three curved gusts of wind",
    "terror": "a single menacing purple gorgon eye with slit pupil and small snakes around it",
    "fame": "a single golden trophy cup with two handles",
    "laurel": "a single golden laurel wreath",
    "coin": "a single golden drachma coin with an owl of Athena embossed on it",
    "heart": "a single glossy red heart with a golden rim",
    "drop": "a single glowing blue drop of ambrosia, teardrop shape, with a golden rim",
    "hammer": "a heavy blacksmith sledgehammer with a square iron-like bronze head and wooden handle, "
              "its head lying directly on top of an anvil, touching it",
    "temple": "a small ancient Greek temple with white marble columns and golden roof",
    "anchor": "a single bronze ship anchor",
    "orb": "a single glowing purple crystal ball on a small golden stand",
    "eye": "a single watchful eye with a red iris and golden eyelids",
    "boat": "a single ancient Greek sailing ship with one square sail",
    "swords": "two crossed ancient Greek swords forming an X",
    "amphora": "a single Greek amphora vase with two handles",
    "chain": "two interlocked golden chain links",
    "cards": "two fanned playing cards with plain golden sun emblems, no letters, no numbers",
    "scroll": "a single partly unrolled blank papyrus scroll, empty paper",
    "note": "a single golden musical eighth note",
    "bell": "a single golden bell",
    "soundOn": "a golden speaker horn icon with three curved sound waves coming out to the right",
    "soundOff": "a golden speaker horn icon next to a large red X cross, muted sound",
    "honey": "a single clay honey pot with golden honey dripping over the rim",
    "olive": "a single olive branch with green leaves and olives",
    "fleece": "the golden fleece, a single shaggy golden ram skin with horns",
    "thread": "a single ball of red yarn with a loose thread end",
    "bow": "a single archery bow with one arrow drawn across it",
    "flask": "a single round glass flask with glowing green potion and cork",
    "lock": "a single closed golden padlock",
    "chest": "a single closed treasure chest",
    "skull": "a single ivory skull, seen from the front",
    "dizzy": "three big bright golden five-pointed stars orbiting along a swirling spiral motion trail, cartoon dizziness effect",
    "sleep": "a golden crescent moon with three small stars, no letters",
    "phone": "a single modern smartphone tilted sideways with two curved golden rotation arrows around it, blank screen",
    "dagger": "a single ancient dagger pointing downwards",
    "horn": "a single curved war horn",
    "stop": "a red octagon sign with a simple white open hand symbol in the middle, no letters",
    "heal": "a single glossy green heart with a golden plus sign in the middle",
    "wing": "a single winged sandal of Hermes",
    "sparkle": "a single glint with exactly four long thin points, concave diamond sparkle shape, pointing up, down, left and right",
    "burst": "a shattering burst of golden shards and bright white light exploding outward from the center, "
             "cool white and gold magic effect, no fire, no flames, no red",
}

# Innenflächen, die ebenfalls schwarzer Grund sind und durchsichtig werden sollen.
HOLES = {"laurel", "chain", "lock", "bell", "bow", "anchor", "amphora", "fame", "swords", "thread", "horn",
         "soundOn", "soundOff", "dizzy", "phone", "boat", "wing", "speed", "note", "magic", "terror", "olive"}


def call(path, data=None):
    req = urllib.request.Request(API + path, data=json.dumps(data).encode() if data else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def generate(name, seed):
    def node(cls, **inputs):
        return {"class_type": cls, "inputs": inputs}
    graph = {
        "70": node("UNETLoader", unet_name="flux-2-klein-9b-fp8.safetensors", weight_dtype="default"),
        "71": node("CLIPLoader", clip_name="qwen_3_8b_fp8mixed.safetensors", type="flux2", device="default"),
        "72": node("VAELoader", vae_name="flux2-vae.safetensors"),
        "74": node("CLIPTextEncode", clip=["71", 0], text=f"{MOTIFS[name]}, {STYLE}"),
        "76": node("ConditioningZeroOut", conditioning=["74", 0]),
        "63": node("CFGGuider", model=["70", 0], positive=["74", 0], negative=["76", 0], cfg=1),
        "61": node("KSamplerSelect", sampler_name="euler"),
        "62": node("Flux2Scheduler", steps=4, width=1024, height=1024),
        "66": node("EmptyFlux2LatentImage", width=1024, height=1024, batch_size=1),
        "73": node("RandomNoise", noise_seed=seed),
        "64": node("SamplerCustomAdvanced", noise=["73", 0], guider=["63", 0], sampler=["61", 0],
                   sigmas=["62", 0], latent_image=["66", 0]),
        "65": node("VAEDecode", samples=["64", 0], vae=["72", 0]),
        "9": node("SaveImage", images=["65", 0], filename_prefix=f"claude/icon_{name}"),
    }
    pid = json.loads(call("/prompt", {"prompt": graph, "client_id": "make_icons"}))["prompt_id"]
    start = time.time()
    while time.time() - start < 600:
        time.sleep(1.5)
        hist = json.loads(call(f"/history/{pid}"))
        if pid in hist:
            img = hist[pid]["outputs"]["9"]["images"][0]
            return Image.open(io.BytesIO(call("/view?" + urllib.parse.urlencode(img)))).convert("RGB")
    raise TimeoutError(name)


def gen(raw, names):
    raw.mkdir(parents=True, exist_ok=True)
    seed_file = raw / "seeds.json"
    seeds = json.loads(seed_file.read_text()) if seed_file.exists() else {}
    for name in names or [n for n in MOTIFS if not (raw / f"{n}.png").exists()]:
        seed = random.randrange(1, 2**31)
        generate(name, seed).save(raw / f"{name}.png")
        seeds[name] = seed
        seed_file.write_text(json.dumps(seeds, indent=1))
        print(name, seed, flush=True)


def cutout(name, im):
    rgb = np.asarray(im, dtype=np.float32)
    peak = rgb.max(axis=2)
    if name == "burst":
        # Leuchteffekt: Helligkeit wird Deckkraft, sonst bliebe um die Strahlen ein schwarzer Saum.
        alpha = np.clip((peak - 8) / 180, 0, 1)
        rgb = np.where(alpha[..., None] > 0, np.clip(rgb / np.maximum(np.maximum(alpha, peak / 255), 1e-6)[..., None], 0, 255), 0)
    else:
        # Nur den zusammenhängenden Hintergrund entfernen, damit dunkle Konturen deckend bleiben.
        labels, count = ndimage.label(peak < 24)
        edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
        background = np.isin(labels, edge[edge > 0])
        if name in HOLES:
            index = np.arange(1, count + 1)
            size = ndimage.sum_labels(np.ones_like(peak), labels, index)
            mean = ndimage.mean(peak, labels, index)
            background |= np.isin(labels, index[(size > 600) & (mean < 8)])
        alpha = (~background).astype(np.float32)
        alpha = np.minimum(alpha, ndimage.gaussian_filter(alpha, 1.0))
    rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def square(img, margin=0.03):
    ys, xs = np.nonzero(np.asarray(img)[..., 3] > 24)
    box = img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    side = round(max(box.size) * (1 + 2 * margin))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(box, ((side - box.width) // 2, (side - box.height) // 2))
    return canvas


def cut(raw, sheet_path):
    OUT.mkdir(parents=True, exist_ok=True)
    seeds = json.loads((raw / "seeds.json").read_text())
    done = {}
    for name in MOTIFS:
        size = 256 if name == "burst" else 128
        with Image.open(raw / f"{name}.png") as im:
            icon = square(cutout(name, im.convert("RGB")))
        done[name] = icon.convert("RGBa").resize((size, size), Image.LANCZOS).convert("RGBA")
        done[name].save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)

    rows = "\n".join(f"| `{n}.webp` | {seeds[n]} |" for n in MOTIFS)
    (OUT / "README.md").write_text(
        "# Symbole\n\nErzeugt mit FLUX.2 [klein] 9B (lokales ComfyUI), freigestellt mit "
        "`scripts/make_icons.py` (dort stehen auch die Motive).\n\n"
        "**Lizenz:** FLUX Non-Commercial. Die Bilder dürfen nicht kommerziell genutzt werden.\n\n"
        f"Stil: „{STYLE}“\n\n128 × 128 px (`burst` 256 × 256 px).\n\n| Datei | Seed |\n| --- | --- |\n{rows}\n",
        encoding="utf-8")

    if sheet_path:
        cols, cell = 9, 150
        sheet = Image.new("RGB", (cols * cell, -(-len(done) // cols) * cell), (36, 22, 58))
        draw = ImageDraw.Draw(sheet)
        for i, (name, icon) in enumerate(done.items()):
            x, y = i % cols * cell, i // cols * cell
            big = icon.resize((112, 112), Image.LANCZOS)
            sheet.paste(big, (x + 19, y + 8), big)
            draw.text((x + cell // 2, y + 134), name, fill=(255, 240, 200), anchor="mm")
        sheet.save(sheet_path)


if __name__ == "__main__":
    mode, raw_dir, *rest = sys.argv[1:]
    if mode == "gen":
        gen(pathlib.Path(raw_dir), rest)
    else:
        cut(pathlib.Path(raw_dir), rest[0] if rest else None)
