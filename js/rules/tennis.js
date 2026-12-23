// Tennis (darts501, dolfdarts, darthelp, ab 0.16.0): genau zwei Seiten. Ein Leg in Darthur ist ein Satz.
// Punkt: Gespielt wird auf einer Hälfte der Scheibe, links 5 bis 19, rechts 1 bis 17. 20 und 3 sind das Netz und gehören
//   zu keiner Hälfte. Jedes Spiel beginnt links, danach wechselt die Hälfte mit jedem Punkt.
//   Aufschlag: Die erste getroffene Zahl der Hälfte ist das Ziel. Trifft der erste Dart ein Doppel, ist das ein Ass, der
//   Punkt ist gewonnen (Option, dolfdarts „No-Ace“ ohne). Treffen die ersten beiden Darts die Hälfte nicht, ist der Punkt
//   verloren (darts501, darthelp). Sonst zählen alle Treffer aufs Ziel, Single 1, Double 2, Triple 3.
//   Rückschlag: drei Darts auf dasselbe Ziel. Mehr als der Aufschlag gewinnt den Punkt, weniger verliert ihn. Bei
//   gleicher Zahl schlägt dieselbe Seite noch einmal auf (darts501, dolfdarts), in derselben Hälfte.
// Spiel: 15, 30, 40, Spiel. Bei 40:40 entscheidet das Bull: zuerst 3 Punkte, 25 zählt 1, Bull 2.
// Satz: set 'short' = zuerst 4 Spiele, bei 3:3 Tiebreak aufs Bull bis 3. 'long' = zuerst 6 Spiele mit zwei Vorsprung,
//   bei 6:6 Tiebreak bis 7 mit zwei Vorsprung (beides darts501). Im Satz-Tiebreak schlägt zuerst auf, wer den Satz
//   eröffnet hat, dann wechselt der Aufschlag alle zwei Punkte.
// ANNAHMEN, weil die Quellen schweigen: Beim Bull ist nur das Bull (50) mit dem ersten Dart ein Ass, die 25 nicht. Auf Bull
//   gibt es keinen Doppelfehler, wer nichts trifft, legt 0 vor. Der Rückschlag endet, sobald er gewonnen ist.
//   Wer den ersten Aufschlag hat, legt der Anwurf fest, die Quellen werfen ihn aus.
import { tr } from '../i18n.js';

export const HALVES = [[5, 12, 9, 14, 11, 8, 16, 7, 19], [1, 18, 4, 13, 6, 10, 15, 2, 17]];
const CALLS = ['0', '15', '30', '40'];

// Worauf wird gerade gespielt? 'game' = Hälfte, 'deuce' = 40:40 aufs Bull, 'set' = Satz-Tiebreak aufs Bull
export const tnBull = (leg) => leg.phase !== 'game';
export const tnServing = (leg) => leg.bar === null;
export const tnCall = (leg, p) => (leg.phase === 'game' ? CALLS[leg.pts[p]] : String(leg.tb[p]));

function nextPoint(leg) { leg.target = null; leg.bar = null; leg.serve = null; }

function gameWon(leg, q, cfg) {
  leg.games[q]++;
  leg.pts = [0, 0]; leg.tb = [0, 0]; leg.half = 0; leg.phase = 'game';
  const a = leg.games[q], b = leg.games[1 - q], goal = cfg.set === 'long' ? 6 : 4, tie = cfg.set === 'long' ? 6 : 3;
  if (cfg.set === 'long' ? a >= goal && a - b >= 2 : a >= goal) return { winner: q };
  leg.server = 1 - leg.server;
  if (a === tie && b === tie) { leg.phase = 'set'; leg.server = leg.first; }
  return { event: 'game' };
}

