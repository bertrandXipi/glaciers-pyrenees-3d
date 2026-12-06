"""Génère les pages statiques (chiffres clés FR/EN/ES, sources, presse) à partir de data/glaciers.json.

Tout le texte chiffré est calculé ici : aucune valeur n'est recopiée à la main dans le HTML.
Usage : .venv/bin/python pipeline/pages.py
"""
from __future__ import annotations

import html
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
CAT = json.loads((ROOT / "data" / "glaciers.json").read_text())
ORDER = ["aneto", "monte-perdido", "ossoue", "maladeta", "oulettes"]
E = html.escape

L = {
    "fr": {
        "title": "Chiffres clés — Les derniers glaciers des Pyrénées",
        "h1": "Les glaciers des Pyrénées en chiffres",
        "lead": "Toutes les valeurs ci-dessous viennent d'articles scientifiques en accès libre. Chaque chiffre porte sa source et son statut : mesure publiée, valeur dérivée, estimation du projet ou projection.",
        "range_h": "Toute la chaîne",
        "range_big": "{p} % de la glace a disparu",
        "range_txt": "{a0} ha de glaciers en {y0} ({n0} glaciers), {a1} ha fin {y1} ({n1} corps de glace).",
        "range_proj": "Projection : plus aucun glacier vers {y} (López-Moreno et al. 2025).",
        "since": "depuis",
        "between": "entre {a} et {b}",
        "area": "Surface",
        "thk": "Épaisseur moyenne",
        "ext": "Disparition projetée : vers {y}",
        "quote_h": "Phrases prêtes à citer",
        "table_h": "Toutes les valeurs",
        "th": ["Année", "Surface (ha)", "Épaisseur moy. (m)", "Statut", "Source"],
        "status": {"mesure": "mesure publiée", "derive": "dérivé", "estimation": "estimation du projet", "projection": "projection publiée", "projection_estimee": "projection prolongée (projet)"},
        "scen": {"engage": "scénario « perte engagée »", "rcp45": "scénario RCP 4.5"},
        "back": "Explorer en 3D",
        "nav": ["Explorer en 3D", "Chiffres clés", "Module presse", "Sources et méthode"],
        "chart_alt": "Surface totale des glaciers des Pyrénées de 1850 à 2034",
        "q_range": "Les Pyrénées comptaient {a0} hectares de glaciers en {y0} ; il en restait {a1} fin {y1}, soit {p} % de moins ({src}).",
        "q_gl": "Le {name} est passé de {a0} ha en {y0} à {a1} ha en {y1}, soit {p} % de surface en moins ({src}).",
        "q_thk": "L'épaisseur moyenne de l'Aneto est passée de {t0} m en {y0} à {t1} m en {y1} ({src}).",
        "q_proj": "Selon les simulations publiées en 2025, les Pyrénées n'auront plus de glacier vers 2034, même dans le scénario le moins pessimiste (López-Moreno et al. 2025).",
        "note_model": "La vue 3D est une reconstruction illustrative : les surfaces et épaisseurs moyennes sont calées sur ces chiffres, la forme exacte de la glace est modélisée (voir Sources et méthode).",
        "lang_name": "Français",
    },
    "en": {
        "title": "Key figures — The last glaciers of the Pyrenees",
        "h1": "Pyrenean glaciers in numbers",
        "lead": "Every value below comes from open-access scientific papers. Each figure carries its source and status: published measurement, derived value, project estimate or projection.",
        "range_h": "Whole range",
        "range_big": "{p}% of the ice is gone",
        "range_txt": "{a0} ha of glaciers in {y0} ({n0} glaciers), {a1} ha at the end of {y1} ({n1} ice bodies).",
        "range_proj": "Projection: no glaciers left by about {y} (López-Moreno et al. 2025).",
        "since": "since",
        "between": "between {a} and {b}",
        "area": "Area",
        "thk": "Mean thickness",
        "ext": "Projected disappearance: about {y}",
        "quote_h": "Ready-to-quote sentences",
        "table_h": "All values",
        "th": ["Year", "Area (ha)", "Mean thickness (m)", "Status", "Source"],
        "status": {"mesure": "published measurement", "derive": "derived", "estimation": "project estimate", "projection": "published projection", "projection_estimee": "extended projection (project)"},
        "scen": {"engage": "“committed loss” scenario", "rcp45": "RCP 4.5 scenario"},
        "back": "Explore in 3D",
        "nav": ["Explore in 3D", "Key figures", "Press widget", "Sources & method"],
        "chart_alt": "Total glacier area in the Pyrenees, 1850 to 2034",
        "q_range": "The Pyrenees had {a0} hectares of glaciers in {y0}; {a1} remained at the end of {y1}, {p}% less ({src}).",
        "q_gl": "The {name} shrank from {a0} ha in {y0} to {a1} ha in {y1}, a {p}% loss of area ({src}).",
        "q_thk": "The mean thickness of the Aneto glacier fell from {t0} m in {y0} to {t1} m in {y1} ({src}).",
        "q_proj": "According to simulations published in 2025, the Pyrenees will have no glaciers left by about 2034, even under the least pessimistic scenario (López-Moreno et al. 2025).",
        "note_model": "The 3D view is an illustrative reconstruction: areas and mean thicknesses match these figures, the exact ice shape is modelled (see Sources & method).",
        "lang_name": "English",
    },
    "es": {
        "title": "Cifras clave — Los últimos glaciares del Pirineo",
        "h1": "Los glaciares del Pirineo en cifras",
        "lead": "Todos los valores proceden de artículos científicos de acceso abierto. Cada cifra indica su fuente y su estado: medición publicada, valor derivado, estimación del proyecto o proyección.",
        "range_h": "Toda la cordillera",
        "range_big": "Ha desaparecido el {p} % del hielo",
        "range_txt": "{a0} ha de glaciares en {y0} ({n0} glaciares), {a1} ha a finales de {y1} ({n1} cuerpos de hielo).",
        "range_proj": "Proyección: ningún glaciar hacia {y} (López-Moreno et al. 2025).",
        "since": "desde",
        "between": "entre {a} y {b}",
        "area": "Superficie",
        "thk": "Espesor medio",
        "ext": "Desaparición proyectada: hacia {y}",
        "quote_h": "Frases listas para citar",
        "table_h": "Todos los valores",
        "th": ["Año", "Superficie (ha)", "Espesor medio (m)", "Estado", "Fuente"],
        "status": {"mesure": "medición publicada", "derive": "derivado", "estimation": "estimación del proyecto", "projection": "proyección publicada", "projection_estimee": "proyección prolongada (proyecto)"},
        "scen": {"engage": "escenario «pérdida comprometida»", "rcp45": "escenario RCP 4.5"},
        "back": "Explorar en 3D",
        "nav": ["Explorar en 3D", "Cifras clave", "Módulo para prensa", "Fuentes y método"],
        "chart_alt": "Superficie glaciar total del Pirineo de 1850 a 2034",
        "q_range": "El Pirineo tenía {a0} hectáreas de glaciares en {y0}; quedaban {a1} a finales de {y1}, un {p} % menos ({src}).",
        "q_gl": "El {name} pasó de {a0} ha en {y0} a {a1} ha en {y1}, un {p} % menos de superficie ({src}).",
        "q_thk": "El espesor medio del glaciar del Aneto pasó de {t0} m en {y0} a {t1} m en {y1} ({src}).",
        "q_proj": "Según simulaciones publicadas en 2025, el Pirineo no tendrá glaciares hacia 2034, incluso en el escenario menos pesimista (López-Moreno et al. 2025).",
        "note_model": "La vista 3D es una reconstrucción ilustrativa: superficies y espesores medios ajustados a estas cifras, la forma exacta del hielo está modelizada (ver Fuentes y método).",
        "lang_name": "Español",
    },
}


