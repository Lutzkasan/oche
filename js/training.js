// Problemzahlen und Trainingsplan (ab 0.19.0). Gespeichert wird nichts: Beides entsteht wie Statistik und Rekorde aus den
// beendeten, gewerteten Spielen. Vier Bereiche, je Bereich eine Liste einzelner Versuche in zeitlicher Folge:
//   scoring   Punkte je Aufnahme beim reinen Punkten: X01 (Single In) in den ersten drei Aufnahmen über Rest 170, Count-Up
//   doubles   Darts auf ein Doppel D1–D20: X01, 121 und Checkout-Trainer mit Ein-Dart-Finish, Bob's 27, Doppel-Training
//   checkout  Reste 41–100 mit drei Darts: X01 mit Double Out, 121, Checkout-Trainer. Feste Spanne, sonst sähe ein Wechsel
//             von leichten zu schweren Resten wie ein Rückschritt aus
//   aim       Darts auf eine Zahl 1–20, Ring egal: Around the Clock, Nine Lives
// Vergleich der Bereiche: Prozent und Punkte lassen sich nicht vergleichen. LEVELS übersetzt jeden Wert in die Bot-Stärke, die ihn
// im Schnitt erreicht (tools/calibrate-training.mjs). Der niedrigste Bereich ist der schwächste. Das ist eine Schätzung aus
// dem Streuungsmodell der Bots, kein gemessener Vergleich mit anderen Menschen.
//
// Plan: gilt von Montag bis Sonntag und rechnet nur mit Spielen von vor Montag, damit er sich in der Woche nicht verschiebt.
// ANNAHMEN (nicht gefragt): fünf Übungen je Woche, der schwächste Bereich zweimal, die anderen einmal. Bots bekommen keinen Plan.
import { hasPlay, replayCached, ownStart, dartsMark, sameDarts } from './stats.js';
import { bandOf, BANDS, bandsFor, WEAK_MAX } from './rules/cotrain.js';

// last = höchstens so viele Versuche bilden den aktuellen Wert, min = ab so vielen zählt er. drill: Übung nach Wert, modes: was als erledigt zählt
export const AREAS = {
  scoring: { last: 60, min: 15, modes: ['countup'], drill: () => ({ mode: 'countup', opts: {} }) },
  doubles: { last: 100, min: 30, modes: ['bobs', 'dbl'], drill: () => ({ mode: 'bobs', opts: { bBull: 0, bHard: 0 } }) },
  checkout: { last: 60, min: 15, modes: ['cotrain', 'c121'], drill: (v) => ({ mode: 'cotrain', opts: { ctCount: 10, ctLevel: v != null && v < 0.05 ? 'easy' : v >= 0.35 ? 'mix' : 'mid' } }) },
  aim: { last: 100, min: 30, modes: ['atc'], drill: () => ({ mode: 'atc', opts: { atcBull: 0, atcOrder: 'asc', atcZone: 'any' } }) },
};

// Werte der Bots bei Stärke 1, 10, 20, … 100, erzeugt mit tools/calibrate-training.mjs
export const LEVEL_STEPS = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
export const LEVELS = {
  scoring: [34.2, 39.0, 45.7, 53.6, 62.3, 72.3, 82.0, 91.7, 101.2, 110.8, 120.4],
  doubles: [0.028, 0.055, 0.094, 0.135, 0.183, 0.229, 0.270, 0.323, 0.382, 0.443, 0.509],
  checkout: [0.011, 0.028, 0.062, 0.111, 0.169, 0.245, 0.312, 0.392, 0.469, 0.558, 0.639],
  aim: [0.235, 0.379, 0.547, 0.663, 0.756, 0.845, 0.902, 0.948, 0.978, 0.992, 0.999],
};
export function levelOf(area, value) {
  const t = LEVELS[area];
  if (value <= t[0]) return LEVEL_STEPS[0];
  for (let i = 1; i < t.length; i++) if (value <= t[i]) return Math.round(LEVEL_STEPS[i - 1] + ((value - t[i - 1]) / (t[i] - t[i - 1])) * (LEVEL_STEPS[i] - LEVEL_STEPS[i - 1]));
  return LEVEL_STEPS.at(-1);
}

