// Page principale : explorateur 3D.
import { Vector3 } from 'three';
import { T, LANGS, pickLang, fmt } from './i18n.js';
import {
  loadCatalog, loadScene, interp, statusAt, lossSince1850, extinctionYear, GLACIER_ORDER, YEAR_MIN, YEAR_MAX, seriesFor,
} from './data.js';
import { Terrain, webgl2Available } from './terrain.js';
import { sparkline } from './chart.js';

import { VIEWS } from './views.js';

const $ = (s, r = document) => r.querySelector(s);
const params = new URLSearchParams(location.search);
const state = {
  lang: pickLang(),
  glacier: GLACIER_ORDER.includes(params.get('g')) ? params.get('g') : 'aneto',
  year: clampYear(+params.get('y') || 2024),
  yearB: 1850,
  scenario: params.get('s') === 'rcp45' ? 'rcp45' : 'engage',
  mode: params.get('mode') === 'loss' ? 1 : 0,
  ghost: params.get('ghost') !== '0',
  compare: params.get('cmp') === '1',
  playing: false,
  cinema: false,
};
let cat, terrain, sceneId, sceneCache = {};

function clampYear(y) { return Math.max(YEAR_MIN, Math.min(YEAR_MAX, Math.round(y))); }
const t = () => T[state.lang];

function glName(id) { return cat.glaciers[id].name[state.lang]; }