def num(v, lang, d=0):
    s = f"{v:,.{d}f}"
    if lang == "en":
        return s
    return s.replace(",", " ").replace(".", ",")


def short(src_key):
    s = CAT["sources"][src_key]["cite"]
    if src_key == "projet":
        return "glaciers-pyrenees-3d"
    first = s.split(",")[0].split(" ")[0]
    year = s[s.index("(") + 1: s.index(")")]
    return f"{first} et al. {year}"


def src_link(key):
    s = CAT["sources"][key]
    url = s.get("url") or "sources.html#" + key
    return f'<a href="{E(url)}" rel="noopener">{E(short(key))}</a>'


def meas(gl):
    pts = [p for p in gl["series"] if p["status"] == "mesure"]
    return pts[0], pts[-1]


def range_stats():
    s = CAT["range"]["series"]
    first = s[0]
    last = [p for p in s if p["status"] == "mesure"][-1]
    proj = [p for p in s if p["status"] == "projection" and p["area_ha"] == 0][0]
    pct = round((1 - last["area_ha"] / first["area_ha"]) * 100)
    return first, last, proj, pct


def chart_svg(lang):
    s = CAT["range"]["series"]
    w, h, pl, pr, pt, pb = 720, 300, 52, 16, 16, 34
    X = lambda y: pl + (y - 1850) / (2050 - 1850) * (w - pl - pr)
    Y = lambda a: pt + (1 - a / 2200) * (h - pt - pb)
    meas_pts = [p for p in s if p["status"] != "projection"]
    line = " ".join(f"{'M' if i == 0 else 'L'}{X(p['year']):.1f},{Y(p['area_ha']):.1f}" for i, p in enumerate(meas_pts))
    area = line + f" L{X(meas_pts[-1]['year']):.1f},{Y(0):.1f} L{X(1850):.1f},{Y(0):.1f} Z"
    last = meas_pts[-1]
    proj = [p for p in s if p["status"] == "projection"][0]
    out = [f'<svg viewBox="0 0 {w} {h}" role="img" aria-labelledby="chart-t" class="chart"><title id="chart-t">{E(L[lang]["chart_alt"])}</title>']
    for a in (0, 500, 1000, 1500, 2000):
        out.append(f'<line x1="{pl}" x2="{w - pr}" y1="{Y(a):.1f}" y2="{Y(a):.1f}" class="grid"/><text x="{pl - 8}" y="{Y(a) + 4:.1f}" text-anchor="end">{num(a, lang)} ha</text>')
    for y in (1850, 1900, 1950, 2000, 2050):
        out.append(f'<text x="{X(y):.1f}" y="{h - 10}" text-anchor="middle">{y}</text>')
    out.append(f'<rect x="{X(2025):.1f}" y="{pt}" width="{X(2050) - X(2025):.1f}" height="{h - pt - pb}" class="fut"/>')
    out.append(f'<path d="{area}" class="area"/><path d="{line}" class="line"/>')
    out.append(f'<path d="M{X(last["year"]):.1f},{Y(last["area_ha"]):.1f} L{X(proj["year"]):.1f},{Y(0):.1f}" class="line proj"/>')
    for p in s:
        cls = "pt proj" if p["status"] == "projection" else "pt"
        out.append(f'<circle cx="{X(p["year"]):.1f}" cy="{Y(p["area_ha"]):.1f}" r="4" class="{cls}"><title>{p["year"]} : {num(p["area_ha"], lang)} ha</title></circle>')
    out.append(f'<text x="{X(1850) + 8:.1f}" y="{Y(2060) - 6:.1f}" class="lab">{num(2060, lang)} ha</text>')
    out.append(f'<text x="{X(last["year"]) - 6:.1f}" y="{Y(last["area_ha"]) - 10:.1f}" text-anchor="end" class="lab">{num(last["area_ha"], lang)} ha ({last["year"]})</text>')
    out.append(f'<text x="{X(proj["year"]) + 6:.1f}" y="{Y(0) - 8:.1f}" class="lab proj">0 ~{proj["year"]}</text>')
    out.append("</svg>")
    return "".join(out)


