// Rekorde und Erfolge (ab 0.18.0). Gespeichert wird nichts: Beides entsteht aus den beendeten, gewerteten Spielen,
// wie der Spielstand aus den Darts. Ein zurückgenommenes, gelöschtes oder nicht gewertetes Spiel zählt deshalb von
// selbst nicht mehr, und alte Spiele zählen rückwirkend mit.
//
// Rekord: beste Leistung eines Spielers. Außer in X01 getrennt je Einstellung (Titel und Untertitel der Regel), sonst
// stünde ein Golf über 9 Loch gegen eines über 18. Je Modus genau eine Größe, die zum Spiel passt:
//   leg    wenigste Darts in einem gewonnenen Leg      score  bester Endstand eines Legs
//   value  Wert des Matches aus stats.js (Beschriftung steht in modes.js, valueInfo in app.js)
// X01 hat vier: höchste Runde, höchstes Finish, bester Match-Average, kürzestes Leg je Startwert und Finish.
// ANNAHMEN (nicht gefragt): Teams und Vorsprung zählen nicht bei leg und score (wie in stats.js), Werte ab 0 abwärts sind kein
// Rekord, der Average zählt ab MIN_DARTS Darts. Bots sammeln nichts, das entscheidet app.js.
import { RULES } from './engine.js';
import { tr } from './i18n.js';
import { playerStats, hasPlay, ownStart, replayCached, dartsMark, sameDarts } from './stats.js';
import { tourState } from './tournament.js';

export const MIN_DARTS = 9;
const KIND = {
  atc: 'leg', chase: 'leg', dbl: 'leg', steeples: 'leg', football: 'leg',
  shanghai: 'score', bobs: 'score', halveit: 'score', bermuda: 'score', jdc: 'score', golf: 'score', gallery: 'score',
  baseball: 'score', countup: 'score', snooker: 'score', engcricket: 'score', atc180: 'score', scram: 'score', cotrain: 'score',
};
// Weniger ist besser: Darts je Leg, Schläge, Darts bis Killer
export const isLow = (kind, mode) => kind === 'leg' || mode === 'golf' || mode === 'killer';

// Einstellung als Text. Ausgeloste Zahlen gehören nicht dazu, sonst wäre jedes Zufallsspiel eine eigene Einstellung.
function variantOf(g, id) {
  const rule = RULES[g.mode];
  let cfg = g.config, extra = '';
  if (g.mode === 'x01') cfg = { ...cfg, start: ownStart(g, id) };
  if (g.mode === 'cricket' && cfg.numbers) { const { numbers, ...rest } = cfg; cfg = rest; extra = ' · ' + tr('Zufall'); }
  return `${rule.title(cfg)} · ${rule.subtitle(cfg)}${extra}`;
}

// Alles, was ein Spiel zu Rekorden und Erfolgen eines Spielers beiträgt. null = zählt nicht.
const cache = new WeakMap();
export function gameFacts(g, id) {
  if (g.status !== 'finished' || g.excluded || !g.playerIds.includes(id)) return null;
  let c = cache.get(g);
  if (!sameDarts(c, g) || c.at !== g.finishedAt) cache.set(g, c = { ...dartsMark(g), at: g.finishedAt, by: new Map() });
  if (!c.by.has(id)) c.by.set(id, facts(g, id));
  return c.by.get(id);
}
function facts(g, id) {
  if (!hasPlay(g, id)) return null;
  const m = g.mode, all = playerStats(id, [g]), s = all[m], st = replayCached(g);
  const who = g.playerIds.indexOf(id), p = st.members.findIndex((l) => l.includes(who)), team = st.n !== g.playerIds.length;
  const records = [];
  const rec = (kind, value, variant = variantOf(g, id)) => {
    if (value == null || !(value > 0) || !Number.isFinite(value)) return;
    records.push({ key: `${m}|${kind}|${variant}`, mode: m, kind, value, low: isLow(kind, m), label: variant || 'X01' });
  };
  const value = s.history[0]?.value;
  if (m === 'x01') {
    rec('high', s.high, '');
    rec('out', s.highOut, '');
    if (s.darts >= MIN_DARTS) rec('avg', value, '');
    rec('leg', Object.values(s.byStart)[0]?.bestLeg);
  } else if (KIND[m] === 'leg') rec('leg', s.bestLeg);
  else if (KIND[m] === 'score') rec('score', m === 'golf' ? s.best[g.config.holes] : s.bestScore);
  else rec('value', value);
  const mine = st.turns.filter((t) => t.who === who);
  const rivals = (g.config.botLevels || []).filter((v, i) => v != null && !st.members[p].includes(i));
  const won = st.n > 1 ? st.winner === p : null;
  return {
    at: g.finishedAt, mode: m, records, won, team, darts: s.darts,
    turns100: m === 'x01' ? s.t100 + s.t140 + s.t180 : 0, turns140: m === 'x01' ? s.t140 + s.t180 : 0, t180: m === 'x01' ? s.t180 : 0,
    out: m === 'x01' ? s.highOut : 0, bullOut: m === 'x01' ? mine.filter((t) => t.won && t.darts.at(-1).s === 25 && t.darts.at(-1).m === 2).length : 0,
    leg501: m === 'x01' && ownStart(g, id) === 501 ? s.bestLeg : null, avg: m === 'x01' && s.darts >= MIN_DARTS ? value ?? 0 : 0,
    nine: m === 'cricket' ? mine.filter((t) => t.marks === 9).length : 0,
    shanghai: s.shanghais || 0, ace: s.aces && m === 'golf' ? s.aces : 0, survived: m === 'bobs' ? s.survived : 0,
    bot: won && rivals.length ? Math.max(...rivals) : 0,
  };
}

