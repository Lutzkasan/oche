// Turniere (ab 0.17.0): jeder gegen jeden ('rr') oder K.-o. ('ko'), nur Einzelspieler, ein festes Spiel je Turnier.
//
// Gespeichert werden nur die Vorgaben: { id, name, format, mode, config, playerIds, double, third, walkovers, shared }.
// Spielplan, Tabelle, Baum und Sieger rechnet tourState jedes Mal aus den Vorgaben und den Spielen aus, wie die
// Engine den Spielstand aus den Darts. Ein Turnierspiel ist ein normales Spiel mit tour (Turnier-ID) und tmatch
// (Schlüssel der Begegnung). Wird es gelöscht oder zurückgenommen, ist die Begegnung wieder offen.
//   playerIds   Reihenfolge = Setzliste. „Auslosen“ mischt sie einmal beim Anlegen.
//   double      jeder gegen jeden: Rückrunde mit getauschtem Anwurf
//   third       K.-o.: Spiel um Platz 3
//   walkovers   [[Schlüssel, Sieger-ID], …]: ohne Spiel gewertet (jemand ist nicht da). Zählt mit der vollen
//               Leg- bzw. Satzzahl zu null.
//   shared      Gleichstand an der Spitze: Titel geteilt, kein Stechen
//
// Schlüssel: r0-1 Runde 1, Begegnung 2. s0r0-0 erstes Stechen. k0-1 K.-o.-Runde 1, Begegnung 2. k3p Spiel um Platz 3.
//
// ANNAHMEN (nicht gefragt): Tabelle nach Siegen, dann Leg-Differenz, gewonnenen Legs, direktem Vergleich (mit Sätzen zählen
// Sätze). Sind danach mehrere Erste gleich, spielen sie ein Stechen jeder gegen jeden, bis einer vorn liegt. Freilose
// im K.-o. gehen an die Ersten der Setzliste.
import { replayCached } from './stats.js';

export const TOUR_MIN = 3;
export const TOUR_MAX = { rr: 12, ko: 16 };

// ---------- Spielplan ----------
// Kreisverfahren. Liefert Runden mit Paaren [Anwerfer, Gegner]. Bei ungerader Zahl fehlt je Runde einer (spielfrei).
// Der erste Name eines Paars wirft an. k ungerade / Runde gerade verteilt den Anwurf bis auf eins gleichmäßig.
export function roundRobin(ids, double = false) {
  const l = ids.length % 2 ? [...ids, null] : [...ids];
  const n = l.length, m = n - 1, rounds = [];
  for (let r = 0; r < m; r++) {
    const pairs = [[l[r], l[m], r % 2 === 0]];
    for (let k = 1; k < n / 2; k++) pairs.push([l[(r + k) % m], l[(r - k + m) % m], k % 2 === 1]);
    rounds.push(pairs.filter(([a, b]) => a != null && b != null).map(([a, b, first]) => (first ? [a, b] : [b, a])));
  }
  return double ? [...rounds, ...rounds.map((p) => p.map(([a, b]) => [b, a]))] : rounds;
}

// Setzplätze der ersten K.-o.-Runde: [0, 7, 3, 4, …]. 1 und 2 treffen erst im Finale aufeinander, Freilose
// (Plätze ab der Spielerzahl) liegen gegen die Ersten der Setzliste und nie gegeneinander.
export function bracketOrder(size) {
  let l = [0];
  while (l.length < size) { const k = l.length * 2; l = l.flatMap((s) => [s, k - 1 - s]); }
  return l;
}
export const bracketSize = (n) => { let s = 2; while (s < n) s *= 2; return s; };

// Zahl der Spiele ohne Stechen, für das Setup
export const matchCount = (format, n, { double, third } = {}) => (format === 'ko' ? n - 1 + (third && n > 3 ? 1 : 0) : (n * (n - 1)) / 2 * (double ? 2 : 1));

