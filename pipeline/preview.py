"""Aperçu 2D (ombrage + emprises 1850 / 2011 / 2024) pour contrôler la reconstruction."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]

def decode_dem(p):
    a = np.asarray(Image.open(p).convert("RGB")).astype(float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def decode_ice(p, n):
    a = np.asarray(Image.open(p).convert("RGB")).astype(float)
    h = (a[..., 0] * 256 + a[..., 1]) / 100
    return h.reshape(-1, n, n)

def hillshade(z, cell, az=315, alt=40):
    gy, gx = np.gradient(z, cell)
    slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
    a, b = np.radians(az), np.radians(alt)
    return np.clip(np.sin(b) * np.cos(slope) + np.cos(b) * np.sin(slope) * np.cos(a - aspect), 0, 1)

def main(out_dir):
    out_dir = Path(out_dir); out_dir.mkdir(parents=True, exist_ok=True)
    for d in sorted((ROOT / "web/data").iterdir()):
        if not d.is_dir(): continue
        meta = json.loads((d / "meta.json").read_text())
        bed = decode_dem(d / "dem.png"); H = decode_ice(d / "ice.png", meta["n"])
        ys = [e["year"] for e in meta["epochs"]]
        def idx(y): return ys.index(y)
        rgb = np.stack([hillshade(bed + H[idx(2011)], meta["cell_m"])] * 3, -1) * 0.85 + 0.1
        for y, col in [(1850, (0.55, 0.75, 1.0)), (1984, (0.35, 0.6, 1.0)), (2011, (0.2, 0.45, 0.95)), (2024, (1, 1, 1))]:
            m = H[idx(y)] > 0.05
            edge = m & ~np.roll(m, 1, 0) | m & ~np.roll(m, 1, 1) | m & ~np.roll(m, -1, 0) | m & ~np.roll(m, -1, 1)
            rgb[edge] = col
        Image.fromarray((rgb * 255).astype(np.uint8)).save(out_dir / f"{d.name}.png")
        print(out_dir / f"{d.name}.png")

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ROOT / "media/preview")
