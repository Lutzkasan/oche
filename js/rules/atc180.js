// 180 Around the Clock (darts501, dolfdarts, ab 0.16.0): je eine Runde auf 1 bis 20. Triple der Zielzahl zählt 3,
// Single und Double je 1. Höchstens 9 je Runde, 180 im Spiel. Die höchste Summe gewinnt.
// bull:   true = 21. Runde aufs Bull, Bull 3, 25 zählt 1, höchstens 189 (dolfdarts „Bullseye Finish“)
// freeze: true = Wer in einer Runde nichts trifft, wirft nicht weiter, sein Stand bleibt stehen (darts501, mehrere Spieler)
// Gleichstand: Stechen aufs Bull, gezählt wie in der 21. Runde (dolfdarts: Zusatzrunde auf ein vereinbartes Ziel).
//   Die Punkte des Stechens stehen getrennt (tb), damit der Endstand bei 180 bzw. 189 bleibt.
// ANNAHME: Auch wer eingefroren ist, wirft bei Gleichstand im Stechen mit.
import { roundsLeg, roundActive, settle } from './rounds.js';
import { tr } from '../i18n.js';

export const atc180Rounds = (cfg) => (cfg.bull ? 21 : 20);
export const atc180Target = (leg, p) => (leg.contenders || leg.rounds[p] >= 20 ? 25 : leg.rounds[p] + 1);
const value = (d) => (d.s === 25 ? (d.m === 2 ? 3 : 1) : d.m === 3 ? 3 : 1);

export const atc180 = {
  id: 'atc180',
  title: () => '180 Around the Clock',
  subtitle: (cfg) => [cfg.bull ? tr('1–20 + Bull') : '1–20', cfg.freeze ? tr('Nullrunde friert ein') : ''].filter(Boolean).join(' · '),
  defaults: { bull: false, freeze: false },

  initLeg: (cfg, n) => ({ ...roundsLeg(n, atc180Rounds(cfg)), score: Array(n).fill(0), tb: Array(n).fill(0), frozen: Array(n).fill(0), turnPts: 0 }),

  score: (leg, p) => leg.score[p],
  active: roundActive,

  applyDart(leg, p, d, cfg, dartIdx) {
    if (dartIdx === 0) leg.turnPts = 0;
    const target = atc180Target(leg, p);
    const info = { pts: 0, marks: 0, bust: false, won: false, target, hit: d.s === target, tb: Boolean(leg.contenders) };
    if (!info.hit) return info;
    info.pts = value(d);
    leg.turnPts += info.pts;
    if (leg.contenders) leg.tb[p] += info.pts;
    else leg.score[p] += info.pts;
    return info;
  },

  turnEnd(leg, p, cfg) {
    leg.rounds[p]++;
    let event = null;
    // frozen merkt sich die Runde, rounds springt ans Ende: Damit gilt der Spieler als fertig, und ein Stechen beginnt für alle gleich
    if (cfg.freeze && !leg.contenders && leg.turnPts === 0 && leg.rounds[p] < leg.stage) {
      leg.frozen[p] = leg.rounds[p];
      leg.rounds[p] = leg.stage;
      event = { event: 'frozen' };
    }
    return settle(leg, (q) => [leg.score[q], leg.tb[q]]) || event;
  },

  line(st, p) {
    // ohne Stechen, wie in der Statistik
    const darts = st.darts.filter((x) => x.p === p && !x.tb), turns = st.turns.filter((t) => t.p === p && !t.infos[0]?.tb);
    return {
      darts: darts.length, score: st.leg.score[p],
      hitRate: darts.length ? darts.filter((x) => x.hit).length / darts.length : null,
      ppr: turns.length ? turns.reduce((a, t) => a + t.points, 0) / turns.length : null,
    };
  },
};