// ---------- Versuche eines Spiels ----------
const cache = new WeakMap();
// { scoring: [Zahl], doubles: [0/1], checkout: [0/1], aim: [0/1], rests: [[Rest, 0/1]] } oder null, wenn das Spiel nicht zählt
export function samples(g, id) {
  if (g.status !== 'finished' || g.excluded || !g.playerIds.includes(id) || !hasPlay(g, id)) return null;
  let c = cache.get(g);
  if (!sameDarts(c, g)) cache.set(g, c = { ...dartsMark(g), by: new Map() });
  if (!c.by.has(id)) c.by.set(id, read(g, id));
  return c.by.get(id);
}
function read(g, id) {
  const st = replayCached(g), who = g.playerIds.indexOf(id), m = g.mode, cfg = g.config;
  const turns = st.turns.filter((t) => t.who === who && t.darts.length), darts = st.darts.filter((d) => d.who === who);
  const o = { scoring: [], doubles: [], checkout: [], aim: [], rests: [] };
  const bit = (v) => (v ? 1 : 0);
  if (m === 'countup') o.scoring = turns.map((t) => t.points);
  if (m === 'x01' && cfg.in === 'single') o.scoring = turns.filter((t) => t.round < 3 && t.infos[0].before > 170 && t.darts.length === 3).map((t) => t.points);
  if ((m === 'x01' && cfg.out === 'double') || m === 'c121' || m === 'cotrain') {
    // Rest 50: Ziel ist oft ein Doppel über ein Single, nicht das Bull. Deshalb zählen nur D1 bis D20.
    o.doubles = darts.filter((d) => d.atDouble && d.before !== 50).map((d) => bit(d.won || d.checkout));
    // Double/Master In: Eine Aufnahme vom vollen Startwert ohne Einstieg (Handicap ab 101) ist kein Checkout-Versuch
    const opened = (t) => m !== 'x01' || cfg.in === 'single' || t.infos[0].before !== ownStart(g, id) || t.infos.some((x) => x.pts > 0);
    o.rests = turns.filter((t) => bandOf(t.infos[0].before) && opened(t)).map((t) => [t.infos[0].before, bit(t.infos.some((x) => x.won || x.checkout))]);
    o.checkout = o.rests.filter(([r]) => bandOf(r) === 'mid').map(([, hit]) => hit);
  }
  if (m === 'bobs' || m === 'dbl') o.doubles = darts.filter((d) => d.target !== 25).map((d) => bit(d.hit));
  if (m === 'ninelives' || (m === 'atc' && (cfg.zone === 'any' || cfg.zone === 'skip'))) o.aim = darts.filter((d) => d.target !== 25).map((d) => bit(d.hit));
  return o;
}
const byTime = (games) => [...games].sort((a, b) => (a.finishedAt || 0) - (b.finishedAt || 0));
const sum = (l) => l.reduce((a, v) => a + v, 0);
const mean = (l) => (l.length ? sum(l) / l.length : null);

