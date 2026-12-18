// Eicht die Bot-Stärke: Streuung (sigma in mm) je Stufe 1 bis 100, sodass der 3-Dart-Average im Spiel 501 Double Out
// linear von AVG_MIN (Stufe 1) bis AVG_MAX (Stufe 100) steigt. Average wie in der App: Punkte je Dart mal 3,
// Checkout-Darts und Busts eingeschlossen (x01.line). Ausgabe: die Tabelle SIGMA für js/bot.js.
// Ausführen: node tools/calibrate-bot.mjs   (dauert einige Minuten, nur nötig, wenn sich Endpunkte oder Taktik ändern)
// Warum Simulation: Der Average beim reinen Zielen auf T20 lässt Doppel und Checkout außen vor. Bei schwachen Stufen
// klafften Punkte-Average und Spiel-Average weit auseinander (Stufe 1 brauchte rund 390 Darts für ein Leg).
import { x01 } from '../js/rules/x01.js';
import { botEntrySigma, AVG_MIN, AVG_MAX } from '../js/bot.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cfg = { start: 501, in: 'single', out: 'double' };
// Darts für ein Leg 501 Double Out
export function legDarts(sigma, rnd, cap = 1500) {
  const leg = x01.initLeg(cfg, 1);
  let darts = 0;
  while (leg.rem[0] > 0 && darts < cap) {
    const turn = { darts: [] };
    for (let k = 0; k < 3; k++) {
      const st = { rule: x01, leg, cfg, current: 0, n: 1, turn };
      const d = botEntrySigma(st, sigma, { rnd });
      const info = x01.applyDart(leg, 0, d, cfg, k);
      turn.darts.push(d);
      darts++;
      if (info.bust || info.won) break;
    }
  }
  return darts;
}
export const matchAvg = (sigma, legs, seed = 7) => {
  const rnd = rng(seed);
  let d = 0;
  for (let i = 0; i < legs; i++) d += legDarts(sigma, rnd);
  return (501 * 3 * legs) / d;
};

if (process.argv[1]?.endsWith('calibrate-bot.mjs')) {
  const LEGS = Number(process.argv[2]) || 1500;
  // Kurve auf einem logarithmischen Raster, dann monoton geglättet und je Stufe linear interpoliert
  const grid = [];
  for (let s = 3; s <= 220; s *= 1.06) grid.push(s);
  const pts = grid.map((s) => [s, matchAvg(s, LEGS)]);
  for (let i = 1; i < pts.length; i++) pts[i][1] = Math.min(pts[i][1], pts[i - 1][1]); // fallend erzwingen
  const sigmaAt = (avg) => {
    for (let i = 1; i < pts.length; i++) {
      const [s0, a0] = pts[i - 1], [s1, a1] = pts[i];
      if (avg <= a0 && avg >= a1) return a0 === a1 ? s0 : s0 + ((a0 - avg) / (a0 - a1)) * (s1 - s0);
    }
    return avg > pts[0][1] ? pts[0][0] : pts.at(-1)[0];
  };
  const table = Array.from({ length: 100 }, (_, i) => sigmaAt(AVG_MIN + (i / 99) * (AVG_MAX - AVG_MIN)));
  console.error(pts.map(([s, a]) => `${s.toFixed(1)}:${a.toFixed(1)}`).join(' '));
  console.log(`export const SIGMA = [${table.map((v) => v.toFixed(2)).join(', ')}];`);
}