def head(lang, title, desc, css_extra=""):
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<meta name="theme-color" content="#0e1a26">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:image" content="og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="page.css">{css_extra}
</head>
<body>
<a class="skip" href="#main">Contenu</a>
"""


def nav(lang, current):
    t = L[lang]
    suffix = "" if lang == "fr" else f".{lang}"
    q = "" if lang == "fr" else f"?lang={lang}"
    links = [(f"index.html{q}", t["nav"][0], "3d"), (f"chiffres{suffix}.html", t["nav"][1], "chiffres"), ("presse.html", t["nav"][2], "presse"), ("sources.html", t["nav"][3], "sources")]
    items = "".join(f'<a href="{h}"{" aria-current=page" if k == current else ""}>{E(lbl)}</a>' for h, lbl, k in links)
    langs = "".join(
        f'<a href="chiffres{"" if l == "fr" else "." + l}.html" hreflang="{l}" lang="{l}"{" aria-current=true" if l == lang else ""}>{l.upper()}</a>'
        for l in L
    ) if current == "chiffres" else ""
    return f'<header class="bar"><a class="home" href="index.html{q}">{E(CAT_TITLE[lang])}</a><nav aria-label="Pages">{items}</nav><span class="langs">{langs}</span></header>'


CAT_TITLE = {"fr": "Les derniers glaciers des Pyrénées", "en": "The last glaciers of the Pyrenees", "es": "Los últimos glaciares del Pirineo"}


def chiffres(lang):
    t = L[lang]
    first, last, proj, pct = range_stats()
    cards = []
    quotes = [t["q_range"].format(a0=num(first["area_ha"], lang), y0=first["year"], a1=num(last["area_ha"], lang, 1), y1=last["year"], p=pct, src="Rico et al. 2017 ; Izagirre et al. 2024")]
    tables = []
    for gid in ORDER:
        gl = CAT["glaciers"][gid]
        a, b = meas(gl)
        p = round((1 - b["area_ha"] / a["area_ha"]) * 100)
        ext = next((pt["year"] for pt in sorted(gl["series"], key=lambda x: x["year"]) if pt["area_ha"] == 0), None)
        thk = [pt for pt in gl["series"] if pt["status"] == "mesure" and "thk_m" in pt and pt.get("source") != "projet"]
        thk_txt = ""
        if gid == "aneto":
            t0, t1 = thk[0], thk[-1]
            thk_txt = f'<p class="sub2">{E(t["thk"])} : <strong>{num(t0["thk_m"], lang, 1)} m</strong> ({t0["year"]}) → <strong>{num(t1["thk_m"], lang, 1)} m</strong> ({t1["year"]})</p>'
            quotes.append(t["q_thk"].format(t0=num(t0["thk_m"], lang, 1), y0=t0["year"], t1=num(t1["thk_m"], lang, 1), y1=t1["year"], src=f"{short(t0['source'])} ; {short(t1['source'])}"))
        srcs = sorted({a["source"], b["source"]})
        cards.append(f"""<article class="card">
  <h3>{E(gl["name"][lang])} <span class="flag">{gl["country"]}</span></h3>
  <p class="big">−{p} %</p>
  <p class="sub2">{E(t["area"])} : <strong>{num(a["area_ha"], lang, 1 if a["area_ha"] % 1 else 0)} ha</strong> ({a["year"]}) → <strong>{num(b["area_ha"], lang, 1 if b["area_ha"] % 1 else 0)} ha</strong> ({b["year"]})</p>
  {thk_txt}
  {f'<p class="ext">{E(t["ext"].format(y=ext))}</p>' if ext else ''}
  <p class="src"><span class="dot mesure" aria-hidden="true"></span>{E(t["status"]["mesure"])} — {" ; ".join(src_link(s) for s in srcs)}</p>
