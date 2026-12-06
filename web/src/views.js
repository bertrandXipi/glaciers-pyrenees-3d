// Points de vue caméra par glacier : azimut (degrés depuis le nord) d'où l'on regarde, hauteur, distance (m).
export const VIEWS = {
  aneto: { az: 25, el: 38, dist: 8680 },
  maladeta: { az: 340, el: 38, dist: 8060 },
  'monte-perdido': { az: 355, el: 38, dist: 8370 },
  ossoue: { az: 70, el: 36, dist: 8370 },
  oulettes: { az: 10, el: 38, dist: 7750 },
};
// Variante « tournage » : balayage angulaire (degrés) pendant le plan
export const VIEWS_V = {
  aneto: { az: 20, el: 40, dist: 9610, sweep: 60 },
  maladeta: { az: 345, el: 40, dist: 8990, sweep: 55 },
  'monte-perdido': { az: 0, el: 40, dist: 9300, sweep: 60 },
  ossoue: { az: 70, el: 38, dist: 9300, sweep: 60 },
  oulettes: { az: 10, el: 40, dist: 8680, sweep: 55 },
};
