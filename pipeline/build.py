"""Construit les données 3D de chaque scène à partir des MNT et de data/glaciers.json.

Sorties dans web/data/<scène>/ :
  dem.png   socle rocheux (MNT moins la glace de l'année de référence), encodage Terrarium RGB
  ice.png   atlas des épaisseurs de glace, une tranche N×N par époque, encodage cm sur R*256+G
  meta.json époques, statistiques modélisées par glacier, repères caméra

Modèle (illustratif, calibré sur les chiffres publiés — voir SOURCES.md § Méthode) :
  1. Le MNT (≈ 2011) contient la glace de 2011. On reconstruit l'épaisseur 2011 H_ref,
     on en déduit le socle B = MNT − H_ref.
  2. Pour chaque année, l'emprise du glacier est le jeu de pixels de plus fort « potentiel »
     dont la surface égale la surface publiée (ou estimée) pour cette année. Le potentiel
     favorise le cœur du glacier actuel et les parties hautes (le front recule vers le haut),
     et, vers le passé, l'extension vers l'aval plutôt que vers les crêtes.
  3. L'épaisseur suit un profil de type « plastique » (∝ √distance au bord, plus épais là où la
     pente est faible), mise à l'échelle sur l'épaisseur moyenne publiée, et contrainte à ne
     jamais remonter dans le temps (amincissement monotone autour de l'année de référence).
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
import tifffile
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "web" / "data"
N = 512

EPOCHS_PAST = [1850, 1875, 1900, 1924, 1950, 1970, 1984, 2000, 2011, 2016, 2020, 2024]
EPOCHS_FUTURE = [2027, 2030, 2034, 2040, 2050]
SCENARIOS = ["engage", "rcp45"]


# ---------------------------------------------------------------- géométrie
def grid_latlon(scene):
    lat0, lon0 = scene["center"]
    L = scene["size_m"]
    cell = L / N
    # x vers l'est, y vers le nord ; ligne 0 = nord (image)
    xs = (np.arange(N) + 0.5) * cell - L / 2
    ys = L / 2 - (np.arange(N) + 0.5) * cell
    X, Y = np.meshgrid(xs, ys)
    lat = lat0 + Y / 111320.0
    lon = lon0 + X / (111320.0 * math.cos(math.radians(lat0)))
    return lat, lon, cell


def sample(arr, lat, lon, north, west, dlat, dlon, nodata_below=-1000.0):
    """Échantillonnage bilinéaire d'une grille géographique (ligne 0 = nord)."""
    r = (north - lat) / dlat - 0.5
    c = (lon - west) / dlon - 0.5
    a = arr.astype(np.float64)
    valid = (a > nodata_below).astype(np.float64)
    a = np.where(valid > 0, a, 0)
    v = ndimage.map_coordinates(a, [r, c], order=1, mode="nearest")
    w = ndimage.map_coordinates(valid, [r, c], order=1, mode="constant", cval=0)
    out = np.where(w > 0.999, v, np.nan)
    return out


def load_dem(sid, scene):
    from pyproj import Transformer

    lat, lon, cell = grid_latlon(scene)
    layers = {}
    for name in ("lidarhd", "rgealti"):
        meta = json.loads((RAW / f"{sid}_{name}_l93.json").read_text())
        x0, y0, x1, y1 = meta["bounds_l93"]
        h, w = meta["shape"]
        a = np.fromfile(RAW / f"{sid}_{name}_l93.bil", dtype="<f4").reshape(h, w)
        a = np.where(a < 0, -99999, a)
        tr = Transformer.from_crs(4326, 2154, always_xy=True)
        X, Y = tr.transform(lon, lat)
        # grille L93 : ligne 0 = nord ; on réutilise sample() en coordonnées planes
        layers[name] = sample(a, Y, X, y1, x0, (y1 - y0) / h, (x1 - x0) / w)
    tf = tifffile.TiffFile(RAW / f"{sid}_ign_es_mdt05.tif")
    es = tf.pages[0].asarray()
    sc = tf.pages[0].tags[33550].value
    tp = tf.pages[0].tags[33922].value
    es = np.where(es <= 0, -99999, es)
    es_s = sample(es, lat, lon, tp[4], tp[3], sc[1], sc[0])
    # le MDT05 espagnol est en mètres entiers : lissage léger pour supprimer les marches
    es_f = ndimage.gaussian_filter(np.nan_to_num(es_s, nan=0.0), 1.0)
    w_ = ndimage.gaussian_filter(np.isfinite(es_s).astype(float), 1.0)
    layers["ign_es"] = np.where(np.isfinite(es_s) & (w_ > 0.99), es_f / np.maximum(w_, 1e-6), np.nan)
    layers["terrarium"] = terrarium(lat, lon)

    order = list(reversed(scene["dem_priority"]))  # du moins prioritaire au plus prioritaire
    dem = layers[order[0]].copy()
    for name in order[1:]:
        lay = layers[name]
        valid = np.isfinite(lay)
        if not valid.any():
            continue
        # garder la plus grande zone valide, sans les miettes isolées
        ramp = np.clip(ndimage.distance_transform_edt(valid) / 20.0, 0, 1)
        ramp = np.where(np.isfinite(dem), ramp, valid.astype(float))
        dem = np.where(valid, ramp * np.nan_to_num(lay) + (1 - ramp) * dem, dem)
    used = {}
    taken = np.zeros(dem.shape, bool)
    for name in reversed(order):
        v = np.isfinite(layers[name]) & ~taken
        used[name] = float(v.mean())
        taken |= v
    return dem, cell, lat, lon, used


