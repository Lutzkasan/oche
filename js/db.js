// IndexedDB-Speicher: players, games, tours (Turniere, ab 0.17.0), meta. Export/Import als JSON für den Gerätewechsel.
import { RULES, replay } from './engine.js';
import { validHandicap } from './handicap.js';
import { tr } from './i18n.js';
// Die App hieß bis 0.19.1 Oche. DB_NAME, die localStorage-Schlüssel 'oche.*' und die Kennung app: 'oche' in Sicherungen
// bleiben so: Eine Umbenennung würde vorhandene Spieldaten und alte Sicherungen unlesbar machen.
const DB_NAME = 'oche';
const DB_VERSION = 2; // 2 (0.17.0): Speicher tours. Eine ältere App kann die Datenbank danach nicht mehr öffnen.
// Speicher, die Export, Import und Zurücksetzen gemeinsam durchgehen
const STORES = ['players', 'games', 'tours'];
// Schema der Sicherung. 2 = Modi atc, shanghai, killer. 3 = zusätzlich bobs, halveit, c121.
// 4 = zusätzlich ttt, hare, follow, chase, golf, knockout, ninelives, blindkiller, mickey, bermuda, gotcha,
//     shove, dbl, jdc, gallery und der Stopp-Eintrag { stop: true } in der Dartliste (Golf, Follow the Leader).
// Apps bis 0.3.0 prüfen nur die Schema-Nummer. Damit sie neue Sicherungen ablehnen statt an einem
// unbekannten Modus abzustürzen, steigt SCHEMA mit jedem neuen Modus.
// Ab 0.4.0 prüft der Import zusätzlich jeden Modus gegen RULES. Ein vergessener Schema-Sprung führt
// dann zur selben Ablehnung mit Hinweis statt zu einem Absturz.
// 5 = Lösch-Vermerke { id, deleted: true, updatedAt }, Spiele mit excluded (nicht gewertet), Cricket mit
//     Zufallszahlen (config.numbers), Around the Clock mit Reihenfolge (config.targets). Eine App mit Schema 4
//     würde Lösch-Vermerke als Spiele ohne Modus lesen und ausgenommene Spiele mitzählen. Deshalb lehnt sie ab.
// 6 = config.seed: Zufallswerte je Leg (Killer, Tic-Tac-Toe, Cricket-Zufall …). Eine App mit Schema 5 würde
//     alle Legs mit den Werten des ersten Legs nachspielen und so andere Spielstände errechnen.
// 7 = Modi baseball, fives, steeples, war, scram.
// 8 = Steeples mit config.back 'miss', Shooting Gallery mit config.out und config.over. Eine App mit Schema 7
//     kennt beide Werte nicht: Sie würde Steeples mit der strengen Regel und Shooting Gallery mit Double Out auf
//     genau 0 nachspielen und so andere Spielstände errechnen.
// 9 = config.rv (Regelversion je Spiel, engine.js). Eine App mit Schema 8 kennt rv nicht: Sie würde Fives,
//     War „1 Treffer“ und Mickey Mouse mit Punkten nach den alten Regeln nachspielen.
// 10 = Modi countup, highlow, snooker, Dart-Eintrag mit call (Snooker), War mit config.style, Follow the Leader
//     mit config.pass. Eine App mit Schema 9 würde War „Runden“ als Erobern und Halten und Follow the Leader
//     ohne Passen mit Passen nachspielen.
// 11 = Regelversion 2 (Anwurf je Satz, Cut-Throat-Sieg durch fremde Würfe) und Shooting Gallery mit config.targets.
//     Eine App mit Schema 10 würde Satz-Matches mit falschem Anwerfer und eigene Gallery-Ziele als 121–130
//     nachspielen.
// 12 = Bot-Profile (player.bot { level 1–100, adapt }), config.botLevels (Stärke je Spieler im Spiel), War mit
//     config.score 'points' (Punktwert der Felder). Eine App mit Schema 11 würde Bots als Menschen führen und
//     War nach Punktwert als Felderzählung nachspielen, also mit anderem Sieger.
// 13 = Zweierteams in X01 und Cricket (config.team: Seite je Position in playerIds). Eine App mit Schema 12 würde
//     Teamspiele als Einzelspiele mit vier Spielern nachspielen, also mit anderem Stand und Sieger.
// 14 = Single mit Ring (Dart r: 'i' klein, 'o' groß), Tic-Tac-Toe mit config.cells (feste und ausgeloste Felder,
//     config.beds) und config.full 'draw' (Leg ohne Sieger), Follow the Leader mit config.ring. Eine App mit
//     Schema 13 würde Ringe übergehen und Tic-Tac-Toe mit Feldern als Zahlen-Raster nachspielen, also mit anderem Sieger.
// 15 = Modi engcricket und football, Zweierteams in allen Spielen. Eine App mit Schema 14 kennt die neuen Modi nicht und
//     ließe im Team nach einer Zusatzrunde (Snooker-Break, Follow the Leader) den Partner statt des Werfers weiterspielen.
// 16 = Modi castle, tennis und atc180. Eine App mit Schema 15 kennt sie nicht.
// 17 = Turniere (Liste tours), Spiele mit tour und tmatch. Eine App mit Schema 16 würde die Turniere still weglassen.
// 18 = Handicap (config.handicap, Turnier handicap). Eine App mit Schema 17 würde alle Seiten gleich starten lassen und so
//     andere Spielstände errechnen.
// 19 = Modus cotrain (Checkout-Trainer). Eine App mit Schema 18 kennt ihn nicht.
export const SCHEMA = 19;

