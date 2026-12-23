// Checkout-Trainer (ab 0.19.0, Auftrag des Nutzers vom 22.12.2026): Darthur gibt einen Rest vor, dafür gibt es genau eine
// Aufnahme (drei Darts), Double Out. Danach kommt der nächste Rest. Nach cfg.count Aufgaben je Spieler gewinnt, wer mehr
// gecheckt hat. Gleichstand → Stechen mit je einer weiteren Aufgabe. Eigenes Spiel ohne Regelquelle.
//   level: 'easy' 2–40, 'mid' 41–100, 'hard' 101–170, 'mix' = je Aufgabe erst eine dieser drei Stufen, dann ein Rest daraus.
//   weak:  Problemzahlen beim Start des Spiels (training.js, höchstens WEAK_MAX je Stufe). Solange noch welche übrig sind, ist jede
//          Aufgabe mit WEAK_SHARE eine davon. Sie stehen in der config, damit das Replay ohne Statistik auskommt.
//   hint:  Weg zu Beginn einblenden, nur Anzeige. Steht deshalb nicht im Untertitel (Rekorde trennen nach dem Untertitel).
// ANNAHMEN (Vorschlag im Projektchat, nicht einzeln bestätigt): 10 oder 20 Aufgaben, die Stufen, die Hälfte Problemzahlen.
// Alle Spieler bekommen dieselben Reste in derselben Reihenfolge, kein Rest kommt in einem Leg doppelt vor.
import { roundsLeg, roundActive, settle } from './rounds.js';
import { attemptLeg, attemptDart, nextAttempt } from './checks.js';
import { tr } from '../i18n.js';

// Mit drei Darts und Doppel nicht zu checken (Test vergleicht mit dem Löser in checkout.js)
const BOGEY = new Set([159, 162, 163, 165, 166, 168, 169]);
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((v) => !BOGEY.has(v));
export const BANDS = { easy: span(2, 40), mid: span(41, 100), hard: span(101, 170) };
export const bandOf = (rest) => Object.keys(BANDS).find((b) => BANDS[b].includes(rest)) || null; // null = nicht checkbar
export const bandsFor = (level) => (level === 'mix' ? Object.keys(BANDS) : [level]);
export const WEAK_MAX = 12, WEAK_SHARE = 0.5;
const TB_LEVEL = 3; // Stechrunden auf der eingestellten Stufe. Danach kommen ab Regelversion 3 leichte Reste, sonst steht es auf „Schwer“ oft endlos 0:0.
const SPARE = 10; // Reste für das Stechen. Dauert es noch länger, geht die Liste von vorn los.
const LABEL = { easy: tr('leicht (2–40)'), mid: tr('mittel (41–100)'), hard: tr('schwer (101–170)'), mix: tr('gemischt (2–170)') };

export function drawRests(cfg, rnd) {
  const weak = Array.isArray(cfg.weak) ? cfg.weak : [], used = new Set(), out = [], bands = bandsFor(cfg.level);
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  while (out.length < cfg.count + SPARE) {
    const late = cfg.rv >= 3 && out.length >= cfg.count + TB_LEVEL;
    const pool = BANDS[late ? 'easy' : pick(bands)].filter((v) => !used.has(v)), hot = pool.filter((v) => weak.includes(v));
    const v = pick(rnd() < WEAK_SHARE && hot.length ? hot : pool);
    used.add(v);
    out.push(v);
  }
  return out;
}
function restAt(cfg, i) {
  const l = cfg.targets;
  // Sehr langes Stechen: Die leichten Reste am Ende der Liste gehen von vorn los (bis rv 2 die ganze Liste)
  if (cfg.rv >= 3 && i >= l.length) { const from = cfg.count + TB_LEVEL; return l[from + ((i - from) % (l.length - from))]; }
  return l[i % l.length];
}

export const cotrain = {
  id: 'cotrain',
  title: () => tr('Checkout-Trainer'),
  subtitle: (cfg) => `${tr('{n} Aufgaben', { n: cfg.count })} · ${LABEL[cfg.level]}`,
  defaults: { count: 10, level: 'mid', hint: true },
  draw: (cfg, n, rnd) => ({ targets: drawRests(cfg, rnd) }),

  // score = Checks der regulären Aufgaben (Ergebnis, Statistik), checks = mit Stechen (Rangfolge)
  initLeg: (cfg, n) => ({ ...roundsLeg(n, cfg.count), ...attemptLeg(n, restAt(cfg, 0)), score: Array(n).fill(0), checks: Array(n).fill(0) }),

  score: (leg, p) => leg.score[p],
  active: roundActive,

  applyDart(leg, p, d, cfg, dartIdx) {
    const { info, check, turnOver } = attemptDart(leg, p, d, dartIdx);
    if (!turnOver) return info;
    const last = leg.rounds[p] + 1 >= cfg.count; // danach steht noch nicht fest, ob es weitergeht: nächsten Rest nicht ansagen
    if (check) {
      leg.checks[p]++;
      if (!leg.contenders) leg.score[p]++;
      Object.assign(info, { checkout: true, endTurn: true, attemptDarts: leg.attemptDarts[p], event: 'check' });
    } else Object.assign(info, { fail: true }, last ? {} : { event: 'fail' });
    if (leg.contenders) info.tb = true;
    nextAttempt(leg, p, restAt(cfg, leg.rounds[p] + 1));
    info.next = leg.target[p];
    return info;
  },

  turnEnd: (leg) => settle(leg, (q) => [leg.checks[q]]),

  // Stand im laufenden Leg, Quote über das Match
  line(st, p) {
    const darts = st.darts.filter((x) => x.p === p), checks = darts.filter((x) => x.checkout).length;
    const attempts = checks + darts.filter((x) => x.fail).length;
    return { darts: darts.length, checks, attempts, rate: attempts ? checks / attempts : null, score: st.leg.score[p] };
  },
};
