// Tic-Tac-Toe (Noughts and Crosses): 3×3-Raster, Bull in der Mitte, acht ausgeloste Zahlen außen
// (Darts Corner, Arachnid). Die Zahlen stehen in cfg.grid, jedes Leg neu ausgelost (draw).
// Ein Feld gehört dem Spieler, der zuerst genug Marks darauf hat. Drei Felder in einer Reihe gewinnen.
// need: 1 = ein Treffer nimmt das Feld (Pub-Regel nach darts501 und World Dolf Federation)
//       4 = vier Marks, S/D/T = 1/2/3, 25 = 1, Bull = 2 (Phoenix, Granboard, Arachnid)
// Raster voll ohne Reihe (cfg.full, ab 0.14.0):
//   'more' (fehlt bei älteren Spielen): Wer mehr Felder hat, gewinnt (Phoenix). Bei neun Feldern ist das eindeutig.
//   'draw': Unentschieden (World Dolf Federation, dolfdarts.com „Noughts and Crosses“). Das Leg zählt für niemanden.
// Felder (cfg.cells, ab 0.14.0):
//   'nums' (fehlt bei älteren Spielen): Zahlen, jeder Teil der Zahl zählt (siehe need).
//   'fixed': feste Felder nach dolfdarts.com, das Feld muss genau getroffen werden: T9, kleine 14, D2 / T5, Bull,
//            kleine 17 / große 6, T7, D1. Klein = inneres Single (zwischen Bull und Triple), groß = äußeres.
//            darts501 beschreibt dasselbe Prinzip („trebles, doubles, or small singles“).
//   'random': acht ausgeloste Zahlen mit ausgelostem Feld (Triple, Double, kleines oder großes Single), Bull in der Mitte.
//   Bei festen und ausgelosten Feldern nimmt ein Treffer das Feld (need gilt nicht). Bull heißt inneres Bull, 25 zählt nicht.
//   Die Felder stehen als Kürzel in cfg.beds: 'T9', 'D2', 'S14i', 'S6o', 'B'.
// Genau zwei Spieler.
import { drawNumbers } from './killer.js';
import { tr, trn } from '../i18n.js';

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export const drawGrid = (rnd = Math.random) => {
  const nums = drawNumbers(8, rnd);
  return [...nums.slice(0, 4), 25, ...nums.slice(4)];
};

const markValue = (d, need) => (need === 1 ? 1 : d.s === 25 ? d.m : d.m);

// Feste Felder nach dolfdarts.com, Reihe für Reihe
export const FIXED_BEDS = ['T9', 'S14i', 'D2', 'T5', 'B', 'S17i', 'S6o', 'T7', 'D1'];
const KINDS = ['T', 'D', 'S', 'S'];
export function drawBeds(rnd = Math.random) {
  const nums = drawNumbers(8, rnd);
  const beds = nums.map((v, i) => {
    const k = KINDS[Math.floor(rnd() * 4)];
    return k === 'S' ? `S${v}${rnd() < 0.5 ? 'i' : 'o'}` : k + v;
  });
  return [...beds.slice(0, 4), 'B', ...beds.slice(4)];
}
// Kürzel → { s, m, r? }
export function parseBed(b) {
  if (b === 'B') return { s: 25, m: 2 };
  const m = /^([TDS])(\d+)([io]?)$/.exec(b);
  if (!m) return null;
  return { s: Number(m[2]), m: m[1] === 'T' ? 3 : m[1] === 'D' ? 2 : 1, ...(m[3] ? { r: m[3] } : {}) };
}
export const usesBeds = (cfg) => cfg.cells === 'fixed' || cfg.cells === 'random';
const bedHit = (b, d) => {
  const t = parseBed(b);
  return Boolean(t) && t.s === d.s && t.m === d.m && (!t.r || t.r === d.r);
};

export const ttt = {
  id: 'ttt',
  title: () => 'Tic-Tac-Toe',
  subtitle: (cfg) => [usesBeds(cfg) ? (cfg.cells === 'fixed' ? tr('feste Felder') : tr('ausgeloste Felder')) : cfg.need === 1 ? tr('1 Treffer je Feld') : tr('{n} Marks je Feld', { n: cfg.need }),
    cfg.full === 'draw' ? tr('Unentschieden möglich') : ''].filter(Boolean).join(' · '),
  defaults: { need: 1 },
  minPlayers: 2,
  maxPlayers: 2,

  draw: (cfg, n, rnd) => {
    if (!usesBeds(cfg)) return { grid: drawGrid(rnd) };
    const beds = cfg.cells === 'fixed' ? FIXED_BEDS : drawBeds(rnd);
    return { beds, grid: beds.map((b) => parseBed(b).s) };
  },
  // Kleines und großes Single getrennt erfassen, wenn ein Feld es verlangt
  rings: (cfg) => usesBeds(cfg) && (cfg.beds || []).some((b) => /[io]$/.test(b)),
  initLeg: (cfg, n) => ({ owner: Array(9).fill(-1), marks: Array.from({ length: n }, () => Array(9).fill(0)) }),

  score: (leg, p) => leg.owner.filter((o) => o === p).length,

  applyDart(leg, p, d, cfg) {
    const info = { pts: 0, marks: 0, bust: false, won: false, hit: false };
    const beds = usesBeds(cfg);
    const c = d.s <= 0 ? -1 : beds ? cfg.beds.findIndex((b, i) => leg.owner[i] < 0 && bedHit(b, d)) : cfg.grid.indexOf(d.s);
    if (c < 0 || leg.owner[c] >= 0) return info;
    const need = beds ? 1 : cfg.need;
    const add = markValue(d, need);
    leg.marks[p][c] = Math.min(need, leg.marks[p][c] + add);
    info.hit = true;
    info.marks = add;
    if (leg.marks[p][c] >= need) {
      leg.owner[c] = p;
      info.claim = c;
      info.event = 'claim';
      info.won = LINES.some((l) => l.every((i) => leg.owner[i] === p));
      // Raster voll: Weitere Darts könnten nichts mehr ändern, die Aufnahme endet (ab Regelversion 3)
      if (cfg.rv >= 3 && leg.owner.every((o) => o >= 0)) info.endTurn = true;
    }
    return info;
  },

  turnEnd(leg, p, cfg) {
    if (leg.owner.some((o) => o < 0)) return null;
    if (cfg.full === 'draw') return { draw: true };
    const cnt = [0, 1].map((q) => leg.owner.filter((o) => o === q).length);
    return { winner: cnt[0] > cnt[1] ? 0 : 1 };
  },

  line(st, p) {
    const darts = st.darts.filter((x) => x.p === p);
    const hits = darts.filter((x) => x.hit).length;
    return { darts: darts.length, hits, hitRate: darts.length ? hits / darts.length : null, fields: st.leg.owner.filter((o) => o === p).length };
  },
};
