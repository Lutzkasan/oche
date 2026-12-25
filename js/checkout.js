// Checkout-Vorschläge. Double Out mit genug Darts: Profi-Tabelle (ab 0.11.0, Wunsch des Nutzers). Bis 0.10.0
// rechnete der Löser auch dort und schlug gültige, aber unübliche Wege vor (etwa 130, 123).
// Sonst (Master Out, Single Out, zu wenige Darts für den Tabellenweg, Rest ohne Tabelleneintrag): Weg mit den
// wenigsten Darts, bei Gleichstand der Weg mit dem beliebtesten Doppel und den sichersten Setup-Darts.
// Ergebnisse werden je (Rest, Darts, Out-Regel) zwischengespeichert.
// Die Tabelle folgt den gängigen Checkout-Tabellen (Profi-Wege, bei mehreren üblichen der mit T20/T19 und D20/D16).
// Ein Test prüft jeden Eintrag: Summe, Doppel am Ende, nicht mehr Darts als der Löser braucht.
// Werte ohne Eintrag (169, 168, 166, 165, 163, 162, 159) lassen sich mit drei Darts nicht auschecken.
import { ALL_DARTS, GATE, value } from './rules/x01.js';
import { dartLabel } from './engine.js';

export const PRO_TABLE = {
  170: 'T20 T20 BULL', 167: 'T20 T19 BULL', 164: 'T20 T18 BULL', 161: 'T20 T17 BULL', 160: 'T20 T20 D20',
  158: 'T20 T20 D19', 157: 'T20 T19 D20', 156: 'T20 T20 D18', 155: 'T20 T19 D19', 154: 'T20 T18 D20',
  153: 'T20 T19 D18', 152: 'T20 T20 D16', 151: 'T20 T17 D20', 150: 'T20 T18 D18', 149: 'T20 T19 D16',
  148: 'T20 T16 D20', 147: 'T20 T17 D18', 146: 'T20 T18 D16', 145: 'T20 T15 D20', 144: 'T20 T20 D12',
  143: 'T20 T17 D16', 142: 'T20 T14 D20', 141: 'T20 T19 D12', 140: 'T20 T20 D10', 139: 'T20 T13 D20',
  138: 'T20 T18 D12', 137: 'T20 T19 D10', 136: 'T20 T20 D8', 135: 'T20 T17 D12', 134: 'T20 T14 D16',
  133: 'T20 T19 D8', 132: 'T20 T16 D12', 131: 'T20 T13 D16', 130: 'T20 T20 D5', 129: 'T19 T16 D12',
  128: 'T18 T14 D16', 127: 'T20 T17 D8', 126: 'T19 T19 D6', 125: '25 T20 D20', 124: 'T20 T14 D11',
  123: 'T19 T16 D9', 122: 'T18 T20 D4', 121: 'T20 T11 D14', 120: 'T20 20 D20', 119: 'T19 T12 D13',
  118: 'T20 18 D20', 117: 'T20 17 D20', 116: 'T20 16 D20', 115: 'T20 15 D20', 114: 'T20 14 D20',
  113: 'T20 13 D20', 112: 'T20 12 D20', 111: 'T20 19 D16', 110: 'T20 BULL', 109: 'T20 9 D20',
  108: 'T20 16 D16', 107: 'T19 BULL', 106: 'T20 6 D20', 105: 'T20 13 D16', 104: 'T18 BULL',
  103: 'T19 6 D20', 102: 'T20 10 D16', 101: 'T17 BULL', 100: 'T20 D20', 99: 'T19 10 D16',
  98: 'T20 D19', 97: 'T19 D20', 96: 'T20 D18', 95: 'T19 D19', 94: 'T18 D20', 93: 'T19 D18', 92: 'T20 D16',
  91: 'T17 D20', 90: 'T20 D15', 89: 'T19 D16', 88: 'T16 D20', 87: 'T17 D18', 86: 'T18 D16', 85: 'T15 D20',
  84: 'T20 D12', 83: 'T17 D16', 82: 'T14 D20', 81: 'T19 D12', 80: 'T20 D10', 79: 'T19 D11', 78: 'T18 D12',
  77: 'T19 D10', 76: 'T20 D8', 75: 'T17 D12', 74: 'T14 D16', 73: 'T19 D8', 72: 'T16 D12', 71: 'T13 D16',
  70: 'T18 D8', 69: 'T19 D6', 68: 'T20 D4', 67: 'T17 D8', 66: 'T10 D18', 65: '25 D20', 64: 'T16 D8',
  63: 'T13 D12', 62: 'T10 D16', 61: 'T15 D8', 60: '20 D20', 59: '19 D20', 58: '18 D20', 57: '17 D20',
  56: '16 D20', 55: '15 D20', 54: '14 D20', 53: '13 D20', 52: '12 D20', 51: '11 D20', 50: 'BULL',
  49: '9 D20', 48: '16 D16', 47: '15 D16', 46: '6 D20', 45: '13 D16', 44: '12 D16', 43: '3 D20', 42: '10 D16',
  41: '9 D16', 39: '7 D16', 37: '5 D16', 35: '3 D16', 33: '1 D16', 31: '15 D8', 29: '13 D8', 27: '11 D8',
  25: '9 D8', 23: '7 D8', 21: '5 D8', 19: '3 D8', 17: '1 D8', 15: '7 D4', 13: '5 D4', 11: '3 D4', 9: '1 D4',
  7: '3 D2', 5: '1 D2', 3: '1 D1',
};
for (let v = 2; v <= 40; v += 2) PRO_TABLE[v] = 'D' + v / 2;

