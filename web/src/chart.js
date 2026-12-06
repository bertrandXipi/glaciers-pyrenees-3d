// Petites courbes SVG (sans dépendance) : surface d'un glacier de 1850 à 2050.
import { seriesFor, YEAR_MIN, YEAR_MAX } from './data.js';
import { fmt } from './i18n.js';

export function sparkline(gl, scenario, year, lang, { w = 300, h = 92, pad = 14 } = {}) {
  const pts = seriesFor(gl, scenario, 'area_ha');
  const max = Math.max(...pts.map((p) => p.area_ha));
  const X = (y) => pad + ((y - YEAR_MIN) / (YEAR_MAX - YEAR_MIN)) * (w - 2 * pad);
  const Y = (a) => h - 16 - (a / max) * (h - 30);
  const now = 2025;
  const past = pts.filter((p) => p.year <= 2024);
  const fut = pts.filter((p) => p.year >= 2024);
  const line = (arr) => arr.map((p, i) => `${i ? 'L' : 'M'}${X(p.year).toFixed(1)},${Y(p.area_ha).toFixed(1)}`).join('');
  const area = `${line(past)}L${X(past[past.length - 1].year)},${h - 16}L${X(past[0].year)},${h - 16}Z`;
  const dots = pts.map((p) => {
    const filled = p.status === 'mesure' || p.status === 'derive' || p.status === 'projection';
    return `<circle cx="${X(p.year).toFixed(1)}" cy="${Y(p.area_ha).toFixed(1)}" r="2.6" class="${filled ? 'd-full' : 'd-hollow'} ${p.status.startsWith('projection') ? 'd-proj' : ''}"/>`;
  }).join('');
  const yx = X(year);
  const labels = [1850, 1900, 1950, 2000, 2050].map((y) => `<text x="${X(y)}" y="${h - 3}" text-anchor="middle">${y}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="spark" role="img" aria-label="${gl.short} : ${fmt(lang, pts[0].area_ha, 0)} ha en ${pts[0].year}">
    <rect x="${X(now)}" y="4" width="${X(YEAR_MAX) - X(now)}" height="${h - 20}" class="s-future"/>
    <path d="${area}" class="s-area"/>
    <path d="${line(past)}" class="s-line"/>
    <path d="${line(fut)}" class="s-line s-proj"/>
    ${dots}
    <line x1="${yx}" x2="${yx}" y1="4" y2="${h - 16}" class="s-now"/>
    ${labels}
  </svg>`;
}
