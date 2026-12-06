"""Tests des données sourcées et des sorties du pipeline de reconstruction."""
import json
import re
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CAT = json.loads((ROOT / "data" / "glaciers.json").read_text())
STATUS = {"mesure", "derive", "estimation", "projection", "projection_estimee"}


def test_sources_ont_licence_et_reference():
    for k, s in CAT["sources"].items():
        assert s.get("cite"), k
        assert s.get("licence"), k
        if k != "projet":
            assert s.get("doi") or s.get("url"), k


@pytest.mark.parametrize("gid", list(CAT["glaciers"]))
def test_series_glacier(gid):
    gl = CAT["glaciers"][gid]
    years = [p["year"] for p in gl["series"]]
    assert years == sorted(years), "séries triées par année"
    assert years[0] == 1850 and years[-1] == 2050
    for p in gl["series"]:
        assert p["status"] in STATUS, p
        assert p["source"] in CAT["sources"], p
        assert p["area_ha"] >= 0
        if p["status"] in ("estimation", "projection_estimee", "derive") and p["source"] == "projet" and p["year"] != 2050 and p["area_ha"] > 0:
            assert p.get("note"), f"une estimation doit expliquer sa méthode : {gid} {p['year']}"
    # la surface ne fait que baisser (à 1 ha près) dans chaque scénario
    for sc in ("engage", "rcp45"):
        pts = [p for p in gl["series"] if p.get("scenario") in (None, sc)]
        a = [p["area_ha"] for p in pts]
        assert all(b <= x + 1.0 for x, b in zip(a, a[1:])), (gid, sc, a)
    assert gl["scene"] in CAT["scenes"]
    assert gid in CAT["scenes"][gl["scene"]]["glaciers"]


def test_valeurs_publiees_cles():
    """Garde-fou contre une faute de frappe sur les chiffres publiés les plus cités."""
    an = {p["year"]: p for p in CAT["glaciers"]["aneto"]["series"] if not p.get("scenario")}
    assert an[1981]["area_ha"] == 135.7 and an[1981]["thk_m"] == 32.9
    assert an[2022]["area_ha"] == 48.1 and an[2022]["thk_m"] == 11.9
    ra = {p["year"]: p for p in CAT["range"]["series"]}
    assert ra[1850]["area_ha"] == 2060 and ra[1850]["count"] == 52
    assert ra[2016]["area_ha"] == 242.06
    oss = {p["year"]: p for p in CAT["glaciers"]["ossoue"]["series"] if not p.get("scenario")}
    assert oss[1850]["area_ha"] == 112.6


def decode_ice(sid, n, k):
    a = np.asarray(Image.open(ROOT / "web/data" / sid / "ice.png").convert("RGB")).astype(float)
    return ((a[..., 0] * 256 + a[..., 1]) / 100).reshape(k, n, n)


@pytest.mark.parametrize("sid", list(CAT["scenes"]))
def test_scene_generee(sid):
    meta = json.loads((ROOT / "web/data" / sid / "meta.json").read_text())
    n, k = meta["n"], len(meta["epochs"])
    dem = Image.open(ROOT / "web/data" / sid / "dem.png")
    assert dem.size == (n, n)
    rgb = np.asarray(dem.convert("RGB")).astype(float)
    z = rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768
    assert 900 < z.min() < z.max() < 3500, "altitudes plausibles pour les Pyrénées"
    H = decode_ice(sid, n, k)
    assert H.min() >= 0 and H.max() < 250
    cell = meta["cell_m"]
    for gid, g in meta["glaciers"].items():
        for e, s in zip(meta["epochs"], g["stats"]):
            tgt = s["target_area_ha"]
            assert abs(s["area_ha"] - tgt) <= max(1.0, 0.03 * tgt), (gid, e, s)
    # aucune glace « fantôme » quand toutes les surfaces publiées sont nulles
    last = [i for i, e in enumerate(meta["epochs"]) if e["year"] == 2050]
    for i in last:
        assert (H[i] > 0.05).sum() * cell * cell / 1e4 < 0.5
    # l'épaisseur ne remonte jamais après l'année de référence (par scénario)
    ref = meta["dem_ref_year"]
    for sc in ("engage", "rcp45"):
        idx = [i for i, e in enumerate(meta["epochs"]) if e["year"] >= ref and e["scenario"] in (None, sc)]
        for a, b in zip(idx, idx[1:]):
            assert (H[b] - H[a]).max() <= 0.02, (sc, meta["epochs"][a], meta["epochs"][b])


def test_pages_chiffres_coherentes():
    html = (ROOT / "web" / "chiffres.html").read_text()
    first, last = CAT["range"]["series"][0], [p for p in CAT["range"]["series"] if p["status"] == "mesure"][-1]
    pct = round((1 - last["area_ha"] / first["area_ha"]) * 100)
    assert f"{pct} % de la glace a disparu" in html
    for lang in ("en", "es"):
        assert (ROOT / "web" / f"chiffres.{lang}.html").exists()
    # pas de lien source vide
    assert not re.search(r'href=""', html)