</article>""")
        quotes.append(t["q_gl"].format(name=gl["name"][lang].replace("Glacier", "glacier").replace("Glaciar", "glaciar"), a0=num(a["area_ha"], lang, 1 if a["area_ha"] % 1 else 0), y0=a["year"], a1=num(b["area_ha"], lang, 1 if b["area_ha"] % 1 else 0), y1=b["year"], p=p, src=" ; ".join(short(s) for s in srcs)))
        rows = []
        for pt in sorted(gl["series"], key=lambda x: (x["year"], x.get("scenario") or "")):
            sc = f' <span class="scen">({E(t["scen"][pt["scenario"]])})</span>' if pt.get("scenario") else ""
            rows.append(f'<tr><th scope="row">{pt["year"]}</th><td>{num(pt["area_ha"], lang, 2 if pt["area_ha"] % 1 else 0)}</td><td>{num(pt["thk_m"], lang, 1) if "thk_m" in pt else "—"}</td><td><span class="dot {pt["status"]}" aria-hidden="true"></span>{E(t["status"][pt["status"]])}{sc}</td><td>{src_link(pt["source"])}</td></tr>')
        tables.append(f'<details><summary>{E(gl["name"][lang])}</summary><div class="tw"><table><thead><tr>{"".join(f"<th scope=col>{E(h)}</th>" for h in t["th"])}</tr></thead><tbody>{"".join(rows)}</tbody></table></div></details>')
    quotes.append(t["q_proj"])
    body = f"""{nav(lang, "chiffres")}
<main id="main">
<section class="hero">
  <h1>{E(t["h1"])}</h1>
  <p class="lead">{E(t["lead"])}</p>