// ------------------------------------------------------------------ textes statiques
function applyTexts() {
  const tx = t();
  document.documentElement.lang = state.lang;
  document.title = `${tx.title} — 3D 1850 → 2050`;
  document.querySelectorAll('[data-t]').forEach((el) => {
    const v = tx[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  document.querySelectorAll('a[href^="chiffres"]').forEach((a) => { a.href = state.lang === 'fr' ? 'chiffres.html' : `chiffres.${state.lang}.html`; });
  const sc = $('#scenario');
  sc.innerHTML = ['engage', 'rcp45'].map((k) => `<option value="${k}">${tx.scen[k]}</option>`).join('');
  sc.value = state.scenario;
  buildPicker();
  updateUI();
}

function buildPicker() {
  const box = $('#picker');
  box.innerHTML = '';
  GLACIER_ORDER.forEach((id, i) => {
    const gl = cat.glaciers[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pick';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(id === state.glacier));
    b.tabIndex = id === state.glacier ? 0 : -1;
    b.dataset.id = id;
    b.innerHTML = `<span class="pick-name">${gl.short}</span><span class="pick-flag" aria-hidden="true">${gl.country}</span><span class="visually-hidden"> — ${gl.name[state.lang]}</span>`;
    b.addEventListener('click', () => selectGlacier(id));
    b.addEventListener('keydown', (e) => {
      const k = GLACIER_ORDER.indexOf(state.glacier);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); selectGlacier(GLACIER_ORDER[(k + 1) % GLACIER_ORDER.length], true); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); selectGlacier(GLACIER_ORDER[(k + GLACIER_ORDER.length - 1) % GLACIER_ORDER.length], true); }
    });
    box.appendChild(b);
  });
}

// ------------------------------------------------------------------ panneau de chiffres
function updateUI() {
  const tx = t();
  const gl = cat.glaciers[state.glacier];
  const y = state.year;
  const area = Math.max(0, interp(gl, y, state.scenario, 'area_ha'));
  const thk = interp(gl, y, state.scenario, 'thk_m');
  const loss = lossSince1850(gl, y, state.scenario);
  const st = statusAt(gl, y, state.scenario);
  $('#year-out').textContent = y;
  $('#year').value = y;
  $('#year').setAttribute('aria-valuetext', `${y}`);
  $('#g-name').textContent = gl.name[state.lang];
  $('#g-peak').textContent = gl.peak[state.lang];
  if (area < 0.05) {
    $('#s-area').textContent = tx.noIce;
    $('#s-thk').textContent = '—';
  } else {
    $('#s-area').textContent = `${fmt(state.lang, area, area < 10 ? 1 : 0)} ha`;
    $('#s-thk').textContent = thk != null ? `${fmt(state.lang, thk, 0)} m` : '—';
  }
  $('#s-loss').textContent = loss < 0.005 ? '0 %' : `−${fmt(state.lang, loss * 100, 0)} %`;
  $('#s-loss-label').textContent = tx.lost;
  // statut et source
  const chip = $('#s-status');
  let kind = st.kind, srcKey = st.point ? st.point.source : null, label;
  if (kind === 'interp') {
    label = `${tx.status.interp} ${tx.between(st.a.year, st.b.year)}`;
    kind = st.future ? 'projection' : 'interp';
  } else label = tx.status[kind];
  chip.textContent = label;
  chip.dataset.kind = kind;
  const src = srcKey && cat.sources[srcKey];
  const sEl = $('#s-source');
  if (src) {
    sEl.hidden = false;
    sEl.innerHTML = `${tx.source} : <a href="${src.url || 'sources.html'}" rel="noopener" target="_blank">${shortCite(src.cite)}</a>`;
  } else sEl.hidden = true;
  const note = st.point && st.point.note;
  $('#s-note').textContent = note && state.lang === 'fr' ? note : '';
  // extinction
  const ext = extinctionYear(gl, state.scenario);
  $('#s-ext').textContent = ext ? `${tx.noIceLong} : ~${ext}` : '';
  // courbe
  $('#spark').innerHTML = sparkline(gl, state.scenario, y, state.lang);
  // légende
  $('#legend').dataset.mode = state.mode ? 'loss' : 'ice';
  $('#legend-title').textContent = state.mode ? tx.legendLoss : tx.legendIce;
  // boutons
  $('#play').setAttribute('aria-label', state.playing ? tx.pause : tx.play);
  $('#play').dataset.state = state.playing ? 'pause' : 'play';
  $('#mode-loss').setAttribute('aria-pressed', String(!!state.mode));
  $('#ghost').setAttribute('aria-pressed', String(state.ghost));
  $('#compare').setAttribute('aria-pressed', String(state.compare));
  $('#cinema').setAttribute('aria-pressed', String(state.cinema));
  $('#cinema-label').textContent = state.cinema ? tx.stopCinema : tx.cinema;
  $('#scen-row').hidden = false;
  document.querySelectorAll('#picker .pick').forEach((b) => {
    const on = b.dataset.id === state.glacier;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  $('#split-label-l').textContent = state.yearB;
  $('#split-label-r').textContent = y;
  $('#compare-year-row').hidden = !state.compare;
  $('#yearB-out').textContent = state.yearB;
  if (terrain) $('#view').setAttribute('aria-label', tx.canvasLabel(gl.name[state.lang], y));
  // ligne de chaîne entière
  const rs = cat.range.series;
  const first = rs[0], lastMeas = [...rs].reverse().find((p) => p.status === 'mesure');
  $('#range-line').textContent = `${tx.rangeTitle} : ${fmt(state.lang, first.area_ha, 0)} ha (${first.year}) → ${fmt(state.lang, lastMeas.area_ha, 0)} ha (${lastMeas.year}), −${fmt(state.lang, (1 - lastMeas.area_ha / first.area_ha) * 100, 0)} %`;
  syncURL();
}

function shortCite(c) {
  const m = c.match(/^([^,(]+?)(?:,| et al\.| and)[^(]*\((\d{4}[a-z]?)\)/);
  if (m) return `${m[1].trim()} et al. ${m[2]}`.replace(' et al.', state.lang === 'fr' ? ' et al.' : ' et al.');
  return c.slice(0, 60) + '…';
}

let urlTimer;
function syncURL() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const p = new URLSearchParams();
    p.set('g', state.glacier); p.set('y', state.year);
    if (state.lang !== 'fr') p.set('lang', state.lang);
    if (state.scenario !== 'engage') p.set('s', state.scenario);
    if (state.mode) p.set('mode', 'loss');
    if (!state.ghost) p.set('ghost', '0');
    if (state.compare) p.set('cmp', '1');
    history.replaceState(null, '', `${location.pathname}?${p}`);
  }, 250);
}

// ------------------------------------------------------------------ 3D
function viewFor(id) {
  const m = sceneCache[cat.glaciers[id].scene].meta;
  const g = m.glaciers[id];
  const v = VIEWS[id];
  const [x, y] = [(g.lia[0] * 0.6 + g.ref[0] * 0.4), (g.lia[1] * 0.6 + g.ref[1] * 0.4)];
  const z = terrain ? terrain.heightAt(x, y) : g.zmax;
  const target = terrain.toWorld(x, y, z);
  const az = (v.az * Math.PI) / 180, el = (v.el * Math.PI) / 180;
  const asp = terrain ? terrain.camera.aspect : 1.5;
  const dist = v.dist * (asp < 1.2 ? Math.pow(1.2 / asp, 0.75) : 1);
  const pos = target.clone().add(new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(dist));
  return { target, pos, x, y };
}

async function ensureScene(id) {
  if (!sceneCache[id]) sceneCache[id] = await loadScene(id);
  return sceneCache[id];
}

async function selectGlacier(id, focus) {
  state.glacier = id;
  stopCinema();
  updateUI();
  if (focus) document.querySelector(`#picker [data-id="${id}"]`)?.focus();
  if (!terrain) return;
  const sid = cat.glaciers[id].scene;
  if (sid !== sceneId) {
    $('#stage').setAttribute('aria-busy', 'true');
    const sc = await ensureScene(sid);
    sceneId = sid;
    terrain.setScene(sc);
    terrain.set({ year: state.year, scenario: state.scenario });
    const v = viewFor(id);
    await terrain.flyTo(v.target, v.pos, 0);
    $('#stage').setAttribute('aria-busy', 'false');
    buildLabels();
  } else {
    const v = viewFor(id);
    await terrain.flyTo(v.target, v.pos, 1300);
  }
}

function buildLabels() {
  const box = $('#labels');
  box.innerHTML = '';
  const meta = sceneCache[sceneId].meta;
  for (const id of Object.keys(meta.glaciers)) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'label';
    el.dataset.id = id;
    el.textContent = cat.glaciers[id].short;
    el.tabIndex = -1;
    el.setAttribute('aria-hidden', 'true');
    el.addEventListener('click', () => selectGlacier(id));
    box.appendChild(el);
  }
}

function placeLabels() {
  if (!sceneId) return;
  const meta = sceneCache[sceneId].meta;
  const r = terrain.canvas.getBoundingClientRect();
  document.querySelectorAll('#labels .label').forEach((el) => {
    const g = meta.glaciers[el.dataset.id];
    const [x, y] = g.lia;
    const p = terrain.toWorld(x, y, terrain.heightAt(x, y) + 60).project(terrain.camera);
    const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
    el.style.opacity = vis ? 1 : 0;
    el.style.transform = `translate(${((p.x + 1) / 2) * r.width}px, ${((1 - p.y) / 2) * r.height}px) translate(-50%, -100%)`;
    el.classList.toggle('on', el.dataset.id === state.glacier);
  });
}

// ------------------------------------------------------------------ temps, lecture, survol
function setYear(y) {
  state.year = clampYear(y);
  if (terrain) terrain.set({ year: state.year });
  updateUI();
}

let lastT = 0;
function onFrame(now) {
  const dt = Math.min(0.1, (now - (lastT || now)) / 1000);
  lastT = now;
  if (state.playing || state.cinema) {
    const speed = state.cinema ? 9 : 12; // années par seconde
    playYear += dt * speed;
    if (playYear >= YEAR_MAX) {
      playYear = YEAR_MAX;
      if (!state.cinema) { state.playing = false; updateUI(); }
    }
    const y = clampYear(playYear);
    if (terrain) terrain.set({ year: Math.min(YEAR_MAX, playYear) });
    if (y !== state.year) { state.year = y; updateUI(); }
  }
  if (state.cinema && terrain) {
    const k = cineT += dt / 26;
    const v = VIEWS[state.glacier];
    const base = viewFor(state.glacier);
    const az = ((v.az - 55 + 110 * smooth(k)) * Math.PI) / 180;
    const el = ((v.el + 8 - 12 * smooth(k)) * Math.PI) / 180;
    const asp = terrain.camera.aspect;
    const dist = v.dist * (asp < 1.2 ? Math.pow(1.2 / asp, 0.75) : 1) * (1.35 - 0.45 * smooth(k));
    terrain.controls.target.copy(base.target);
    terrain.camera.position.copy(base.target).add(new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(dist));
    terrain.camera.lookAt(base.target);
    terrain.invalidate();
    if (k >= 1) stopCinema();
  }
}
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
let playYear = state.year, cineT = 0;

function togglePlay() {
  state.playing = !state.playing;
  if (state.playing) {
    stopCinema(false);
    if (state.year >= YEAR_MAX) state.year = YEAR_MIN;
    playYear = state.year;
  }
  updateUI();
}

function startCinema() {
  state.cinema = true; state.playing = false; cineT = 0; playYear = YEAR_MIN;
  state.compare = false;
  if (terrain) { terrain.set({ split: null }); terrain.controls.enabled = false; }
  $('#split').hidden = true;
  document.body.classList.add('cinema');
  updateUI();
}
function stopCinema(upd = true) {
  if (!state.cinema) return;
  state.cinema = false;
  if (terrain) terrain.controls.enabled = true;
  document.body.classList.remove('cinema');
  if (upd) updateUI();
}

// ------------------------------------------------------------------ comparaison
function setCompare(on) {
  state.compare = on;
  $('#split').hidden = !on;
  if (terrain) terrain.set({ split: on ? splitPos : null, yearB: state.yearB });
  updateUI();
  positionSplit();
}
let splitPos = 0.5;
function positionSplit() {
  const h = $('#split');
  h.style.left = `${splitPos * 100}%`;
  h.setAttribute('aria-valuenow', Math.round(splitPos * 100));
  if (terrain && state.compare) terrain.set({ split: splitPos });
}

function initSplit() {
  const h = $('#split');
  let drag = false;
  const move = (e) => {
    if (!drag) return;
    const r = $('#stage').getBoundingClientRect();
    splitPos = Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / r.width));
    positionSplit();
  };
  h.addEventListener('pointerdown', (e) => { drag = true; h.setPointerCapture(e.pointerId); e.stopPropagation(); });
  h.addEventListener('pointermove', move);
  h.addEventListener('pointerup', () => { drag = false; });
  h.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { splitPos = Math.max(0.05, splitPos - 0.05); positionSplit(); e.preventDefault(); }
    if (e.key === 'ArrowRight') { splitPos = Math.min(0.95, splitPos + 0.05); positionSplit(); e.preventDefault(); }
  });
}

