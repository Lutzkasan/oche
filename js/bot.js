// Bot-Spieler (ab 0.11.0). Ein Bot ist ein Profil mit bot: { level, adapt }. Er zielt auf ein Feld, der Treffpunkt
// streut zufällig um den Zielpunkt (zweidimensionale Normalverteilung, Streuung sigma in mm). Aus dem Treffpunkt
// und der genormten Scheibe folgt der Dart { s, m }. Doppelquote, Checkouts und Fehlwürfe entstehen so aus
// derselben Streuung, keine davon ist eigens erfunden.
//
// Stärke 1 bis 100, linear im 3-Dart-Average im Spiel 501 Double Out (Wunsch des Nutzers: 1 = blutiger Anfänger,
// 100 = Weltmeisterklasse, dazwischen gleichmäßig verteilt). AVG_MIN und AVG_MAX sind die Endpunkte.
// ANNAHME (dem Nutzer am 17.12.2026 genannt): Stufe 1 etwa 18, Stufe 100 etwa 105. Weltmeister liegen im TV-Finale
// meist um 100. Geeicht ist auf den Average im Spiel (mit Checkout), weil die Statistik der App ihn so misst und
// „Bot passt sich an“ den Average der Spieler mit dem des Bots vergleicht.
//
// Bot-Darts landen wie jeder Dart in der Dartliste. Replay, Undo, Fortsetzen, Sicherung und Statistik behandeln sie
// gleich. Der Zufall steckt nur in der Entscheidung, welcher Dart eingetragen wird, nicht im Replay.
//
// Taktik je Modus: plan(st) liefert { aim, call? } oder { stop: true }. aim ist { s, m } mit
//   m 3 Triple, m 2 Doppel, m 1 äußeres Single, m 0 die Zahl, Ring egal. s 25: m 2 Bull-Mitte, m 1 der 25er-Ring.
import { tnBull } from './rules/tennis.js';
import { atc180Target } from './rules/atc180.js';
import { BOARD_ORDER } from './charts.js';
import { checkoutDarts } from './checkout.js';
import { ALL_DARTS, value } from './rules/x01.js';
import { cricketRows, mickeyRows, shoveRows, NEED } from './rules/cricket.js';
import { warFields, warOpen } from './rules/war.js';
import { LINES, usesBeds, parseBed } from './rules/ttt.js';
import { snTable, snIsRed, snOn, snNeedsCall } from './rules/snooker.js';
import { atcTargets, chaseTargets } from './rules/atc.js';
import { shanghaiTarget } from './rules/shanghai.js';
import { bobsTarget } from './rules/bobs.js';
import { halveTarget } from './rules/halveit.js';
import { hareTarget } from './rules/hare.js';
import { golfHole, golfTarget, GOLF_TABLES } from './rules/golf.js';
import { jdcVisit, jdcDartTarget } from './rules/jdc.js';
import { galleryOut } from './rules/gallery.js';
import { baseballTarget } from './rules/baseball.js';
import { steepleTarget } from './rules/steeples.js';
import { fivesValue } from './rules/fives.js';
import { scramNums } from './rules/scram.js';

export const LEVEL_MIN = 1, LEVEL_MAX = 100;
export const AVG_MIN = 18, AVG_MAX = 105;
export const clampLevel = (v) => Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(Number(v) || LEVEL_MIN)));
export const avgFor = (level) => AVG_MIN + ((clampLevel(level) - 1) / (LEVEL_MAX - 1)) * (AVG_MAX - AVG_MIN);
export const levelForAvg = (avg) => clampLevel(1 + ((avg - AVG_MIN) / (AVG_MAX - AVG_MIN)) * (LEVEL_MAX - 1));

// ---------- Scheibe (WDF-Maße in mm, Radien bis zur Mitte des Drahts) ----------
const R = { dbull: 6.35, bull: 15.9, tIn: 99, tOut: 107, dIn: 162, dOut: 170 };
const AIM_R = { 3: 103, 2: 166, 1: 134, 0: 118 };
const AIM_SMALL = 57; // Mitte des kleinen Singles (zwischen Bull 15,9 und Triple 99)

