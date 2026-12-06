"""Téléchargement anonyme des MNT ouverts pour chaque scène.

Sources (voir SOURCES.md) :
  - France  : IGN RGE ALTI® (couche ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES), Géoplateforme WMS-R, Licence Ouverte 2.0
  - Espagne : IGN/CNIG MDT05 (PNOA-LiDAR), WCS INSPIRE servicios.idee.es, CC BY 4.0
  - Secours : Terrarium (AWS Open Data « Terrain Tiles », Mapzen/Joerd), pour les rares trous.

Les fichiers bruts vont dans data/raw/ (non versionné). Le script est idempotent (cache).
On passe par curl (le Python système de macOS n'a pas toujours les certificats racine).
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
UA = "glaciers-pyrenees-3d/1.0 (recherche, usage non commercial)"


def curl(url: str, out: Path, data: str | None = None) -> Path:
    if out.exists() and out.stat().st_size > 0:
        return out
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["curl", "-sSfL", "-m", "180", "-A", UA, "-o", str(out), url]
    if data:
        cmd[1:1] = ["--data-urlencode", data]
    subprocess.run(cmd, check=True)
    return out


def scene_bounds(scene: dict, margin: float = 1.08):
    lat0, lon0 = scene["center"]
    half = scene["size_m"] / 2 * margin
    dlat = half / 111320.0
    dlon = half / (111320.0 * math.cos(math.radians(lat0)))
    return lat0 - dlat, lon0 - dlon, lat0 + dlat, lon0 + dlon


def l93_bounds(scene, margin: float = 1.10):
    from pyproj import Transformer

    tr = Transformer.from_crs(4326, 2154, always_xy=True)
    s, w, n, e = scene_bounds(scene, margin)
    xs, ys = tr.transform([w, e, w, e], [s, s, n, n])
    return min(xs), min(ys), max(xs), max(ys)


FR_LAYERS = {
    # LiDAR HD (1 m), le plus précis, campagnes récentes
    "lidarhd": "IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.LAMB93",
    # RGE ALTI (1-5 m), couverture complète France
    "rgealti": "ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES",
}


def fetch_ign_fr(sid: str, scene: dict, layer: str = "lidarhd", res: float = 4.0) -> Path:
    x0, y0, x1, y1 = l93_bounds(scene)
    w = int(round((x1 - x0) / res))
    h = int(round((y1 - y0) / res))
    url = (
        "https://data.geopf.fr/wms-r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap"
        f"&LAYERS={FR_LAYERS[layer]}&STYLES=&CRS=EPSG:2154"
        f"&BBOX={x0},{y0},{x1},{y1}&WIDTH={w}&HEIGHT={h}&FORMAT=image/x-bil;bits=32"
    )
    out = curl(url, RAW / f"{sid}_{layer}_l93.bil")
    (RAW / f"{sid}_{layer}_l93.json").write_text(json.dumps({"bounds_l93": [x0, y0, x1, y1], "shape": [h, w]}))
    return out


def fetch_ign_es(sid: str, scene: dict) -> Path:
    s, w, n, e = scene_bounds(scene)
    url = (
        "https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage"
        f"&COVERAGEID=Elevacion4258_5&SUBSET=Lat({s:.6f},{n:.6f})&SUBSET=Long({w:.6f},{e:.6f})"
        "&FORMAT=image/tiff"
    )
    return curl(url, RAW / f"{sid}_ign_es_mdt05.tif")


def fetch_terrarium(sid: str, scene: dict, z: int = 13) -> list[tuple[int, int, Path]]:
    s, w, n, e = scene_bounds(scene)

    def tile(lat, lon):
        x = (lon + 180) / 360 * 2**z
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2**z
        return int(x), int(y)

    x0, y0 = tile(n, w)
    x1, y1 = tile(s, e)
    tiles = []
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            p = curl(
                f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
                RAW / "terrarium" / f"{z}_{x}_{y}.png",
            )
            tiles.append((x, y, p))
    return tiles


def fetch_osm(bbox=(42.55, -0.25, 42.85, 0.75)) -> Path:
    q = (
        "[out:json][timeout:90];(way[\"natural\"=\"glacier\"]({},{},{},{});"
        "relation[\"natural\"=\"glacier\"]({},{},{},{}););out tags geom;"
    ).format(*bbox, *bbox)
    return curl("https://overpass-api.de/api/interpreter", RAW / "osm_glaciers.json", data="data=" + q)


def main(argv: list[str]) -> None:
    cfg = json.loads((ROOT / "data" / "glaciers.json").read_text())
    fetch_osm()
    for sid, scene in cfg["scenes"].items():
        if argv and sid not in argv:
            continue
        print("scène", sid)
        fetch_ign_fr(sid, scene, "lidarhd")
        fetch_ign_fr(sid, scene, "rgealti")
        fetch_ign_es(sid, scene)
        fetch_terrarium(sid, scene)
    print("ok")


if __name__ == "__main__":
    main(sys.argv[1:])
