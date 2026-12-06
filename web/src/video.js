// Mode « tournage » : rendu image par image, piloté par pipeline/render_videos.mjs.
// window.__setup({ kind, glacier, lang, w, h, fps, seconds }) puis window.__frame(i) pour chaque image.
import { Vector3 } from 'three';
import { T, fmt } from './i18n.js';
import { loadCatalog, loadScene, interp, lossSince1850, GLACIER_ORDER } from './data.js';
import { Terrain } from './terrain.js';
import { VIEWS_V } from './views.js';

const $ = (s) => document.querySelector(s);
let cat, terrain, cfg, scenes = {}, current;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const clamp01 = (x) => Math.max(0, Math.min(1, x));

async function useScene(sid) {
  if (!scenes[sid]) scenes[sid] = await loadScene(sid);
  if (current !== sid) { terrain.setScene(scenes[sid]); current = sid; }
}

function camFor(g, k, aspect) {
  const m = scenes[cat.glaciers[g].scene].meta.glaciers[g];
  const v = VIEWS_V[g];
  const x = m.lia[0] * 0.6 + m.ref[0] * 0.4, y = m.lia[1] * 0.6 + m.ref[1] * 0.4;
  const target = terrain.toWorld(x, y, terrain.heightAt(x, y));
  const az = ((v.az - v.sweep / 2 + v.sweep * k) * Math.PI) / 180;
  const el = ((v.el + 6 - 8 * k) * Math.PI) / 180;
  const portrait = aspect < 1 ? Math.pow(1 / aspect, 0.55) : 1;
  const dist = v.dist * portrait * (1.0 - 0.45 * k);
  const pos = target.clone().add(new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(dist));
  return { target, pos };
}

// Déroulé d'un plan glacier : [0, 1] → année
function yearAt(u) {
  // 0-6 % : 1850 tenu ; 6-74 % : 1850 → 2024 ; 74-90 % : 2024 → 2050 ; 90-100 % : 2050 tenu
  if (u < 0.06) return 1850;
  if (u < 0.74) return 1850 + (2024 - 1850) * ease((u - 0.06) / 0.68);
  if (u < 0.9) return 2024 + (2050 - 2024) * smooth((u - 0.74) / 0.16);
  return 2050;
}

function overlay(g, year, opts = {}) {
  const tx = T[cfg.lang];
  const gl = cat.glaciers[g];
  const area = Math.max(0, interp(gl, year, 'engage'));
  const loss = lossSince1850(gl, year, 'engage');
  $('#v-name').textContent = gl.name[cfg.lang];
  $('#v-peak').textContent = gl.peak[cfg.lang];
  $('#v-year').textContent = Math.round(year);
  $('#v-area').textContent = area < 0.05 ? tx.noIce : `${fmt(cfg.lang, area, area < 10 ? 1 : 0)} ha`;
  $('#v-loss').textContent = loss < 0.005 ? '' : `−${fmt(cfg.lang, loss * 100, 0)} % ${tx.lostShort}`;
  const proj = year > 2025;
  $('#v-tag').textContent = proj ? tx.status.projection.toUpperCase() : '';
  $('#v-tag').hidden = !proj;
  $('#v-bar-fill').style.width = `${((year - 1850) / 200) * 100}%`;
  $('#v-end').style.opacity = opts.end || 0;
}

async function frameGlacier(g, u, aspect) {
  await useScene(cat.glaciers[g].scene);
  const y = yearAt(u);
  terrain.set({ year: y, scenario: 'engage', ghost: true, line: true, mode: 0 });
  const c = camFor(g, smooth(u), aspect);
  terrain.camera.position.copy(c.pos);
  terrain.camera.lookAt(c.target);
  overlay(g, y);
  return y;
}