// Dart an Punkt (x nach rechts, y nach oben, Mitte 0/0)
export function fieldAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.dbull) return { s: 25, m: 2 };
  if (r <= R.bull) return { s: 25, m: 1 };
  if (r > R.dOut) return { s: 0, m: 1 };
  const deg = ((Math.atan2(x, y) * 180) / Math.PI + 360 + 9) % 360; // im Uhrzeigersinn ab oben, 20 mittig oben
  const s = BOARD_ORDER[Math.floor(deg / 18) % 20];
  const m = r >= R.tIn && r <= R.tOut ? 3 : r >= R.dIn ? 2 : 1;
  // Single: kleines (innen, zwischen Bull und Triple) oder großes (außen). botEntry gibt r nur weiter, wenn die Regel es verlangt.
  return m === 1 ? { s, m, r: r < R.tIn ? 'i' : 'o' } : { s, m };
}

export function aimPoint(aim) {
  if (aim.s === 25) return aim.m === 1 ? [0, 11] : [0, 0];
  const a = (BOARD_ORDER.indexOf(aim.s) * 18 * Math.PI) / 180;
  const r = aim.m === 1 && aim.r === 'i' ? AIM_SMALL : AIM_R[aim.m] ?? AIM_R[0];
  return [r * Math.sin(a), r * Math.cos(a)];
}