// Löschen hinterlässt einen Lösch-Vermerk statt den Eintrag zu entfernen. Grund: Der Import führt nach ID
// zusammen. Ein spurlos gelöschter Eintrag käme mit jeder älteren Sicherung zurück. Der Vermerk trägt ein
// neueres updatedAt und gewinnt deshalb gegen jede ältere Kopie, auch auf einem anderen Tablet.
export const isDeleted = (x) => Boolean(x?.deleted);
export const tombstone = (id, now = Date.now()) => ({ id, deleted: true, updatedAt: now });

// ---------- Prüfung der Einträge (ab 0.7.1) ----------
// Bis 0.7.0 prüfte der Import nur die Hülle der Sicherung und den Spielmodus. Der Inhalt eines Eintrags ging
// ungeprüft in den Speicher und von dort in jede Ansicht. Ein Spiel ohne gültige config oder ein Profil ohne
// Namen warf dann bei jedem Start einen Fehler, und id, Farbe und config-Werte standen ungeprüft im HTML.
// Deshalb gilt jetzt an beiden Grenzen dieselbe Prüfung: beim Import (sanitize) und beim Laden aus dem
// Speicher (app.js, loadAll). Was sie nicht besteht, wird übersprungen und gemeldet, nie gelöscht.
// Die Muster lassen nur Zeichen zu, die im HTML nichts bedeuten. Namen sind frei, die Ausgabe schützt sie mit esc.
const ID = /^[\w-]{1,64}$/;         // crypto.randomUUID und der Ersatz in ui.js (uid)
const COLOR = /^#[0-9a-f]{6}$/i;    // alle Farben stammen aus COLORS in ui.js
const WORD = /^[\w-]{0,32}$/;       // Optionswerte wie 'double', 'cutthroat', Zielkürzel wie 'DB'
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isId = (v) => typeof v === 'string' && ID.test(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isTime = (v) => v == null || isNum(v);
const isFlag = (v) => v == null || typeof v === 'boolean';
const isPrim = (v) => v == null || typeof v === 'boolean' || isNum(v) || (typeof v === 'string' && WORD.test(v));

// Regelparameter: flaches Objekt aus Zahlen, Wahrheitswerten, kurzen Wörtern und Listen davon.
// Das deckt alle Modi ab, ohne je Modus ein eigenes Schema zu pflegen (Test „jede Einstellung jedes Modus").
export const validConfig = (c) => isObj(c) && Object.keys(c).length <= 32
  && Object.values(c).every((v) => isPrim(v) || (Array.isArray(v) && v.length <= 64 && v.every(isPrim)));

// Dart { s, m, t, call?, r? } oder Stopp-Eintrag { s: 0, m: 0, stop: true }. call = angesagte Zahl (Snooker).
const isField = (v) => Number.isInteger(v) && ((v >= 1 && v <= 20) || v === 25);
export const validDart = (d) => isObj(d) && isTime(d.t) && (d.stop === true
  ? d.s === 0 && d.m === 0
  : Number.isInteger(d.s) && (d.s === 0 || isField(d.s)) && (d.m === 1 || d.m === 2 || d.m === 3)
    && (d.call == null || isField(d.call))
    && (d.r == null || ((d.r === 'i' || d.r === 'o') && d.m === 1 && d.s >= 1 && d.s <= 20)));

export const validPlayer = (p) => isObj(p) && isId(p.id) && typeof p.name === 'string' && p.name.trim().length > 0
  && p.name.length <= 64 && typeof p.color === 'string' && COLOR.test(p.color)
  && isFlag(p.archived) && isTime(p.createdAt) && isTime(p.updatedAt) && validBot(p.bot);
// Bot-Kennzeichen (ab 0.11.0): fehlt bei Menschen
const validBot = (b) => b == null || (isObj(b) && Number.isInteger(b.level) && b.level >= 1 && b.level <= 100 && isFlag(b.adapt));

export const validGame = (g) => isObj(g) && isId(g.id) && typeof g.mode === 'string' && Object.hasOwn(RULES, g.mode)
  && validConfig(g.config)
  && Array.isArray(g.playerIds) && g.playerIds.length >= 1 && g.playerIds.length <= 32 && g.playerIds.every(isId)
  && validHandicap(g.config.handicap, g.mode, Array.isArray(g.config.team) ? new Set(g.config.team).size : g.playerIds.length)
  && Array.isArray(g.darts) && g.darts.every(validDart)
  && (g.status === 'active' || g.status === 'finished') && (g.winnerId == null || isId(g.winnerId))
  && isFlag(g.excluded) && isTime(g.createdAt) && isTime(g.updatedAt) && isTime(g.finishedAt)
  && (g.tour == null || isId(g.tour)) && (g.tmatch == null || (typeof g.tmatch === 'string' && WORD.test(g.tmatch)));

// Turnier (ab 0.17.0, tournament.js)
export const validTour = (t) => isObj(t) && isId(t.id) && (t.name == null || (typeof t.name === 'string' && t.name.length <= 64))
  && (t.format === 'rr' || t.format === 'ko') && typeof t.mode === 'string' && Object.hasOwn(RULES, t.mode)
  && validConfig(t.config) && [t.config.legs, t.config.sets].every((v) => Number.isInteger(v) && v >= 1)
  && Array.isArray(t.playerIds) && t.playerIds.length >= 3 && t.playerIds.length <= 32 && t.playerIds.every(isId)
  && new Set(t.playerIds).size === t.playerIds.length
  && validHandicap(t.handicap, t.mode, t.playerIds.length)
  && isFlag(t.double) && isFlag(t.third) && isFlag(t.shared)
  && (t.walkovers == null || (Array.isArray(t.walkovers) && t.walkovers.length <= 1024
    && t.walkovers.every((w) => Array.isArray(w) && w.length === 2 && typeof w[0] === 'string' && WORD.test(w[0]) && isId(w[1]))))
  && isTime(t.createdAt) && isTime(t.updatedAt);

const validTombstone = (x) => isObj(x) && isId(x.id) && x.deleted === true && isTime(x.updatedAt);
// Lässt sich das Spiel nachspielen? Fängt, was die Form nicht zeigt, etwa fehlende Killer-Zahlen.
const replays = (g) => { try { replay(g); return true; } catch { return false; } };

// Sicherung auf lesbare Einträge beschränken. Rein, damit die Tests es ohne IndexedDB prüfen können.
// skipped zählt, was verworfen wurde. Der Import meldet die Zahl.
export function sanitize(data) {
  const keep = (list, ok) => list.filter((x) => (isDeleted(x) ? validTombstone(x) : ok(x)));
  const players = keep(data.players, validPlayer);
  const games = keep(data.games, (g) => validGame(g) && replays(g));
  const all = Array.isArray(data.tours) ? data.tours : []; // fehlt in Sicherungen bis Schema 16
  const tours = keep(all, validTour);
  return { players, games, tours, skipped: data.players.length - players.length + data.games.length - games.length + all.length - tours.length };
}

let dbp = null;
let handle = null; // offene Datenbank, sobald open() fertig ist
function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('players')) db.createObjectStore('players', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('games')) db.createObjectStore('games', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('tours')) db.createObjectStore('tours', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      handle = req.result;
      // Eine neuere App in einem zweiten Fenster will die Datenbank umbauen: freigeben, sonst wartet sie ohne Ende
      handle.onversionchange = () => { handle?.close(); handle = null; dbp = null; };
      resolve(handle);
    };
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