export function shuffle(list, rnd = Math.random) {
  const l = [...list];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

// ---------- Begegnungen ----------
// Gewonnene Sätze bzw. Legs je Seite
export const unitsOf = (st) => Array.from({ length: st.n }, (_, p) => (st.cfg.sets > 1 ? st.sets[p] : st.legResults.filter((r) => r.winner === p).length));

// status: wait (Gegner offen), bye (Freilos), open, running, done. score zählt aus Sicht von a und b.
function makeMatch(t, byKey, key, a, b) {
  const m = { key, a, b, status: 'wait', game: null, winner: null, loser: null, score: null, wo: false };
  if (a == null || b == null) return m;
  m.status = 'open';
  // Nur Spiele mit genau diesem Paar. Bringt ein Import dieselbe Begegnung doppelt, gilt die zuerst beendete.
  const games = (byKey.get(key) || []).filter((g) => g.playerIds.length === 2 && g.playerIds.includes(a) && g.playerIds.includes(b));
  const g = games.filter((x) => x.status === 'finished').sort((x, y) => x.finishedAt - y.finishedAt)[0] || games[0];
  if (g) {
    const st = replayCached(g), u = unitsOf(st), i = g.playerIds.indexOf(a);
    m.game = g;
    m.score = [u[i], u[1 - i]];
    m.status = st.finished ? 'done' : 'running';
    if (st.finished) m.winner = g.playerIds[st.winner];
  }
  if (m.status !== 'done') {
    const wo = (t.walkovers || []).find(([k, id]) => k === key && (id === a || id === b));
    if (wo && !g) {
      const need = t.config.sets > 1 ? t.config.sets : t.config.legs;
      Object.assign(m, { status: 'done', wo: true, winner: wo[1], score: wo[1] === a ? [need, 0] : [0, need] });
    }
  }
  if (m.winner != null) m.loser = m.winner === a ? b : a;
  return m;
}

// ---------- Tabelle ----------
export function table(ids, matches) {
  const rows = new Map(ids.map((id) => [id, { id, played: 0, won: 0, lost: 0, plus: 0, minus: 0 }]));
  for (const m of matches) {
    if (m.status !== 'done') continue;
    [[m.a, 0], [m.b, 1]].forEach(([id, i]) => {
      const r = rows.get(id);
      r.played++; r.plus += m.score[i]; r.minus += m.score[1 - i];
      if (m.winner === id) r.won++; else r.lost++;
    });
  }
  return rows;
}

// Teilt ids nach dem Wert von key in Gruppen, höchster Wert zuerst
function split(ids, key) {
  const by = new Map();
  for (const id of ids) { const v = key(id); by.set(v, [...(by.get(v) || []), id]); }
  return [...by.entries()].sort((x, y) => y[0] - x[0]).map(([, l]) => l);
}
// Direkter Vergleich: Siege nur aus Spielen der Gleichen. Zerfällt die Gruppe, zählt für jeden Teil neu.
function direct(ids, matches) {
  if (ids.length < 2) return [ids];
  const inner = matches.filter((m) => m.status === 'done' && ids.includes(m.a) && ids.includes(m.b));
  const parts = split(ids, (id) => inner.filter((m) => m.winner === id).length);
  return parts.length === 1 ? parts : parts.flatMap((p) => direct(p, matches));
}
// Rangfolge als Gruppen: [[Erster], [Zweiter, ebenfalls Zweiter], …]
export function ranking(ids, matches) {
  const rows = table(ids, matches);
  let groups = [ids];
  for (const key of ['won', 'diff', 'plus']) groups = groups.flatMap((g) => split(g, (id) => { const r = rows.get(id); return key === 'diff' ? r.plus - r.minus : r[key]; }));
  return groups.flatMap((g) => direct(g, matches));
}

// ---------- Stand ----------
// Liefert { rounds: [{ kind, no, matches, bye }], matches, table: [{ rank, id, … }] (nur rr), podium: [[IDs Platz 1], …],
//           done, tie: IDs im Gleichstand an der Spitze, next: nächste offene Begegnung, played, total, finishedAt }
export function tourState(t, games) {
  const byKey = new Map();
  for (const g of games) if (g.tour === t.id && g.tmatch) byKey.set(g.tmatch, [...(byKey.get(g.tmatch) || []), g]);
  const make = (key, a, b) => makeMatch(t, byKey, key, a, b);
  const st = t.format === 'ko' ? koState(t, make) : rrState(t, make);
  st.matches = st.rounds.flatMap((r) => r.matches);
  const real = st.matches.filter((m) => m.status !== 'bye');
  st.total = real.length;
  st.played = real.filter((m) => m.status === 'done').length;
  st.next = st.matches.find((m) => m.status === 'running') || st.matches.find((m) => m.status === 'open') || null;
  st.started = real.some((m) => m.status === 'running' || m.status === 'done');
  st.finishedAt = st.done ? Math.max(0, ...real.map((m) => m.game?.finishedAt || 0)) || t.updatedAt : null;
  return st;
}

function rrState(t, make) {
  const ids = t.playerIds;
  const plan = (list, prefix, kind, double) => roundRobin(list, double).map((pairs, r) => ({
    kind, no: r + 1, matches: pairs.map(([a, b], i) => make(`${prefix}${r}-${i}`, a, b)),
    bye: list.length % 2 ? list.find((id) => !pairs.flat().includes(id)) : null,
  }));
  const rounds = plan(ids, 'r', 'round', t.double);
  const main = rounds.flatMap((r) => r.matches);
  let groups = ranking(ids, main);
  let done = main.every((m) => m.status === 'done'), tie = null;
  // Stechen: Gleiche an der Spitze spielen noch einmal jeder gegen jeden, notfalls mehrmals
  for (let s = 0; done && groups[0].length > 1 && !t.shared; s++) {
    tie = groups[0];
    const extra = plan(tie, `s${s}r`, 'playoff', false);
    rounds.push(...extra.map((r) => ({ ...r, stage: s })));
    const ms = extra.flatMap((r) => r.matches);
    if (!ms.every((m) => m.status === 'done')) { done = false; break; }
    groups = [...ranking(tie, ms), ...groups.slice(1)];
    tie = null;
  }
  const rows = table(ids, main);
  let rank = 1;
  const list = groups.flatMap((g) => { const r = rank; rank += g.length; return g.map((id) => ({ rank: r, ...rows.get(id) })); });
  return { rounds, table: list, done, tie, podium: done ? groups.slice(0, 3) : [] };
}

function koState(t, make) {
  const ids = t.playerIds, size = bracketSize(ids.length), rounds = [];
  let slots = bracketOrder(size).map((s) => ids[s] ?? null), first = true;
  while (slots.length > 1) {
    const r = rounds.length, matches = [];
    for (let i = 0; i < slots.length; i += 2) {
      const [a, b] = [slots[i], slots[i + 1]];
      const m = make(`k${r}-${i / 2}`, a, b);
      if (first && (a == null || b == null)) { m.status = 'bye'; m.winner = a ?? b; }
      matches.push(m);
    }
    // of: Begegnungen der Runde (1 Finale, 2 Halbfinale, 4 Viertelfinale …)
    rounds.push({ kind: 'ko', of: matches.length, no: r + 1, matches });
    slots = matches.map((m) => m.winner);
    first = false;
  }
  const final = rounds.at(-1).matches[0], semis = rounds.at(-2)?.matches || [];
  let done = final.status === 'done', third = semis.map((m) => m.loser).filter((x) => x != null);
  // Mit drei Spielern gibt es nur ein echtes Halbfinale, der Verlierer ist Dritter
  if (t.third && ids.length > 3) {
    const m = make('k3p', semis[0].loser, semis[1].loser);
    rounds.splice(-1, 0, { kind: 'third', no: 0, matches: [m] });
    third = m.winner == null ? [] : [m.winner];
    done = done && m.status === 'done';
  }
  return { rounds, table: null, done, tie: null, podium: done ? [[final.winner], [final.loser], third] : [] };
}

// Begegnung ohne Spiel werten (winner) oder die Wertung zurücknehmen (winner null). Liefert die neue Liste
// oder null, wenn dadurch schon begonnene Spiele ihre Gegner verlören (K.-o. nächste Runde, Stechen).
export function withWalkover(t, games, key, winner) {
  const walkovers = (t.walkovers || []).filter(([k]) => k !== key);
  if (winner != null) walkovers.push([key, winner]);
  const linked = (x) => tourState(x, games).matches.filter((m) => m.game).length;
  return linked({ ...t, walkovers }) < linked(t) ? null : walkovers;
}
