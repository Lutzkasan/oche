// English Cricket (Wickets & Runs, ab 0.15.0). Genau zwei Seiten: Eine schlägt (Batter), die andere wirft auf die
// Wickets (Bowler). Quellen: dolfdarts, GLD Products, Wikipedia, darting.com, darts501/darts-uk.
//   Batter: Von der Summe seiner drei Darts zählt nur, was über 40 liegt, als Runs (60 → 20, 180 → 140). Alle Quellen.
//   Bowler: 25 nimmt ein Wicket, Bull zwei. Alles andere zählt nicht. Sind alle Wickets weg, endet das Innings sofort,
//     überzählige Wickets verfallen (dolfdarts). Dann tauschen die Seiten. Die höhere Run-Summe gewinnt.
// Abweichungen der Quellen als Option:
//   wickets 10 (dolfdarts, GLD, darting.com, Wikipedia, Darts Corner) oder 11 (darts501, darts-uk)
//   innings 1 je Seite (dolfdarts, GLD, darting.com) oder 2 (darts501, darts-uk: „normally two innings“)
//   runs 'over40' oder 'all' = jeder Punkt zählt (Variante darts501, darts-uk)
//   batBull 'points' = 25 und Bull zählen beim Schlagen als Punkte (dolfdarts)
//           'wicket' = sie kosten den Batter ein bzw. zwei Wickets (darts501, darts-uk).
//           ANNAHME: Sie bringen dann keine Punkte, die Quellen nennen nur den Verlust.
// Reihenfolge: Der Batter wirft in jedem Innings zuerst (dolfdarts, GLD). KONFLIKT: darts-uk lässt den Bowler
//   beginnen, nicht eingebaut. ANNAHME: Wer das Leg anwirft, schlägt zuerst. Ausbullen kennt die App nicht.
// ANNAHME Ende im letzten Innings: Liegt der Batter vorn, ist das Leg sofort gewonnen, denn Runs gehen nie verloren.
//   Das gilt auch, wenn er schon vorn liegt, bevor sein letztes Innings beginnt.
// Gleichstand nach dem letzten Innings: Unentschieden (dolfdarts), das Leg zählt für niemanden.
import { tr, trn } from '../i18n.js';

export const RUN_LIMIT = 40;
export const ecRuns = (sum, cfg) => (cfg.runs === 'all' ? sum : Math.max(0, sum - RUN_LIMIT));
export const ecLast = (leg, cfg) => leg.inn >= cfg.innings * 2;
export const ecLeft = (leg, cfg) => cfg.wickets - leg.wickets;

export const engcricket = {
  id: 'engcricket',
  title: () => 'English Cricket',
  subtitle: (cfg) => [trn(cfg.wickets, '1 Wicket', '{n} Wickets'), cfg.innings > 1 ? tr('{n} Innings je Seite', { n: cfg.innings }) : '',
    cfg.runs === 'all' ? tr('jeder Punkt zählt') : tr('Runs über 40'), cfg.batBull === 'wicket' ? tr('Bull kostet Wickets') : ''].filter(Boolean).join(' · '),
  defaults: { wickets: 10, innings: 1, runs: 'over40', batBull: 'points' },
  minPlayers: 2,
  maxPlayers: 2,

  // inn: laufendes Innings (1 …), bat: Seite am Schlag, wickets: gefallene Wickets im laufenden Innings
  initLeg: (cfg, n, starter = 0) => ({ bat: starter, inn: 1, wickets: 0, sum: 0, runs: Array(n).fill(0), out: false }),

  score: (leg, p) => leg.runs[p],

  applyDart(leg, p, d, cfg, dartIdx) {
    if (dartIdx === 0) leg.sum = 0;
    const batting = p === leg.bat;
    const info = { pts: 0, marks: 0, bust: false, won: false, hit: false, role: batting ? 'bat' : 'bowl' };
    const bull = d.s === 25;
    if (batting && !(bull && cfg.batBull === 'wicket')) {
      info.pts = d.s * d.m;
      leg.sum += info.pts;
      info.won = ecLast(leg, cfg) && leg.runs[p] + ecRuns(leg.sum, cfg) > leg.runs[1 - p];
      return info;
    }
    if (!bull) return info;
    const w = Math.min(d.m, ecLeft(leg, cfg));
    leg.wickets += w;
    info[batting ? 'lost' : 'taken'] = w;
    info.hit = !batting;
    info.event = 'wicket';
    if (!ecLeft(leg, cfg)) { leg.out = true; info.endTurn = true; info.event = 'innings'; }
    return info;
  },

  turnEnd(leg, p, cfg, turn) {
    if (p === leg.bat) {
      turn.runs = ecRuns(leg.sum, cfg);
      leg.runs[p] += turn.runs;
    }
    if (!leg.out) return p === leg.bat ? { event: 'runs' } : null;
    const [a, b] = leg.runs;
    if (ecLast(leg, cfg)) return a === b ? { draw: true } : { winner: a > b ? 0 : 1 };
    leg.out = false;
    leg.inn++;
    leg.bat = 1 - leg.bat;
    leg.wickets = 0;
    if (ecLast(leg, cfg) && leg.runs[leg.bat] > leg.runs[1 - leg.bat]) return { winner: leg.bat };
    // Der neue Batter wirft zuerst. Hat er eben als Bowler das letzte Wicket genommen, ist seine Seite gleich noch
    // einmal dran, im Team mit dem Partner.
    return { event: 'innings', again: leg.bat === p ? 'side' : false };
  },

  line(st, p) {
    const darts = st.darts.filter((x) => x.p === p);
    const bat = st.turns.filter((t) => t.p === p && t.runs !== undefined);
    return {
      darts: darts.length, runs: st.leg.runs[p], taken: darts.reduce((a, x) => a + (x.taken || 0), 0),
      perTurn: bat.length ? bat.reduce((a, t) => a + t.runs, 0) / bat.length : null,
    };
  },
};
