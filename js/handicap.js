// Handicap (ab 0.18.0): ein eigener Startwert je Seite, gespeichert als config.handicap [Wert Seite 0, Wert Seite 1, …].
// Fehlt die Liste, starten alle gleich. Die Regeln lesen sie über rules/start.js.
//
// ANNAHMEN (nicht gefragt): Ein Handicap gibt es nur in Spielen mit einem Startwert, an dem sich drehen lässt. Rundenspiele
// mit Trefferquote (Golf, Halve-It …) und Tic-Tac-Toe, Tennis usw. haben keinen. Blind Killer auch nicht: Die Leben stehen
// offen neben den Zahlen, ungleiche Leben würden verraten, wem eine Zahl gehört.
// Cricket: Vorsprung in Marks statt in Punkten. Eine Regelquelle dafür wurde nicht gefunden, die Verteilung ist eine Annahme:
// je ein Mark auf das erste, zweite, … Feld der Liste, nach dem letzten Feld wieder von vorn, höchstens zwei je Feld.
import { cricket, mickey, shove, NEED } from './rules/cricket.js';

const lives = (cfg) => ({ kind: 'lives', base: cfg.lives, min: 1, max: 9, step: 1 });
const marks = (rule) => (cfg) => ({ kind: 'marks', base: 0, min: 0, max: rule.rows(cfg).length * (NEED - 1), step: 1 });
const lead = (kind, max, step) => (cfg) => ({ kind, base: 0, min: 0, max: max(cfg), step });

export const HANDICAP = {
  x01: (cfg) => ({ kind: 'start', base: cfg.start, min: 101, max: 1501, step: 50 }),
  cricket: marks(cricket), mickey: marks(mickey), shove: marks(shove),
  killer: lives, knockout: lives, highlow: lives, follow: lives, ninelives: lives,
  countup: lead('points', () => 600, 20),
  gotcha: lead('points', (cfg) => Math.floor((cfg.goal - 50) / 10) * 10, 10),
  fives: lead('points', (cfg) => cfg.goal - 10, 1),
  football: lead('goals', (cfg) => cfg.goals - 1, 1),
  castle: lead('bricks', (cfg) => cfg.goal - 1, 1),
};
export const hasHandicap = (g) => Array.isArray(g.config.handicap);

// Wert in den erlaubten Bereich bringen, Unbrauchbares wird zum Grundwert
export function clampHandicap(spec, v) {
  return Number.isInteger(v) ? Math.min(spec.max, Math.max(spec.min, v)) : spec.base;
}

// Liste für config.handicap oder null, wenn alle beim Grundwert starten
export const handicapList = (spec, values) => (values.some((v) => v !== spec.base) ? values : null);

// Revanche: playerIds rückt um eins, die Seiten rücken mit
export const rotateHandicap = (h) => (Array.isArray(h) ? [...h.slice(1), h[0]] : h);

// Prüfung für db.js. Grenzen weit gefasst, damit spätere Spannen alte Sicherungen nicht ausschließen.
export const validHandicap = (h, mode, sides) => h == null || (Array.isArray(h) && h.length === sides && Object.hasOwn(HANDICAP, mode)
  && h.every((v) => Number.isInteger(v) && v >= (mode === 'x01' ? 2 : HANDICAP[mode] === lives ? 1 : 0) && v <= 5000));
