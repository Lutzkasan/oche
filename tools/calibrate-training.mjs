// Erzeugt die Tabelle LEVELS in js/training.js: Welchen Wert erreicht ein Bot der Stärke 1, 10, … 100 in jedem Bereich des
// Trainingsplans? Gespielt und ausgewertet wird mit demselben Code wie in der App (Regeln, bot.js, samples).
// Ausführen: node tools/calibrate-training.mjs [Versuche je Punkt]. Nötig, wenn sich SIGMA, die Taktik der Bots oder samples ändern.
import { replay, step, prepareConfig } from '../js/engine.js';
import { botEntrySigma, sigmaFor } from '../js/bot.js';
import { samples, LEVEL_STEPS } from '../js/training.js';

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
const GAMES = {
  scoring: ['countup', {}], doubles: ['bobs', { bull: false, hard: false }],
  checkout: ['cotrain', { count: 20, level: 'mid' }], aim: ['atc', { zone: 'any', bull: false, order: 'asc' }],
};
const WANT = Number(process.argv[2]) || 20000;
for (const [area, [mode, cfg]] of Object.entries(GAMES)) {
  const row = LEVEL_STEPS.map((level, k) => {
    const rnd = rng(100 + k), sigma = sigmaFor(level);
    let n = 0, sum = 0;
    for (let i = 0; n < WANT; i++) {
      const g = { mode, config: prepareConfig(mode, { ...cfg, legs: 1, sets: 1 }, 1, i), playerIds: ['b'], darts: [], status: 'finished', finishedAt: 1 };
      const st = replay(g);
      while (!st.finished) { const { s, m } = botEntrySigma(st, sigma, { rnd }); g.darts.push({ s, m }); step(st, g.darts.at(-1)); }
      for (const v of samples(g, 'b')[area]) { n++; sum += v; }
    }
    return sum / n;
  });
  console.log(`  ${area}: [${row.map((v) => (area === 'scoring' ? v.toFixed(1) : v.toFixed(3))).join(', ')}],`);
}