// Ab 0.10.0: Ist die Datenbank offen, legt tx die Transaktion sofort an, im selben Takt wie der Aufruf
// (eine async-Funktion läuft bis zum ersten await synchron). Bis 0.9.0 stand davor immer ein await, die
// Transaktion entstand erst nach dem laufenden Takt, also nach dem Neuzeichnen der Spielansicht. commit()
// schließt sie ab, ohne auf weitere Anfragen zu warten. Beides verkürzt die Zeit, in der ein gerade
// eingegebener Dart nur im Arbeitsspeicher liegt. Grenze: Beendet Android die App, bevor der Browser
// die Transaktion abgeschlossen hat, fehlt der Dart trotzdem. Diesen Zeitpunkt kann die Seite nicht beeinflussen.
async function tx(store, mode, fn) {
  const db = handle || await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    const r = fn(s);
    if (mode === 'readwrite') t.commit?.();
    if (r) r.onsuccess = () => (result = r.result);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const getAll = (store) => tx(store, 'readonly', (s) => s.getAll());
// Alles außer Lösch-Vermerken. Die App arbeitet nur mit diesen Einträgen.
export const getLive = async (store) => (await getAll(store)).filter((x) => !isDeleted(x));
export const put = (store, obj) => tx(store, 'readwrite', (s) => s.put(obj));
export const remove = (store, id) => put(store, tombstone(id));
export const getMeta = async (key) => (await tx('meta', 'readonly', (s) => s.get(key)))?.value;
export const setMeta = (key, value) => put('meta', { key, value });

export async function exportAll() {
  const [players, games, tours] = await Promise.all(STORES.map(getAll));
  return { app: 'oche', schema: SCHEMA, exportedAt: new Date().toISOString(), players, games, tours };
}

// Inhalt einer Sicherungsdatei. Bis 0.19.3 stand bei einer beschädigten oder falschen Datei die englische Rohmeldung des Browsers im Dialog.
export function parseBackup(text) {
  try { return JSON.parse(text); } catch { throw new Error(tr('Die Datei lässt sich nicht lesen. Sie ist beschädigt oder keine Darthur-Sicherung.')); }
}

// Zusammenführen nach ID: Neuere Version (updatedAt) gewinnt. Mehrfaches Importieren ist folgenlos.
// Lösch-Vermerke werden wie Einträge zusammengeführt: der neuere Stand gewinnt, ob Vermerk oder Eintrag.
export async function importAll(data) {
  if (!data || data.app !== 'oche' || !Array.isArray(data.players) || !Array.isArray(data.games)) {
    throw new Error(tr('Das ist keine Darthur-Sicherung.'));
  }
  // Object.hasOwn statt RULES[m]: Ein Modus namens 'constructor' fände sonst die geerbte Eigenschaft und gälte als bekannt.
  const unknown = [...new Set([...data.games, ...(Array.isArray(data.tours) ? data.tours : [])].filter((g) => g && typeof g.id === 'string' && !isDeleted(g) && typeof g.mode === 'string').map((g) => g.mode).filter((m) => !Object.hasOwn(RULES, m)))];
  if (data.schema > SCHEMA || unknown.length) {
    throw new Error(tr('Die Sicherung stammt aus einer neueren App-Version') + (unknown.length ? ` (${tr('Spielmodus')} ${unknown.join(', ')})` : '') + '. ' + tr('Bitte zuerst die App aktualisieren.'));
  }
  const clean = sanitize(data);
  const db = await open();
  const counts = { players: 0, games: 0, tours: 0, removed: 0, skipped: clean.skipped };
  for (const store of STORES) {
    const { puts, added, removed } = mergeItems(await getAll(store), clean[store]);
    counts[store] = added;
    counts.removed += removed;
    await new Promise((resolve, reject) => {
      const t = db.transaction(store, 'readwrite');
      const s = t.objectStore(store);
      for (const item of puts) s.put(item);
      t.oncomplete = resolve;
      t.onerror = () => reject(t.error);
      // Bricht die Transaktion beim Abschluss ab (voller Speicher), feuert nur abort. Ohne diese Zeile
      // blieb der Import dann ohne Erfolg und ohne Fehlermeldung hängen. tx() weiter oben hatte sie schon.
      t.onabort = () => reject(t.error || new Error(tr('Speichern abgebrochen.')));
    });
  }
  return counts;
}

// Reine Zusammenführung, getrennt vom Speicher, damit die Tests sie ohne IndexedDB prüfen können.
// Liefert die zu schreibenden Einträge. added = neue oder aktualisierte Einträge, removed = Einträge, die hier
// noch lebten und die ein neuerer Lösch-Vermerk entfernt. Ein Vermerk für etwas, das hier nie existierte,
// ändert nichts Sichtbares und zählt nicht.
export function mergeItems(existing, incoming) {
  const have = new Map(existing.map((x) => [x.id, x]));
  const puts = [];
  let added = 0, removed = 0;
  for (const item of incoming) {
    if (!item || typeof item.id !== 'string') continue;
    const cur = have.get(item.id);
    if (cur && (item.updatedAt || 0) <= (cur.updatedAt || 0)) continue;
    puts.push(item);
    have.set(item.id, item);
    if (isDeleted(item)) { if (cur && !isDeleted(cur)) removed++; } else added++;
  }
  return { puts, added, removed };
}

// Zurücksetzen: leert Spieler, Spiele, Turniere (samt Lösch-Vermerken) und Meta-Daten. Eine danach importierte
// Sicherung bringt alles zurück, denn ohne Lösch-Vermerke gewinnt beim Zusammenführen jeder Eintrag.
// Das ist gewollt: So stellt eine Sicherung den alten Stand wieder her.
export async function resetAll() {
  const db = await open();
  await new Promise((resolve, reject) => {
    const t = db.transaction([...STORES, 'meta'], 'readwrite');
    for (const s of [...STORES, 'meta']) t.objectStore(s).clear();
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error(tr('Zurücksetzen abgebrochen.')));
  });
}

// Fordert dauerhaften Speicher an, damit Android die Daten bei Speichermangel nicht räumt.
export async function requestPersistence() {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