// Normalverteilt nach Box-Muller. rnd liefert Zahlen in [0, 1).
function gauss(rnd) {
  const u = Math.max(rnd(), 1e-12), v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function throwAt(aim, sigma, rnd = Math.random) {
  const [x, y] = aimPoint(aim);
  return fieldAt(x + sigma * gauss(rnd), y + sigma * gauss(rnd));
}

// ---------- Eichung ----------
// Rasterzellen der Scheibe (1 mm × 1°) mit Mittelpunkt, Fläche und Dart. Einmal angelegt.
let CELLS = null;
function cells() {
  if (CELLS) return CELLS;
  CELLS = [];
  for (let r = 0.5; r < R.dOut; r += 1) {
    for (let a = 0.5; a < 360; a += 1) {
      const t = (a * Math.PI) / 180, x = r * Math.sin(t), y = r * Math.cos(t);
      CELLS.push({ x, y, area: (r * Math.PI) / 180, d: fieldAt(x, y) });
    }
  }
  return CELLS;
}

// Wahrscheinlichkeit jedes Darts beim Zielen auf aim mit Streuung sigma. Schlüssel 's/m', '0/1' = daneben.
const probCache = new Map();
export function outcomeProbs(aim, sigma) {
  const key = `${aim.s}/${aim.m}/${sigma.toFixed(2)}`;
  if (probCache.has(key)) return probCache.get(key);
  const [ax, ay] = aimPoint(aim), k = 1 / (2 * Math.PI * sigma * sigma), out = {};
  let on = 0;
  for (const c of cells()) {
    const p = k * Math.exp(-((c.x - ax) ** 2 + (c.y - ay) ** 2) / (2 * sigma * sigma)) * c.area;
    if (p < 1e-9) continue;
    const id = `${c.d.s}/${c.d.m}`;
    out[id] = (out[id] || 0) + p;
    on += p;
  }
  out['0/1'] = Math.max(0, 1 - on);
  if (probCache.size > 2000) probCache.clear();
  probCache.set(key, out);
  return out;
}

// Streuung je Stufe (Index 0 = Stufe 1), erzeugt mit tools/calibrate-bot.mjs (5000 Legs je Rasterpunkt).
// Geeicht auf den 3-Dart-Average im Spiel 501 Double Out, wie die App ihn misst (Checkout-Darts und Busts zählen mit).
// Ändern sich AVG_MIN, AVG_MAX oder die X01-Taktik unten, Tabelle neu erzeugen. Ein Test prüft Stichproben.
export const SIGMA = [47.64, 45.55, 43.62, 41.95, 40.34, 38.79, 37.26, 35.78, 34.42, 33.36, 32.29, 31.20, 30.15, 29.11, 28.29, 27.48, 26.63, 25.79, 25.00, 24.28, 23.69, 23.10, 22.55, 22.01, 21.47, 20.94, 20.43, 20.01, 19.58, 19.14, 18.68, 18.23, 17.89, 17.56, 17.22, 16.91, 16.61, 16.30, 16.02, 15.73, 15.44, 15.16, 14.87, 14.58, 14.33, 14.09, 13.85, 13.61, 13.37, 13.12, 12.88, 12.69, 12.50, 12.31, 12.12, 11.90, 11.68, 11.46, 11.30, 11.15, 10.99, 10.83, 10.66, 10.49, 10.32, 10.15, 9.99, 9.84, 9.69, 9.53, 9.38, 9.22, 9.07, 8.92, 8.78, 8.63, 8.50, 8.38, 8.25, 8.13, 8.00, 7.87, 7.73, 7.60, 7.47, 7.35, 7.23, 7.10, 6.98, 6.86, 6.74, 6.63, 6.52, 6.41, 6.31, 6.22, 6.12, 6.03, 5.94, 5.84];
export const sigmaFor = (level) => SIGMA[clampLevel(level) - 1];

// ---------- Ziele ----------
const T = (s) => ({ s, m: 3 }), Dd = (s) => ({ s, m: 2 }), S1 = (s) => ({ s, m: 1 }), ANY = (s) => ({ s, m: 0 });
const BULL = { s: 25, m: 2 }, OUTER = { s: 25, m: 1 };
const asAim = (d) => (d.s === 25 ? (d.m === 2 ? BULL : OUTER) : d.m === 1 && d.r ? { s: d.s, m: 1, r: d.r } : { s: d.s, m: d.m });
// Zahl treffen, Ring egal. Bull als Ziel: Mitte.
const hitAim = (n) => (n === 25 ? BULL : ANY(n));
const tripleAim = (n) => (n === 25 ? BULL : T(n));
const doubleAim = (n) => (n === 25 ? BULL : Dd(n));
const others = (st, p) => Array.from({ length: st.n }, (_, q) => q).filter((q) => q !== p);
const left = (st) => 3 - st.turn.darts.length;

// Lieblingsdoppel als Rest, für Setup-Darts
const LEAVE = [40, 32, 36, 24, 16, 20, 8, 12, 28, 38, 34, 30, 26, 22, 18, 14, 10, 6, 4, 2];

// X01-artig: Rest auschecken, sonst punkten, ohne sich ins Aus zu stellen
function finishAim(rem, darts, out = 'double', over = 'exact') {
  if (over === 'under') {
    // Überwerfen checkt (Shooting Gallery): mit Single Out reicht jeder Treffer über den Rest
    if (out === 'single') return rem <= 50 ? BULL : T(20);
    if (rem <= 40 && rem > 0) return Dd(Math.max(1, Math.min(20, Math.ceil(rem / 2))));
  }
  const path = rem > 0 ? checkoutDarts(rem, darts, out) : null;
  if (path) return asAim(path[0]);
  const minLeave = out === 'single' ? 1 : 2;
  if (rem <= 100 && out !== 'single') {
    // Kein Finish in dieser Aufnahme: ein Lieblingsdoppel als Rest stellen, möglichst mit einem Single
    for (const v of LEAVE) {
      const need = rem - v;
      if (need <= 0) continue;
      if (need <= 20) return S1(need);
      if (need === 25) return OUTER;
      if (need % 3 === 0 && need <= 60) return T(need / 3);
    }
  }
  if (rem - 60 >= minLeave) return T(20);
  const best = ALL_DARTS.filter((d) => d.s !== 25 && rem - value(d) >= minLeave).sort((a, b) => value(b) - value(a))[0];
  return best ? asAim(best) : S1(1);
}

// Cricket-artig: Reihen schließen, mit Vorsprung punkten
function marksAim(st, rows, o = {}) {
  const leg = st.leg, p = st.current, opp = others(st, p);
  const mine = (r) => leg.marks[p][r.key];
  const openFor = (q, r) => leg.marks[q][r.key] < NEED;
  const rowAim = (r, need) => {
    if (r.key === 'B') return BULL;
    if (r.key === 'D') return Dd(20);
    if (r.key === 'T') return T(20);
    // Überschuss geht an die anderen (Shove Ha'penny): nur so viel werfen, wie fehlt
    if (o.gift) return need >= 3 ? T(r.value) : S1(r.value);
    return T(r.value);
  };
  if (o.ordered) {
    const r = rows.find((x) => mine(x) < NEED);
    if (r) return rowAim(r, NEED - mine(r));
    // Alles zu, aber nach Punkten hinten: dort punkten, wo noch jemand offen ist
    const gap = rows.find((x) => x.value && opp.some((q) => openFor(q, x))) || rows.find((x) => opp.some((q) => openFor(q, x)));
    return gap ? rowAim(gap, NEED) : T(20);
  }
  if (o.points) {
    const cut = o.points === 'cutthroat';
    const scores = leg.score, my = scores[p], others_ = opp.map((q) => scores[q]);
    const behind = cut ? my >= Math.min(...others_) : my <= Math.max(...others_);
    if (behind) {
      const r = rows.find((x) => x.value && !openFor(p, x) && opp.some((q) => openFor(q, x)));
      if (r) return rowAim(r, 3);
    }
  }
  const open = rows.filter((x) => openFor(p, x));
  // Zuerst Reihen, die noch jemand anderem offen sind (dort zählen Punkte), sonst jede offene
  const r = open.find((x) => opp.some((q) => openFor(q, x))) || open[0];
  return r ? rowAim(r, NEED - mine(r)) : T(20);
}

// Tic-Tac-Toe: gewinnen, blocken, Mitte, Ecken, Rest
function tttAim(st) {
  const leg = st.leg, p = st.current, g = st.cfg.grid;
  const free = (i) => leg.owner[i] < 0;
  const line = (who) => {
    for (const l of LINES) {
      const mine = l.filter((i) => leg.owner[i] === who).length, open = l.filter(free);
      if (mine === 2 && open.length === 1) return open[0];
    }
    return -1;
  };
  let c = line(p);
  if (c < 0) for (const q of others(st, p)) { c = line(q); if (c >= 0) break; }
  if (c < 0) c = [4, 0, 2, 6, 8, 1, 3, 5, 7].find(free) ?? -1;
  if (c < 0) return T(20);
  if (usesBeds(st.cfg)) return asAim(parseBed(st.cfg.beds[c]));
  const v = g[c];
  return st.cfg.need === 1 ? hitAim(v) : tripleAim(v);
}

function killerAim(st) {
  const leg = st.leg, p = st.current, nums = st.cfg.numbers, dbl = st.cfg.zone === 'double';
  const aim = (n) => (dbl ? Dd(n) : T(n));
  if (!leg.killer[p]) return aim(nums[p]);
  // Gegner mit den wenigsten Leben zuerst, Killer vor Nicht-Killern
  const prey = others(st, p).filter((q) => leg.lives[q] > 0)
    .sort((a, b) => (leg.killer[b] - leg.killer[a]) || (leg.lives[a] - leg.lives[b]))[0];
  return aim(nums[prey ?? p]);
}

function blindAim(st, rnd) {
  const nums = st.cfg.numbers, p = st.current;
  const pool = nums.filter((n, q) => q !== p && st.leg.lives[q] > 0);
  const n = pool.length ? pool[Math.floor(rnd() * pool.length)] : 20;
  return st.cfg.triple ? T(n) : Dd(n);
}

function warAim(st) {
  const leg = st.leg, p = st.current, cfg = st.cfg, fields = warFields(cfg);
  if (leg.tb) return BULL;
  const weight = (f) => (leg.pts ? f : 10);
  let cand;
  if (cfg.style === 'rounds') {
    cand = fields.filter((f) => leg.owner[f] !== p).map((f) => {
      const o = leg.owner[f], gap = (o < 0 ? 0 : leg.prog[o][f]) - leg.prog[p][f] + 1;
      return [f, weight(f) / gap];
    });
  } else {
    cand = fields.filter((f) => warOpen(leg, f, p)).map((f) => {
      const need = leg.owner[f] < 0 ? cfg.need - leg.prog[p][f] : leg.strength[f] + 1 - leg.turnMarks[f];
      return [f, weight(f) / Math.max(1, need)];
    });
  }
  if (!cand.length) return T(20);
  cand.sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  return tripleAim(cand[0][0]);
}

function followPlan(st, sigma) {
  const leg = st.leg, t = st.turn, cfg = st.cfg, k = t.darts.length;
  const mode = k === 0 ? (leg.target ? 'hit' : 'set') : leg.mode;
  const hitAt = k === 0 ? -1 : leg.hitAt;
  if (mode === 'hit' && hitAt < 0) return { aim: asAim(leg.target) };
  // Getroffen oder am Setzen: mit „letzter Dart legt fest" nach einem schweren Ziel aufhören. Ein einfaches Feld lässt der Bot
  // nur stehen, wenn der nächste Dart eher die Scheibe verfehlt (kostet ein Leben) als ein schweres Ziel trifft. Bis 0.19.3
  // blieb es immer stehen: Zwei Bots ab etwa Stufe 70 trafen es ohne Ende, und das Spiel hörte kaum auf.
  const aim = T(20);
  if (cfg.set !== 'first' && k > 0) {
    const now = leg.setDart || leg.target; // gilt als Ziel, wenn der Bot jetzt aufhört
    if (now?.s) {
      const pr = outcomeProbs(aim, sigma), hard = ([id]) => !id.endsWith('/1') || id === '25/1';
      if (now.m > 1 || now.s === 25 || pr['0/1'] >= Object.entries(pr).filter(hard).reduce((sum, [, q]) => sum + q, 0)) return { stop: true };
    }
  }
  return { aim };
}

function golfPlan(st, sigma) {
  const leg = st.leg, cfg = st.cfg, target = golfTarget(golfHole(leg, st.current));
  const aim = doubleAim(target);
  if (cfg.count === 'last' && st.turn.darts.length > 0) {
    const tab = GOLF_TABLES[cfg.table], pr = outcomeProbs(aim, sigma);
    let e = 0;
    for (const [id, q] of Object.entries(pr)) { const [s, m] = id.split('/').map(Number); e += q * (s === target ? tab[m] : tab.miss); }
    if (leg.cur <= e) return { stop: true };
  }
  return { aim };
}

function fivesAim(st) {
  const leg = st.leg, p = st.current, cfg = st.cfg, k = st.turn.darts.length;
  const sum = k === 0 ? 0 : leg.sum;
  const cap = cfg.over === 'reach' ? Infinity : (cfg.goal - leg.score[p]) * 5 - sum;
  const darts = ALL_DARTS.map((d) => ({ d, v: fivesValue(d, cfg) }));
  const pick = (ok) => darts.filter(({ v }) => v > 0 && v <= cap && ok(v)).sort((a, b) => b.v - a.v)[0]?.d;
  // Jeder der übrigen Darts braucht noch mindestens 1 Punkt. Bis 0.17.0 blieb dafür kein Platz: Bei Rest 1 warf der Bot
  // erst auf die 5 und danach zwangsläufig einen Bust. Standen beide Bots dort, endete das Spiel nie.
  const room = (v) => cap - v >= 2 - k;
  const d = k === 2 ? pick((v) => (sum + v) % 5 === 0) : pick((v) => v % 5 === 0 && room(v)) || pick(room);
  return d ? asAim(d) : S1(5);
}

function gotchaAim(st) {
  const leg = st.leg, p = st.current, cfg = st.cfg, my = leg.score[p], rem = cfg.goal - my;
  const dbl = cfg.out === 'double';
  const fin = ALL_DARTS.find((d) => value(d) === rem && (!dbl || d.m === 2));
  if (fin) return asAim(fin);
  // Gegner auf genau seinen Stand zurückwerfen, wenn ein Dart dorthin reicht
  const hunt = others(st, p).map((q) => leg.score[q] - my).filter((g) => g > 0 && g <= 60 && g < rem)
    .map((g) => ALL_DARTS.filter((d) => value(d) === g).sort((a, b) => b.m - a.m)[0]).filter(Boolean);
  if (hunt.length) return asAim(hunt[0]);
  if (cfg.over === 'back' || rem > 60 + (dbl ? 2 : 0)) return T(20);
  const safe = ALL_DARTS.filter((d) => value(d) < rem - (dbl ? 1 : 0)).sort((a, b) => value(b) - value(a))[0];
  return safe ? asAim(safe) : S1(1);
}

function scramAim(st) {
  const leg = st.leg, p = st.current, cfg = st.cfg;
  if (leg.tb) return BULL;
  const open = scramNums(cfg).filter((n) => !leg.closed[n]).sort((a, b) => b - a);
  if (!open.length) return T(20);
  return p === leg.stopper ? hitAim(open[0]) : tripleAim(open[0]);
}

function snookerPlan(st) {
  const leg = st.leg, cfg = st.cfg, t = snTable(cfg);
  const colourAim = (s) => ({ aim: hitAim(s), call: snNeedsCall(leg, cfg) ? s : undefined });
  if (cfg.variant === 'tm') {
    const need = st.turn.darts.length === 0 ? 'red' : leg.need;
    return need === 'red' ? { aim: hitAim(5) } : colourAim(25);
  }
  const on = snOn(leg);
  if (on === 'red') {
    // Rote mit roten Nachbarn: ein knapper Fehlwurf trifft dann keine Farbe (Foul)
    const reds = t.reds.filter((r) => leg.reds[r]);
    const safe = (r) => { const i = BOARD_ORDER.indexOf(r); return [BOARD_ORDER[(i + 19) % 20], BOARD_ORDER[(i + 1) % 20]].filter((x) => snIsRed(cfg, x)).length; };
    reds.sort((a, b) => safe(b) - safe(a) || a - b);
    return { aim: hitAim(reds[0] ?? 1) };
  }
  if (on === 'colour') return colourAim(25); // Schwarz (Bull) bringt am meisten
  return colourAim(on);
}

// Castle: eigene Burg bauen. Steht ein Gegner kurz vor dem Ziel und weiter als man selbst, dessen Steine abreißen.
function castleAim(st) {
  const { bricks } = st.leg, p = st.current, { numbers, goal } = st.cfg;
  if (goal - bricks[p] <= 3) return T(numbers[p]);
  const top = others(st, p).sort((a, b) => bricks[b] - bricks[a])[0];
  return T(numbers[goal - bricks[top] <= 3 && bricks[top] > bricks[p] ? top : p]);
}

// Tennis: Aufschlag mitten in die Hälfte, damit auch ein knapper Fehlwurf noch gilt (11 zwischen 8 und 14, 6 zwischen 13 und 10)
function tennisAim(st) {
  const leg = st.leg;
  if (tnBull(leg)) return BULL;
  if (leg.target !== null) return T(leg.target);
  const n = leg.half === 0 ? 11 : 6;
  return st.turn.darts.length ? ANY(n) : st.cfg.ace ? Dd(n) : T(n);
}

function highlowAim(st) {
  if (st.cfg.dir === 'low') return BULL;
  if (st.cfg.ban180 && st.turn.darts.length === 2 && st.leg.turnPts === 120) return S1(20);
  return T(20);
}

// Taktik je Modus. Rückgabe { aim, call? } oder { stop: true }.
const PLANS = {
  x01: (st) => {
    const leg = st.leg, p = st.current, cfg = st.cfg;
    if (!leg.opened[p]) return { aim: cfg.in === 'double' ? Dd(20) : T(20) };
    return { aim: finishAim(leg.rem[p], left(st), cfg.out) };
  },
  c121: (st) => ({ aim: finishAim(st.leg.rem[st.current], left(st), 'double') }),
  cotrain: (st) => ({ aim: finishAim(st.leg.rem[st.current], left(st), 'double') }),
  gallery: (st) => { const { out, over } = galleryOut(st.cfg); return { aim: finishAim(st.leg.rem[st.current], left(st), out, over) }; },
  cricket: (st) => ({ aim: marksAim(st, cricketRows(st.cfg), { points: st.cfg.variant === 'cutthroat' ? 'cutthroat' : 'standard' }) }),
  mickey: (st) => ({ aim: marksAim(st, mickeyRows(st.cfg), { ordered: st.cfg.ordered, points: st.cfg.points ? 'standard' : null }) }),
  shove: (st) => ({ aim: marksAim(st, shoveRows(st.cfg), { gift: true }) }),
  killer: (st) => ({ aim: killerAim(st) }),
  blindkiller: (st, ctx) => ({ aim: blindAim(st, ctx.rnd) }),
  ttt: (st) => ({ aim: tttAim(st) }),
  war: (st) => ({ aim: warAim(st) }),
  follow: (st, ctx) => followPlan(st, ctx.sigma),
  golf: (st, ctx) => golfPlan(st, ctx.sigma),
  fives: (st) => ({ aim: fivesAim(st) }),
  gotcha: (st) => ({ aim: gotchaAim(st) }),
  scram: (st) => ({ aim: scramAim(st) }),
  snooker: (st) => snookerPlan(st),
  highlow: (st) => ({ aim: highlowAim(st) }),
  knockout: () => ({ aim: T(20) }),
  engcricket: (st) => ({ aim: st.current === st.leg.bat ? T(20) : BULL }),
  football: (st) => ({ aim: st.leg.ball[st.current] ? Dd(20) : BULL }),
  castle: (st) => ({ aim: castleAim(st) }),
  tennis: (st) => ({ aim: tennisAim(st) }),
  atc180: (st) => ({ aim: tripleAim(atc180Target(st.leg, st.current)) }),
  countup: () => ({ aim: T(20) }),
  shanghai: (st) => ({ aim: tripleAim(shanghaiTarget(st.leg.rounds[st.current] + 1)) }),
  baseball: (st) => ({ aim: tripleAim(baseballTarget(st.leg.rounds[st.current] + 1, st.cfg)) }),
  bobs: (st) => ({ aim: doubleAim(bobsTarget(st.leg, st.current)) }),
  ninelives: (st) => ({ aim: hitAim(Math.min(20, st.leg.pos[st.current] + 1)) }),
  steeples: (st) => ({ aim: hitAim(steepleTarget(st.leg, st.current) ?? 25) }),
  hare: (st) => ({ aim: st.cfg.skip ? tripleAim(hareTarget(st.leg, st.current)) : hitAim(hareTarget(st.leg, st.current)) }),
  atc: (st) => {
    const t = atcTargets(st.cfg)[st.leg.pos[st.current]] ?? 25, z = st.cfg.zone;
    if (t === 25) return { aim: BULL };
    return { aim: z === 'double' ? Dd(t) : z === 'triple' || z === 'skip' ? T(t) : hitAim(t) };
  },
  dbl: (st) => ({ aim: doubleAim(atcTargets(st.cfg)[st.leg.pos[st.current]] ?? 25) }),
  chase: (st) => { const t = chaseTargets(st.cfg)[st.leg.pos[st.current]]; return { aim: t ? asAim(t) : BULL }; },
  halveit: (st) => ({ aim: halveAim(halveTarget(st.leg, st.current, st.cfg)) }),
  bermuda: (st) => ({ aim: halveAim(halveTarget(st.leg, st.current, st.cfg)) }),
  jdc: (st) => {
    const t = jdcDartTarget(jdcVisit(st.leg, st.current, st.cfg), st.turn.darts.length);
    return { aim: t.s === 25 ? BULL : t.m === 2 ? Dd(t.s) : T(t.s) };
  },
};

function halveAim(t) {
  if (t === 'D') return Dd(20);
  if (t === 'T') return T(20);
  if (t === 'B' || t === 'DB') return BULL;
  if (t === '25') return OUTER;
  return T(Number(t));
}

// Nächster Eintrag des Bots: { s, m, call? } oder { s: 0, m: 0, stop: true }.
// canStop sagt, ob „Fertig“ gerade erlaubt ist. Eine Stopp-Entscheidung ohne Erlaubnis wird zum Wurf auf T20.
export function botEntry(st, level, opts = {}) { return botEntrySigma(st, sigmaFor(level), opts); }
export function botEntrySigma(st, sigma, { rnd = Math.random, canStop = false } = {}) {
  const plan = (PLANS[st.rule.id] || (() => ({ aim: T(20) })))(st, { rnd, sigma });
  if (plan.stop && canStop) return { s: 0, m: 0, stop: true };
  const aim = plan.aim || T(20);
  let d = throwAt(aim, sigma, rnd);
  if (d.r && !st.rule.rings?.(st.cfg)) { const { r, ...rest } = d; d = rest; }
  return plan.call != null ? { ...d, call: plan.call } : d;
}

// Zielfeld (für Tests und die Anzeige): was der Bot ansteuert
export const botAim = (st, level, rnd = Math.random) => (PLANS[st.rule.id] || (() => ({ aim: T(20) })))(st, { rnd, sigma: sigmaFor(level) });

export const PLAN_MODES = Object.keys(PLANS);