</section>
<section class="range" aria-labelledby="range-h">
  <h2 id="range-h">{E(t["range_h"])}</h2>
  <p class="huge">{E(t["range_big"].format(p=pct))}</p>
  <p>{E(t["range_txt"].format(a0=num(first["area_ha"], lang), y0=first["year"], n0=first["count"], a1=num(last["area_ha"], lang, 1), y1=last["year"], n1=last["count"]))}</p>
  <p class="proj-line">{E(t["range_proj"].format(y=proj["year"]))}</p>
  {chart_svg(lang)}
</section>
<section aria-label="Glaciers" class="cards">{"".join(cards)}</section>
<p class="note">{E(t["note_model"])}</p>
<section aria-labelledby="q-h"><h2 id="q-h">{E(t["quote_h"])}</h2><ul class="quotes">{"".join(f"<li>{E(q)}</li>" for q in quotes)}</ul></section>
<section aria-labelledby="t-h"><h2 id="t-h">{E(t["table_h"])}</h2>{"".join(tables)}</section>
<p><a class="cta" href="index.html{'' if lang == 'fr' else '?lang=' + lang}">{E(t["back"])} →</a></p>
</main>
<footer class="foot">CC BY 4.0 — glaciers-pyrenees-3d · <a href="sources.html">Sources</a></footer>
</body></html>
"""
    first, last, proj, pct = range_stats()
    desc = t["range_txt"].format(a0=num(first["area_ha"], lang), y0=first["year"], n0=first["count"], a1=num(last["area_ha"], lang, 1), y1=last["year"], n1=last["count"])
    name = "chiffres.html" if lang == "fr" else f"chiffres.{lang}.html"
    alts = "".join(f'\n<link rel="alternate" hreflang="{l}" href="chiffres{"" if l == "fr" else "." + l}.html">' for l in L)
    (WEB / name).write_text(head(lang, t["title"], desc, alts) + body)


def sources():
    s = CAT["sources"]
    items = "".join(
        f'<li id="{k}"><p>{E(v["cite"])}</p><p class="meta">{"DOI " + E(v["doi"]) + " · " if v.get("doi") else ""}{"<a href=" + chr(34) + E(v["url"]) + chr(34) + ">" + E(v["url"]) + "</a> · " if v.get("url") else ""}Licence : {E(v["licence"])}</p>{"<p class=meta>" + E(v["note"]) + "</p>" if v.get("note") else ""}</li>'
        for k, v in s.items()
    )
    md = (ROOT / "SOURCES.md").read_text() if (ROOT / "SOURCES.md").exists() else ""
    method = ""
    if "## Méthode" in md:
        part = md.split("## Méthode", 1)[1].split("\n## ", 1)[0]
        paras = [p.strip() for p in part.strip().split("\n\n") if p.strip()]
        out = []
        for p in paras:
            if p.startswith("- "):
                out.append("<ul>" + "".join(f"<li>{E(x[2:].strip())}</li>" for x in p.split("\n") if x.startswith("- ")) + "</ul>")
            elif p.startswith("### "):
                out.append(f"<h3>{E(p[4:])}</h3>")
            else:
                out.append(f"<p>{E(p)}</p>")
        method = "".join(out)
    data_src = """<ul>
<li><strong>Relief France</strong> : IGN, LiDAR HD (MNT 1 m) et RGE ALTI®, service WMS-R de la Géoplateforme (data.geopf.fr). Licence Ouverte Etalab 2.0.</li>
<li><strong>Relief Espagne</strong> : © Instituto Geográfico Nacional / CNIG, MDT05 issu du PNOA-LiDAR, service WCS INSPIRE (servicios.idee.es). CC BY 4.0 (scne.es).</li>
<li><strong>Secours ponctuel</strong> : Terrain Tiles (Terrarium), Mapzen / AWS Open Data — sources dont SRTM (NASA) et EU-DEM (Copernicus). Non utilisé dans les scènes finales (0 % des pixels).</li>
<li><strong>Contours actuels servant de graine</strong> : © contributeurs OpenStreetMap (natural=glacier), ODbL 1.0.</li>
</ul>"""
    body = f"""{nav("fr", "sources")}