// ---------- Problemzahlen ----------
export const REST_LAST = 10, REST_MIN = 3; // je Rest zählen die letzten 10 Versuche, damit eine behobene Schwäche verschwindet
// Reste unter der eigenen Quote ihrer Stufe, schwächste zuerst: [{ rest, tries, hits, band }]. Der Vergleich gilt je Stufe, sonst
// stünden nur hohe Reste in der Liste. Zur Sortierung wird die Quote mit drei gedachten Versuchen zur Stufenquote gezogen: 0 von 9
// wiegt schwerer als 0 von 3.
export function weakRests(id, games) {
  const by = new Map();
  for (const g of byTime(games)) for (const [r, hit] of samples(g, id)?.rests || []) { if (!by.has(r)) by.set(r, []); by.get(r).push(hit); }
  const out = [];
  for (const [band, rests] of Object.entries(BANDS)) {
    const l = rests.filter((r) => by.has(r)).map((r) => { const h = by.get(r).slice(-REST_LAST); return { rest: r, tries: h.length, hits: sum(h), band }; });
    const avg = sum(l.map((x) => x.hits)) / (sum(l.map((x) => x.tries)) || 1);
    const pull = (x) => (x.hits + 3 * avg) / (x.tries + 3);
    out.push(...l.filter((x) => x.tries >= REST_MIN && x.hits / x.tries < avg).sort((a, b) => pull(a) - pull(b) || b.tries - a.tries || a.rest - b.rest).slice(0, WEAK_MAX));
  }
  return out;
}
// Problemzahlen für ein Spiel mit mehreren: reihum je eine von jedem, höchstens WEAK_MAX je Stufe
export function weakFor(ids, games, level) {
  const lists = ids.map((id) => weakRests(id, games)), out = [];
  for (const band of bandsFor(level)) {
    const own = lists.map((l) => l.filter((x) => x.band === band).map((x) => x.rest)), got = new Set();
    for (let i = 0; i < WEAK_MAX; i++) for (const l of own) if (i < l.length && got.size < WEAK_MAX) got.add(l[i]);
    out.push(...got);
  }
  return out;
}

// ---------- Bereiche ----------
// Aktueller Wert, Wert davor (gleich viele Versuche) und ob der Unterschied mehr ist als Zufall: trend 1 besser, -1 schlechter,
// 0 nicht zu unterscheiden, null zu wenige Versuche. Schwelle 1,64 Standardfehler: Bei unverändertem Können meldet sie in etwa
// einem von zehn Fällen trotzdem einen Unterschied.
export function progress(area, id, games) {
  const { last, min } = AREAS[area], all = [], points = [];
  for (const g of byTime(games)) {
    const l = samples(g, id)?.[area];
    if (!l?.length) continue;
    all.push(...l);
    points.push({ at: g.finishedAt, value: mean(l), won: null });
  }
  // Mit weniger als zwei vollen Fenstern vergleicht die jüngere Hälfte gegen die ältere
  const k = all.length >= 2 * min ? Math.min(last, Math.floor(all.length / 2)) : last;
  const now = all.slice(-k), before = all.slice(-2 * k, -k);
  const value = now.length >= min ? mean(now) : null, prev = before.length >= min ? mean(before) : null;
  let trend = null;
  if (value != null && prev != null) {
    const both = [...now, ...before], m = mean(both), v = sum(both.map((x) => (x - m) ** 2)) / (both.length - 1);
    const z = v ? (value - prev) / Math.sqrt(v * (1 / now.length + 1 / before.length)) : 0;
    trend = z >= 1.64 ? 1 : z <= -1.64 ? -1 : 0;
  }
  return { area, value, prev, trend, n: all.length, used: now.length, usedPrev: before.length, need: min, points, level: value == null ? null : levelOf(area, value) };
}

// ---------- Plan ----------
// Montag 0 Uhr der Woche von now, Ortszeit
export function weekStart(now = Date.now()) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}
export function weekPlan(id, games, now = Date.now()) {
  const from = weekStart(now), old = games.filter((g) => g.finishedAt < from);
  const week = games.filter((g) => g.finishedAt >= from && g.finishedAt <= now && samples(g, id));
  const list = Object.keys(AREAS).map((a) => progress(a, id, old));
  const known = list.filter((x) => x.level != null).sort((a, b) => a.level - b.level);
  const items = [...known, ...list.filter((x) => x.level == null)].map((x, i) => {
    const goal = i === 0 && known.length > 1 ? 2 : 1, { modes, drill } = AREAS[x.area];
    const played = week.filter((g) => modes.includes(g.mode)).length;
    return { area: x.area, value: x.value, level: x.level, weakest: goal === 2, goal, done: Math.min(goal, played), ...drill(x.value) };
  });
  return { from, items, goal: sum(items.map((x) => x.goal)), done: sum(items.map((x) => x.done)) };
}
