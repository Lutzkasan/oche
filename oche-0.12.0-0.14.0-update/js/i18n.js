// Sprache der Oberfläche (ab 0.13.0). Die Texte stehen deutsch im Code und laufen durch tr(). Für Englisch schlägt
// tr() den deutschen Text in lang/en.js nach. Fehlt ein Eintrag, bleibt der deutsche Text stehen. Den Fall fängt der
// Regeltest ab: Er sucht jeden tr()- und trn()-Aufruf im Code und prüft, dass en.js ihn kennt, mit denselben Platzhaltern.
// Die Sprache steht beim Laden fest. Module übersetzen auch Konstanten beim Import, deshalb lädt ein Wechsel die
// Seite neu (setLang). Spielerklärungen haben eigene Dateien je Sprache (help.js, help-en.js).
import { EN } from './lang/en.js';

export const LANG_KEY = 'oche.lang';
export const LANGS = [['de', 'Deutsch'], ['en', 'English']];

// Gespeicherte Wahl, sonst die Gerätesprache: de… → Deutsch, alles andere Englisch. In Node (Regeltests) Deutsch,
// außer die Umgebung setzt OCHE_LANG.
function detect() {
  if (typeof localStorage === 'undefined') return globalThis.process?.env?.OCHE_LANG === 'en' ? 'en' : 'de';
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (v === 'de' || v === 'en') return v;
  } catch { /* gesperrter Speicher: Gerätesprache */ }
  return String(navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en';
}
export const LANG = detect();
export const LOCALE = LANG === 'en' ? 'en-GB' : 'de-DE';

// tr('Noch {n} Darts', { n: 3 }). Platzhalter {name} werden ersetzt, unbekannte bleiben stehen.
export function tr(de, vars) {
  const s = LANG === 'en' ? (EN[de] ?? de) : de;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
// Einzahl und Mehrzahl: trn(n, '1 Spiel', '{n} Spiele'). Beide Sprachen unterscheiden nur 1 und den Rest.
export const trn = (n, one, many, vars) => tr(n === 1 ? one : many, { n, ...vars });

export function setLang(v) {
  try { localStorage.setItem(LANG_KEY, v); } catch { /* ohne Speicher gilt die Gerätesprache */ }
  location.reload();
}