// ------------------------------------------------------------------ frise
function buildTicks() {
  const svg = $('#ticks');
  const gl = cat.glaciers[state.glacier];
  const pts = gl.series.filter((p) => !p.scenario || p.scenario === state.scenario);
  const x = (y) => ((y - YEAR_MIN) / (YEAR_MAX - YEAR_MIN)) * 100;
  const now = 2026;
  svg.innerHTML = `<rect x="${x(now)}%" y="0" width="${100 - x(now)}%" height="100%" class="future"></rect>` +
    pts.map((p) => `<circle cx="${x(p.year)}%" cy="50%" r="3.5" class="tick ${p.status}"><title>${p.year}</title></circle>`).join('');
}

// ------------------------------------------------------------------ démarrage
async function init() {
  cat = await loadCatalog();
  const tx = t();
  applyTexts();
  buildTicks();
  // contrôles
  $('#year').addEventListener('input', (e) => { stopCinema(); state.playing = false; setYear(+e.target.value); });
  $('#yearB').addEventListener('input', (e) => { state.yearB = +e.target.value; if (terrain) terrain.set({ yearB: state.yearB }); updateUI(); });
  $('#play').addEventListener('click', togglePlay);
  $('#scenario').addEventListener('change', (e) => { state.scenario = e.target.value; terrain && terrain.set({ scenario: state.scenario }); buildTicks(); updateUI(); });
  $('#mode-loss').addEventListener('click', () => { state.mode = state.mode ? 0 : 1; terrain && terrain.set({ mode: state.mode }); updateUI(); });
  $('#ghost').addEventListener('click', () => { state.ghost = !state.ghost; terrain && terrain.set({ ghost: state.ghost }); updateUI(); });
  $('#compare').addEventListener('click', () => setCompare(!state.compare));
  $('#cinema').addEventListener('click', () => (state.cinema ? stopCinema() : startCinema()));
  document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    state.lang = b.dataset.lang;
    try { localStorage.setItem('lang', state.lang); } catch (e) { /* rien */ }
    applyTexts();
  }));
  $('#share').addEventListener('click', async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: t().title, url });
      else { await navigator.clipboard.writeText(url); $('#share-msg').textContent = t().copied; setTimeout(() => ($('#share-msg').textContent = ''), 2500); }
    } catch (e) { /* annulé */ }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea, [role="slider"]')) return;
    if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); togglePlay(); }
    if (e.key === 'ArrowRight' && !e.target.closest('#picker')) setYear(state.year + (e.shiftKey ? 10 : 1));
    if (e.key === 'ArrowLeft' && !e.target.closest('#picker')) setYear(state.year - (e.shiftKey ? 10 : 1));
    if (/^[1-5]$/.test(e.key)) selectGlacier(GLACIER_ORDER[+e.key - 1]);
    if (e.key === 'Escape') { stopCinema(); }
  });
  initSplit();
  $('#split').hidden = !state.compare;

  if (!webgl2Available()) {
    $('#stage').classList.add('nogl');
    $('#nogl').hidden = false;
    $('#loading').hidden = true;
    return;
  }
  // la 3D démarre après le premier affichage du texte
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  terrain = new Terrain($('#view'));
  terrain.onFrame = onFrame;
  terrain.afterRender = placeLabels;
  terrain.set({ mode: state.mode, ghost: state.ghost, scenario: state.scenario, year: state.year });
  await selectGlacier(state.glacier);
  if (state.compare) setCompare(true);
  $('#loading').hidden = true;
  document.body.classList.add('ready');
  // préchargement des autres scènes quand le navigateur est libre
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  idle(() => Object.keys(cat.scenes).forEach((s) => ensureScene(s)));
  window.__app = { state, terrain, selectGlacier, setYear, VIEWS, viewFor };
  void tx;
}

init().catch((e) => {
  console.error(e);
  $('#loading').textContent = 'Erreur de chargement : ' + e.message;
});

export { LANGS, seriesFor };
