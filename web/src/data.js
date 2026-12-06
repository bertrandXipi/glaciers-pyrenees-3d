// Chargement des données et calculs sur les séries publiées (partagé par toutes les pages).

export const YEAR_MIN = 1850;
export const YEAR_MAX = 2050;
export const GLACIER_ORDER = ['aneto', 'monte-perdido', 'ossoue', 'maladeta', 'oulettes'];

export async function loadCatalog(base = 'data/') {
  const r = await fetch(base + 'glaciers.json');
  if (!r.ok) throw new Error('glaciers.json ' + r.status);
  return r.json();
}

/** Points de la série valables pour un scénario (les points sans scénario valent pour tous). */
export function seriesFor(gl, scenario, key = 'area_ha') {
  return gl.series
    .filter((p) => key in p && (!p.scenario || p.scenario === scenario))
    .sort((a, b) => a.year - b.year);
}

export function interp(gl, year, scenario, key = 'area_ha') {
  const pts = seriesFor(gl, scenario, key);
  if (!pts.length) return null;
  if (year <= pts[0].year) return pts[0][key];
  if (year >= pts[pts.length - 1].year) return pts[pts.length - 1][key];
  for (let i = 1; i < pts.length; i++) {
    if (year <= pts[i].year) {
      const a = pts[i - 1], b = pts[i];
      const t = (year - a.year) / (b.year - a.year);
      return a[key] + (b[key] - a[key]) * t;
    }
  }
  return null;
}

/** Statut à afficher pour une année : le point publié exact, sinon « interpolé entre A et B ». */
export function statusAt(gl, year, scenario) {
  const pts = seriesFor(gl, scenario, 'area_ha');
  const y = Math.round(year);
  const exact = pts.find((p) => p.year === y);
  if (exact) return { kind: exact.status, point: exact };
  let a = pts[0], b = pts[pts.length - 1];
  for (let i = 1; i < pts.length; i++) {
    if (y < pts[i].year) { a = pts[i - 1]; b = pts[i]; break; }
  }
  const future = a.status.startsWith('projection') || b.status.startsWith('projection');
  return { kind: 'interp', a, b, future };
}

export function lossSince1850(gl, year, scenario) {
  const a0 = interp(gl, 1850, scenario);
  const a = interp(gl, year, scenario);
  return a0 > 0 ? 1 - a / a0 : 0;
}

/** Première année (pas d'un an) où la surface tombe à zéro. */
export function extinctionYear(gl, scenario) {
  for (let y = 2024; y <= 2050; y++) if (interp(gl, y, scenario) <= 0.0001) return y;
  return null;
}

export function rangeSeries(cat) {
  return cat.range.series;
}

/** Décode une image PNG en octets RGBA bruts, sans gestion de couleur. */
export async function loadPixels(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const blob = await r.blob();
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bmp.width, bmp.height) : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
  return { data: d, width: bmp.width, height: bmp.height };
}

export async function loadScene(id, base = 'data/') {
  const meta = await (await fetch(`${base}${id}/meta.json`)).json();
  const [dem, ice] = await Promise.all([loadPixels(`${base}${id}/dem.png`), loadPixels(`${base}${id}/ice.png`)]);
  const n = meta.n;
  const bed = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const o = i * 4;
    bed[i] = dem.data[o] * 256 + dem.data[o + 1] + dem.data[o + 2] / 256 - 32768;
  }
  const epochs = meta.epochs.map((e, k) => {
    const h = new Float32Array(n * n);
    const off = k * n * n;
    for (let i = 0; i < n * n; i++) {
      const o = (off + i) * 4;
      h[i] = (ice.data[o] * 256 + ice.data[o + 1]) / 100;
    }
    return { ...e, h };
  });
  return { meta, bed, epochs };
}

/** Épaisseur de glace interpolée pour une année et un scénario. */
export function iceAt(scene, year, scenario, out) {
  const list = scene.epochs.filter((e) => !e.scenario || e.scenario === scenario);
  let a = list[0], b = list[list.length - 1];
  if (year <= a.year) b = a;
  else if (year >= b.year) a = b;
  else {
    for (let i = 1; i < list.length; i++) {
      if (year <= list[i].year) { a = list[i - 1]; b = list[i]; break; }
    }
  }
  const t = b.year === a.year ? 0 : (year - a.year) / (b.year - a.year);
  const n = a.h.length;
  const res = out || new Float32Array(n);
  for (let i = 0; i < n; i++) res[i] = a.h[i] + (b.h[i] - a.h[i]) * t;
  return res;
}