window.__setup = async (o) => {
  cfg = { kind: 'glacier', glacier: 'aneto', lang: 'fr', fps: 30, seconds: 24, ...o };
  document.documentElement.lang = cfg.lang;
  document.body.dataset.kind = cfg.kind;
  document.querySelector('.ov').style.display = cfg.clean ? 'none' : '';
  cat = cat || await loadCatalog();
  const tx = T[cfg.lang];
  $('#v-title').textContent = tx.title;
  $('#v-credit').textContent = cfg.lang === 'fr'
    ? 'Relief : IGN (LiDAR HD), IGN España (MDT05). Surfaces : Rico 2017, Marti 2015, López-Moreno 2016 & 2025, Vidaller 2023. Reconstruction 3D illustrative.'
    : cfg.lang === 'es'
      ? 'Relieve: IGN Francia (LiDAR HD), IGN España (MDT05). Superficies: Rico 2017, Marti 2015, López-Moreno 2016 y 2025, Vidaller 2023. Reconstrucción 3D ilustrativa.'
      : 'Terrain: IGN France (LiDAR HD), IGN Spain (MDT05). Areas: Rico 2017, Marti 2015, López-Moreno 2016 & 2025, Vidaller 2023. Illustrative 3D reconstruction.';
  const endTxt = { fr: ['Plus aucun glacier', 'dans les Pyrénées vers 2034'], en: ['No glaciers left', 'in the Pyrenees by ~2034'], es: ['Ningún glaciar', 'en el Pirineo hacia 2034'] }[cfg.lang];
  $('#v-end-1').textContent = endTxt[0];
  $('#v-end-2').textContent = endTxt[1];
  $('#v-end-3').textContent = { fr: 'Projection López-Moreno et al. 2025, Annals of Glaciology', en: 'Projection: López-Moreno et al. 2025, Annals of Glaciology', es: 'Proyección: López-Moreno et al. 2025, Annals of Glaciology' }[cfg.lang];
  if (!terrain) {
    terrain = new Terrain($('#c'), { preserve: true, segments: 511 });
    terrain.controls.enabled = false;
  }
  terrain.resize();
  if (cfg.kind === 'still') {
    await useScene(cat.glaciers[cfg.glacier].scene);
  } else if (cfg.kind === 'glacier') {
    await useScene(cat.glaciers[cfg.glacier].scene);
  } else {
    for (const s of Object.keys(cat.scenes)) scenes[s] = await loadScene(s);
  }
  return true;
};

/** Rend l'image i. Retourne quand le rendu GPU est terminé. */
window.__frame = async (i) => {
  const total = Math.round(cfg.fps * cfg.seconds);
  const u = clamp01(i / (total - 1));
  const aspect = terrain.camera.aspect;
  if (cfg.kind === 'glacier') {
    await frameGlacier(cfg.glacier, u, aspect);
    $('#v-end').style.opacity = 0;
  } else if (cfg.kind === 'all') {
    // tous les glaciers : un plan par glacier, puis carton final
    const order = GLACIER_ORDER;
    const endShare = 0.14;
    if (u < 1 - endShare) {
      const k = u / (1 - endShare) * order.length;
      const gi = Math.min(order.length - 1, Math.floor(k));
      const uu = k - gi;
      await frameGlacier(order[gi], uu, aspect);
      // fondu entre plans
      const f = Math.min(smooth(uu / 0.06), smooth((1 - uu) / 0.06));
      $('#v-fade').style.opacity = 1 - f;
      $('#v-end').style.opacity = 0;
    } else {
      await frameGlacier(order[order.length - 1], 1, aspect);
      $('#v-fade').style.opacity = 0.75;
      $('#v-end').style.opacity = smooth((u - (1 - endShare)) / 0.04);
    }
  } else if (cfg.kind === 'still') {
    await useScene(cat.glaciers[cfg.glacier].scene);
    const c = camFor(cfg.glacier, 0.5, aspect);
    terrain.camera.position.copy(c.pos);
    terrain.camera.lookAt(c.target);
    terrain.set({ year: cfg.year, yearB: cfg.yearB ?? 1850, split: cfg.split ?? null, mode: cfg.mode || 0, ghost: cfg.ghost ?? true });
    overlay(cfg.glacier, cfg.year);
    $('#v-end').style.opacity = 0;
  }
  terrain.render();
  await new Promise((r) => requestAnimationFrame(() => r()));
  return true;
};
