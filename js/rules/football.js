// Football (darts501, darts-uk, Darts Corner, ab 0.15.0): Wer das Bull trifft, ist am Ball. Danach ist jedes Doppel ein
// Tor, auch dasselbe mehrmals, und Bull zählt als Doppel 25. Wer zuerst cfg.goals Tore hat (Quellen: 10), gewinnt.
// Jede Seite muss selbst an den Ball kommen und behält ihn dann, keine Quelle nimmt ihn wieder weg.
// kick: 'bull'  = nur das Bull (50) bringt den Ball
//       'outer' = auch zweimal 25 (darts501, darts-uk nach Absprache). ANNAHME: Die beiden 25 dürfen in
//                 verschiedenen Runden fallen.
// Das Bull, das den Ball bringt, ist kein Tor. Wer in derselben Runde noch Darts hat, wirft damit schon auf Tore.
// Kürzer mit 5 Toren: Option ohne Quelle. Die Quellen nennen zwei Spieler. Weil jede Seite für sich spielt, sind auch
// mehr oder ein Spieler allein möglich.
// „American Football“ (GLD, darthelp: Downs, Endzonen) ist ein anderes Spiel und nicht eingebaut.
import { starts } from './start.js';
import { tr, trn } from '../i18n.js';

export const football = {
  id: 'football',
  title: () => 'Football',
  subtitle: (cfg) => `${tr('{n} Tore', { n: cfg.goals })} · ${cfg.kick === 'outer' ? tr('Bull oder 2 × 25') : tr('nur Bull')}`,
  defaults: { goals: 10, kick: 'bull' },

  initLeg: (cfg, n) => ({ ball: Array(n).fill(false), outer: Array(n).fill(0), goals: starts(cfg, n, 0) }),

  score: (leg, p) => leg.goals[p],

  applyDart(leg, p, d, cfg) {
    const info = { pts: 0, marks: 0, bust: false, won: false, hit: false, shot: leg.ball[p] };
    if (!leg.ball[p]) {
      if (d.s !== 25) return info;
      if (d.m === 1) {
        if (cfg.kick !== 'outer') return info;
        leg.outer[p]++;
      }
      if (d.m === 2 || leg.outer[p] >= 2) {
        leg.ball[p] = true;
        info.hit = true;
        info.event = 'ball';
      }
      return info;
    }
    if (d.m !== 2 || d.s <= 0) return info;
    leg.goals[p]++;
    info.pts = 1;
    info.hit = true;
    info.event = 'goal';
    info.won = leg.goals[p] >= cfg.goals;
    return info;
  },

  line(st, p) {
    const darts = st.darts.filter((x) => x.p === p), shots = darts.filter((x) => x.shot);
    const goals = shots.filter((x) => x.hit).length;
    return { darts: darts.length, goals, rate: shots.length ? goals / shots.length : null };
  },
};
