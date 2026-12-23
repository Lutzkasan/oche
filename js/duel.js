// Direktvergleich zweier Spieler (ab 0.17.0). Rechnet nur auf vorhandenen Spielen, gespeichert wird nichts.
// Es zählen beendete, gewertete Spiele, in denen beide auf verschiedenen Seiten standen, auch wenn jemand vor dem ersten
// eigenen Dart verlor. Werte (Average, Verlauf) gibt es nur aus eigenen Darts.
import { playerStats, replayCached } from './stats.js';

const sideIdx = (g, id) => { const i = g.playerIds.indexOf(id); return Array.isArray(g.config.team) ? g.config.team[i] : i; };

// big: auch Spiele mit mehr als zwei Spielern und Teamspiele. Sonst nur eins gegen eins. Älteste zuerst.
export function duelGames(games, a, b, big = false) {
  return games.filter((g) => g.status === 'finished' && g.playerIds.includes(a) && g.playerIds.includes(b)
    && (big || g.playerIds.length === 2) && sideIdx(g, a) !== sideIdx(g, b) && !g.excluded)
    .sort((x, y) => x.finishedAt - y.finishedAt);
}

// 'a', 'b' oder 'x' (jemand anders hat gewonnen)
export function duelWinner(g, a, b) {
  const w = replayCached(g).winner;
  return w === seat(g, a) ? 'a' : w === seat(g, b) ? 'b' : 'x';
}
const seat = (g, id) => { const who = g.playerIds.indexOf(id); return replayCached(g).members.findIndex((m) => m.includes(who)); };

// Bilanz: Siege, Legs, laufende Serie { who, n }, letzte Ergebnisse (älteste zuerst)
export function duelRecord(list, a, b) {
  const r = { n: list.length, a: 0, b: 0, x: 0, legs: { a: 0, b: 0 }, form: [], streak: null };
  for (const g of list) {
    const w = duelWinner(g, a, b);
    r[w]++;
    r.form.push(w);
    for (const l of replayCached(g).legResults) { if (l.winner === seat(g, a)) r.legs.a++; else if (l.winner === seat(g, b)) r.legs.b++; }
  }
  const last = r.form.at(-1);
  if (last && last !== 'x') { let n = 0; while (r.form.at(-1 - n) === last) n++; r.streak = { who: last, n }; }
  return r;
}

// Wert des Matches (stats.js, history) je Spiel für beide, nur Spiele, in denen beide einen haben
export function duelSeries(list, mode, a, b) {
  const val = (g, id) => playerStats(id, [g])[mode].history[0]?.value;
  return list.filter((g) => g.mode === mode).map((g) => ({ at: g.finishedAt, a: val(g, a), b: val(g, b), won: duelWinner(g, a, b) }))
    .filter((e) => e.a != null && e.b != null);
}

// Das Paar mit den meisten Spielen eins gegen eins, als Vorauswahl
export function topPair(games, ids) {
  const count = new Map();
  for (const g of games) {
    if (g.status !== 'finished' || g.excluded || g.playerIds.length !== 2 || !g.playerIds.every((id) => ids.includes(id))) continue;
    const k = [...g.playerIds].sort().join(' ');
    count.set(k, (count.get(k) || 0) + 1);
  }
  const best = [...count.entries()].sort((x, y) => y[1] - x[1])[0];
  return best ? best[0].split(' ') : ids.slice(0, 2);
}