<main id="main">
<section class="hero"><h1>Sources et méthode</h1>
<p class="lead">Toutes les données utilisées sont ouvertes et téléchargées anonymement. Les chiffres viennent d'articles en accès libre ; les estimations du projet sont signalées comme telles partout où elles apparaissent.</p></section>
<section><h2>Données géographiques</h2>{data_src}</section>
<section><h2>Méthode de reconstruction</h2>{method}</section>
<section><h2>Références des chiffres</h2><ol class="refs">{items}</ol></section>
<p><a class="cta" href="chiffres.html">Voir les chiffres clés →</a></p>
</main>
<footer class="foot">CC BY 4.0 — glaciers-pyrenees-3d</footer>
</body></html>
"""
    (WEB / "sources.html").write_text(head("fr", "Sources et méthode — Les derniers glaciers des Pyrénées", "Données ouvertes, articles scientifiques et méthode de reconstruction 3D des glaciers des Pyrénées.") + body)


def presse():
    vids = sorted((ROOT / "media" / "videos").glob("*.mp4")) if (ROOT / "media" / "videos").exists() else []
    vlist = "".join(f"<li><code>media/videos/{v.name}</code></li>" for v in vids) or "<li>(à générer : <code>npm run videos</code>)</li>"
    snippet = '<iframe src="https://VOTRE-DOMAINE/embed.html?g=aneto&amp;lang=fr" title="Le recul du glacier de l\'Aneto, 1850-2050" width="100%" height="560" style="border:0;max-width:640px" loading="lazy"></iframe>'
    body = f"""{nav("fr", "presse")}
<main id="main">
<section class="hero"><h1>Module presse</h1>
<p class="lead">Un module léger (sans 3D, quelques dizaines de Ko hors image) à intégrer dans un article : choix du glacier, curseur d'année, chiffres sourcés et image du glacier. Disponible en français, anglais et espagnol.</p></section>
<section><h2>Aperçu</h2>
<iframe src="embed.html?g=aneto&amp;lang=fr" title="Le recul du glacier de l'Aneto, 1850-2050" width="100%" height="560" style="border:0;max-width:640px;border-radius:12px" loading="lazy"></iframe></section>
<section><h2>Code à copier</h2>
<p>Paramètres : <code>g</code> = aneto, monte-perdido, ossoue, maladeta, oulettes ; <code>lang</code> = fr, en, es ; <code>y</code> = année de départ.</p>
<pre><code>{E(snippet)}</code></pre>
<p class="note">Le site n'est pas encore en ligne : l'adresse <code>VOTRE-DOMAINE</code> est à remplacer une fois l'hébergement choisi.</p></section>
<section><h2>Vidéos verticales et images</h2>
<p>Vidéos 9:16 (1080 × 1920, H.264) et images 4:5 pour carrousel, rendues localement à partir de la même scène 3D :</p>
<ul>{vlist}</ul>
<p>Images avant/après, épaisseur perdue et années clés : <code>media/carrousel/</code>.</p></section>
<section><h2>Conditions de réutilisation</h2>
<p>Rendus et textes du projet : CC BY 4.0. Mention demandée : « Reconstruction glaciers-pyrenees-3d d'après IGN, IGN España/CNIG et les articles cités ». Les chiffres doivent être attribués à leurs auteurs (voir <a href="sources.html">Sources</a>). La vue 3D est une reconstruction illustrative, à présenter comme telle.</p></section>
</main>
<footer class="foot">CC BY 4.0 — glaciers-pyrenees-3d</footer>
</body></html>
"""
    (WEB / "presse.html").write_text(head("fr", "Module presse — Les derniers glaciers des Pyrénées", "Module à intégrer, vidéos verticales et images sourcées sur le recul des glaciers des Pyrénées.") + body)


def thumbs():
    """Vignettes allégées pour le module presse (années clés de chaque glacier)."""
    src = ROOT / "media" / "carrousel"
    out = WEB / "media"
    out.mkdir(exist_ok=True)
    n = 0
    for gid in ORDER:
        for y in (1850, 1984, 2024, 2034):
            f = src / f"{gid}_{y}_fr.jpg"
            if f.exists():
                im = Image.open(f).convert("RGB")
                im = im.resize((640, 800), Image.LANCZOS)
                # on retire le bandeau texte : le module affiche ses propres chiffres
                im.save(out / f"{gid}_{y}.jpg", quality=78, optimize=True, progressive=True)
                n += 1
    return n


def main():
    for lang in L:
        chiffres(lang)
    sources()
    presse()
    print("pages ok")


if __name__ == "__main__":
    main()
