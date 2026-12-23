// Startwert je Seite (Handicap, ab 0.18.0): config.handicap[p], sonst für alle gleich def. Was der Wert bedeutet,
// steht je Modus in js/handicap.js (Startpunkte, Leben, Vorsprung).
export const startOf = (cfg, p, def) => cfg.handicap?.[p] ?? def;
export const starts = (cfg, n, def) => Array.from({ length: n }, (_, p) => startOf(cfg, p, def));
