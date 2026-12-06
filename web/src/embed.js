// Module presse : léger, sans 3D. Paramètres d'URL : g, lang, y.
import { T, LANGS, fmt } from './i18n.js';
import { loadCatalog, interp, statusAt, lossSince1850, GLACIER_ORDER } from './data.js';
import { sparkline } from './chart.js';

const $ = (s) => document.querySelector(s);
const p = new URLSearchParams(location.search);
const lang = LANGS.includes(p.get('lang')) ? p.get('lang') : 'fr';
const st = { g: GLACIER_ORDER.includes(p.get('g')) ? p.get('g') : 'aneto', y: Math.max(1850, Math.min(2050, +p.get('y') || 2024)) };
const KEYS = [1850, 1984, 2024, 2034];
let cat, shown = null, front = 'a';

function nearestKey(y) { return KEYS.reduce((b, k) => (Math.abs(k - y) < Math.abs(b - y) ? k : b), KEYS[0]); }

function setImage(g, k) {
  const id = `${g}_${k}`;
  if (shown === id) return;
  shown = id;
  const next = front === 'a' ? $('#img-b') : $('#img-a');
  const prev = front === 'a' ? $('#img-a') : $('#img-b');
  next.onload = () => { next.style.opacity = 1; prev.style.opacity = 0; };
  next.src = `media/${id}.jpg`;
  next.alt = `${cat.glaciers[g].name[lang]} — ${k}`;
  prev.alt = '';
  front = front === 'a' ? 'b' : 'a';
  $('#cap').textContent = { fr: `Vue 3D : ${k}`, en: `3D view: ${k}`, es: `Vista 3D: ${k}` }[lang];
}

function render() {
  const t = T[lang], gl = cat.glaciers[st.g], y = st.y;
  const a = Math.max(0, interp(gl, y, 'engage')), th = interp(gl, y, 'engage', 'thk_m'), l = lossSince1850(gl, y, 'engage');
  $('#name').textContent = gl.name[lang];
  $('#yo').textContent = y;
  $('#area').textContent = a < 0.05 ? t.noIce : `${fmt(lang, a, a < 10 ? 1 : 0)} ha`;
  $('#loss').textContent = l < 0.005 ? '0 %' : `−${fmt(lang, l * 100, 0)} %`;
  $('#thk').textContent = a < 0.05 || th == null ? '—' : `${fmt(lang, th, 0)} m`;
  const s = statusAt(gl, y, 'engage');
  const kind = s.kind === 'interp' ? (s.future ? 'projection' : 'interp') : s.kind;
  $('#st').dataset.kind = kind;
  const src = s.point ? cat.sources[s.point.source] : null;
  $('#st-t').textContent = (s.kind === 'interp' ? `${t.status.interp} ${t.between(s.a.year, s.b.year)}` : t.status[s.kind]) + (src ? ` — ${src.cite.split(',')[0].split(' ')[0]} et al. ${src.cite.match(/\((\d{4}[a-z]?)\)/)?.[1] || ''}` : '');
  $('#spark').innerHTML = sparkline(gl, 'engage', y, lang, { w: 600, h: 110 });
  setImage(st.g, nearestKey(y));
}

(async () => {
  cat = await loadCatalog();
  const t = T[lang];
  document.documentElement.lang = lang;
  $('#l-area').textContent = t.area; $('#l-loss').textContent = t.lostShort; $('#l-thk').textContent = t.thickness;
  $('#y-l').textContent = t.year; $('#pick-l').textContent = t.choose;
  $('#pick').innerHTML = GLACIER_ORDER.map((g) => `<option value="${g}">${cat.glaciers[g].short}</option>`).join('');
  $('#pick').value = st.g;
  $('#y').value = st.y;
  const base = location.href.replace(/embed\.html.*$/, '');
  $('#foot').innerHTML = { fr: 'Sources : Rico 2017, Marti 2015, López-Moreno 2016 & 2025, Vidaller 2023 · relief IGN / IGN España · ', en: 'Sources: Rico 2017, Marti 2015, López-Moreno 2016 & 2025, Vidaller 2023 · terrain IGN / IGN Spain · ', es: 'Fuentes: Rico 2017, Marti 2015, López-Moreno 2016 y 2025, Vidaller 2023 · relieve IGN / IGN España · ' }[lang]
    + `<a href="${base}index.html?g=${st.g}&lang=${lang}" target="_blank" rel="noopener">${t.explore} →</a>`;
  $('#pick').addEventListener('change', (e) => { st.g = e.target.value; render(); });
  $('#y').addEventListener('input', (e) => { st.y = +e.target.value; render(); });
  render();
})();
