// Castle (darthelp, ab 0.16.0): Jede Seite hat eine eigene Zahl (cfg.numbers) und baut mit Treffern darauf eine Burg.
// Single 1, Double 2, Triple 3 Steine. Treffer auf die Zahl eines anderen reißen dort genauso viele Steine ab, nie unter 0.
// Wer zuerst cfg.goal Steine hat (Quelle: 15), gewinnt sofort. Niemand scheidet aus.
// Die Quelle lässt die Zahl mit der schwachen Hand werfen. Darthur lost sie wie bei Killer je Leg aus (drawNumbers).
// 10 Steine: kürzere Fassung ohne Quelle.
import { starts } from './start.js';
import { drawNumbers } from './killer.js';
import { tr } from '../i18n.js';

export const castle = {
  id: 'castle',
  title: () => 'Castle',
  subtitle: (cfg) => tr('{n} Steine', { n: cfg.goal }),
  defaults: { goal: 15 },
  minPlayers: 2,

  draw: (cfg, n, rnd) => ({ numbers: drawNumbers(n, rnd) }),
  initLeg: (cfg, n) => ({ bricks: starts(cfg, n, 0) }),

  score: (leg, p) => leg.bricks[p],

  // Steine über dem Ziel verfallen
  applyDart(leg, p, d, cfg) {
    const info = { pts: 0, marks: 0, bust: false, won: false, hit: false, built: 0, razed: 0 };
    const owner = d.s >= 1 && d.s <= 20 ? cfg.numbers.indexOf(d.s) : -1;
    if (owner < 0) return info;
    if (owner === p) {
      info.built = Math.min(d.m, cfg.goal - leg.bricks[p]);
      leg.bricks[p] += info.built;
      info.hit = true;
      info.won = leg.bricks[p] >= cfg.goal;
      return info;
    }
    info.razed = Math.min(d.m, leg.bricks[owner]);
    leg.bricks[owner] -= info.razed;
    info.hit = info.razed > 0;
    if (info.razed) { info.event = 'razed'; info.victim = owner; }
    return info;
  },

  line(st, p) {
    const darts = st.darts.filter((x) => x.p === p);
    return { darts: darts.length, bricks: st.leg.bricks[p], razed: darts.reduce((a, x) => a + x.razed, 0), built: darts.reduce((a, x) => a + x.built, 0) };
  },
};