const byTime = (a, b) => (a.finishedAt || 0) - (b.finishedAt || 0);
const better = (r, old) => (r.low ? r.value < old.value : r.value > old.value);

// Bestwerte: Map Schlüssel → { …, at, gameId }. Bei gleichem Wert bleibt der ältere stehen.
export function records(id, games) {
  const best = new Map();
  for (const g of [...games].sort(byTime)) {
    for (const r of gameFacts(g, id)?.records || []) {
      const old = best.get(r.key);
      if (!old || better(r, old)) best.set(r.key, { ...r, at: g.finishedAt, gameId: g.id });
    }
  }
  return best;
}

// ---------- Erfolge ----------
// [id, Gruppe, Ziel, Messwert aus dem Zählerstand]. Namen und Beschreibungen stehen in app.js. low: Ziel ist eine Obergrenze.
export const MODE_COUNT = Object.keys(RULES).length;
export const AWARDS = [
  ['ton', 'x01', 1, (a) => a.turns100], ['t140', 'x01', 1, (a) => a.turns140], ['max', 'x01', 1, (a) => a.t180], ['max10', 'x01', 10, (a) => a.t180],
  ['out100', 'x01', 100, (a) => a.out], ['out150', 'x01', 150, (a) => a.out], ['bull', 'x01', 1, (a) => a.bullOut],
  ['avg50', 'x01', 50, (a) => a.avg], ['avg70', 'x01', 70, (a) => a.avg],
  ['leg30', 'x01', 30, (a) => a.leg501], ['leg21', 'x01', 21, (a) => a.leg501], ['leg15', 'x01', 15, (a) => a.leg501],
  ['nine', 'games', 1, (a) => a.nine], ['shanghai', 'games', 1, (a) => a.shanghai], ['ace', 'games', 1, (a) => a.ace], ['bobs', 'games', 1, (a) => a.survived],
  ['modes10', 'games', 10, (a) => a.modes.size], ['modesAll', 'games', MODE_COUNT, (a) => a.modes.size],
  ['win1', 'wins', 1, (a) => a.wins], ['win25', 'wins', 25, (a) => a.wins], ['win100', 'wins', 100, (a) => a.wins],
  ['streak5', 'wins', 5, (a) => a.bestRun], ['streak10', 'wins', 10, (a) => a.bestRun],
  ['team', 'wins', 1, (a) => a.teamWins], ['bot50', 'wins', 50, (a) => a.bot], ['bot80', 'wins', 80, (a) => a.bot], ['tour', 'wins', 1, (a) => a.tours],
  ['darts1k', 'wins', 1000, (a) => a.darts], ['darts10k', 'wins', 10000, (a) => a.darts],
].map(([id, group, need, val]) => ({ id, group, need, val, low: id.startsWith('leg') }));

// Stand aller Erfolge: [{ id, group, need, low, value, at }], at = Zeitpunkt des Erreichens oder null
export function awards(id, games, tours = []) {
  const events = games.map((g) => gameFacts(g, id)).filter(Boolean);
  for (const t of tours) {
    if (!t.playerIds.includes(id)) continue;
    const x = tourState(t, games);
    if (x.done && x.podium[0].includes(id)) events.push({ at: x.finishedAt, tour: true });
  }
  events.sort((a, b) => a.at - b.at || (a.tour ? 1 : 0) - (b.tour ? 1 : 0));
  const a = { leg501: null, modes: new Set(), wins: 0, run: 0, bestRun: 0, teamWins: 0, tours: 0, out: 0, avg: 0, bot: 0 };
  const SUM = ['turns100', 'turns140', 't180', 'bullOut', 'nine', 'shanghai', 'ace', 'survived', 'darts'], MAX = ['out', 'avg', 'bot'];
  for (const k of SUM) a[k] = 0;
  const got = new Map();
  for (const e of events) {
    if (e.tour) a.tours++;
    else {
      for (const k of SUM) a[k] += e[k];
      for (const k of MAX) a[k] = Math.max(a[k], e[k]);
      if (e.leg501 != null) a.leg501 = Math.min(a.leg501 ?? Infinity, e.leg501);
      a.modes.add(e.mode);
      if (e.won) { a.wins++; a.run++; if (e.team) a.teamWins++; } else if (e.won === false) a.run = 0;
      a.bestRun = Math.max(a.bestRun, a.run);
    }
    for (const w of AWARDS) {
      const v = w.val(a);
      if (!got.has(w.id) && v != null && (w.low ? v <= w.need : v >= w.need)) got.set(w.id, e.at);
    }
  }
  return AWARDS.map((w) => ({ id: w.id, group: w.group, need: w.need, low: w.low, value: w.val(a), at: got.get(w.id) ?? null }));
}

// Neu durch Spiel g: übertroffene Rekorde mit altem Wert, dazu erreichte Erfolge. Der erste Wert überhaupt ist kein neuer
// Rekord, sonst meldete jedes erste Spiel mehrere.
export function newsFor(id, g, games, tours = []) {
  if (!gameFacts(g, id)) return { records: [], awards: [] };
  const rest = games.filter((x) => x.id !== g.id);
  const old = records(id, rest), now = records(id, [g]);
  const recs = [...now.values()].filter((r) => old.has(r.key) && better(r, old.get(r.key))).map((r) => ({ ...r, prev: old.get(r.key).value }));
  return { records: recs, awards: newAwards(id, games, tours, rest, tours) };
}
// Erfolge, die es mit dem alten Stand noch nicht gab
export function newAwards(id, games, tours, oldGames, oldTours) {
  const before = new Set(awards(id, oldGames, oldTours).filter((w) => w.at != null).map((w) => w.id));
  return awards(id, games, tours).filter((w) => w.at != null && !before.has(w.id));
}