def terrarium(lat, lon, z=13):
    n = 2**z
    xf = (lon + 180) / 360 * n
    yf = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    x0, y0 = int(xf.min()), int(yf.min())
    x1, y1 = int(xf.max()), int(yf.max())
    mosaic = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            im = np.asarray(Image.open(RAW / "terrarium" / f"{z}_{x}_{y}.png").convert("RGB")).astype(float)
            mosaic[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = (
                im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
            )
    r = (yf - y0) * 256 - 0.5
    c = (xf - x0) * 256 - 0.5
    return ndimage.map_coordinates(mosaic, [r, c], order=1, mode="nearest")


def rasterize_osm(way_ids, scene, osm):
    lat0, lon0 = scene["center"]
    L = scene["size_m"]
    cell = L / N
    im = Image.new("L", (N, N), 0)
    dr = ImageDraw.Draw(im)
    found = 0
    for el in osm["elements"]:
        if el["type"] == "way" and el["id"] in way_ids:
            pts = []
            for g in el["geometry"]:
                x = (g["lon"] - lon0) * 111320.0 * math.cos(math.radians(lat0))
                y = (g["lat"] - lat0) * 111320.0
                pts.append(((x + L / 2) / cell, (L / 2 - y) / cell))
            dr.polygon(pts, fill=1)
            found += 1
    if not found:
        raise SystemExit(f"contour OSM introuvable : {way_ids}")
    return np.asarray(im).astype(bool)


# ---------------------------------------------------------------- séries
def interp_series(series, year, scenario, key):
    pts = [p for p in series if key in p and p.get("scenario") in (None, scenario)]
    pts.sort(key=lambda p: p["year"])
    ys = [p["year"] for p in pts]
    vs = [p[key] for p in pts]
    if year <= ys[0]:
        return vs[0]
    if year >= ys[-1]:
        return vs[-1]
    return float(np.interp(year, ys, vs))


# ---------------------------------------------------------------- modèle
def slope_sin(z, cell):
    gy, gx = np.gradient(z, cell)
    t = np.hypot(gx, gy)
    return t / np.sqrt(1 + t * t)


def potential(seed, dem, cell, domain):
    """Potentiel d'englacement : grand au cœur du glacier de référence, décroissant vers l'extérieur
    selon un coût-distance qui suit les creux du relief (la glace s'étend dans les vallons et vers
    l'aval, difficilement sur les crêtes et vers l'amont)."""
    from skimage.graph import MCP_Geometric

    d_in = ndimage.distance_transform_edt(seed) * cell
    _, idx = ndimage.distance_transform_edt(~seed, return_indices=True)
    z_near = dem[idx[0], idx[1]]
    zs = dem[seed]
    zmin = float(zs.min())
    # indice de position topographique (~150 m) : > 0 crête, < 0 creux
    tpi = dem - ndimage.uniform_filter(dem, size=max(3, int(150 / cell)))
    s = slope_sin(dem, cell)
    cost = (
        1.0
        + 4.0 * np.clip(tpi / 15.0, 0, 3)
        + 3.0 * np.clip((dem - z_near) / 40.0, 0, 6)
        - 0.45 * np.clip((z_near - dem) / 200.0, 0, 1)
        + np.where(s > 0.80, 25.0, 0.0)
    )
    cost = np.where(domain | seed, cost, 1e6)
    mcp = MCP_Geometric(cost)
    starts = list(zip(*np.nonzero(seed)))
    dist, _ = mcp.find_costs(starts)
    dist = dist * cell
    p_in = 1000 + d_in + 0.55 * (dem - zmin)
    p_out = 1000 - dist
    p = np.where(seed, p_in, p_out)
    p = np.where(~seed & (s > 0.80), -1e9, p)
    p = np.where(dem < zmin - 650, -1e9, p)
    p = np.where(domain | seed, p, -1e9)
    return p


def extent_for_area(p, area_ha, cell):
    k = int(round(area_ha * 10000 / (cell * cell)))
    if k <= 0:
        return np.zeros_like(p, dtype=bool)
    flat = p.ravel()
    k = min(k, int((flat > -1e8).sum()))
    thr = np.partition(flat, -k)[-k]
    m = p >= thr
    return m


def thickness_shape(mask, dem, cell):
    if not mask.any():
        return np.zeros_like(dem)
    d = ndimage.distance_transform_edt(mask) * cell
    s = ndimage.gaussian_filter(slope_sin(dem, cell), 2.0)
    f = np.clip(0.35 / np.maximum(s, 0.12), 0.4, 2.4)
    h = np.sqrt(d) * f
    h = ndimage.gaussian_filter(h, 1.2) * mask
    return h


def smooth_surface(h, bed, mask, mean, sigma=4.0):
    """Une surface glaciaire est lisse : on lisse la surface (socle + glace), pas l'épaisseur."""
    if not mask.any() or mean <= 0:
        return np.zeros_like(h)
    h = scale_to_mean(h, mask, mean)
    # lissage normalisé restreint au glacier (n'aspire pas la surface vers les parois voisines)
    mf = mask.astype(float)
    w = ndimage.gaussian_filter(mf, sigma)
    s = ndimage.gaussian_filter((bed + h) * mf, sigma) / np.maximum(w, 1e-6)
    h2 = np.clip(s - bed, 0, None) * mask
    edge = np.clip(ndimage.distance_transform_edt(mask) / 2.5, 0, 1)
    h2 = np.where(mask, np.maximum(h2 * edge, 0.3), 0.0)
    h2 = np.minimum(h2, min(3.5 * mean, 160.0))
    return scale_to_mean(h2, mask & (h2 > 0), mean)


def scale_to_mean(h, mask, mean):
    if not mask.any() or mean <= 0:
        return np.zeros_like(h)
    m = h[mask].mean()
    return h * (mean / m) if m > 0 else h


def build_scene(sid, cfg, osm):
    scene = cfg["scenes"][sid]
    dem, cell, lat, lon, share = load_dem(sid, scene)
    ref_year = scene["dem_ref_year"]
    gids = scene["glaciers"]
    seeds = {g: rasterize_osm(cfg["glaciers"][g]["osm_ways"], scene, osm) for g in gids}
    # partition du domaine : chaque pixel appartient au glacier dont le contour est le plus proche
    dists = np.stack([ndimage.distance_transform_edt(~seeds[g]) for g in gids])
    owner = np.argmin(dists, axis=0)
    epochs = [{"year": y, "scenario": None} for y in sorted(set(EPOCHS_PAST) | {ref_year})]
    for y in EPOCHS_FUTURE:
        for sc in SCENARIOS:
            epochs.append({"year": y, "scenario": sc})

    H = np.zeros((len(epochs), N, N), dtype=np.float64)
    stats = {g: [] for g in gids}
    centroids = {}
    for gi, g in enumerate(gids):
        gl = cfg["glaciers"][g]
        domain = (owner == gi) & (dists[gi] * cell < 1600)
        p = potential(seeds[g], dem, cell, domain)
        # année de référence d'abord
        a_ref = interp_series(gl["series"], ref_year, "engage", "area_ha")
        t_ref = interp_series(gl["series"], ref_year, "engage", "thk_m")
        m_ref = extent_for_area(p, a_ref, cell)
        h_ref = scale_to_mean(thickness_shape(m_ref, dem, cell), m_ref, t_ref)
        bed_g = dem - h_ref
        per_epoch = {}
        for scen in SCENARIOS:
            prev = h_ref
            # vers le futur : l'épaisseur ne peut que diminuer
            years_f = sorted({e["year"] for e in epochs if e["year"] > ref_year})
            for y in years_f:
                a = interp_series(gl["series"], y, scen, "area_ha")
                t = interp_series(gl["series"], y, scen, "thk_m")
                m = extent_for_area(p, a, cell)
                h = smooth_surface(thickness_shape(m, dem, cell), bed_g, m, t)
                for _ in range(4):
                    h = np.minimum(h, prev)
                    h = scale_to_mean(h, m & (h > 0), t)
                h = np.minimum(h, prev)
                per_epoch[(y, scen)] = h
                prev = h
        prev = h_ref
        for y in sorted([e["year"] for e in epochs if e["year"] < ref_year], reverse=True):
            a = interp_series(gl["series"], y, "engage", "area_ha")
            t = interp_series(gl["series"], y, "engage", "thk_m")
            m = extent_for_area(p, a, cell) | (prev > 0)
            # surface du passé : socle + épaisseur ; on part du MNT de référence surélevé
            h = smooth_surface(thickness_shape(m, dem, cell), bed_g, m, t)
            for _ in range(4):
                h = np.where(m, np.maximum(h, prev), 0)
                h = scale_to_mean(h, m, t)
            h = np.where(m, np.maximum(h, prev), 0)
            per_epoch[(y, None)] = h
            prev = h
        per_epoch[(ref_year, None)] = h_ref
        for ei, e in enumerate(epochs):
            key = (e["year"], e["scenario"] or "engage") if e["year"] > ref_year else (e["year"], None)
            h = per_epoch[key]
            H[ei] += h
            m = h > 0.05
            area = float(m.sum() * cell * cell / 10000)
            stats[g].append({
                "area_ha": round(area, 2),
                "thk_m": round(float(h[m].mean()) if m.any() else 0.0, 2),
                "vol_hm3": round(float(h.sum() * cell * cell / 1e6), 3),
                "target_area_ha": round(interp_series(gl["series"], e["year"], e["scenario"] or "engage", "area_ha"), 2),
            })
        m1850 = per_epoch[(1850, None)] > 0.05
        mref = h_ref > 0.05
        yy, xx = np.nonzero(m1850)
        yr, xr = np.nonzero(mref) if mref.any() else (yy, xx)
        L = scene["size_m"]
        centroids[g] = {
            "lia": [float(xx.mean() * cell - L / 2), float(L / 2 - yy.mean() * cell)],
            "ref": [float(xr.mean() * cell - L / 2), float(L / 2 - yr.mean() * cell)],
            "zmax": float(dem[m1850].max()),
            "zmin_lia": float(dem[m1850].min()),
        }

    ref_idx = [i for i, e in enumerate(epochs) if e["year"] == ref_year][0]
    bed = dem - H[ref_idx]
    return dem, bed, H, epochs, stats, centroids, cell, share


# ---------------------------------------------------------------- écriture
def encode_terrarium(z):
    v = np.clip(z + 32768, 0, 65535.99)
    r = np.floor(v / 256)
    g = np.floor(v - r * 256)
    b = np.floor((v - r * 256 - g) * 256)
    return np.stack([r, g, b], -1).astype(np.uint8)


def encode_cm(h):
    v = np.clip(np.round(h * 100), 0, 65535).astype(np.uint32)
    return np.stack([(v >> 8) & 255, v & 255, np.zeros_like(v)], -1).astype(np.uint8)


def write_scene(sid, cfg, res):
    dem, bed, H, epochs, stats, centroids, cell, share = res
    out = OUT / sid
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(encode_terrarium(bed)).save(out / "dem.png", optimize=True)
    atlas = np.concatenate([encode_cm(h) for h in H], axis=0)
    Image.fromarray(atlas).save(out / "ice.png", optimize=True)
    scene = cfg["scenes"][sid]
    meta = {
        "id": sid,
        "name": scene["name"],
        "size_m": scene["size_m"],
        "n": N,
        "cell_m": cell,
        "center": scene["center"],
        "dem_ref_year": scene["dem_ref_year"],
        "z_min": float(bed.min()),
        "z_max": float(dem.max()),
        "epochs": epochs,
        "glaciers": {g: {"stats": stats[g], **centroids[g]} for g in scene["glaciers"]},
        "dem_sources_share": share,
    }
    (out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")))
    return meta


def main(argv):
    cfg = json.loads((ROOT / "data" / "glaciers.json").read_text())
    osm = json.loads((RAW / "osm_glaciers.json").read_text())
    for sid in cfg["scenes"]:
        if argv and sid not in argv:
            continue
        res = build_scene(sid, cfg, osm)
        meta = write_scene(sid, cfg, res)
        print(sid, "sources MNT", {k: round(v, 3) for k, v in meta["dem_sources_share"].items()})
        for g, gm in meta["glaciers"].items():
            line = " ".join(
                f"{e['year']}{'' if not e['scenario'] else e['scenario'][0]}:{s['area_ha']:.0f}/{s['target_area_ha']:.0f}ha,{s['thk_m']:.0f}m"
                for e, s in zip(meta["epochs"], gm["stats"])
            )
            print(" ", g, line)
    # copie du jeu de données pour la page web
    (OUT / "glaciers.json").write_text(json.dumps(cfg, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main(sys.argv[1:])