const parse = (t) => {
  if (t === 'BULL') return { s: 25, m: 2 };
  const m = t[0] === 'T' ? 3 : t[0] === 'D' ? 2 : 1;
  return { s: Number(m === 1 ? t : t.slice(1)), m };
};
const way = (t) => t.split(' ').map(parse);
const PRO = Object.fromEntries(Object.entries(PRO_TABLE).map(([k, v]) => [k, way(v)]));
// Wege, die von der Zahl der übrigen Darts abhängen (ab 0.19.4). Bei 50 ist das Bull nur mit dem letzten Dart der beste Weg, davor geht
// 10 D20 öfter auf. Bei den übrigen Resten lässt mit genau zwei Darts auch das Single einen Finish stehen, 50 aufs Bull. Mit dem
// Wurfmodell der Bots gerechnet steigt die Checkout-Quote dort auf das Zwei- bis Dreifache.
const BY_DARTS = {
  2: { 50: way('10 D20'), 61: way('T11 D14'), 62: way('T12 D13'), 64: way('T14 D11'), 66: way('T16 D9'), 68: way('T18 D7'), 70: way('T20 D5') },
  3: { 50: way('10 D20') },
};

const DOUBLE_PREF = [20, 16, 8, 18, 12, 10, 4, 25, 14, 6, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1];

function finishCost(d) {
  if (d.m === 2) return DOUBLE_PREF.indexOf(d.s);
  if (d.m === 3) return 30 + (20 - d.s);   // Master Out: Triple als Finish
  return 60 + (d.s === 25 ? 0 : 20 - d.s); // Single Out
}

function setupCost(d) {
  if (d.m === 3) return d.s === 20 ? 0 : d.s === 19 ? 1 : d.s === 18 ? 3 : d.s === 17 ? 4 : d.s >= 15 ? 5 : 8 + (20 - d.s);
  if (d.m === 1) return d.s === 25 ? 7 : 2 + (20 - d.s) / 10;
  return d.s === 25 ? 10 : 15; // Doppel als Setup nur notfalls
}

const cache = new Map();

// Weg als Liste von Darts { s, m } oder null
export function checkoutDarts(rem, dartsLeft, out) {
  const key = `${rem}|${dartsLeft}|${out}`;
  if (cache.has(key)) return cache.get(key);
  const pro = out === 'double' && (BY_DARTS[dartsLeft]?.[rem] || PRO[rem]);
  const res = pro && pro.length <= dartsLeft ? pro : solve(rem, dartsLeft, out);
  cache.set(key, res);
  return res;
}

export function suggestCheckout(rem, dartsLeft, out) {
  const path = checkoutDarts(rem, dartsLeft, out);
  return path ? path.map(dartLabel) : null;
}

// Löser: Weg mit den wenigsten Darts
export function solve(rem, dartsLeft, out) {
  let best = null;
  if (rem > 0 && rem <= 180) {
    const finishers = ALL_DARTS.filter(GATE[out]);
    for (let k = 1; k <= dartsLeft && !best; k++) {
      for (const f of finishers) {
        const rest = rem - value(f);
        if (k === 1) {
          if (rest === 0) best = pick(best, [f]);
          continue;
        }
        for (const a of ALL_DARTS) {
          const r2 = rest - value(a);
          if (k === 2) {
            if (r2 === 0) best = pick(best, [a, f]);
            continue;
          }
          if (r2 <= 0) continue;
          for (const b of ALL_DARTS) if (value(b) === r2 && value(b) <= value(a)) best = pick(best, [a, b, f]);
        }
      }
    }
  }
  return best ? best.path : null;
}

function pick(cur, path) {
  const f = path[path.length - 1];
  const cost = finishCost(f) * 4 + path.slice(0, -1).reduce((a, d) => a + setupCost(d), 0);
  return !cur || cost < cur.cost ? { path, cost } : cur;
}