function pointWon(leg, q, cfg) {
  if (leg.serve) leg.serve.tn.won = q === leg.server;
  nextPoint(leg);
  if (leg.phase === 'game') {
    leg.pts[q]++;
    leg.half = 1 - leg.half;
    if (leg.pts[q] === 4) return gameWon(leg, q, cfg);
    if (leg.pts[0] === 3 && leg.pts[1] === 3) { leg.phase = 'deuce'; return { event: 'deuce' }; }
    return { event: 'point' };
  }
  leg.tb[q]++;
  const a = leg.tb[q], b = leg.tb[1 - q];
  if (leg.phase === 'deuce') return a >= 3 ? gameWon(leg, q, cfg) : { event: 'point' };
  if (cfg.set === 'long' ? a >= 7 && a - b >= 2 : a >= 3) { leg.games[q]++; return { winner: q }; }
  // Aufschlag im Satz-Tiebreak: ein Punkt für den Ersten, dann je zwei im Wechsel
  leg.server = Math.floor((a + b + 1) / 2) % 2 === 0 ? leg.first : 1 - leg.first;
  return { event: 'point' };
}

export const tennis = {
  id: 'tennis',
  title: () => 'Tennis',
  subtitle: (cfg) => `${cfg.set === 'long' ? tr('Satz bis 6 Spiele') : tr('Satz bis 4 Spiele')} · ${cfg.ace ? tr('mit Ass') : tr('ohne Ass')}`,
  defaults: { set: 'short', ace: true },
  minPlayers: 2,
  maxPlayers: 2,

  initLeg: (cfg, n, starter) => ({
    first: starter, server: starter, phase: 'game', half: 0, pts: [0, 0], tb: [0, 0], games: [0, 0],
    target: null, bar: null, serve: null, turnPts: 0,
  }),

  score: (leg, p) => leg.games[p],

  applyDart(leg, p, d, cfg, dartIdx) {
    if (dartIdx === 0) leg.turnPts = 0;
    const serving = tnServing(leg), bull = tnBull(leg);
    const info = { pts: 0, marks: 0, bust: false, won: false, hit: false, role: serving ? 'serve' : 'return' };
    if (serving && !bull && leg.target === null) {
      if (HALVES[leg.half].includes(d.s)) leg.target = d.s;
      else if (dartIdx === 1) { info.event = 'fault'; info.endTurn = true; return info; }
    }
    if (d.s !== (bull ? 25 : leg.target)) return info;
    info.hit = true;
    info.pts = d.m;
    leg.turnPts += d.m;
    if (serving && cfg.ace && dartIdx === 0 && d.m === 2) { info.event = 'ace'; info.endTurn = true; }
    if (!serving && leg.turnPts > leg.bar) info.endTurn = true;
    return info;
  },

  // turn.tn merkt sich für die Statistik Rolle, Ass, Fehler und ob die Seite den Punkt gewonnen hat (won null = wiederholt).
  // Den Ausgang eines Aufschlags kennt erst der Rückschlag, deshalb hält leg.serve die Aufnahme fest.
  turnEnd(leg, p, cfg, turn) {
    const ev = turn.infos.at(-1)?.event, serving = tnServing(leg);
    turn.tn = { role: serving ? 'serve' : 'return', won: null, ace: ev === 'ace', fault: ev === 'fault' };
    let q;
    if (serving) {
      leg.serve = turn;
      if (ev !== 'ace' && ev !== 'fault') { leg.bar = leg.turnPts; return null; }
      q = ev === 'ace' ? p : 1 - p;
    } else {
      if (leg.turnPts === leg.bar) { nextPoint(leg); return { event: 'again' }; }
      q = leg.turnPts > leg.bar ? p : 1 - p;
      turn.tn.won = q === p;
    }
    const r = pointWon(leg, q, cfg);
    turn.pointTo = q;
    // Die Engine gibt an die andere Seite weiter. Schlägt dieselbe Seite als Nächste auf, wirft dort der Partner.
    return leg.server === p ? { ...r, again: 'side' } : r;
  },

  line(st, p) {
    const turns = st.turns.filter((t) => t.p === p && t.tn);
    const rate = (role) => { const x = turns.filter((t) => t.tn.role === role && t.tn.won !== null); return x.length ? x.filter((t) => t.tn.won).length / x.length : null; };
    return {
      darts: st.darts.filter((x) => x.p === p).length, games: st.leg.games[p],
      aces: turns.filter((t) => t.tn.ace).length, faults: turns.filter((t) => t.tn.fault).length,
      serveRate: rate('serve'), returnRate: rate('return'),
    };
  },
};
