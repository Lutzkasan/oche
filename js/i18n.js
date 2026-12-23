// Sprache der Oberfläche (Englisch ab 0.13.0, Spanisch ab 0.16.0). Die Texte stehen deutsch im Code und laufen durch tr().
// Für die anderen Sprachen schlägt tr() den deutschen Text in lang/en.js bzw. lang/es.js nach. Fehlt ein Eintrag, bleibt der
// deutsche Text stehen. Den Fall fängt der Regeltest ab: Er sucht jeden tr()- und trn()-Aufruf im Code und prüft, dass jede
// Sprachdatei ihn kennt, mit denselben Platzhaltern.
// Neue Sprache: lang/xx.js, help-xx.js (Auswahl in help.js), dazu LANGS, DICTS und LOCALES hier.
// Die Sprache steht beim Laden fest. Module übersetzen auch Konstanten beim Import, deshalb lädt ein Wechsel die
// Seite neu (setLang). Spielerklärungen haben eigene Dateien je Sprache (help.js, help-en.js, help-es.js).
import { EN } from './lang/en.js';
import { ES } from './lang/es.js';

export const LANG_KEY = 'oche.lang';
export const LANGS = [['de', 'Deutsch'], ['en', 'English'], ['es', 'Español']];
const DICTS = { en: EN, es: ES };
const LOCALES = { de: 'de-DE', en: 'en-GB', es: 'es-ES' };
const known = (v) => LANGS.some(([k]) => k === v);

// Gespeicherte Wahl, sonst die Gerätesprache: de… → Deutsch, es… → Spanisch, alles andere Englisch. In Node (Regeltests) Deutsch,
// außer die Umgebung setzt OCHE_LANG.
function detect() {
  if (typeof localStorage === 'undefined') {
    const v = globalThis.process?.env?.OCHE_LANG;
    return known(v) ? v : 'de';
  }
  try {
    const v = localStorage.getItem(LANG_KEY);
    if (known(v)) return v;
  } catch { /* gesperrter Speicher: Gerätesprache */ }
  const v = String(navigator.language || 'de').toLowerCase().split('-')[0];
  return known(v) ? v : 'en';
}
export const LANG = detect();
export const LOCALE = LOCALES[LANG];

// tr('Noch {n} Darts', { n: 3 }). Platzhalter {name} werden ersetzt, unbekannte bleiben stehen.
export function tr(de, vars) {
  const s = DICTS[LANG]?.[de] ?? de;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
// Einzahl und Mehrzahl: trn(n, '1 Spiel', '{n} Spiele'). Alle drei Sprachen unterscheiden nur 1 und den Rest.
export const trn = (n, one, many, vars) => tr(n === 1 ? one : many, { n, ...vars });

export function setLang(v) {
  try { localStorage.setItem(LANG_KEY, v); } catch { /* ohne Speicher gilt die Gerätesprache */ }
  location.reload();
}
