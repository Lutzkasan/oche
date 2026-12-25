import * as db from './db.js';
import { tr, trn, LANG, LANGS, LANG_KEY, setLang, LOCALE } from './i18n.js';
import { replay, step, RULES, matchLine, canStop, prepareConfig } from './engine.js';
import { playerStats, filterGames, rolling, hasPlay, hasDarts, gameTime, replayCached, ownStart } from './stats.js';
import { duelGames, duelRecord, duelSeries, duelWinner, topPair } from './duel.js';
import { tourState, withWalkover, matchCount, shuffle, TOUR_MIN, TOUR_MAX } from './tournament.js';
import { AREAS, progress, weakRests, weekPlan } from './training.js';
import { records, awards, newsFor, newAwards, AWARDS } from './awards.js';
import { HANDICAP, hasHandicap, clampHandicap, handicapList, rotateHandicap } from './handicap.js';
import { lineChart, duelChart, bindCharts, boardHeatmap, fieldLabel } from './charts.js';
import { HELP, TERMS } from './help.js';
import { GROUPS, setupDefaults, gaList } from './modes.js';
import { TARGETS_MIN, TARGETS_MAX, TARGETS_COUNT } from './rules/gallery.js';
import { suggestCheckout } from './checkout.js';
import { botEntry, levelForAvg, clampLevel, avgFor, LEVEL_MIN, LEVEL_MAX } from './bot.js';
import {
  S, MODES, COLORS, esc, uid, num, pct, day, signed, player, pcolor, pname,
  dialog, toast, flash, clearFlash, seg, stepper, isBot, nameHtml, escName, botIcon, sides, sideOf, sideIds, sideCount, isWinner,
} from './ui.js';

export const APP_VERSION = '0.19.4';
export const BUILD = 'dev'; // setzt tools/build.mjs beim Deploy
// Links nach draußen (ab 0.19.3). Impressum und Datenschutz stehen auf der Homepage und gelten auch für die App.
// Der QR-Code icons/paypal-qr.svg enthält PAYPAL. Wer die Adresse ändert, erzeugt ihn mit tools/make-qr.py neu.
const PAYPAL = 'https://paypal.me/CLLudwig';
const LEGAL = {
  de: ['https://darthur.org/impressum/', 'https://darthur.org/datenschutz/'],
  en: ['https://darthur.org/en/legal-notice/', 'https://darthur.org/en/privacy/'],
  es: ['https://darthur.org/es/aviso-legal/', 'https://darthur.org/es/privacidad/'],
}[LANG];
const out = (url, text, cls = '') => `<a ${cls ? `class="${cls}" ` : ''}href="${url}" target="_blank" rel="noopener">${text}</a>`;
const legalLinks = () => `<nav class="legal">${out(LEGAL[0], tr('Impressum'))}${out(LEGAL[1], tr('Datenschutz'))}</nav>`;
const BACKUP_DAYS = 7;
// Alles, was die App außerhalb von IndexedDB ablegt. Zurücksetzen löscht genau diese Schlüssel.
const LOCAL_KEYS = ['oche.setup', 'oche.statsFilter', 'oche.prefs', LANG_KEY, 'oche.tourSetup'];
const RESET_WORD = tr('LÖSCHEN');

const $app = document.getElementById('app');

// ---------- Hilfen ----------
// Neues Spiel und neues Turnier merken sich ihre Auswahl getrennt. S.setup zeigt auf die der offenen Ansicht (paint),
// so arbeiten Optionen, Stepper und Spielerauswahl für beide unverändert.
function loadSetups() {
  const def = { mode: 'x01', legs: 1, sets: 1, players: [], hc: 0, hcVals: {}, ...setupDefaults() };
  const load = (key, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return d; } };
  S.gameSetup = load(LOCAL_KEYS[0], { ...def, players: [] });
  S.tourSetup = load(LOCAL_KEYS[4], { ...def, players: [], tFormat: 'rr', tDouble: 0, tThird: 0, tDraw: 'random', tName: '' });
  S.setup = S.gameSetup;
}
function saveSetup() { try { localStorage.setItem(LOCAL_KEYS[S.setup === S.tourSetup ? 4 : 0], JSON.stringify(S.setup)); } catch { /* nur Komfort */ } }
// Einstellungen unter „Daten“ (ab 0.11.0): speech = Score-Ansage per Sprachausgabe
function loadPrefs() {
  const def = { speech: false };
  try { return { ...def, ...JSON.parse(localStorage.getItem(LOCAL_KEYS[2]) || '{}') }; } catch { return def; }
}
function savePrefs() { try { localStorage.setItem(LOCAL_KEYS[2], JSON.stringify(S.prefs)); } catch { /* nur Komfort */ } }
// Die eine Stelle, die entscheidet, welche Profile in Auswahllisten erscheinen (Start, Setup, Spieler, Statistik).
// Archivierte Profile fehlen dort und stehen nur unter „Daten" im Archiv. Ihre Spiele und Kennzahlen bleiben, auch für die Mitspieler.
const byName = (a, b) => a.name.localeCompare(b.name, LANG);
const visiblePlayers = () => S.players.filter((p) => !p.archived).sort(byName);
const archivedPlayers = () => S.players.filter((p) => p.archived).sort(byName);

// ---------- Ansichten ----------
const VIEWS = {
  home: viewHome, players: viewPlayers, setup: viewSetup, game: viewGame, stats: viewStats, data: viewData, results: viewResults,
  training: viewTraining, tours: viewTours, tourSetup: viewSetup, tour: viewTour,
};

function paint() {
  S.setup = S.view === 'tourSetup' ? S.tourSetup : S.gameSetup;
  const board = S.view === 'game' ? $app.querySelector('.board') : null, at = board && [board.scrollLeft, board.scrollTop];
  $app.innerHTML = VIEWS[S.view]();
  $app.dataset.view = S.view;
  if (S.view === 'game') placeBoard(at); else boardFor = '';
  if (S.view === 'stats' || S.view === 'training') bindCharts($app);
}

// Spielbrett einpassen (ab 0.19.4). Bis 0.19.3 schnitten Karten ab, was nicht hineinpasste: am Tablet quer ab sieben Spielern die
// geworfenen Darts und den Checkout-Weg, auf dem Handy oft mehr. Jetzt gibt es Stufen (data-fit, app.css): 0 ist das volle Maß,
// 1 bis 3 werden kleiner, ab 4 scrollt das Brett. Es gilt die erste Stufe, in der alles Platz hat, beim Scrollen eine ganze Karte.
// Sie bleibt für das Spiel, solange der Bildschirm gleich groß ist, damit die Karten nicht mit jedem Dart ihre Größe wechseln.
const FIT_SCROLL = 4, FIT_MAX = 5;
let fit = { key: '', level: 0 };
const cramped = (b, level) => { const cards = [...b.querySelectorAll('.pcard')];
  return level < FIT_SCROLL ? [b, ...cards].some((e) => e.scrollHeight > e.clientHeight + 1) : cards.some((e) => e.offsetHeight > b.clientHeight); };
// Passt nicht alles hinein, behält das Brett beim Zeichnen seine Stelle (at). Bis 0.19.3 sprang es nach jedem Dart nach oben. Kommt
// eine andere Seite an den Wurf, rückt ihre Karte ins Bild. Von Hand gescrollt bleibt die Stelle, bis die Nächsten dran sind.
let boardFor = ''; // Spiel und Seite, deren Karte zuletzt ins Bild gerückt ist
function placeBoard(at) {
  const b = $app.querySelector('.board'), size = `${S.game.id}|${innerWidth}x${innerHeight}`;
  if (fit.key !== size) { fit = { key: size, level: 0 }; boardFor = ''; }
  b.dataset.fit = fit.level;
  while (fit.level < FIT_MAX && cramped(b, fit.level)) b.dataset.fit = ++fit.level;
  if (at) [b.scrollLeft, b.scrollTop] = at;
  const side = `${S.game.id}|${S.st.finished ? '' : S.st.current}`;
  if (side === boardFor) return;
  boardFor = side;
  const card = b.querySelector('.pcard.active, .c-player.active');
  if (!card) return;
  const c = card.getBoundingClientRect(), r = b.getBoundingClientRect();
  // Verschiebung einer Richtung. Ist die Karte größer als das Brett, zählt ihr Anfang.
  const move = (from, to, min, max) => (from < min || to - from > max - min ? from - min : Math.max(0, to - max));
  b.scrollLeft += move(c.left, c.right, r.left, r.right);
  b.scrollTop += move(c.top, c.bottom, r.top, r.bottom);
}
window.addEventListener('resize', () => { if (S.view === 'game' && $app.dataset.view === 'game') placeBoard(); });

// Fehlergrenze (ab 0.7.1). Bis 0.7.0 brach ein einziges Spiel, das sich nicht nachspielen oder anzeigen ließ,
// jede Ansicht ab, die es berührt, die Startseite eingeschlossen. Die App blieb dann bei jedem Start leer.
// Jetzt gilt: Scheitert das Zeichnen, werden die betroffenen Spiele beiseitegelegt (setAside) und die Ansicht
// neu gezeichnet. Liegt es an keinem Spiel, erscheint eine Fehlerseite mit Weg zur Sicherung.
// Die Form der Einträge prüft schon loadAll (db.js, validGame). Hier landet, was erst beim Nachspielen auffällt.
function render(quiet = false) {
  syncHistory();
  let err;
  // Höchstens drei Anläufe: Spiele aus der Prüfung beiseitelegen, dann notfalls das offene Spiel, dann aufgeben.
  for (let i = 0; i < 3; i++) {
    try { paint(); scheduleBot(); return; } catch (e) {
      console.error(e);
      err = e;
      if (!setAside(true, quiet)) break;
    }
  }
  fatal(err);
}

// Lässt sich das Spiel nachspielen und in einer Liste anzeigen?
function gameOk(g) {
  try {
    const st = replay(g), rule = RULES[g.mode], ui = MODES[g.mode];
    rule.title(g.config); rule.subtitle(g.config);
    sides(g).forEach((_, i) => ui.homeScore(st, i));
    return true;
  } catch { return false; }
}

// Legt Spiele beiseite, die sich nicht lesen lassen. Sie bleiben im Speicher und in jeder Sicherung.
// painting: Das Zeichnen ist gescheitert. Findet die Prüfung dann kein Spiel und ist die Spielansicht offen,
// liegt es am Brett des offenen Spiels. Bei einem Fehler in einer Aktion gilt dieser Schluss nicht.
// quiet: ohne eigene Meldung, der Start meldet alles Übersprungene in einer Zeile.
// Liefert true, wenn etwas beiseitegelegt wurde.
function setAside(painting = false, quiet = false) {
  const bad = S.games.filter((g) => !gameOk(g));
  if (!bad.length && painting && S.view === 'game' && S.game) bad.push(S.game);
  if (!bad.length) return false;
  S.games = S.games.filter((g) => !bad.includes(g));
  S.broken.games.push(...bad.filter((g) => !S.broken.games.includes(g)));
  if (bad.includes(S.game)) { S.game = null; S.st = null; S.view = 'home'; wake(false); }
  if (!quiet) toast(trn(bad.length, '1 Spiel lässt sich nicht lesen und wird übersprungen. Mehr unter „Daten“.', '{n} Spiele lassen sich nicht lesen und werden übersprungen. Mehr unter „Daten“.'));
  return true;
}

// Zurück-Geste (ab 0.10.0). Bis 0.9.0 legte die App keine Einträge im Browserverlauf an, die Geste hatte in der App
// kein Ziel und schloss sie. Jetzt gilt: Die Startseite ist der unterste Eintrag, jede andere Ansicht (auch das
// Spiel) liegt genau einen Eintrag darüber. Wechsel zwischen zwei Unteransichten (Setup → Spiel) ersetzen keinen
// Eintrag und legen keinen neuen an. Die Geste führt so von jeder Ansicht zur Startseite und von dort aus der App.
// Ein offener Dialog schließt sich bei der Geste selbst, ohne den Verlauf zu berühren (Chrome ab 120, close request).
// Ein Spiel ist nach jedem Dart gespeichert, die Geste verliert nichts und nimmt keinen Dart zurück.
let popping = false; // history.back() aus der App heraus: das folgende popstate ist schon erledigt
const inner = () => history.state?.oche === 'inner';
function syncHistory() {
  if (S.view === 'home') { if (inner()) { popping = true; history.back(); } }
  else if (!inner()) history.pushState({ oche: 'inner' }, '');
}
window.addEventListener('popstate', () => {
  if (popping) { popping = false; return; }
  if (S.view !== 'home') A.nav('home');
});

function fatal(e) {
  $app.dataset.view = 'error';
  $app.innerHTML = `<main class="page"><h2>${tr('Diese Ansicht lässt sich nicht anzeigen')}</h2>
    <p class="muted">${esc(e?.message || e)}</p>
    <p>${tr('Deine Daten sind unverändert gespeichert. Zieh eine Sicherung, bevor du etwas anderes versuchst.')}</p>
    <div class="btn-row"><button class="btn primary" data-a="nav" data-v="home">${tr('Zur Startseite')}</button>
    <button class="btn" data-a="exportFile">${tr('Sicherung als Datei speichern')}</button></div>
    <footer class="foot">Darthur ${APP_VERSION} · Build ${BUILD}</footer></main>`;
}

// Fehler in einer Aktion (Tippen auf einen Knopf): betroffene Spiele beiseitelegen, sonst den Fehler melden.
function failed(e) {
  console.error(e);
  if (setAside()) render(); else toast(tr('Das hat nicht geklappt: {x}', { x: e?.message || e }));
}

function topbar(title, extra = '', back = 'home') {
  return `<header class="topbar"><button class="icon-btn" data-a="nav" data-v="${back}" aria-label="${tr('Zurück')}">‹</button><h2>${title}</h2>${extra}</header>`;
}

const nPlayers = (n) => trn(n, '1 Spieler', '{n} Spieler'), nGames = (n) => trn(n, '1 Spiel', '{n} Spiele');
const swatches = (sel, action) => `<div class="swatches">${COLORS.map((c) => `<button type="button" class="sw ${c === sel ? 'on' : ''}" style="--pc:${c}" data-a="${action}" data-v="${c}" aria-label="${tr('Farbe')}"></button>`).join('')}</div>`;

// Neue Profile bekommen die erste Farbe, die kein sichtbares Profil trägt
const nextColor = () => { const used = new Set(visiblePlayers().map((p) => p.color)); return COLORS.find((c) => !used.has(c)) || COLORS[S.players.length % COLORS.length]; };

// Logo „König Darthur". Die Geometrie steht nur in tools/make-icons.py, das icons/logo.svg und die App-Icons erzeugt.
const logo = () => '<img src="icons/logo.svg" class="logo" alt="">';

function backupBanner() {
  const finished = S.games.filter((g) => g.status === 'finished');
  if (!finished.length) return '';
  const newer = finished.filter((g) => !S.lastExport || g.finishedAt > S.lastExport).length;
  const old = !S.lastExport || Date.now() - S.lastExport > BACKUP_DAYS * 864e5;
  if (!newer || !old) return '';
  const since = S.lastExport ? tr('Letzte Sicherung am {d}', { d: day(S.lastExport) }) : tr('Noch keine Sicherung');
  return `<div class="banner"><div><b>${since}.</b> ${trn(newer, '1 neues Spiel ist nur auf diesem Tablet gespeichert.', '{n} neue Spiele sind nur auf diesem Tablet gespeichert.')}</div>
    <button class="btn primary sm" data-a="nav" data-v="data">${tr('Sichern')}</button></div>`;
}

// Neue Version (ab 0.19.4 auf der Startseite). Bis 0.19.3 lag der Hinweis als Meldung am unteren Rand über jeder Ansicht, ließ sich
// nicht schließen und verdeckte im Spiel Tasten. Ein Tipp auf „Daneben“ konnte dadurch die App neu laden.
const updateBanner = () => (S.update ? `<div class="banner"><div><b>${tr('Neue Version verfügbar.')}</b></div>
    <button class="btn primary sm" data-a="update">${tr('Aktualisieren')}</button></div>` : '');

function gameTitle(g) {
  const r = RULES[g.mode];
  const t = tourOf(g);
  return `${esc(r.title(g.config))} <small>${esc(r.subtitle(g.config))}</small>${t ? ` <small class="t-tag">${tr('Turnier')}: ${escName(tourName(t))}</small>` : ''}${hasHandicap(g) ? ` <small class="t-tag">${tr('Handicap')}</small>` : ''}`;
}

// Startseite: nur laufende Spiele. Beendete Spiele stehen unter „Ergebnisse".
function viewHome() {
  const running = S.games.filter((g) => g.status === 'active').sort((a, b) => b.updatedAt - a.updatedAt);
  const finished = S.games.filter((g) => g.status === 'finished').length;
  const tours = S.tours.map((t) => [t, tourState(t, S.games)]);
  const openTours = tours.filter(([, x]) => !x.done).sort(([a], [b]) => b.updatedAt - a.updatedAt);
  const more = Object.values(MODES).filter((u) => u.group !== 'classic').length;
  return `<main class="home"><div class="home-main">
    <header class="brand">${logo()}<div><h1>Darthur</h1><span>Dart Counter</span></div></header>
    ${updateBanner()}${backupBanner()}
    <nav class="tiles">
      <button class="tile big" data-a="nav" data-v="setup"><span class="t-ico">▶</span><b>${tr('Neues Spiel')}</b><span>X01 · Cricket · ${tr('{n} Party- und Trainingsspiele', { n: more })}</span></button>
      <button class="tile" data-a="nav" data-v="tours"><b>${tr('Turnier')}</b><span>${openTours.length ? trn(openTours.length, '1 Turnier läuft', '{n} Turniere laufen') : tr('Jeder gegen jeden oder K.-o.')}</span></button>
      <button class="tile" data-a="nav" data-v="training"><b>${tr('Training')}</b><span>${tr('Wochenplan aus deiner Statistik')}</span></button>
      <button class="tile" data-a="nav" data-v="players"><b>${tr('Spieler')}</b><span>${trn(visiblePlayers().length, '1 Profil', '{n} Profile')}</span></button>
      <button class="tile" data-a="nav" data-v="stats"><b>${tr('Statistik')}</b><span>${tr('Averages, Doppel, Trefferquoten')}</span></button>
      <button class="tile" data-a="nav" data-v="data"><b>${tr('Daten')}</b><span>${tr('Sichern · Einstellungen · Archiv')}</span></button>
      <button class="tile" data-a="nav" data-v="results"><b>${tr('Ergebnisse')}</b><span>${trn(finished, '1 beendetes Spiel', '{n} beendete Spiele')}</span></button>
    </nav></div><div class="home-side">
    ${openTours.length ? `<section><h3 class="sec">${tr('Laufende Turniere')}</h3><div class="list">${openTours.map(([t, x]) => tourRow(t, x)).join('')}</div></section>` : ''}
    <section><h3 class="sec">${tr('Laufende Spiele')}</h3>${running.length ? `<div class="list">${running.map((g) => {
      const st = replay(g), ui = MODES[g.mode];
      return `<button class="row" data-a="resume" data-v="${g.id}">
        <span class="r-main">${gameTitle(g)}</span>
        <span class="r-sub">${sides(g).map((pl, i) => `<i style="--pc:${pl.color}">${nameHtml(pl)} ${ui.homeScore(st, i)}</i>`).join(' · ')}</span>
        <span class="r-go">${tr('Fortsetzen ›')}</span></button>`;
    }).join('')}</div>` : '<p class="muted">' + tr('Kein Spiel offen. Beendete Spiele stehen unter „Ergebnisse“.') + '</p>'}</section>
    </div><footer class="foot">${tr('Version')} ${APP_VERSION} · Build ${BUILD}${legalLinks()}</footer>
  </main>`;
}

// Ergebnisse: alle beendeten Spiele, neueste zuerst. Je Spieler gewonnene Legs (bzw. Sets), der Sieger hervorgehoben.
function resultLine(g) {
  const st = replayCached(g);
  const multi = st.cfg.sets > 1 || st.cfg.legs > 1;
  const won = (p) => (st.cfg.sets > 1 ? st.sets[p] : st.legResults.filter((r) => r.winner === p).length);
  return sides(g).map((pl, p) => `<i style="--pc:${pl.color}" class="${p === st.winner ? 'win' : ''}">${nameHtml(pl)}${multi ? ` <b>${won(p)}</b>` : p === st.winner && st.n > 1 ? ' ✓' : ''}</i>`).join(' · ');
}
function viewResults() {
  const list = S.games.filter((g) => g.status === 'finished').sort((a, b) => b.finishedAt - a.finishedAt);
  const shown = S.allResults ? list : list.slice(0, 30);
  return `${topbar(tr('Ergebnisse'))}<main class="page">
    ${list.length ? `<div class="list games-list">${shown.map((g) => `<div class="row static ${g.excluded ? 'excluded' : ''}">
      <span class="r-main">${gameTitle(g)}</span>
      <span class="r-sub">${resultLine(g)}${g.excluded ? ' <em>' + tr('· nicht gewertet') + '</em>' : ''}</span>
      <span class="r-date">${day(g.finishedAt)}</span></div>`).join('')}</div>
    ${list.length > shown.length || S.allResults ? `<button class="btn sm ghost more" data-a="allResults">${S.allResults ? tr('Weniger zeigen') : tr('Alle {n} zeigen', { n: list.length })}</button>` : ''}`
    : '<p class="muted">' + tr('Noch keine beendeten Spiele.') + '</p>'}
  </main>`;
}

const botText = (p) => `Bot · ${tr('Stärke')} ${p.bot.level}${p.bot.adapt ? ' · ' + tr('passt sich an') : ''}`;
// Regler für die Bot-Stärke mit Anzeige des Averages, der zur Stufe gehört (bot.js, avgFor)
const levelSlider = (v) => `<label class="lvl"><span>${tr('Stärke')} <b data-out="level">${v}</b> <small data-out="avg">${tr('Average')} ≈ ${Math.round(avgFor(v))}</small></span>
  <input type="range" name="level" min="${LEVEL_MIN}" max="${LEVEL_MAX}" value="${v}" data-input="botLevel"></label>
`;
const adaptBox = (on) => `<label class="check"><input type="checkbox" name="adapt" ${on ? 'checked' : ''}> ${tr('Passt sich an: startet mit dem X01-Average der Gegner aus ihren letzten {n} Spielen', { n: ADAPT_GAMES })}</label>`;

function viewPlayers() {
  const list = visiblePlayers();
  const count = (id) => S.games.filter((g) => g.playerIds.includes(id)).length;
  return `${topbar(tr('Spieler'))}<main class="page players">
    <div class="add-forms"><form class="card add-player" data-form="addPlayer">
      <input name="name" placeholder="${tr('Name')}" maxlength="24" autocomplete="off" required>
      ${swatches(S.newColor, 'pickColor')}
      <button class="btn primary">${tr('Anlegen')}</button>
    </form>
    <form class="card add-bot" data-form="addBot">
      <h3><span data-out="boticon">${botIcon({ color: S.newBotColor })}</span> ${tr('Neuer Bot')}</h3>
      <input name="name" placeholder="${tr('Name, z. B. Bot {n}', { n: S.newBotLevel })}" maxlength="24" autocomplete="off">
      ${swatches(S.newBotColor, 'pickBotColor')}
      ${levelSlider(S.newBotLevel)}
      ${adaptBox(false)}
      <button class="btn primary">${tr('Bot anlegen')}</button>
    </form></div>
    <div class="list cols">${list.map((p) => {
      const n = count(p.id);
      const keep = n || S.tours.some((t) => t.playerIds.includes(p.id));
      return `<div class="row static ${isBot(p) ? 'bot' : ''}">
      <span class="dot" style="--pc:${p.color}"></span><span class="r-main">${nameHtml(p)}</span>
      <span class="r-sub">${isBot(p) ? botText(p) + ' · ' : ''}${nGames(n)}</span>
      <span class="r-actions"><button class="btn sm" data-a="editPlayer" data-v="${p.id}">${tr('Bearbeiten')}</button>
      <button class="btn sm ghost" data-a="removePlayer" data-v="${p.id}">${keep ? tr('Archivieren') : tr('Löschen')}</button></span></div>`;
    }).join('') || '<p class="muted">' + tr('Noch keine Spieler. Leg oben das erste Profil an.') + '</p>'}</div>
  </main>`;
}

// Gruppiertes Modusmenü: 23 Modi passen in keine Leiste. Gruppe je Modus steht in modes.js.
function modeGrid(cur) {
  return `<div class="modegrid">${GROUPS.map(([g, title]) => `<div class="mg"><h4>${title}</h4><div class="mtiles">${Object.entries(MODES).filter(([, u]) => u.group === g)
    .map(([k, u]) => `<button class="mtile ${k === cur ? 'on' : ''}" data-a="setup" data-k="mode" data-v="${k}">${esc(u.label)}</button>`).join('')}</div></div>`).join('')}</div>`;
}

function viewSetup() {
  const s = S.setup, tour = S.view === 'tourSetup';
  if (!MODES[s.mode]) s.mode = 'x01';
  s.players = s.players.filter((id) => S.players.some((p) => p.id === id && !p.archived));
  const ui = MODES[s.mode], rule = RULES[s.mode];
  const n = s.players.length;
  const team = !tour && teamsOn(s);
  // Die Regel zählt Seiten, im Team sind das je zwei Spieler. Unter zwei Teams geht es nicht (Meldung unten).
  const minP = tour ? TOUR_MIN : team ? 1 : rule.minPlayers || 1, maxP = tour ? TOUR_MAX[s.tFormat] : (rule.maxPlayers || Infinity) * (team ? 2 : 1);
  const why = (tour && n < minP ? tr('Ein Turnier braucht mindestens {n} Spieler. Bots füllen freie Plätze auf.', { n: minP }) : tour && n > maxP ? tr('Diese Turnierform geht mit höchstens {n} Spielern.', { n: maxP }) : '')
    || (n && n < minP ? tr('{x} braucht mindestens {n} Spieler.', { x: ui.label, n: minP }) : n > maxP ? tr('{x} geht mit höchstens {n} Spielern.', { x: ui.label, n: maxP }) : '')
    || (team && n && (n < 4 || n % 2) ? tr('Zweierteams brauchen eine gerade Zahl Spieler, mindestens 4. Sonst stell „Spielweise“ auf Einzeln.') : '')
    || ui.setupCheck?.(s) || '';
  return `${tour ? topbar(tr('Neues Turnier'), '', 'tours') : topbar(tr('Neues Spiel'))}<main class="page setup">
    <section class="card modes"><label>${tr('Spiel')}</label>${modeGrid(s.mode)}</section>
    <div class="setup-side">${tour ? tourOptions(s, n) : ''}<section class="card">
      <div class="opt-head"><h3>${esc(ui.label)}</h3><button class="btn sm" data-a="help" data-v="${s.mode}">${tr('Regeln')}</button></div>
      ${ui.opts.filter(([k, , , , when]) => (!when || when(s)) && !(tour && k === 'teams')).map(([k, label, choices]) => `<label>${label}</label>${seg(k, choices)}`).join('')}
      ${ui.setupExtra?.(s) || ''}
      <div class="two"><div><label>${tr('Legs')}</label>${stepper('legs', 1, 11, (v) => tr('First to {n}', { n: v }))}</div>
      <div><label>${tr('Sets')}</label>${stepper('sets', 1, 7, (v) => (v === 1 ? tr('Ohne Sets') : tr('First to {n}', { n: v })))}</div></div></section>
    <section class="card"><label>${tr('Spieler')} <small>${tour ? (s.tFormat === 'ko' && s.tDraw === 'order' ? tr('Stärkste zuerst antippen') : tr('antippen, wer mitspielt')) : tr('in Wurfreihenfolge antippen')}${maxP < Infinity ? ' · ' + tr('höchstens {n}', { n: maxP }) : ''}</small></label>
      <div class="chips">${visiblePlayers().map((p) => {
        const i = s.players.indexOf(p.id);
        return `<button class="chip ${i >= 0 ? 'on' : ''} ${isBot(p) ? 'bot' : ''}" style="--pc:${p.color}" data-a="togglePlayer" data-v="${p.id}">${i >= 0 ? `<em>${i + 1}</em>` : ''}${nameHtml(p)}${isBot(p) ? `<small>${tour ? p.bot.level : botChipLevel(p, s.players)}</small>` : ''}</button>`;
      }).join('')}<button class="chip add" data-a="quickPlayer">${tr('+ Neuer Spieler')}</button></div>
      ${team ? teamPreview(s.players) : ''}${handicapSetup(s, team)}</section>
    <button class="btn primary xl" data-a="${tour ? 'startTour' : 'start'}" ${n >= minP && n <= maxP && !why ? '' : 'disabled'}>${tour ? tr('Turnier starten') : tr('Spiel starten')}</button>
    ${why ? `<p class="muted hint center">${why}</p>` : ''}</div>
  </main>`;
}

// ---------- Handicap (ab 0.18.0) ----------
// Startwert je Spieler oder Team. Gemerkt je Spiel, Grundwert und Spieler (hcVals), damit die Runde nächste Woche
// dieselben Werte vorfindet. Ein anderer Grundwert (301 statt 501) hat eigene Werte.
const hcUnit = (kind, v) => ({
  start: () => trn(v, '1 Punkt', '{n} Punkte'), lives: () => trn(v, '1 Leben', '{n} Leben'), marks: () => (v ? '+' : '') + trn(v, '1 Mark', '{n} Marks'),
  points: () => (v ? '+' : '') + trn(v, '1 Punkt', '{n} Punkte'), goals: () => (v ? '+' : '') + trn(v, '1 Tor', '{n} Tore'), bricks: () => (v ? '+' : '') + trn(v, '1 Stein', '{n} Steine'),
}[kind]());
const hcSpec = (mode, cfg) => HANDICAP[mode]?.(cfg);
const hcKey = (mode, spec) => `${mode}-${spec.base}`;
// Seiten der Auswahl als Listen von Spieler-IDs, wie teamOf sie bildet
const pickedSides = (ids, team) => { if (!team) return ids.map((id) => [id]); const t = teamOf(ids.length); return Array.from({ length: ids.length / 2 }, (_, k) => ids.filter((_, i) => t[i] === k)); };
function hcValues(s, ids, team) {
  const spec = hcSpec(s.mode, MODES[s.mode].config(s)), mem = s.hcVals?.[hcKey(s.mode, spec)] || {};
  return { spec, sides: pickedSides(ids, team).map((l) => ({ ids: l, key: l.join('+'), value: clampHandicap(spec, mem[l.join('+')]) })) };
}
// Liste für config.handicap bzw. das Turnier, null ohne Handicap
function hcFor(s, ids, team) {
  if (Number(s.hc) !== 1 || !HANDICAP[s.mode] || (team ? ids.length / 2 : ids.length) < 2) return null;
  const { spec, sides: l } = hcValues(s, ids, team);
  return handicapList(spec, l.map((x) => x.value));
}
function handicapSetup(s, team) {
  if (!HANDICAP[s.mode]) return '';
  const n = s.players.length, ready = team ? n >= 4 && n % 2 === 0 : n >= 2;
  let rows = '';
  if (Number(s.hc) === 1 && !ready) rows = `<p class="muted small">${tr('Wähl zuerst die Spieler, dann stellst du ihre Startwerte ein.')}</p>`;
  else if (Number(s.hc) === 1) {
    const { spec, sides: l } = hcValues(s, s.players, team);
    rows = `<p class="muted small">${hcHelp(spec.kind)}</p><div class="hc-rows">${l.map((x) => `<div class="hc-row"><span>${x.ids.map((id) => `<span class="dot" style="--pc:${player(id).color}"></span>${nameHtml(player(id))}`).join(' & ')}</span>
      <div class="stepper"><button data-a="hcStep" data-k="${x.key}" data-v="-1" ${x.value <= spec.min ? 'disabled' : ''} aria-label="${tr('Weniger')}">−</button><b class="${x.value === spec.base ? '' : 'set'}">${hcUnit(spec.kind, x.value)}</b><button data-a="hcStep" data-k="${x.key}" data-v="1" ${x.value >= spec.max ? 'disabled' : ''} aria-label="${tr('Mehr')}">+</button></div></div>`).join('')}</div>`;
  }
  return `<label>${tr('Handicap')}</label>${seg('hc', [[0, tr('Aus')], [1, tr('An')]])}${rows}`;
}
const hcHelp = (kind) => ({
  start: tr('Jeder startet mit eigenen Punkten. Wer schwächer spielt, bekommt weniger.'),
  lives: tr('Jeder startet mit eigenen Leben. Wer schwächer spielt, bekommt mehr.'),
  marks: tr('Wer schwächer spielt, startet mit Marks: der Reihe nach je eins auf jedes Feld, dann wieder von vorn, höchstens zwei je Feld.'),
  points: tr('Wer schwächer spielt, startet mit einem Vorsprung an Punkten.'),
  goals: tr('Wer schwächer spielt, startet mit einem Vorsprung an Toren.'),
  bricks: tr('Wer schwächer spielt, startet mit einem Vorsprung an Steinen.'),
}[kind]);
const hcText = (mode, cfg, list, names) => { const { kind } = hcSpec(mode, cfg); return list.map((v, i) => `${names[i]} ${hcUnit(kind, v)}`).join(' · '); };

// ---------- Teams (ab 0.12.0) ----------
// Zweierteams, ab 0.15.0 in allen Spielen (Entscheidungen des Nutzers vom 24./25.11. und 22.12.2026). Seite = Position modulo Seitenzahl:
// Auswahl [A1, B1, A2, B2] ergibt team [0, 1, 0, 1], geworfen wird in der Reihenfolge der Auswahl.
const teamsOn = (s) => Boolean(MODES[s.mode]?.teams) && Number(s.teams) === 1;
const teamOf = (n) => Array.from({ length: n }, (_, i) => i % (n / 2));
function teamPreview(ids) {
  if (ids.length < 4 || ids.length % 2) return '<p class="muted small">' + tr('Wähle die Spieler in Wurfreihenfolge: Bei vier Spielern bilden der 1. und 3. ein Team, der 2. und 4. das andere.') + '</p>';
  const t = teamOf(ids.length), k = ids.length / 2;
  return `<div class="team-preview">${Array.from({ length: k }, (_, side) => `<span>${tr('Team {n}', { n: side + 1 })}: ${ids.filter((_, i) => t[i] === side).map((id) => nameHtml(player(id))).join(' & ')}</span>`).join('')}</div>`;
}

// ---------- Turnier (ab 0.17.0) ----------
// Stand, Tabelle und Baum rechnet tournament.js aus den Vorgaben und den Spielen. Hier stehen nur Anzeige und Eingabe.
const tourOf = (g) => (g?.tour ? S.tours.find((t) => t.id === g.tour) : undefined);
const tourName = (t) => t.name || tr('Turnier vom {d}', { d: day(t.createdAt) });
const tourForm = (t) => (t.format === 'ko' ? tr('K.-o.') : t.double ? tr('Jeder gegen jeden, Hin- und Rückrunde') : tr('Jeder gegen jeden'));
const lengthText = (cfg) => (cfg.sets > 1 ? tr('First to {s} Sets à {l} Legs', { s: cfg.sets, l: cfg.legs }) : `${tr('First to {n}', { n: cfg.legs })} ${cfg.legs === 1 ? tr('Leg') : tr('Legs')}`);
const names = (ids) => ids.map((id) => nameHtml(player(id))).join(', ');

function tourOptions(s, n) {
  const count = n >= TOUR_MIN ? matchCount(s.tFormat, n, { double: Number(s.tDouble) === 1, third: Number(s.tThird) === 1 }) : 0;
  return `<section class="card tour-opts"><h3>${tr('Turnier')}</h3>
    <label>${tr('Name')}</label><input class="field" data-input="tourName" value="${esc(s.tName)}" maxlength="24" autocomplete="off" placeholder="${tr('Turnier vom {d}', { d: day(Date.now()) })}">
    <label>${tr('Turnierform')}</label>${seg('tFormat', [['rr', tr('Jeder gegen jeden')], ['ko', tr('K.-o.')]])}
    ${s.tFormat === 'ko' ? `<label>${tr('Paarungen')}</label>${seg('tDraw', [['random', tr('Auslosen')], ['order', tr('Setzliste')]])}
      <label>${tr('Spiel um Platz 3')}</label>${seg('tThird', [[1, tr('Ja')], [0, tr('Nein')]])}`
    : `<label>${tr('Runden')}</label>${seg('tDouble', [[0, tr('Einfach')], [1, tr('Hin- und Rückrunde')]])}`}
    ${count ? `<p class="muted small">${trn(count, '1 Spiel', '{n} Spiele')}</p>` : ''}</section>`;
}

function tourRow(t, x) {
  const sub = x.done ? `${tr('Sieg')}: ${names(x.podium[0])}` : tr('{a} von {n} Spielen', { a: x.played, n: x.total });
  return `<button class="row tour-row" data-a="openTour" data-v="${t.id}">
    <span class="r-main">${escName(tourName(t))} <small>${esc(RULES[t.mode].title(t.config))} · ${tourForm(t)}</small></span>
    <span class="r-sub">${sub}</span><span class="${x.done ? 'r-date' : 'r-go'}">${x.done ? day(x.finishedAt) : tr('Öffnen ›')}</span></button>`;
}

function viewTours() {
  const all = S.tours.map((t) => [t, tourState(t, S.games)]);
  const open = all.filter(([, x]) => !x.done).sort(([a], [b]) => b.updatedAt - a.updatedAt);
  const done = all.filter(([, x]) => x.done).sort(([, a], [, b]) => b.finishedAt - a.finishedAt);
  return `${topbar(tr('Turnier'))}<main class="page">
    <button class="btn primary xl" data-a="nav" data-v="tourSetup">${tr('Neues Turnier')}</button>
    ${open.length ? `<h3 class="sec">${tr('Laufende Turniere')}</h3><div class="list">${open.map(([t, x]) => tourRow(t, x)).join('')}</div>` : ''}
    ${done.length ? `<h3 class="sec">${tr('Beendete Turniere')}</h3><div class="list">${done.map(([t, x]) => tourRow(t, x)).join('')}</div>` : ''}
    ${all.length ? '' : `<p class="muted">${tr('Noch kein Turnier. Ab drei Spielern geht es los, Bots zählen mit.')}</p>`}
  </main>`;
}

// Eine Begegnung: antippbar, solange etwas zu tun ist (starten, fortsetzen, Wertung ohne Spiel ändern)
function matchCard(m) {
  const line = (id, i) => {
    const win = m.status !== 'bye' && m.winner != null && m.winner === id, pl = id == null ? null : player(id);
    return `<span class="mc-p ${win ? 'win' : m.status === 'done' ? 'lost' : ''}" ${pl ? `style="--pc:${pl.color}"` : ''}><i>${pl ? nameHtml(pl) : m.status === 'bye' ? tr('Freilos') : tr('offen')}</i><b>${m.score ? m.score[i] : ''}</b></span>`;
  };
  const note = m.status === 'running' ? tr('läuft') : m.wo ? tr('ohne Spiel') : m.status === 'open' ? tr('Starten ›') : '';
  const act = m.status === 'open' || m.status === 'running' || m.wo;
  return `<${act ? 'button' : 'div'} class="mcard ${m.status}" ${act ? `data-a="tourMatch" data-v="${m.key}"` : ''}>${line(m.a, 0)}${line(m.b, 1)}${note ? `<small>${note}</small>` : ''}</${act ? 'button' : 'div'}>`;
}
const koName = (of) => ({ 1: tr('Finale'), 2: tr('Halbfinale'), 4: tr('Viertelfinale'), 8: tr('Achtelfinale') }[of] || tr('Runde {n}', { n: of * 2 }));
const roundName = (r) => (r.kind === 'ko' ? koName(r.of) : r.kind === 'third' ? tr('Spiel um Platz 3') : r.kind === 'playoff' ? tr('Stechen') : tr('Runde {n}', { n: r.no }));

function viewTour() {
  const t = S.tours.find((x) => x.id === S.tourId);
  if (!t) return viewTours();
  const x = tourState(t, S.games), ko = t.format === 'ko', unit = t.config.sets > 1 ? tr('Sets') : tr('Legs');
  const nx = x.next, rule = RULES[t.mode];
  const status = x.done
    ? `<section class="card tour-win" style="--pc:${player(x.podium[0][0]).color}"><p class="ov-kicker">${x.podium[0].length > 1 ? tr('Titel geteilt') : tr('Turniersieg')}</p><h2>${names(x.podium[0])}</h2>
      ${ko ? `<p class="muted">${tr('Platz 2')}: ${names(x.podium[1])}${x.podium[2].length ? ` · ${tr('Platz 3')}: ${names(x.podium[2])}` : ''}</p>` : ''}
      ${t.shared && x.podium[0].length > 1 ? `<div class="btn-row"><button class="btn sm" data-a="tourShare" data-v="0">${tr('Doch ein Stechen')}</button></div>` : ''}</section>`
    : `<section class="card tour-next">
      ${x.tie ? `<p>${tr('Gleichstand an der Spitze: {x}. Ein Stechen entscheidet.', { x: names(x.tie) })}</p>` : ''}
      ${nx ? `<p class="ov-kicker">${nx.status === 'running' ? tr('Läuft gerade') : tr('Nächstes Spiel')}</p>
      <h3>${nameHtml(player(nx.a))} – ${nameHtml(player(nx.b))}</h3>
      <button class="btn primary xl" data-a="tourMatch" data-v="${nx.key}">${nx.status === 'running' ? tr('Fortsetzen') : tr('Spiel starten')}</button>` : ''}
      ${x.tie ? `<div class="btn-row"><button class="btn sm" data-a="tourShare" data-v="1">${tr('Titel teilen')}</button></div>` : ''}</section>`;
  const tableHtml = ko ? '' : `<section><h3 class="sec">${tr('Tabelle')}</h3><div class="card table-card"><table class="stable tour-table">
      <tr><th>#</th><th>${tr('Spieler')}</th><th>${tr('Spiele')}</th><th>${tr('Siege')}</th><th>${unit}</th><th>+/−</th></tr>
      ${x.table.map((r) => `<tr class="${x.done && r.rank === 1 ? 'first' : ''}"><td>${r.rank}</td><td><span class="dot" style="--pc:${player(r.id).color}"></span>${nameHtml(player(r.id))}</td><td>${r.played}</td><td>${r.won}</td><td>${r.plus}:${r.minus}</td><td>${signed(r.plus - r.minus)}</td></tr>`).join('')}
    </table></div><p class="muted small">${tr('Reihenfolge: Siege, Differenz, gewonnene {u}, direkter Vergleich.', { u: unit })}</p></section>`;
  const third = x.rounds.find((r) => r.kind === 'third');
  const plan = ko
    ? `<section><h3 class="sec">${tr('Turnierbaum')}</h3><div class="bracket">${x.rounds.filter((r) => r.kind === 'ko').map((r) => `<div class="b-col"><h4>${roundName(r)}</h4><div class="b-ms">${r.matches.map(matchCard).join('')}</div>
        ${r.of === 1 && third ? `<h4>${roundName(third)}</h4>${matchCard(third.matches[0])}` : ''}</div>`).join('')}</div></section>`
    : `<section><h3 class="sec">${tr('Spielplan')}</h3><div class="t-rounds">${x.rounds.map((r) => `<div class="t-round"><h4>${roundName(r)}${r.bye ? ` <small>${tr('spielfrei')}: ${nameHtml(player(r.bye))}</small>` : ''}</h4>${r.matches.map(matchCard).join('')}</div>`).join('')}</div></section>`;
  return `${topbar(escName(tourName(t)), '', 'tours')}<main class="page tour ${ko ? 'ko' : 'rr'}">
    <p class="muted tour-info"><b>${esc(rule.title(t.config))}</b> ${esc(rule.subtitle(t.config))} · ${lengthText(t.config)} · ${tourForm(t)} · ${tr('{a} von {n} Spielen', { a: x.played, n: x.total })}${t.handicap ? `<br>${tr('Handicap')}: ${hcText(t.mode, t.config, t.handicap, t.playerIds.map((id) => nameHtml(player(id))))}` : ''}</p>
    <div class="tour-top">${status}${tableHtml}</div>${plan}
    <div class="btn-row"><button class="btn sm" data-a="help" data-v="${t.mode}">${tr('Regeln')}</button><button class="btn sm" data-a="renameTour">${tr('Umbenennen')}</button><button class="btn sm danger" data-a="deleteTour">${tr('Turnier löschen')}</button></div>
  </main>`;
}

// ---------- Regeln ----------
function helpHtml(mode, cfg, g) {
  const h = HELP[mode], ui = MODES[mode];
  const opts = ui.opts.filter(([k]) => h.opts[k]).map(([k, label, choices]) => `<dt>${label} <small>${choices.map(([, t]) => t).join(' · ')}</small></dt><dd>${h.opts[k]}</dd>`).join('');
  const hc = HANDICAP[mode] ? `<dt>${tr('Handicap')} <small>${tr('Aus')} · ${tr('An')}</small></dt><dd>${hcHelp(HANDICAP[mode](cfg || ui.config(S.setup)).kind)} ${mode === 'x01' ? tr('Dein kürzestes Leg zählt in der Statistik bei deinem eigenen Startwert.') : tr('Der Vorsprung zählt nicht zu deinen Bestwerten.')}</dd>` : '';
  const text = [h.goal, h.turn, h.score, h.win, h.example, ...Object.values(h.opts)].join(' ');
  const terms = Object.entries(TERMS).filter(([t]) => new RegExp(`\\b${t}`, 'i').test(text) || t === tr('Runde') || t === 'Leg');
  return `<div class="help">
    ${cfg ? `<p class="h-cfg">${tr('Eingestellt:')} ${esc(RULES[mode].subtitle(cfg))}</p>` : ''}
    ${g && hasHandicap(g) ? `<p class="h-cfg">${tr('Handicap')}: ${hcText(mode, cfg, cfg.handicap, sides(g).map(nameHtml))}</p>` : ''}
    <h4>${tr('Ziel')}</h4><p>${h.goal}</p>
    <h4>${tr('So läuft eine Runde')}</h4><p>${h.turn}</p>
    <h4>${tr('Wertung')}</h4><p>${h.score}</p>
    <h4>${tr('Sieg')}</h4><p>${h.win}</p>
    ${opts ? `<h4>${tr('Einstellungen')}</h4><dl>${opts}${hc}</dl>` : ''}
    <h4>${tr('Beispiel')}</h4><p>${h.example}</p>
    <h4>${tr('Begriffe')}</h4><dl class="terms">${terms.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>
  </div>`;
}
const showHelp = (mode, cfg, g) => dialog({ title: tr('Regeln: {x}', { x: MODES[mode].label }), html: helpHtml(mode, cfg, g), cls: 'wide', buttons: [{ label: tr('Schließen'), value: 'ok', primary: true }] });

// ---------- Spielansicht ----------
function keypad(st) {
  const ui = MODES[st.rule.id];
  const tc = new Map((ui.targets ? ui.targets(st) : []).map(([n, c]) => [n, c]));
  const tgt = (v) => (tc.has(v) ? ` tgt" style="--tc:${tc.get(v)}` : '');
  const m = S.mult;
  const want = ui.mult ? ui.mult(st) : 0; // Ziel verlangt Doppel/Triple: Taste markieren, Eingabe bleibt frei
  const hint = (v) => (want === v ? ` want" style="--tc:${pcolor(st.current)}` : '');
  const nums = ui.nums ? ui.nums(st) : Array.from({ length: 20 }, (_, i) => i + 1);
  // Taste „Fertig“ nur, wenn die Regel in dieser Einstellung je aufhören lässt. Sonst wäre sie immer gesperrt.
  const stops = Boolean(st.rule.canStop) && (!st.rule.stops || st.rule.stops(st.cfg));
  // Bot am Zug: Tasten gesperrt, nur Zurück und Pause. Der Bot wirft von selbst (scheduleBot).
  const bot = !st.finished && botLevel(st.who) != null;
  const off = bot ? ' disabled' : '';
  // Kleines Single (ab 0.14.0): nur wenn die Regel die Ringe trennt. Ohne Wahl zählt ein Single als großes.
  const rings = Boolean(st.rule.rings?.(st.cfg));
  const small = rings ? `<button class="mod s ${S.small ? 'on' : ''}" data-a="small"${off}>${tr('Klein')}</button>` : '';
  const cols = 2 + (stops ? 1 : 0) + (rings ? 1 : 0);
  return `<section class="pad ${m === 2 ? 'mode-d' : m === 3 ? 'mode-t' : ''} ${nums.length < 20 ? 'cricket' : ''} ${bot ? 'bot-turn' : ''}">
    ${bot ? `<div class="bot-bar" style="--pc:${player(S.game.playerIds[st.who]).color}"><span>${botIcon(player(S.game.playerIds[st.who]))} <b>${escName(player(S.game.playerIds[st.who]).name)}</b> ${S.botPaused ? tr('pausiert') : tr('wirft …')} <small>${tr('Stärke')} ${botLevel(st.who)}</small></span>
      <button class="btn sm" data-a="botPause">${S.botPaused ? tr('Weiter') : tr('Pause')}</button></div>` : ''}
    <div class="mods ${cols === 3 ? 'three' : cols === 4 ? 'four' : ''}">${small}<button class="mod d ${m === 2 ? 'on' : ''}${hint(2)}" data-a="mult" data-v="2"${off}>${tr('Double')}</button>
      <button class="mod t ${m === 3 ? 'on' : ''}${hint(3)}" data-a="mult" data-v="3"${off}>${tr('Triple')}</button>
      ${stops ? `<button class="mod stop" data-a="stop" ${canStop(st) && !bot ? '' : 'disabled'}>${ui.stopLabel ? ui.stopLabel(st) : tr('Fertig')}</button>` : ''}</div>
    <div class="nums">${nums.map((n) => `<button class="key${tgt(n)}" data-a="dart" data-v="${n}"${off}>${n}</button>`).join('')}</div>
    <div class="bottom"><button class="key miss" data-a="dart" data-v="0"${off}>${tr('Daneben')}</button>
      <button class="key bull25${tgt(25)}" data-a="dart" data-v="25"${off}>25</button>
      <button class="key bull${tgt(25)}" data-a="bull"${off}>Bull</button>
      <button class="key undo" data-a="undo" ${S.game.darts.length ? '' : 'disabled'} aria-label="${tr('Rückgängig')}">↶</button></div>
  </section>`;
}

const overlayOpen = (st) => { const ev = st.lastEvent; return Boolean(ev && ['leg', 'set', 'match'].includes(ev.type) && S.overlaySeen !== S.game.darts.length); };
function overlay(st) {
  const ev = st.lastEvent;
  if (!overlayOpen(st)) return '';
  const ui = MODES[st.rule.id];
  const pl = sideOf(S.game, ev.p);
  const co = ui.overlaySub ? ui.overlaySub(st, ev) : '';
  const verb = st.n === 1 ? 'end' : 'won'; // allein gibt es keinen Gegner, das Leg ist nur zu Ende
  if (ev.draw) {
    return `<div class="overlay"><div class="ov-card">
      <p class="ov-kicker">${tr('Leg beendet')}</p><h2>${tr('Unentschieden')}</h2>${co}
      <div class="ov-btns"><button class="btn" data-a="undo">${tr('Rückgängig')}</button><button class="btn primary" data-a="dismiss">${tr('Nächstes Leg')}</button></div></div></div>`;
  }
  if (ev.type !== 'match') {
    return `<div class="overlay"><div class="ov-card" style="--pc:${pl.color}">
      <p class="ov-kicker">${ev.type === 'set' ? (verb === 'won' ? tr('Set gewonnen') : tr('Set beendet')) : verb === 'won' ? tr('Leg gewonnen') : tr('Leg beendet')}</p><h2>${nameHtml(pl)}</h2>${co}
      <div class="ov-btns"><button class="btn" data-a="undo">${tr('Rückgängig')}</button><button class="btn primary" data-a="dismiss">${tr('Nächstes Leg')}</button></div></div></div>`;
  }
  const [colHead, colVal] = typeof ui.col === 'function' ? ui.col(st) : ui.col;
  const rows = sides(S.game).map((sp, p) => {
    const ml = matchLine(st, p);
    return `<tr><td><span class="dot" style="--pc:${sp.color}"></span>${nameHtml(sp)}</td>
      <td>${st.cfg.sets > 1 ? st.sets[p] : st.legResults.filter((r) => r.winner === p).length}</td>
      <td>${colVal(ml)}</td><td>${ml.darts}</td></tr>`;
  }).join('');
  return `<div class="overlay"><div class="ov-card match" style="--pc:${pl.color}">
    <p class="ov-kicker">${verb === 'won' ? tr('Match gewonnen') : tr('Match beendet')}</p><h2>${nameHtml(pl)}</h2>${co}
    <table class="ov-table"><tr><th></th><th>${st.cfg.sets > 1 ? 'Sets' : 'Legs'}</th><th>${colHead}</th><th>${tr('Darts')}</th></tr>${rows}</table>${newsHtml(S.game)}
    <div class="ov-btns"><button class="btn" data-a="undo">${tr('Rückgängig')}</button>${S.planGame === S.game.id ? `<button class="btn" data-a="nav" data-v="training">${tr('Zum Training')}</button>` : `<button class="btn" data-a="nav" data-v="home">${tr('Menü')}</button>`}
    ${tourOf(S.game) ? `<button class="btn primary" data-a="openTour" data-v="${S.game.tour}">${tr('Zum Turnier')}</button>` : `<button class="btn primary" data-a="rematch">${tr('Revanche')}</button>`}</div></div></div>`;
}

// Neue Rekorde und Erfolge der Menschen in diesem Spiel, für die Sieg-Tafel
function newsHtml(g) {
  const MAX = 3; // Zeilen je Spieler für Rekorde und für Erfolge, der Rest als Zahl. Alles steht unter Statistik → Rekorde
  const rows = g.playerIds.filter((id) => S.players.some((p) => p.id === id && !isBot(p))).map((id) => {
    const n = newsFor(id, g, S.games, S.tours);
    const l = [...n.records.slice(0, MAX).map((r) => `<li><span class="up">▲</span><span>${tr('Neue Bestleistung')}: ${recLabel(r)} <b>${recValue(r)}</b> <small>${tr('bisher {x}', { x: recValue({ ...r, value: r.prev }) })}</small></span></li>`),
      ...n.awards.slice(0, MAX).map((w) => `<li class="aw">${MEDAL}<span>${tr('Erfolg')}: <b>${awardText(w.id)[0]}</b></span></li>`)];
    const more = n.records.length + n.awards.length - l.length;
    if (!l.length) return '';
    return `<div class="news" style="--pc:${player(id).color}"><h4><span class="dot"></span>${nameHtml(player(id))}</h4><ul>${l.join('')}${more ? `<li><span></span><small>${tr('und {n} weitere', { n: more })}</small></li>` : ''}</ul></div>`;
  }).join('');
  return rows ? `<div class="ov-news">${rows}</div>` : '';
}

function viewGame() {
  const st = S.st, g = S.game, ui = MODES[st.rule.id];
  const legInfo = st.cfg.sets > 1 ? `Set ${st.setNo} · Leg ${st.legNo}` : `Leg ${st.legNo}`;
  const target = st.cfg.sets > 1 ? tr('First to {s} Sets à {l} Legs', { s: st.cfg.sets, l: st.cfg.legs }) : tr('First to {n}', { n: st.cfg.legs });
  const bar = ui.bar ? ui.bar(st) : '';
  return `<div class="game">
    <header class="g-bar"><button class="icon-btn" data-a="gameMenu" aria-label="${tr('Menü')}">☰</button>
      <div class="g-title">${gameTitle(g)}</div>${bar ? `<div class="g-round">${bar}</div>` : ''}<div class="g-leg">${legInfo}<small>${target}</small></div></header>
    <section class="board">${ui.board(st)}</section>
    ${keypad(st)}
    ${overlay(st)}
  </div>`;
}

// ---------- Statistik ----------
const RANGES = [['7', tr('{n} Tage', { n: 7 })], ['30', tr('{n} Tage', { n: 30 })], ['90', tr('{n} Tage', { n: 90 })], ['365', tr('1 Jahr')], ['all', tr('Alles')], ['custom', tr('Von – Bis')]];
const isoDay = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function loadStatsFilter() {
  const def = { days: null, mode: 'all', custom: false, from: isoDay(Date.now() - 30 * 864e5), to: isoDay(Date.now()) };
  try { return { ...def, ...JSON.parse(localStorage.getItem(LOCAL_KEYS[1]) || '{}') }; } catch { return def; }
}
function saveStatsFilter() { try { localStorage.setItem(LOCAL_KEYS[1], JSON.stringify(S.statsFilter)); } catch { /* nur Komfort */ } }

// Auswahlliste nach Gruppen. Ein Modus erscheint, sobald der Spieler darin einen Dart geworfen hat (hasPlay,
// dieselbe Prüfung wie in den Kennzahlen). Der gewählte Eintrag bleibt sichtbar, auch wenn er leer ist.
function filterBar(playerGames, who = S.statsFor, own = who) {
  const F = S.statsFilter;
  const played = playerGames.filter((g) => hasPlay(g, who));
  const has = (m) => F.mode === m || played.some((g) => g.mode === m);
  const starts = [...new Set(played.filter((g) => g.mode === 'x01').map((g) => ownStart(g, own)))];
  if (/^\d+$/.test(F.mode) && !starts.includes(Number(F.mode))) starts.push(Number(F.mode));
  starts.sort((a, b) => a - b);
  const opt = (v, l) => `<option value="${v}" ${String(F.mode) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;
  const groups = GROUPS.map(([g, title]) => {
    const items = Object.entries(MODES).filter(([m, u]) => u.group === g && (has(m) || (m === 'x01' && starts.length)));
    const html = items.map(([m, u]) => opt(m, u.label) + (m === 'x01' ? starts.map((v) => opt(v, `X01 · ${v}`)).join('') : '')).join('');
    return html ? `<optgroup label="${title}">${html}</optgroup>` : '';
  }).join('');
  const segs = (opts, cur, a) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(cur) === v ? 'on' : ''}" data-a="${a}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const range = F.custom ? 'custom' : F.days ?? 'all';
  return `<div class="filters">${segs(RANGES, range, 'statsRange')}
    ${F.custom ? `<div class="dates"><label><span>${tr('Von')}</span><input type="date" value="${esc(F.from)}" max="${isoDay(Date.now())}" data-change="statsFrom"></label>
      <label><span>${tr('Bis')}</span><input type="date" value="${esc(F.to)}" max="${isoDay(Date.now())}" data-change="statsTo"></label></div>` : ''}
    <label class="select"><span>${tr('Spiel')}</span><select data-change="statsMode">${opt('all', tr('Alle Spiele'))}${groups}</select></label></div>`;
}

// Spiele im Filter, auch die nicht gewerteten. Hier nimmt man ein Spiel aus der Wertung oder holt es zurück.
// Grundlage ist hasDarts statt hasPlay, sonst verschwände ein ausgenommenes Spiel und ließe sich nicht zurückholen.
function gamesSection(games) {
  const list = games.filter((g) => hasDarts(g, S.statsFor)).sort((a, b) => gameTime(b) - gameTime(a));
  if (!list.length) return '';
  const shown = S.allGames ? list : list.slice(0, 8);
  const off = list.filter((g) => g.excluded).length;
  return `<h3 class="sec">${tr('Spiele')} <small>${tr('{n} im Filter', { n: list.length })}${off ? ', ' + tr('{n} nicht gewertet', { n: off }) : ''}</small></h3>
    <div class="list games-list">${shown.map((g) => `<div class="row static ${g.excluded ? 'excluded' : ''}">
      <span class="r-main">${gameTitle(g)}</span>
      <span class="r-sub">${g.playerIds.map((id) => `<i style="--pc:${player(id).color}" class="${isWinner(g, id) ? 'win' : ''}">${nameHtml(player(id))}</i>`).join(' · ')}
        <em>${day(gameTime(g))}${g.status === 'active' ? ' · ' + tr('läuft') : ''}${g.excluded ? ' · ' + tr('nicht gewertet') : ''}</em></span>
      <span class="r-actions"><button class="btn sm ${g.excluded ? 'primary' : 'ghost'}" data-a="toggleExclude" data-v="${g.id}">${g.excluded ? tr('Wieder werten') : tr('Nicht werten')}</button></span></div>`).join('')}</div>
    ${list.length > shown.length || S.allGames ? `<button class="btn sm ghost more" data-a="allGames">${S.allGames ? tr('Weniger zeigen') : tr('Alle {n} zeigen', { n: list.length })}</button>` : ''}`;
}

function trend(history, label, decimals) {
  if (!history.length) return '';
  const win = 5;
  return `<h3 class="sec">${tr('Verlauf')} <small>${tr('{x} je Leg', { x: label })}</small></h3>
    <div class="card chart-card">${lineChart(history, rolling(history.map((e) => e.value), win), { decimals, window: win })}</div>`;
}

function heatSection(board) {
  const hits = Object.entries(board.counts).sort((a, b) => b[1] - a[1]);
  if (!board.total) return '';
  if (!S.heatSel || !board.counts[S.heatSel]) S.heatSel = hits[0]?.[0] || null;
  const share = (n) => pct(n / board.total);
  const sel = S.heatSel;
  const top = hits.slice(0, 8);
  return `<h3 class="sec">${tr('Trefferbild')} <small>${tr('{n} Darts im Filter, Feld antippen', { n: board.total })}</small></h3>
    <div class="card heat-card">
      ${boardHeatmap(board, sel)}
      <div class="heat-side">
        ${sel ? `<div class="heat-read"><b>${fieldLabel(sel)}</b><span>${trn(board.counts[sel], '1 Dart', '{n} Darts')} · ${share(board.counts[sel])}</span></div>` : ''}
        <div class="doubles one">${top.map(([k, v]) => `<button class="dbl ${k === sel ? 'on' : ''}" data-a="heatPick" data-v="${k}"><b>${fieldLabel(k)}</b>
          <span class="bar"><i style="width:${Math.round((v / top[0][1]) * 100)}%"></i></span><small>${v} · ${share(v)}</small></button>`).join('')}</div>
        <p class="muted small">${tr('Daneben: {n} · {p}. Single innen und außen erfasst die Eingabe nicht getrennt, beide Ringe zeigen deshalb denselben Wert.', { n: board.miss, p: share(board.miss) })}</p>
      </div>
    </div>`;
}

const tile = (label, value, sub = '') => `<div class="stat"><span>${label}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const STATS_H = {
  tile, trend,
  // Siege nur aus Spielen mit Gegner (stats.js). Spiele allein stehen als eigene Kachel ohne Sieg-Wertung.
  matchTiles: (s) => `${s.matches || s.vsLegs || !s.solo ? tile(tr('Matches'), `${s.won} / ${s.matches}`, tr('gewonnen · {n} verloren', { n: s.matches - s.won })) + tile('Legs', `${s.legsWon} / ${s.vsLegs}`, tr('gewonnen')) : ''}${s.solo ? tile(tr('Solo-Spiele'), s.solo, trn(s.legs - s.vsLegs, '1 Leg ohne Gegner', '{n} Legs ohne Gegner')) : ''}`,
  recent: (h, title, label, d, unit = '') => (h.length ? `<h3 class="sec">${tr('Letzte {x}-Matches', { x: title })} <small>${label}</small></h3><div class="list">${h.slice(-10).reverse().map((e) => `<div class="row static"><span class="r-main">${num(e.value, d)}${unit}</span><span class="r-sub">${e.won == null ? 'Solo' : e.won ? tr('Sieg') : tr('Niederlage')}</span><span class="r-date">${day(e.at)}</span></div>`).join('')}</div>` : ''),
};

// Gesamtbilanz über alle Modi im Filter. Gleiche Zähler wie matchTiles: Sieg und Niederlage nur gegen Gegner,
// Spiele allein getrennt. Nur beendete Spiele zählen. Bei einem einzelnen Modus im Filter stünde hier dasselbe
// wie in dessen Abschnitt, die Bilanz erscheint deshalb nur bei „Alle Spiele“.
// Gegen Bots (ab 0.11.0): beendete, gewertete Spiele mit mindestens einem Bot unter den Gegnern
function botRecord(games, id) {
  const side = (g, x) => (Array.isArray(g.config.team) ? g.config.team[g.playerIds.indexOf(x)] : x);
  const list = games.filter((g) => g.status === 'finished' && !g.excluded && sideCount(g) > 1
    && g.playerIds.some((q) => side(g, q) !== side(g, id) && isBot(player(q))));
  return { n: list.length, won: list.filter((g) => isWinner(g, id)).length };
}
function totalsSection(R, games) {
  const all = Object.keys(MODES).map((m) => R[m]);
  const sum = (k) => all.reduce((a, x) => a + x[k], 0);
  const matches = sum('matches'), won = sum('won'), solo = sum('solo');
  const vb = isBot(player(S.statsFor)) ? { n: 0 } : botRecord(games, S.statsFor);
  if (!matches && !solo) return '';
  return `<section class="mstats"><h3 class="sec">${tr('Gesamtbilanz')} <small>${tr('alle Spiele im Filter')}</small></h3><div class="stats">
    ${tile(tr('Gespielt'), matches, tr('Matches mit Gegner'))}
    ${tile(tr('Gewonnen'), won)}
    ${tile(tr('Verloren'), matches - won)}
    ${tile(tr('Siegquote'), pct(matches ? won / matches : null))}
    ${solo ? tile(tr('Solo-Spiele'), solo, tr('ohne Sieg-Wertung')) : ''}
    ${vb.n ? tile(tr('Gegen Bots'), `${vb.won} / ${vb.n}`, tr('gewonnen, in „Gespielt“ enthalten')) : ''}
  </div></section>`;
}

// ---------- Direktvergleich (ab 0.17.0) ----------
const statsTabs = () => `<div class="seg stats-tabs">${[['player', tr('Einzeln')], ['duel', tr('Direktvergleich')], ['awards', tr('Rekorde')]].map(([v, l]) => `<button class="${(S.statsTab || 'player') === v ? 'on' : ''}" data-a="statsTab" data-v="${v}">${l}</button>`).join('')}</div>`;

// Beschriftung, Stellen und Einheit des Werts je Match stehen in modes.js im Aufruf von h.recent. Der Aufruf mit
// leeren Bausteinen liest sie dort aus, damit sie nicht ein zweites Mal gepflegt werden.
function valueInfo(mode, s) {
  let info = null;
  MODES[mode].stats(s, { tile: () => '', trend: () => '', matchTiles: () => '', recent: (h, title, label, d, unit = '') => { info = { label, d, unit }; return ''; } });
  return info;
}

function viewDuel() {
  const list = visiblePlayers(), ids = list.map((p) => p.id);
  const head = `${topbar(tr('Statistik'))}<main class="page duel">${statsTabs()}`;
  if (list.length < 2) return `${head}<p class="muted">${tr('Der Direktvergleich braucht zwei Spieler.')}</p></main>`;
  S.duel = S.duel ? S.duel.filter((id) => ids.includes(id)) : topPair(S.games, ids);
  const chips = `<div><label class="sec">${tr('Zwei Spieler antippen')}</label><div class="chips">${list.map((p) => `<button class="chip ${S.duel.includes(p.id) ? 'on' : ''}" style="--pc:${p.color}" data-a="duelPick" data-v="${p.id}">${nameHtml(p)}</button>`).join('')}</div></div>`;
  if (S.duel.length < 2) return `${head}${chips}</main>`;
  const [a, b] = S.duel, A1 = player(a), B1 = player(b), F = S.statsFilter;
  const common = duelGames(S.games, a, b, S.duelBig);
  const games = filterGames(common, F);
  const top = `${head}${chips}
    <div class="seg">${[[0, tr('Eins gegen eins')], [1, tr('Auch größere Runden')]].map(([v, l]) => `<button class="${Boolean(S.duelBig) === Boolean(v) ? 'on' : ''}" data-a="duelBig" data-v="${v}">${l}</button>`).join('')}</div>
    ${filterBar(common, a, null)}`;
  if (!games.length) return `${top}<p class="muted">${common.length ? tr('Keine Spiele in diesem Zeitraum und Modus.') : tr('{a} und {b} haben noch kein Spiel gegeneinander beendet.', { a: nameHtml(A1), b: nameHtml(B1) })}</p></main>`;
  const r = duelRecord(games, a, b), RA = playerStats(a, games), RB = playerStats(b, games);
  const cell = (id) => `<span class="dot" style="--pc:${player(id).color}"></span>${nameHtml(player(id))}`;
  const heads = `<th>${cell(a)}</th><th>${cell(b)}</th>`;
  const mean = (h) => (h.length ? h.reduce((m, e) => m + e.value, 0) / h.length : null);
  const modes = Object.keys(MODES).filter((m) => games.some((g) => g.mode === m)).map((m) => {
    const l = games.filter((g) => g.mode === m), w = duelRecord(l, a, b), info = valueInfo(m, RA[m]);
    // X01, Gotcha und Cricket rechnen den Schnitt über alle Darts, wie die Einzelstatistik. Sonst Mittel der Match-Werte.
    const val = (s) => { const v = s.avg ?? s.mpr ?? mean(s.history); return v == null ? '–' : num(v, info.d) + info.unit; };
    return { m, n: l.length, html: `<tr><td>${esc(MODES[m].label)}</td><td>${w.a}</td><td>${w.b}</td><td class="lab">${info.label}</td><td>${val(RA[m])}</td><td>${val(RB[m])}</td></tr>` };
  });
  const xa = RA.x01, xb = RB.x01;
  const x01 = xa.darts && xb.darts ? `<section><h3 class="sec">X01</h3><div class="card table-card"><table class="stable"><tr><th></th>${heads}</tr>
    ${[[tr('3-Dart-Ø'), num(xa.avg, 2), num(xb.avg, 2)], ['First 9', num(xa.f9, 2), num(xb.f9, 2)], [tr('Checkout-Quote'), pct(xa.coRate), pct(xb.coRate)], [tr('Höchstes Finish'), xa.highOut || '–', xb.highOut || '–'],
    ['180', xa.t180, xb.t180], ['140+', xa.t140, xb.t140], ['100+', xa.t100, xb.t100]].map(([l, u, v]) => `<tr><td class="lab">${l}</td><td>${u}</td><td>${v}</td></tr>`).join('')}</table></div></section>` : '';
  // Verlauf: gefiltertes Spiel, sonst das meistgespielte
  const cm = F.mode === 'all' ? [...modes].sort((u, v) => v.n - u.n)[0].m : /^\d+$/.test(F.mode) ? 'x01' : F.mode;
  const series = duelSeries(games.filter((g) => g.mode === cm).slice(-DUEL_CHART), cm, a, b), info = valueInfo(cm, RA[cm]);
  const chart = series.length > 1 ? `<section><h3 class="sec">${tr('Verlauf')} <small>${esc(MODES[cm].label)} · ${tr('{x} je Match', { x: info.label })}</small></h3>
    <div class="card chart-card">${duelChart(series, [A1, B1].map((p) => ({ name: escName(p.name), color: p.color })), { decimals: info.d, unit: info.unit })}</div></section>` : '';
  const form = r.form.slice(-DUEL_FORM);
  const formRow = (k, p) => `<div class="f-row" style="--pc:${p.color}"><span>${nameHtml(p)}</span>${form.map((w) => `<i class="${w === k ? 'on' : ''}">${w === k ? '✓' : ''}</i>`).join('')}</div>`;
  const recent = [...games].reverse().slice(0, 10);
  return `${top}
    <section class="card duel-head"><div class="d-score"><span style="--pc:${A1.color}">${nameHtml(A1)}</span><b>${r.a} : ${r.b}</b><span style="--pc:${B1.color}">${nameHtml(B1)}</span></div>
      <div class="d-bar" aria-hidden="true">${r.a ? `<i style="flex:${r.a};--pc:${A1.color}"></i>` : ''}${r.x ? `<i class="x" style="flex:${r.x}"></i>` : ''}${r.b ? `<i style="flex:${r.b};--pc:${B1.color}"></i>` : ''}</div></section>
    <div class="stats">${tile(tr('Spiele'), r.n, r.x ? tr('{n} gewann jemand anders', { n: r.x }) : '')}${tile('Legs', `${r.legs.a} : ${r.legs.b}`)}
      ${r.streak ? tile(tr('Serie'), r.streak.n, `${trn(r.streak.n, 'Sieg in Folge', 'Siege in Folge')} · ${nameHtml(r.streak.who === 'a' ? A1 : B1)}`) : ''}</div>
    <section><h3 class="sec">${tr('Form')} <small>${tr('die letzten Spiele, das neueste rechts')}</small></h3><div class="card d-form">${formRow('a', A1)}${formRow('b', B1)}</div></section>
    <section><h3 class="sec">${tr('Nach Spiel')}</h3><div class="card table-card"><table class="stable duel-modes"><tr><th></th><th colspan="2">${tr('Siege')}</th><th></th><th colspan="2">${tr('Werte')}</th></tr>
      <tr><th></th>${heads}<th></th>${heads}</tr>${modes.map((x) => x.html).join('')}</table></div></section>
    ${x01}${chart}
    <section><h3 class="sec">${tr('Letzte Spiele')}</h3><div class="list games-list">${recent.map((g) => `<div class="row static"><span class="r-main">${gameTitle(g)}</span><span class="r-sub">${resultLine(g)}</span><span class="r-date">${day(g.finishedAt)}</span></div>`).join('')}</div></section>
  </main>`;
}
const DUEL_CHART = 30, DUEL_FORM = 12;

// ---------- Rekorde und Erfolge (ab 0.18.0) ----------
// Berechnung in awards.js, hier stehen Namen und Anzeige. Bots sammeln nichts.
const MEDAL = '<svg class="medal" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h4l2 6-4 1zM17 2h-4l-2 6 4 1z" opacity=".55"/><circle cx="12" cy="15" r="7"/><path class="star" d="M12 10.8l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z"/></svg>';
const awardText = (id) => ({
  ton: [tr('Erste 100'), tr('Eine X01-Runde mit mindestens 100 Punkten')], t140: [tr('Erste 140'), tr('Eine X01-Runde mit mindestens 140 Punkten')],
  max: [tr('Erste 180'), tr('Drei Darts in die Triple 20')], max10: [tr('Zehnmal 180'), tr('Zehn Runden mit 180')],
  out100: [tr('Checkout ab 100'), tr('Ein X01-Leg von mindestens 100 aus beenden')], out150: [tr('Checkout ab 150'), tr('Ein X01-Leg von mindestens 150 aus beenden')],
  bull: [tr('Bull-Finish'), tr('Ein X01-Leg mit dem Bull beenden')],
  avg50: [tr('Average 50'), tr('Ein X01-Match mit einem Average ab 50')], avg70: [tr('Average 70'), tr('Ein X01-Match mit einem Average ab 70')],
  leg30: [tr('501 in 30 Darts'), tr('Ein Leg 501 mit höchstens 30 Darts gewinnen')], leg21: [tr('501 in 21 Darts'), tr('Ein Leg 501 mit höchstens 21 Darts gewinnen')], leg15: [tr('501 in 15 Darts'), tr('Ein Leg 501 mit höchstens 15 Darts gewinnen')],
  nine: [tr('Neun Marks'), tr('Beim Cricket neun Marks in einer Runde')], shanghai: ['Shanghai', tr('Single, Double und Triple einer Zahl in einer Runde, bei Shanghai oder der JDC Challenge')],
  ace: [tr('Hole in One'), tr('Beim Golf ein Loch mit einem Schlag')], bobs: [tr('Bob überlebt'), tr("Bob's 27 bis zum Ende spielen, ohne auszuscheiden")],
  modes10: [tr('Vielseitig'), tr('Zehn verschiedene Spiele beendet')], modesAll: [tr('Alles gespielt'), tr('Jedes Spiel in Darthur einmal beendet')],
  win1: [tr('Erster Sieg'), tr('Ein Match gegen einen Gegner gewinnen')], win25: [tr('25 Siege'), tr('25 Matches gegen Gegner gewinnen')], win100: [tr('100 Siege'), tr('100 Matches gegen Gegner gewinnen')],
  streak5: [tr('Fünf in Folge'), tr('Fünf Matches nacheinander gewinnen')], streak10: [tr('Zehn in Folge'), tr('Zehn Matches nacheinander gewinnen')],
  team: [tr('Teamsieg'), tr('Ein Match im Zweierteam gewinnen')], bot50: [tr('Bot 50 besiegt'), tr('Gegen einen Bot ab Stärke 50 gewinnen')], bot80: [tr('Bot 80 besiegt'), tr('Gegen einen Bot ab Stärke 80 gewinnen')],
  tour: [tr('Turniersieg'), tr('Ein Turnier gewinnen')], darts1k: [tr('1.000 Darts'), tr('1.000 Darts geworfen')], darts10k: [tr('10.000 Darts'), tr('10.000 Darts geworfen')],
}[id]);
const recInfo = {}; // Beschriftung, Stellen und Einheit der Match-Werte je Modus, einmal ausgelesen
const infoOf = (m) => (recInfo[m] ||= valueInfo(m, playerStats('', [])[m]));
const recLabel = (r) => ({
  high: () => tr('Höchste Runde'), out: () => tr('Höchstes Finish'), avg: () => tr('Bester Match-Average'), leg: () => tr('Kürzestes Leg'),
  score: () => (r.low ? tr('Wenigste Schläge') : tr('Bester Endstand')), value: () => infoOf(r.mode).label,
}[r.kind]());
const recValue = (r) => (r.kind === 'leg' ? r.value + tr(' Darts') : r.kind === 'avg' ? num(r.value, 2) : r.kind === 'value' ? num(r.value, infoOf(r.mode).d) + infoOf(r.mode).unit : String(r.value));

function viewAwards() {
  const list = visiblePlayers().filter((p) => !isBot(p));
  const id = list.some((p) => p.id === S.statsFor) ? S.statsFor : list[0]?.id;
  const head = `${topbar(tr('Statistik'))}<main class="page awards" ${id ? `style="--pc:${player(id).color}"` : ''}>${statsTabs()}`;
  if (!id) return `${head}<p class="muted">${tr('Noch keine Spieler.')}</p></main>`;
  const all = awards(id, S.games, S.tours), got = all.filter((w) => w.at != null).length;
  const badge = (w) => {
    const [name, text] = awardText(w.id), has = w.at != null, val = w.value ? Math.floor(w.value) : 0;
    // Fortschritt nur, wo es einen Zwischenstand gibt. Bei „höchstens 21 Darts“ ist der Stand die bisher kürzeste Zahl.
    const state = has ? day(w.at) : w.low ? (val ? tr('bisher {x}', { x: val + tr(' Darts') }) : '') : w.need > 1 && val ? tr('{a} von {b}', { a: val.toLocaleString(LOCALE), b: w.need.toLocaleString(LOCALE) }) : '';
    return `<li class="badge-card ${has ? 'got' : ''}">${MEDAL}<div><b>${name}</b><span>${text}</span>${state ? `<small>${has ? '✓ ' : ''}${state}</small>` : ''}
      ${!has && !w.low && w.need > 1 && val ? `<i class="prog"><i style="width:${Math.min(100, (val / w.need) * 100)}%"></i></i>` : ''}</div></li>`;
  };
  const best = [...records(id, S.games).values()], order = Object.keys(MODES), kinds = ['high', 'out', 'avg', 'leg'];
  best.sort((a, b) => order.indexOf(a.mode) - order.indexOf(b.mode) || kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || a.label.localeCompare(b.label, LANG, { numeric: true }));
  return `${head}<div class="chips">${list.map((p) => `<button class="chip ${p.id === id ? 'on' : ''}" style="--pc:${p.color}" data-a="statsFor" data-v="${p.id}">${nameHtml(p)}</button>`).join('')}</div>
    <h3 class="sec">${tr('Rekorde')} <small>${tr('eigene Bestwerte aus beendeten Spielen, je Einstellung')}</small></h3>
    ${best.length ? `<div class="card table-card"><table class="stable rec-table">${best.map((r) => `<tr><td>${esc(r.label)}</td><td class="lab">${recLabel(r)}</td><td>${recValue(r)}</td><td class="lab">${day(r.at)}</td></tr>`).join('')}</table></div>` : `<p class="muted">${tr('Noch keine Rekorde. Sie entstehen mit dem ersten beendeten Spiel.')}</p>`}
    <h3 class="sec">${tr('Erfolge')} <small>${tr('{a} von {b}', { a: got, b: AWARDS.length })}</small></h3>
    ${[['x01', 'X01'], ['games', tr('Andere Spiele')], ['wins', tr('Siege und Ausdauer')]].map(([g, t]) => `<h4 class="aw-group">${t}</h4><ul class="badges">${all.filter((w) => w.group === g).map(badge).join('')}</ul>`).join('')}
  </main>`;
}
// Ein Turnier kann auch ohne eigenes Spiel enden (Bots ausgespielt, ohne Spiel gewertet, Titel geteilt). Dann gibt es keine
// Sieg-Tafel, der Erfolg kommt als Meldung.
function withAwardToast(t, change) {
  const games = [...S.games], tours = S.tours.map((x) => ({ ...x }));
  change();
  for (const id of t.playerIds) {
    const p = S.players.find((x) => x.id === id);
    if (!p || isBot(p)) continue;
    for (const w of newAwards(id, S.games, S.tours, games, tours)) toast(`${p.name} · ${tr('Erfolg')}: ${awardText(w.id)[0]}`);
  }
}

// ---------- Training (ab 0.19.0) ----------
// Bereiche, Plan und Problemzahlen rechnet training.js, hier stehen Namen und Anzeige.
const drillConfig = (x) => MODES[x.mode].config({ ...setupDefaults(), ...x.opts });
const areaText = (a) => ({
  scoring: [tr('Punkten'), tr('Punkte je Runde, bevor es ans Checken geht (X01 und Count-Up)')],
  doubles: [tr('Doppel treffen'), tr('Darts auf ein Doppel, die treffen (X01, 121, Checkout-Trainer, Bob’s 27, Doppel-Training)')],
  checkout: [tr('Checkout'), tr('Reste von 41 bis 100, die du mit drei Darts checkst (X01, 121, Checkout-Trainer)')],
  aim: [tr('Zahlen treffen'), tr('Darts, die im Feld der Zielzahl landen (Around the Clock, Nine Lives)')],
}[a]);
const areaVal = (a, v) => (v == null ? '–' : a === 'scoring' ? num(v, 1) : num(v * 100, 0) + (LANG === 'en' ? '%' : ' %'));
const areaUnit = (a, n) => (a === 'scoring' ? trn(n, '1 Runde', '{n} Runden') : a === 'checkout' ? trn(n, '1 Versuch', '{n} Versuche') : trn(n, '1 Dart', '{n} Darts'));

function viewTraining() {
  const list = visiblePlayers().filter((p) => !isBot(p));
  if (!list.some((p) => p.id === S.statsFor)) S.statsFor = list[0]?.id;
  const id = S.statsFor;
  if (!id) return `${topbar(tr('Training'))}<main class="page"><p class="muted">${tr('Noch keine Spieler. Leg zuerst unter „Spieler“ ein Profil an.')}</p></main>`;
  const plan = weekPlan(id, S.games), all = Object.keys(AREAS).map((a) => progress(a, id, S.games)), weak = weakRests(id, S.games);
  const ready = plan.done >= plan.goal;
  const card = (x) => {
    const cfg = drillConfig(x), full = x.done >= x.goal;
    const why = x.level == null ? tr('Hier fehlen noch Werte. Die Übung liefert die ersten.')
      : `${x.weakest ? tr('Dein schwächster Bereich') + ': ' : ''}${areaVal(x.area, x.value)}, ${tr('etwa wie ein Bot der Stärke {n}', { n: x.level })}`;
    return `<article class="card drill ${full ? 'full' : ''}"><div class="dr-head"><h3>${areaText(x.area)[0]}</h3><span class="dr-count">${full ? '✓ ' : ''}${x.done}/${x.goal}</span></div>
      <p class="muted small">${why}</p><p><b>${esc(MODES[x.mode].label)}</b> <small>${esc(RULES[x.mode].subtitle(cfg))}</small></p>
      <div class="btn-row"><button class="btn ${full ? '' : 'primary'}" data-a="startDrill" data-v="${x.area}">${tr('Übung starten')}</button><button class="btn" data-a="help" data-v="${x.mode}">${tr('Regeln')}</button></div></article>`;
  };
  const verdict = (x) => (x.value == null ? tr('Noch {n} bis zum ersten Wert', { n: areaUnit(x.area, x.need - x.used) })
    : x.trend == null ? tr('Der Vergleich kommt mit mehr Würfen')
      : `${{ 1: `<b class="up">▲ ${tr('besser')}</b>`, 0: `<b>${tr('kein klarer Unterschied')}</b>`, '-1': `<b class="down">▼ ${tr('schlechter')}</b>` }[x.trend]} · ${tr('davor {x}', { x: areaVal(x.area, x.prev) })}`);
  const prog = (x) => {
    const k = x.area === 'scoring' ? 1 : 100, pts = x.points.slice(-TRAIN_CHART).map((e) => ({ ...e, value: e.value * k }));
    return `<article class="card area"><div class="dr-head"><h3>${areaText(x.area)[0]}</h3><span class="dr-val">${areaVal(x.area, x.value)}</span></div>
      <p class="muted small">${areaText(x.area)[1]}</p>
      <p class="small">${verdict(x)}${x.value == null ? '' : ` <small>${tr('letzte {x}', { x: areaUnit(x.area, x.used) })}</small>`}</p>
      ${pts.length > 1 ? lineChart(pts, rolling(pts.map((e) => e.value), 5), { decimals: x.area === 'scoring' ? 1 : 0, window: 5, per: 'game' }) : ''}</article>`;
  };
  return `${topbar(tr('Training'))}<main class="page training" style="--pc:${player(id).color}">
    <div class="chips">${list.map((p) => `<button class="chip ${p.id === id ? 'on' : ''}" style="--pc:${p.color}" data-a="statsFor" data-v="${p.id}">${nameHtml(p)}</button>`).join('')}</div>
    <section><h3 class="sec">${tr('Diese Woche')} <small>${tr('{a} von {n} Übungen', { a: plan.done, n: plan.goal })}</small></h3>
      ${ready ? `<p>${tr('Geschafft! Am Montag kommt der nächste Plan.')}</p>` : ''}
      <div class="drills">${plan.items.map(card).join('')}</div>
      <p class="muted small">${tr('Der Plan gilt bis Sonntag und beruht auf deinen Spielen bis zum letzten Sonntag. Die Bot-Stärke ist eine Schätzung, mit der sich die Bereiche vergleichen lassen.')}</p></section>
    <section><h3 class="sec">${tr('Deine Problemzahlen')} <small>${tr('Reste, die du seltener checkst als andere der gleichen Stufe')}</small></h3>
      ${weak.length ? `<div class="weak">${['easy', 'mid', 'hard'].map((b) => [b, weak.filter((x) => x.band === b).slice(0, 6)]).filter(([, l]) => l.length).map(([b, l]) => `<div><h4>${{ easy: '2–40', mid: '41–100', hard: '101–170' }[b]}</h4><div class="weak-l">${l.map((x) => `<span class="weak-n"><b>${x.rest}</b><small>${tr('{a} von {b}', { a: x.hits, b: x.tries })}</small></span>`).join('')}</div></div>`).join('')}</div>`
    : `<p class="muted">${tr('Noch keine. Darthur braucht je Rest mindestens drei Versuche, aus X01 mit Double Out, 121 oder dem Checkout-Trainer.')}</p>`}</section>
    <section><h3 class="sec">${tr('Fortschritt')} <small>${tr('aktueller Wert gegen die Würfe davor')}</small></h3><div class="drills">${all.map(prog).join('')}</div></section>
  </main>`;
}
const TRAIN_CHART = 40;

function viewStats() {
  if (S.statsTab === 'duel') return viewDuel();
  if (S.statsTab === 'awards') return viewAwards();
  const list = visiblePlayers();
  if (!S.statsFor || !list.some((p) => p.id === S.statsFor)) S.statsFor = list[0]?.id;
  if (!S.statsFor) return `${topbar(tr('Statistik'))}<main class="page"><p class="muted">${tr('Noch keine Spieler.')}</p></main>`;
  const F = S.statsFilter;
  const playerGames = S.games.filter((g) => g.playerIds.includes(S.statsFor));
  const games = filterGames(playerGames, F, undefined, S.statsFor);
  const head = `${topbar(tr('Statistik'))}<main class="page" style="--pc:${player(S.statsFor).color}">
    ${statsTabs()}
    <div class="chips">${list.map((p) => `<button class="chip ${p.id === S.statsFor ? 'on' : ''}" style="--pc:${p.color}" data-a="statsFor" data-v="${p.id}">${nameHtml(p)}</button>`).join('')}</div>
    ${filterBar(playerGames)}`;
  if (!games.some((g) => hasPlay(g, S.statsFor))) {
    const any = games.some((g) => hasDarts(g, S.statsFor));
    return `${head}<p class="muted">${any ? tr('Alle Spiele in diesem Zeitraum und Modus sind von der Wertung ausgenommen.') : tr('Keine Spiele in diesem Zeitraum und Modus.')}</p>${gamesSection(games)}</main>`;
  }
  const R = playerStats(S.statsFor, games);
  // Abschnitt zeigen, wenn der Filter genau diesen Modus wählt, oder bei „Alle", sobald es Darts gibt
  const show = (id) => F.mode === id || (id === 'x01' && /^\d+$/.test(F.mode)) || (F.mode === 'all' && R[id].darts > 0);
  return `${head}
    ${F.mode === 'all' ? totalsSection(R, games) : ''}
    ${Object.entries(MODES).filter(([m]) => show(m)).map(([m, u]) => `<section class="mstats"><h3 class="sec">${esc(u.label)}</h3>${u.stats(R[m], STATS_H)}</section>`).join('')}
    ${heatSection(R.board)}
    ${gamesSection(games)}
  </main>`;
}

// ---------- Daten ----------
// Verwaltungsseite: Sichern, Wiederherstellen, Archiv der Profile, Speicher, Zurücksetzen
function archiveCard() {
  const arch = archivedPlayers();
  if (!arch.length) return '';
  const count = (id) => S.games.filter((g) => g.playerIds.includes(id)).length;
  return `<section class="card">
      <h3>${tr('Archiv')}</h3>
      <p class="muted">${tr('Archivierte Profile fehlen in Spielerauswahl und Statistik. Ihre Spiele zählen weiter, auch für die Mitspieler. „Vergessen“ löscht das Profil endgültig.')}</p>
      <div class="list">${arch.map((p) => `<div class="row static archived">
        <span class="dot" style="--pc:${p.color}"></span><span class="r-main">${escName(p.name)}</span>
        <span class="r-sub">${trn(count(p.id), '1 Spiel', '{n} Spiele')}</span>
        <span class="r-actions"><button class="btn sm" data-a="restorePlayer" data-v="${p.id}">${tr('Zurückholen')}</button>
        <button class="btn sm danger" data-a="forgetPlayer" data-v="${p.id}">${tr('Vergessen')}</button></span></div>`).join('')}</div>
    </section>`;
}

// Einträge, die die Prüfung (db.js) oder das Nachspielen nicht bestehen. Nur Zahl und Ausweg, keine Inhalte:
// Was hier liegt, ist ungeprüft und gehört nicht ins HTML.
function brokenCard() {
  const g = S.broken.games.length, p = S.broken.players.length, t = S.broken.tours.length;
  if (!g && !p && !t) return '';
  const what = [g ? trn(g, '1 Spiel', '{n} Spiele') : '', p ? trn(p, '1 Profil', '{n} Profile') : '', t ? trn(t, '1 Turnier', '{n} Turniere') : ''].filter(Boolean).join(tr(' und '));
  return `<section class="card">
      <h3>${tr('Nicht lesbare Einträge')}</h3>
      <p>${g + p + t === 1 ? tr('{x} lässt sich mit dieser Version nicht lesen. Die App überspringt den Eintrag, damit alles andere läuft.', { x: what }) : tr('{x} lassen sich mit dieser Version nicht lesen. Die App überspringt sie, damit alles andere läuft.', { x: what })}</p>
      <p class="muted">${tr('Die Einträge liegen weiter im Speicher und stehen in jeder Sicherung. Lag es an der App, erscheinen sie nach einem Update von selbst wieder.')}</p>
      <div class="btn-row"><button class="btn danger" data-a="dropBroken">${tr('Endgültig entfernen')}</button></div>
    </section>`;
}

function viewData() {
  const finished = S.games.filter((g) => g.status === 'finished').length;
  // Speicher-Karte nur als Warnung (ab 0.11.0, Frage des Nutzers, ob sie nötig ist): Die App fragt beim Start
  // ohnehin nach dauerhaftem Speicher (boot, requestPersistence). Ist er gewährt, sagt die Karte nichts Nützliches.
  // Nicht gewährt heißt: Android darf die Daten bei Speichermangel löschen. Das muss sichtbar bleiben.
  const storageCard = S.persisted === false ? `<section class="card"><h3>${tr('Speicher nicht dauerhaft')}</h3><p>${tr('Android darf die Daten bei Speichermangel löschen. Installiere die App auf dem Startbildschirm, dann gewährt Chrome den dauerhaften Speicher meist automatisch. Bis dahin: regelmäßig sichern.')}</p></section>` : '';
  return `${topbar(tr('Daten'))}<main class="page">
    <section class="card">
      <h3>${tr('Sichern')}</h3>
      <p class="muted">${nPlayers(S.players.length)} · ${trn(finished, '1 beendetes Spiel', '{n} beendete Spiele')} · ${tr('Letzte Sicherung: {d}', { d: S.lastExport ? day(S.lastExport) : tr('nie') })}</p>
      <p>${tr('Die Sicherung enthält jeden einzelnen Dart. Schick sie dir per Mail oder WhatsApp oder leg sie in Google Drive ab, dann ist sie auch bei Verlust des Tablets da.')}</p>
      <div class="btn-row"><button class="btn primary" data-a="exportShare">${tr('Teilen (Mail, WhatsApp, Drive …)')}</button>
      <button class="btn" data-a="exportFile">${tr('Als Datei speichern')}</button></div>
    </section>
    <section class="card">
      <h3>${tr('Wiederherstellen / Tablet wechseln')}</h3>
      <p>${tr('Auf dem neuen Tablet die App installieren, hier die Sicherungsdatei wählen (.txt aus „Teilen“ oder .json aus „Als Datei speichern“). Vorhandene Daten bleiben erhalten. Gleiche Spiele werden nicht doppelt angelegt.')}</p>
      <label class="btn file">${tr('Sicherung importieren')}<input type="file" accept="application/json,.json,text/plain,.txt" data-change="import" hidden></label>
    </section>
    <section class="card">
      <h3>${tr('Einstellungen')}</h3>
      <label class="check"><input type="checkbox" data-change="speech" ${S.prefs.speech ? 'checked' : ''}> ${tr('Score-Ansage per Sprachausgabe')}</label>
      <p class="muted">${tr('Sagt nach jeder Runde die Punkte an (X01, Count-Up, Knockout, High / Low, Gotcha), in X01 dazu den Rest, wenn er sich auschecken lässt, und in den anderen Spielen Ereignisse wie Bust oder Erobert. Es spricht die Stimme des Tablets in der Sprache der App.')}</p>
      <label class="select"><span>${tr('Sprache')}</span><select data-change="lang">${LANGS.map(([v, l]) => `<option value="${v}" ${v === LANG ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <p class="muted small">${tr('Ein Wechsel lädt die App neu. Laufende Spiele bleiben erhalten.')}</p>
      <div class="btn-row"><button class="btn sm" data-a="speechTest">${tr('Stimme testen')}</button></div>
    </section>
    <section class="card support">
      <div><h3>${tr('Darthur unterstützen')}</h3>
      <p>${tr('Darthur ist kostenlos. Gefällt dir die App, kannst du mich freiwillig über PayPal unterstützen. Scanne den Code mit dem Handy oder tippe auf den Knopf.')}</p>
      <p class="muted">${tr('Eine Spendenquittung gibt es dafür nicht.')}</p>
      <div class="btn-row">${out(PAYPAL, tr('Über PayPal unterstützen'), 'btn primary')}</div></div>
      <img src="icons/paypal-qr.svg" width="180" height="180" alt="${tr('QR-Code zu {x}', { x: 'paypal.me/CLLudwig' })}">
    </section>
    ${archiveCard()}
    ${brokenCard()}
    ${storageCard}
    <section class="card danger-zone">
      <h3>${tr('Zurücksetzen')}</h3>
      <p>${tr('Löscht alle Spieler, Spiele, Turniere und Einstellungen auf diesem Tablet. Danach startet Darthur wie neu installiert. Eine Sicherung, die du danach importierst, holt alles zurück.')}</p>
      <div class="btn-row"><button class="btn danger" data-a="reset">${tr('Alles zurücksetzen')}</button></div>
    </section>
    <footer class="foot">Darthur ${APP_VERSION} · Build ${BUILD}${legalLinks()}</footer>
  </main>`;
}

// ---------- Aktionen ----------
function recompute() { S.st = replay(S.game); }

// Übernimmt den frisch berechneten Stand (S.st) ins Spiel, zeichnet und speichert.
// Wer die Dartliste ändert, rechnet vorher neu: addEntry beim Wurf, recompute beim Zurücknehmen.
function saveGame() {
  settleGame(S.game, S.st);
  persist('games', S.game);
  render();
}
function settleGame(g, st) {
  g.updatedAt = Date.now();
  if (st.finished) {
    g.status = 'finished';
    g.winnerId = sideIds(g, st.winner)[0]; // Teams: erstes Mitglied der Siegerseite (isWinner in ui.js)
    g.finishedAt = g.finishedAt || Date.now();
  } else {
    g.status = 'active';
    g.winnerId = null;
    g.finishedAt = null;
  }
}

// Ereignis des letzten Darts oder der letzten Aufnahme als Flash. Gilt für Darts und für „Fertig".
// Ereignis als Flash und, wenn eingeschaltet, als Ansage
function announce() {
  let said = '';
  announceFlash((t, c) => { said = t; flash(t, c); });
  speak(speechFor(S.st, said));
}
function announceFlash(fl) {
  const ev = S.st.lastEvent, de = S.st.dartEvent;
  const name = (p) => (p == null ? '' : pname(p)); // die Texte unten entstehen alle, auch ohne betroffene Seite
  if (ev?.type === 'tiebreak') return fl(tr('STECHEN'), 'ton');
  if (de) {
    const msg = {
      shanghai: ['SHANGHAI', 'max'],
      killer: ['KILLER', 'bust'],
      out: [tr('{x} raus', { x: name(de.info.victim) }), 'bust msg'],
      halved: [tr('HALBIERT'), 'bust msg'],
      check: [`CHECK ${de.info.target}${de.info.gain ? ' +' + de.info.gain : ''}`, 'max msg'],
      fail: [`${tr('Ziel')} ${de.info.next}`, 'bust msg'],
      caught: [tr('ERWISCHT'), 'max msg'],
      gotcha: ['GOTCHA', 'max'],
      blindhit: [tr('TREFFER'), 'bust msg'],
      life: [tr('−1 LEBEN'), 'bust msg'],
      match: [tr('GETROFFEN'), 'ton msg'],
      capture: [tr('EROBERT'), 'max msg'],
      recapture: [tr('ZURÜCKEROBERT'), 'max msg'],
      void: [tr('ZÄHLT NICHT'), 'bust msg'],
      wicket: [(de.info.taken || de.info.lost) === 2 ? '2 WICKETS' : 'WICKET', de.info.lost ? 'bust msg' : 'max msg'],
      innings: [tr('ALLE WICKETS WEG'), 'max msg'],
      ball: [tr('AM BALL'), 'ton msg'],
      goal: [tr('TOR'), 'max'],
      razed: [`−${trn(de.info.razed, '1 STEIN', '{n} STEINE')}${de.info.victim >= 0 ? ' ' + name(de.info.victim) : ''}`, 'bust msg'],
      ace: [tr('ASS'), 'max'],
      fault: [tr('DOPPELFEHLER'), 'bust msg'],
      foul: [`FOUL +${de.info.foul}${de.info.foulTo >= 0 ? ' ' + name(de.info.foulTo) : ''}`, 'bust msg'],
    }[de.type];
    if (msg && !(de.type === 'match' && ev)) return fl(...msg);
  }
  if (!ev) return;
  if (ev.type === 'bust') return fl('BUST', 'bust');
  if (ev.type === 'runs') return ev.turn.runs ? fl(`+${trn(ev.turn.runs, '1 Run', '{n} Runs')}`, ev.turn.runs >= 60 ? 'max msg' : 'ton msg') : fl(tr('KEINE RUNS'), 'bust msg');
  if (ev.type === 'strike') return fl(tr('STRICH'), 'bust msg');
  if (ev.type === 'life') return fl(tr('−1 LEBEN'), 'bust msg');
  if (ev.type === 'lifeback') return fl(tr('+1 LEBEN'), 'max msg');
  if (ev.type === 'out') return fl(tr('{x} raus', { x: name(ev.turn.p) }), 'bust msg');
  if (ev.type === 'halved') return fl(tr('HALBIERT'), 'bust msg');
  if (ev.type === 'back') return fl(tr('ZURÜCK'), 'bust msg');
  if (ev.type === 'frozen') return fl(tr('EINGEFROREN'), 'bust msg');
  // Tennis: turn.pointTo ist die Seite, die den Punkt bekam. Ass und Doppelfehler meldet schon der Dart.
  if (ev.type === 'point') return fl(tr('Punkt für {x}', { x: name(ev.turn.pointTo) }), 'ton msg');
  if (ev.type === 'game') return fl(tr('Spiel für {x}', { x: name(ev.turn.pointTo) }), 'max msg');
  if (ev.type === 'deuce') return fl(tr('EINSTAND'), 'ton msg');
  if (ev.type === 'again') return fl(tr('NOCH EINMAL'), 'ton msg');
  if (ev.type === 'swap') return fl(tr('ROLLENTAUSCH'), 'ton msg');
  if (ev.type === 'turn' && S.st.rule.id === 'x01') {
    if (ev.turn.points === 180) fl('180', 'max');
    else if (ev.turn.points >= 100) fl(String(ev.turn.points), 'ton');
  }
}

// Hängt einen Dart oder Stopp-Eintrag an und rechnet neu. Wirft die Regel dabei einen Fehler, kommt der
// Eintrag wieder heraus: Sonst stünde er dauerhaft in der Dartliste, und das Spiel ließe sich nie mehr öffnen.
// Das fängt nur die Folge ab. Die Ursache wäre ein Fehler in der Regel, der über die Meldung auffällt.
function addEntry(entry) {
  S.game.darts.push(entry);
  try { recompute(); return true; } catch (e) {
    console.error(e);
    S.game.darts.pop();
    recompute();
    toast(tr('Dieser Wurf ließ sich nicht verarbeiten und wurde nicht gezählt.'));
    return false;
  }
}

// Vorgewählter Multiplikator für den nächsten Dart (modes.js, pre). Ohne Vorwahl Single.
const preMult = () => (S.st && !S.st.finished && MODES[S.game.mode].pre?.(S.st)) || 1;

function throwDart(s, mOverride, byBot = false, botRing = null) {
  if (!S.game || S.st.finished) return;
  if (!byBot && botLevel(S.st.who) != null) return; // Tasten sind gesperrt, doppelt hält besser
  // Die Taste 25 gibt immer 25, Bull hat eine eigene Taste (mOverride 2). Bis 0.9.0 machte Double oder Triple
  // aus 25 ein Bull. Mit der Vorwahl (ab 0.10.0) wäre ein Treffer auf 25 dann still als Bull gezählt worden.
  const m = mOverride || (s === 0 || s === 25 ? 1 : S.small ? 1 : S.mult);
  const extra = MODES[S.game.mode].entry?.(S.st, s, m) ?? {};
  if (typeof extra === 'string') { toast(extra); return; }
  // Ring des Singles, wenn die Regel ihn braucht (Bot-Darts bringen ihn selbst mit)
  const ring = byBot ? (botRing ? { r: botRing } : {}) : m === 1 && s >= 1 && s <= 20 && S.st.rule.rings?.(S.st.cfg) ? { r: S.small ? 'i' : 'o' } : {};
  if (!addEntry({ s, m, ...ring, ...extra, t: Date.now() })) return;
  S.mult = preMult();
  S.small = false;
  S.call = null;
  navigator.vibrate?.(12);
  saveGame();
  announce();
}

function startGame(mode, config, playerIds, link = {}) {
  const g = newGame(mode, config, playerIds, link);
  S.games.push(g);
  persist('games', g);
  openGame(g);
}
// link: Turnierspiel { tour, tmatch }
function newGame(mode, config, playerIds, link = {}) {
  const now = Date.now();
  // Bot-Stärke je Spieler für dieses Spiel festhalten (null = Mensch). Revanche rechnet neu (Reihenfolge, Anpassen).
  const levels = playerIds.map((id) => { const pl = player(id); return pl.bot ? startLevel(pl, playerIds) : null; });
  config = { ...config };
  delete config.botLevels;
  if (levels.some((v) => v != null)) config.botLevels = levels;
  // Erst die modusspezifische Vorbereitung, dann seed und Zufallswerte des ersten Legs (engine.js, draw)
  const prepare = MODES[mode].prepare;
  const n = sideCount({ config, playerIds }); // Zufallswerte je Seite (Killer-Zahlen), nicht je Spieler
  const cfg = prepareConfig(mode, prepare ? prepare(config, n, playerIds) : config, n);
  return { id: uid(), mode, config: cfg, playerIds, ...link, darts: [], status: 'active', winnerId: null, createdAt: now, updatedAt: now, finishedAt: null };
}

// Spiel zwischen zwei Bots ohne Zuschauen ausspielen (Turnier). Der Stand läuft über step mit, ein Replay je Dart
// wäre quadratisch. Kommt das Spiel nach BOT_CAP Einträgen nicht zum Ende, wird nichts gespeichert.
const BOT_CAP = 20000;
function playOut(mode, config, playerIds, link) {
  const g = newGame(mode, config, playerIds, link);
  const st = replay(g);
  while (!st.finished && g.darts.length < BOT_CAP) {
    const lvl = clampLevel(g.config.botLevels[st.who]);
    const { s, m, r, call, stop } = botEntry(st, lvl, { canStop: canStop(st) });
    const e = stop ? { s: 0, m: 0, stop: true, t: Date.now() } : { s, m, ...(r ? { r } : {}), ...(call != null ? { call } : {}), t: Date.now() };
    g.darts.push(e);
    step(st, e);
  }
  if (!st.finished) { toast(tr('Die Bots wurden nicht fertig. Schau dem Spiel zu oder werte es ohne Spiel.')); return; }
  settleGame(g, st);
  S.games.push(g);
  persist('games', g);
}

function openGame(g) {
  S.game = g;
  S.coHint = null;
  S.call = null;
  S.botPaused = false;
  S.overlaySeen = g.darts.length;
  recompute();
  S.mult = preMult();
  S.small = false;
  clearFlash();
  S.view = 'game';
  render();
  wake(true);
}

// ---------- Bots (ab 0.11.0) ----------
const ADAPT_GAMES = 10;
const BOT_DELAY = { first: 1100, next: 750 };

// Stärke des Spielers mit Index i in playerIds (Werfer: st.who), null für Menschen. Gilt die im Spiel festgehaltene Stufe, sonst die des Profils.
function botLevel(p) {
  const pl = player(S.game?.playerIds[p]);
  if (!pl.bot) return null;
  return clampLevel(S.game.config.botLevels?.[p] ?? pl.bot.level);
}

// „Passt sich an“: X01-Average der menschlichen Gegner aus ihren letzten ADAPT_GAMES beendeten, gewerteten Spielen,
// über alle Gegner gemittelt. Ohne solche Spiele null, dann gilt die eingestellte Stärke.
function adaptAvg(playerIds) {
  const avgs = [];
  for (const id of playerIds) {
    if (isBot(player(id))) continue;
    S.games.filter((g) => g.mode === 'x01' && g.status === 'finished' && !g.excluded && !g.config.team && g.playerIds.includes(id))
      .sort((a, b) => b.finishedAt - a.finishedAt).slice(0, ADAPT_GAMES)
      .forEach((g) => { const ml = matchLine(replayCached(g), g.playerIds.indexOf(id)); if (ml.darts) avgs.push(ml.avg); });
  }
  return avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null;
}
function startLevel(pl, playerIds) {
  if (!pl.bot.adapt) return clampLevel(pl.bot.level);
  const avg = adaptAvg(playerIds);
  return avg == null ? clampLevel(pl.bot.level) : levelForAvg(avg);
}
// Anzeige im Setup: feste Stufe oder die Stufe, mit der der Bot jetzt starten würde
function botChipLevel(pl, ids) {
  if (!pl.bot.adapt) return String(pl.bot.level);
  return '≈ ' + startLevel(pl, ids.includes(pl.id) ? ids : [...ids, pl.id]);
}

let botTimer = null;
// Nach jedem Zeichnen: Ist ein Bot am Zug und nichts im Weg (Leg-Übersicht, Pause, andere Ansicht), wirft er.
function scheduleBot() {
  clearTimeout(botTimer);
  botTimer = null;
  const st = S.st;
  if (S.view !== 'game' || !S.game || !st || st.finished || S.botPaused || overlayOpen(st)) return;
  if (botLevel(st.who) == null) return;
  botTimer = setTimeout(botStep, st.turn?.darts.length ? BOT_DELAY.next : BOT_DELAY.first);
}
function botStep() {
  botTimer = null;
  if (S.view !== 'game' || !S.game || S.st.finished || S.botPaused) return;
  // Offener Dialog oder App im Hintergrund: später noch einmal
  if (document.querySelector('dialog[open]') || document.hidden) { botTimer = setTimeout(botStep, 600); return; }
  const lvl = botLevel(S.st.who);
  if (lvl == null || overlayOpen(S.st)) return;
  const e = botEntry(S.st, lvl, { canStop: canStop(S.st) });
  if (e.stop) { A.stop(true); return; }
  S.call = e.call ?? null;
  throwDart(e.s, e.m, true, e.r);
}

// Score-Ansage (ab 0.11.0, Einstellung unter „Daten“). Stimme des Geräts in der Sprache der App (ab 0.13.0), falls vorhanden.
function speak(text) {
  if (!S.prefs?.speech || !text || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* Ansage ist Komfort */ }
}
const POINT_MODES = new Set(['x01', 'countup', 'knockout', 'highlow', 'gotcha']);
const throwerName = (st) => player(S.game.playerIds[st.who]).name;
// Was nach einem Dart oder einer Aufnahme angesagt wird. flashText ist der Text des Flash (announce).
function speechFor(st, flashText) {
  const ev = st.lastEvent;
  if (ev && ['leg', 'set', 'match'].includes(ev.type)) {
    if (st.n === 1) return tr('Leg beendet');
    if (ev.draw) return tr('Unentschieden'); // ev.p ist dann nur, wer zuletzt geworfen hat
    const names = sideIds(S.game, ev.p).map((id) => player(id).name), x = names.join(` ${tr('und')} `), n = names.length;
    return ev.type === 'match' ? trn(n, '{x} gewinnt das Match', '{x} gewinnen das Match', { x })
      : ev.type === 'set' ? trn(n, '{x} gewinnt den Satz', '{x} gewinnen den Satz', { x }) : trn(n, '{x} gewinnt das Leg', '{x} gewinnen das Leg', { x });
  }
  const parts = [];
  if (ev && (ev.type === 'turn' || ev.type === 'bust') && POINT_MODES.has(st.rule.id)) {
    parts.push(ev.type === 'bust' || ev.turn.bust ? 'Bust' : ev.turn.points ? String(ev.turn.points) : tr('Keine Punkte'));
    if (st.rule.id === 'x01' && st.turn) {
      const q = st.current, rem = st.leg.rem[q];
      if (st.leg.opened[q] && rem <= 170 && suggestCheckout(rem, 3, st.cfg.out)) {
        parts.push(botLevel(st.who) != null ? tr('{x} braucht {n}', { x: throwerName(st), n: rem }) : tr('{x}, du brauchst {n}', { x: throwerName(st), n: rem }));
      }
    }
  } else if (flashText) {
    parts.push(flashText === flashText.toUpperCase() ? flashText[0] + flashText.slice(1).toLowerCase() : flashText);
  }
  return parts.join('. ');
}

// Zustand zuerst im Arbeitsspeicher ändern, dann das Speichern anstoßen, dann zeichnen. Gewartet wird nicht:
// Würde erst nach dem Speichern neu gezeichnet, ersetzt das Rendern Eingaben, die in der Zwischenzeit getippt wurden.
// Angestoßen wird vor dem Zeichnen (ab 0.10.0), damit die Transaktion sofort läuft (db.js, tx). IndexedDB kopiert
// das Objekt beim Aufruf, spätere Änderungen gehören deshalb vor persist.
function persist(store, obj) {
  db.put(store, obj).catch((e) => toast(tr('Speichern fehlgeschlagen: {x}', { x: e.message })));
}

function saveTour(t, change) {
  Object.assign(t, change, { updatedAt: Date.now() });
  persist('tours', t);
  render();
}

// Umkehrbares Kennzeichen (archived, excluded). Das neue updatedAt sorgt dafür, dass der Import-Merge diesen
// Stand gegen jede ältere Sicherung behält. Archivieren und Ausnehmen laufen beide hierüber.
function setFlag(store, obj, key, on) {
  obj[key] = on;
  obj.updatedAt = Date.now();
  persist(store, obj);
}

// Ohne Farbe bekommt das Profil die nächste freie (nextColor). Bis 0.9.0 vergab „+ Neuer Spieler“ im Setup
// die Farbe per Zähler und traf damit oft eine Farbe, die schon ein sichtbares Profil trug.
function addPlayer(name, color = nextColor(), bot = null) {
  const now = Date.now();
  const p = { id: uid(), name, color, archived: false, createdAt: now, updatedAt: now, ...(bot ? { bot } : {}) };
  S.players.push(p);
  persist('players', p);
  S.newColor = nextColor();
  return p;
}

// Chrome teilt nur Dateien, deren Endung und Typ auf seiner Freigabeliste stehen. .json und application/json
// fehlen dort, .txt und text/plain sind erlaubt. Mit .json lehnte navigator.canShare jede Sicherung ab, und
// „Teilen" speicherte stillschweigend nur eine Datei. Deshalb geht die Sicherung zum Teilen als .txt hinaus.
// Der Inhalt ist dasselbe JSON, der Import liest beide Endungen.
// Liefert true, wenn die Sicherung hinausging, und false, wenn das Teilen abgebrochen wurde. Bis 0.7.0 gab es
// keine Rückmeldung, das Zurücksetzen lief deshalb auch nach einem Abbruch weiter.
// Grenze: Ein abgeschlossenes Teilen sagt nicht, ob die Datei am Ziel gespeichert wurde. Das meldet Android nicht.
async function doExport(share) {
  const data = await db.exportAll();
  const base = `${tr('darthur-sicherung')}-${isoDay(Date.now())}`;
  const json = JSON.stringify(data);
  const file = share ? new File([json], base + '.txt', { type: 'text/plain' }) : new File([json], base + '.json', { type: 'application/json' });
  if (share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: tr('Darthur-Sicherung'), text: tr('Darthur-Sicherung vom {d}', { d: day(Date.now()) }) }); }
    catch (e) { if (e.name === 'AbortError') return false; toast(tr('Teilen fehlgeschlagen. Die Sicherung wird stattdessen als Datei gespeichert.')); download(file); }
  } else {
    if (share) toast(tr('Dieser Browser kann keine Dateien teilen. Die Sicherung wird als Datei gespeichert.'));
    download(file);
  }
  S.lastExport = Date.now();
  await db.setMeta('lastExport', S.lastExport);
  render();
  return true;
}

function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

const A = {
  nav: (v) => { S.view = v; clearFlash(); if (v !== 'game') wake(false); render(); window.scrollTo(0, 0); },
  update: () => S.update?.postMessage('skipWaiting'),
  resume: (id) => openGame(S.games.find((g) => g.id === id)),
  pickColor: (c) => { S.newColor = c; document.querySelectorAll('.add-player .sw').forEach((b) => b.classList.toggle('on', b.dataset.v === c)); },
  // Bot-Farbe beim Anlegen (ab 0.11.1): Ohren und Antenne des Symbols zeigen sie sofort
  pickBotColor: (c) => {
    S.newBotColor = c;
    document.querySelectorAll('.add-bot .sw').forEach((b) => b.classList.toggle('on', b.dataset.v === c));
    const ico = document.querySelector('.add-bot [data-out="boticon"]');
    if (ico) ico.innerHTML = botIcon({ color: c });
  },
  pickEditColor: (c) => { S.editColor = c; document.querySelectorAll('dialog .sw').forEach((b) => b.classList.toggle('on', b.dataset.v === c)); },
  setup: (v, el) => { const k = el.dataset.k; S.setup[k] = isNaN(v) ? v : Number(v); saveSetup(); render(); },
  step: (v, el) => { const k = el.dataset.k; S.setup[k] += Number(v); saveSetup(); render(); },
  hcStep: (v, el) => {
    const s = S.setup, team = S.view !== 'tourSetup' && teamsOn(s), { spec, sides: l } = hcValues(s, s.players, team), x = l.find((y) => y.key === el.dataset.k);
    const k = hcKey(s.mode, spec);
    s.hcVals = { ...s.hcVals, [k]: { ...s.hcVals?.[k], [x.key]: clampHandicap(spec, x.value + Number(v) * spec.step) } };
    saveSetup(); render();
  },
  help: (mode) => showHelp(mode),
  // Shooting Gallery, eigene Ziele: Ziffernfeld. S.gaInput ist die laufende Eingabe, nur im Arbeitsspeicher.
  gaKey: (k) => {
    const cur = S.gaInput || '';
    if (k === 'del') S.gaInput = cur.slice(0, -1);
    else if (k === 'add') {
      const v = Number(cur);
      if (!cur) return;
      if (v < TARGETS_MIN || v > TARGETS_MAX) { toast(tr('Ziele gehen von {a} bis {b}.', { a: TARGETS_MIN, b: TARGETS_MAX })); S.gaInput = ''; render(); return; }
      const l = gaList(S.setup);
      if (l.length >= TARGETS_COUNT) return;
      S.setup.gaTargets = [...l, v];
      S.gaInput = '';
      saveSetup();
    } else if (cur.length < 3 && !(cur === '' && k === '0')) S.gaInput = cur + k;
    render();
  },
  gaRemove: (i) => { S.setup.gaTargets = gaList(S.setup).filter((_, j) => j !== Number(i)); saveSetup(); render(); },
  togglePlayer: (id) => {
    const l = S.setup.players, i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
    saveSetup(); render();
  },
  quickPlayer: async () => {
    const r = await dialog({ title: tr('Neuer Spieler'), input: '', buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Anlegen'), value: 'ok', primary: true }] });
    if (r.btn !== 'ok' || !r.value) return;
    const p = addPlayer(r.value);
    S.setup.players.push(p.id); saveSetup(); render();
  },
  editPlayer: async (id) => {
    const p = player(id);
    S.editColor = p.color;
    const extra = p.bot ? levelSlider(p.bot.level) + adaptBox(p.bot.adapt) : '';
    const r = await dialog({ title: p.bot ? tr('Bot bearbeiten') : tr('Spieler bearbeiten'), cls: 'edit-player', html: swatches(p.color, 'pickEditColor') + extra, input: p.name, buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Speichern'), value: 'ok', primary: true }] });
    if (r.btn !== 'ok' || !r.value) return;
    p.name = r.value; p.color = S.editColor; p.updatedAt = Date.now();
    if (p.bot) p.bot = { level: clampLevel(r.fields.level), adapt: Boolean(r.fields.adapt) };
    persist('players', p); S.newColor = nextColor(); render();
  },
  // Profil mit Spielen: archivieren (umkehrbar, alle Spiele bleiben, auch für Mitspieler).
  // Profil ohne Spiele: löschen. Gelöscht wird über einen Lösch-Vermerk, damit eine ältere Sicherung es nicht zurückbringt.
  removePlayer: async (id) => {
    const p = player(id);
    const used = [...S.games, ...S.tours].some((g) => g.playerIds.includes(id));
    const r = await dialog({
      title: used ? tr('{x} archivieren?', { x: p.name }) : tr('{x} löschen?', { x: p.name }),
      text: used ? tr('Das Profil verschwindet aus Spielerauswahl und Statistik. Alle Spiele bleiben erhalten, auch in der Statistik der Mitspieler. Unter „Daten“ im Archiv holst du es jederzeit zurück.') : tr('Das Profil hat keine Spiele und wird gelöscht.'),
      buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: used ? tr('Archivieren') : tr('Löschen'), value: 'ok', danger: true }],
    });
    if (r.btn !== 'ok') return;
    S.setup.players = S.setup.players.filter((x) => x !== id);
    saveSetup();
    if (used) setFlag('players', p, 'archived', true);
    else { S.players = S.players.filter((x) => x.id !== id); db.remove('players', id).catch((e) => toast(tr('Löschen fehlgeschlagen: {x}', { x: e.message }))); }
    S.newColor = nextColor();
    render();
  },
  restorePlayer: (id) => {
    setFlag('players', player(id), 'archived', false);
    S.newColor = nextColor();
    render();
  },
  // Endgültig: Lösch-Vermerk statt Profil. Die Spiele bleiben, damit die Statistik der Mitspieler stimmt.
  // Dort steht statt des Namens „Vergessen" (FORGOTTEN in ui.js).
  forgetPlayer: async (id) => {
    const p = player(id);
    const r = await dialog({
      title: tr('{x} vergessen?', { x: p.name }),
      text: tr('Das Profil wird endgültig gelöscht und taucht nirgends mehr auf, auch nicht im Archiv. Gemeinsame Spiele bleiben in der Statistik der Mitspieler, dort steht dann „Vergessen“ statt des Namens. Das lässt sich nicht rückgängig machen.'),
      buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Vergessen'), value: 'ok', danger: true }],
    });
    if (r.btn !== 'ok') return;
    S.players = S.players.filter((x) => x.id !== id);
    db.remove('players', id).catch((e) => toast(tr('Löschen fehlgeschlagen: {x}', { x: e.message })));
    render();
  },
  // Spiel aus der Wertung nehmen oder zurückholen. Gilt für alle Spieler des Spiels.
  toggleExclude: (id) => {
    const g = S.games.find((x) => x.id === id);
    if (!g) return;
    setFlag('games', g, 'excluded', !g.excluded);
    toast(g.excluded ? tr('Spiel zählt nicht mehr, für alle Spieler.') : tr('Spiel zählt wieder.'));
    render();
  },
  allGames: () => { S.allGames = !S.allGames; render(); },
  allResults: () => { S.allResults = !S.allResults; render(); },
  // Teams (ab 0.12.0): Reihenfolge der Auswahl ist die Wurfreihenfolge A1, B1, A2, B2. Seite = Position modulo Seitenzahl.
  start: () => {
    const s = S.setup;
    const cfg = { ...MODES[s.mode].config(s), legs: s.legs, sets: s.sets };
    if (teamsOn(s)) cfg.team = teamOf(s.players.length);
    const hc = hcFor(s, s.players, teamsOn(s));
    if (hc) cfg.handicap = hc;
    startGame(s.mode, cfg, [...s.players]);
  },
  // ---------- Turnier (ab 0.17.0) ----------
  // Übung aus dem Trainingsplan: mit den Einstellungen des Plans, allein, ein Leg. Die Auswahl unter „Neues Spiel“ bleibt, wie sie ist.
  startDrill: (area) => {
    const id = S.statsFor, x = weekPlan(id, S.games).items.find((i) => i.area === area);
    startGame(x.mode, { ...drillConfig(x), legs: 1, sets: 1 }, [id]);
    S.planGame = S.game.id;
  },
  openTour: (id) => { S.tourId = id; A.nav('tour'); },
  startTour: () => {
    const s = S.setup, now = Date.now(), ko = s.tFormat === 'ko';
    const t = {
      id: uid(), name: s.tName.trim(), format: ko ? 'ko' : 'rr', mode: s.mode, config: { ...MODES[s.mode].config(s), legs: s.legs, sets: s.sets },
      playerIds: ko && s.tDraw === 'order' ? [...s.players] : shuffle(s.players),
      double: !ko && Number(s.tDouble) === 1, third: ko && Number(s.tThird) === 1, walkovers: [], shared: false, createdAt: now, updatedAt: now,
    };
    const hc = hcFor(s, t.playerIds, false);
    if (hc) t.handicap = hc;
    S.tours.push(t);
    persist('tours', t);
    s.tName = '';
    saveSetup();
    A.openTour(t.id);
  },
  tourMatch: async (key) => {
    const t = S.tours.find((x) => x.id === S.tourId);
    const m = tourState(t, S.games).matches.find((x) => x.key === key);
    if (m.status === 'running') return openGame(m.game);
    const a = player(m.a), b = player(m.b), title = `${a.name} – ${b.name}`;
    const cancel = { label: tr('Abbrechen'), value: 'x' };
    const walkover = (winner) => {
      const next = withWalkover(t, S.games, key, winner);
      if (!next) { toast(tr('Das geht nicht mehr: Ein späteres Spiel hat schon begonnen.')); return; }
      withAwardToast(t, () => saveTour(t, { walkovers: next }));
    };
    if (m.wo) {
      const r = await dialog({ title, text: tr('Ohne Spiel als Sieg für {x} gewertet.', { x: escName(player(m.winner).name) }), buttons: [cancel, { label: tr('Wertung zurücknehmen'), value: 'ok', primary: true }] });
      if (r.btn === 'ok') walkover(null);
      return;
    }
    if (m.status !== 'open') return;
    const bots = isBot(a) && isBot(b);
    const r = await dialog({
      title, text: bots ? tr('Zwei Bots: Schau zu oder lass das Spiel sofort ausspielen.') : tr('Wer wirft an? Vorgesehen ist {x}.', { x: escName(a.name) }),
      buttons: [cancel, { label: tr('Ohne Spiel werten'), value: 'wo' }, ...(bots ? [{ label: tr('Zuschauen'), value: 'a' }, { label: tr('Sofort ausspielen'), value: 'sim', primary: true }]
        : [{ label: tr('Anwurf {x}', { x: b.name }), value: 'b' }, { label: tr('Anwurf {x}', { x: a.name }), value: 'a', primary: true }])],
    });
    const link = { tour: t.id, tmatch: key };
    // Handicap des Turniers gilt je Spieler, im Spiel je Seite in Wurfreihenfolge
    const cfgFor = (ids) => (t.handicap ? { ...t.config, handicap: ids.map((id) => t.handicap[t.playerIds.indexOf(id)]) } : t.config);
    if (r.btn === 'a') startGame(t.mode, cfgFor([m.a, m.b]), [m.a, m.b], link);
    if (r.btn === 'b') startGame(t.mode, cfgFor([m.b, m.a]), [m.b, m.a], link);
    if (r.btn === 'sim') { withAwardToast(t, () => playOut(t.mode, cfgFor([m.a, m.b]), [m.a, m.b], link)); render(); }
    if (r.btn === 'wo') {
      const w = await dialog({ title: tr('Ohne Spiel werten'), text: tr('Wer bekommt den Sieg? Die Wertung lässt sich zurücknehmen und zählt nicht in der Statistik.'), buttons: [cancel, { label: a.name, value: 'a' }, { label: b.name, value: 'b' }] });
      if (w.btn === 'a') walkover(m.a);
      if (w.btn === 'b') walkover(m.b);
    }
  },
  tourShare: (v) => {
    const t = S.tours.find((x) => x.id === S.tourId);
    // Hat das Stechen schon begonnen, bleiben seine Spiele in Ergebnissen und Statistik, für das Turnier zählen sie nicht
    withAwardToast(t, () => saveTour(t, { shared: v === '1' }));
  },
  renameTour: async () => {
    const t = S.tours.find((x) => x.id === S.tourId);
    const r = await dialog({ title: tr('Turnier umbenennen'), input: t.name || tourName(t), buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Speichern'), value: 'ok', primary: true }] });
    if (r.btn === 'ok') saveTour(t, { name: r.value });
  },
  // Lösch-Vermerk wie bei Spielen. Die gespielten Begegnungen bleiben als normale Spiele erhalten.
  deleteTour: async () => {
    const t = S.tours.find((x) => x.id === S.tourId);
    const r = await dialog({ title: tr('Turnier löschen?'), text: tr('Spielplan und Tabelle verschwinden. Die gespielten Spiele bleiben in Ergebnissen und Statistik.'), buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Löschen'), value: 'ok', danger: true }] });
    if (r.btn !== 'ok') return;
    S.tours = S.tours.filter((x) => x !== t);
    db.remove('tours', t.id).catch((e) => toast(tr('Löschen fehlgeschlagen: {x}', { x: e.message })));
    A.nav('tours');
  },
  // Revanche: nächster Spieler wirft an. startGame vergibt einen neuen seed, Zufallswerte werden neu ausgelost.
  rematch: () => {
    const g = S.game;
    const plan = S.planGame === g.id;
    startGame(g.mode, { ...g.config, ...(hasHandicap(g) ? { handicap: rotateHandicap(g.config.handicap) } : {}) }, [...g.playerIds.slice(1), g.playerIds[0]]);
    if (plan) S.planGame = S.game.id;
  },
  mult: (v) => { S.mult = S.mult === Number(v) ? 1 : Number(v); S.small = false; render(); },
  small: () => { S.small = !S.small; if (S.small) S.mult = 1; render(); },
  coHint: (v) => { S.coHint = v === '1'; render(); },
  // Snooker „Mit Ansage“: Farbe vor dem Dart ansagen. Nochmal tippen hebt die Ansage auf.
  snCall: (v) => { S.call = S.call === Number(v) ? null : Number(v); render(); },
  dart: (v) => throwDart(Number(v)),
  bull: () => throwDart(25, 2),
  // „Fertig" bzw. „Passen": Aufnahme vor dem dritten Dart beenden (Golf, Follow the Leader). Gespeichert als Stopp-Eintrag.
  stop: (byBot) => {
    if (!S.game || !canStop(S.st)) return;
    if (byBot !== true && botLevel(S.st.who) != null) return;
    if (!addEntry({ s: 0, m: 0, stop: true, t: Date.now() })) return;
    S.mult = preMult();
    S.small = false;
    saveGame();
    announce();
  },
  // Blind Killer: Der Werfer sieht seine verdeckte Zahl, die anderen schauen weg.
  peek: async () => {
    // Im Team gehört die Zahl beiden. Gefragt wird, wer gerade wirft, der Partner kann sie in seiner Runde ansehen.
    const p = S.st.current, name = throwerName(S.st);
    const r = await dialog({ title: tr('Nur {x} schaut', { x: name }), text: tr('Die anderen schauen kurz weg.'), buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Zahl zeigen'), value: 'ok', primary: true }] });
    if (r.btn !== 'ok') return;
    dialog({ title: tr('{x}, deine Zahl', { x: name }), html: `<p class="peek-num" style="--pc:${pcolor(p)}">${S.st.cfg.numbers[p]}</p>`, buttons: [{ label: tr('Verdecken'), value: 'ok', primary: true }] });
  },
  // Zurück nimmt den letzten Eintrag eines Menschen zurück und mit ihm die Bot-Darts danach (ab 0.11.0).
  // Nach dem Entfernen ist der Werfer des entfernten Eintrags wieder am Zug, daran erkennt die Schleife ihn.
  // Spielen nur Bots, geht es Eintrag für Eintrag.
  undo: () => {
    if (!S.game.darts.length) return;
    const humans = S.game.playerIds.some((_, p) => botLevel(p) == null);
    do { S.game.darts.pop(); recompute(); } while (humans && S.game.darts.length && botLevel(S.st.who) != null);
    S.call = null;
    S.overlaySeen = S.game.darts.length;
    S.mult = preMult();
    S.small = false;
    saveGame();
  },
  dismiss: () => { S.overlaySeen = S.game.darts.length; render(); },
  botPause: () => { S.botPaused = !S.botPaused; render(); },
  speechTest: () => { const was = S.prefs.speech; S.prefs.speech = true; speak(tr('Hundertachtzig')); S.prefs.speech = was; },
  gameMenu: async () => {
    const g = S.game;
    const r = await dialog({
      title: tr('Spiel'), text: tr('Das Spiel ist nach jedem Dart gespeichert und lässt sich jederzeit fortsetzen.'),
      buttons: [{ label: tr('Spiel löschen'), value: 'del', danger: true }, { label: tr('Regeln'), value: 'help' }, { label: tr('Weiterspielen'), value: 'x' }, { label: tr('Pause'), value: 'home', primary: true }],
    });
    if (S.game !== g) return; // Menü ging auf, während das Spiel gelöscht wurde
    if (r.btn === 'home') { if (tourOf(g)) A.openTour(g.tour); else A.nav('home'); }
    if (r.btn === 'help') showHelp(g.mode, g.config, g);
    if (r.btn === 'del') {
      const c = await dialog({ title: tr('Spiel wirklich löschen?'), text: tr('Alle Würfe dieses Spiels verschwinden auch aus der Statistik.'), buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Löschen'), value: 'ok', danger: true }] });
      if (c.btn !== 'ok') return;
      await db.remove('games', g.id);
      S.games = S.games.filter((x) => x.id !== g.id);
      const back = tourOf(g);
      S.game = null;
      if (back) A.openTour(back.id); else A.nav('home');
    }
  },
  statsTab: (v) => { S.statsTab = v; render(); window.scrollTo(0, 0); },
  duelPick: (id) => { S.duel = S.duel.includes(id) ? S.duel.filter((x) => x !== id) : [...S.duel, id].slice(-2); render(); },
  duelBig: (v) => { S.duelBig = v === '1'; render(); },
  statsFor: (id) => { S.statsFor = id; S.heatSel = null; S.allGames = false; render(); },
  statsRange: (v) => {
    const F = S.statsFilter;
    F.custom = v === 'custom';
    if (!F.custom) F.days = v === 'all' ? null : Number(v);
    saveStatsFilter(); render();
  },
  heatPick: (v) => { S.heatSel = v; render(); },
  // Nicht lesbare Einträge endgültig entfernen: Lösch-Vermerk je Eintrag, wie jedes andere Löschen.
  dropBroken: async () => {
    const n = S.broken.games.length + S.broken.players.length + S.broken.tours.length;
    const r = await dialog({
      title: trn(n, 'Eintrag endgültig entfernen?', '{n} Einträge endgültig entfernen?'),
      text: tr('Zieh vorher eine Sicherung, wenn du die Einträge noch untersuchen lassen willst. Das Entfernen lässt sich nicht rückgängig machen.'),
      buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Entfernen'), value: 'ok', danger: true }],
    });
    if (r.btn !== 'ok') return;
    try {
      for (const store of ['players', 'games', 'tours']) for (const x of S.broken[store]) await db.remove(store, x.id);
      S.broken = { players: [], games: [], tours: [] };
      toast(tr('Entfernt.'));
    } catch (e) { toast(tr('Entfernen fehlgeschlagen: {x}', { x: e.message })); }
    render();
  },
  exportShare: () => doExport(true),
  exportFile: () => doExport(false),
  // Zurücksetzen in drei Schritten: Sicherung anbieten, Wort eintippen, dann alles leeren.
  // Löscht IndexedDB (Spieler, Spiele, Lösch-Vermerke, Meta) und die Einstellungen in localStorage.
  reset: async () => {
    const r = await dialog({
      title: tr('Alles zurücksetzen?'),
      text: tr('{a} und {b} werden gelöscht, dazu alle Turniere und Einstellungen. Sichere vorher, wenn du die Daten behalten willst.', { a: nPlayers(S.players.length), b: nGames(S.games.length) }),
      buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Teilen'), value: 'share' }, { label: tr('Als Datei'), value: 'file' }, { label: tr('Ohne Sicherung weiter'), value: 'go', danger: true }],
    });
    if (!['share', 'file', 'go'].includes(r.btn)) return;
    const saved = r.btn !== 'go';
    if (saved && !(await doExport(r.btn === 'share'))) { toast(tr('Nicht zurückgesetzt: Die Sicherung wurde abgebrochen.')); return; }
    const c = await dialog({
      title: tr('Wirklich alles löschen?'),
      text: (saved ? tr('Prüf zuerst, ob die Sicherung angekommen ist.') + ' ' : '') + tr('Das lässt sich nicht rückgängig machen. Tippe {w} ein, um zu bestätigen.', { w: RESET_WORD }),
      input: '',
      buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Endgültig zurücksetzen'), value: 'ok', danger: true }],
    });
    if (c.btn !== 'ok') return;
    if ((c.value || '').toUpperCase() !== RESET_WORD) { toast(tr('Nicht zurückgesetzt: Das Wort stimmte nicht.')); return; }
    try {
      await db.resetAll();
      for (const k of LOCAL_KEYS) { try { localStorage.removeItem(k); } catch { /* nur Komfort */ } }
      Object.assign(S, { game: null, st: null, statsFor: null, heatSel: null, allGames: false, allResults: false, tourId: null, statsTab: 'player', duel: null, duelBig: false });
      loadSetups();
      S.statsFilter = loadStatsFilter();
      S.prefs = loadPrefs();
      await loadAll();
      S.view = 'home';
      render();
      toast(tr('Darthur ist zurückgesetzt.'));
    } catch (e) {
      dialog({ title: tr('Zurücksetzen fehlgeschlagen'), text: esc(e.message) });
    }
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  e.preventDefault();
  try {
    const r = A[el.dataset.a]?.(el.dataset.v, el);
    if (r && typeof r.catch === 'function') r.catch(failed);
  } catch (err) { failed(err); }
});

document.addEventListener('submit', async (e) => {
  if (e.target.dataset.form === 'addBot') {
    e.preventDefault();
    const f = e.target, level = clampLevel(f.level.value);
    addPlayer(f.name.value.trim() || `Bot ${level}`, S.newBotColor, { level, adapt: f.adapt.checked });
    S.newBotLevel = level;
    S.newBotColor = nextColor();
    render();
    return;
  }
  if (e.target.dataset.form !== 'addPlayer') return;
  e.preventDefault();
  const name = e.target.name.value.trim();
  if (!name) return;
  addPlayer(name, S.newColor);
  render();
});

// Regler der Bot-Stärke: Anzeige mitführen, ohne neu zu zeichnen (sonst risse das Ziehen ab)
document.addEventListener('input', (e) => {
  if (e.target.dataset.input === 'tourName') { S.setup.tName = e.target.value; saveSetup(); return; }
  if (e.target.dataset.input !== 'botLevel') return;
  const v = clampLevel(e.target.value), box = e.target.closest('form, .dlg');
  box.querySelector('[data-out="level"]').textContent = v;
  box.querySelector('[data-out="avg"]').textContent = `${tr('Average')} ≈ ${Math.round(avgFor(v))}`;
  if (e.target.closest('.add-bot')) S.newBotLevel = v;
});

document.addEventListener('change', async (e) => {
  const what = e.target.dataset.change;
  if (what === 'speech') { S.prefs.speech = e.target.checked; savePrefs(); if (S.prefs.speech) speak(tr('Ansage an')); render(); return; }
  if (what === 'lang') { setLang(e.target.value); return; }
  if (what === 'statsMode') { S.statsFilter.mode = e.target.value; saveStatsFilter(); render(); return; }
  if (what === 'statsFrom' || what === 'statsTo') {
    if (e.target.value) S.statsFilter[what === 'statsFrom' ? 'from' : 'to'] = e.target.value;
    saveStatsFilter(); render(); return;
  }
  if (what !== 'import') return;
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = ''; // sonst meldet der Browser dieselbe Datei nach einem Fehler nicht noch einmal
  try {
    const counts = await db.importAll(db.parseBackup(await file.text()));
    await loadAll();
    render();
    dialog({ title: tr('Import abgeschlossen'), text: [tr('{a} und {b} übernommen oder aktualisiert.', { a: nPlayers(counts.players), b: nGames(counts.games) }), counts.tours ? trn(counts.tours, '1 Turnier übernommen.', '{n} Turniere übernommen.') : '', counts.removed ? trn(counts.removed, '1 gelöschter Eintrag entfernt.', '{n} gelöschte Einträge entfernt.') : '', counts.skipped ? trn(counts.skipped, '1 Eintrag war nicht lesbar und wurde übersprungen.', '{n} Einträge waren nicht lesbar und wurden übersprungen.') : ''].filter(Boolean).join(' ') });
  } catch (err) {
    dialog({ title: tr('Import fehlgeschlagen'), text: esc(err.message) });
  }
});

// Bildschirm bleibt während eines Spiels an
let lock = null;
async function wake(on) {
  try {
    if (on && !lock && 'wakeLock' in navigator) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { /* Wake Lock ist Komfort */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'game') wake(true); });

// ---------- Start ----------
// Dieselbe Prüfung wie beim Import (db.js): Nur Einträge mit gültiger Form kommen in die App.
// Der Rest wird übersprungen und unter „Daten" gemeldet. Damit gilt für alles in S.players und S.games,
// dass id, Farbe und config-Werte nur harmlose Zeichen enthalten. Die Ansichten verlassen sich darauf.
async function loadAll() {
  const [players, games, tours] = await Promise.all(['players', 'games', 'tours'].map(db.getLive));
  S.players = players.filter(db.validPlayer);
  S.games = games.filter(db.validGame);
  S.tours = tours.filter(db.validTour);
  S.broken = { players: players.filter((p) => !db.validPlayer(p)), games: games.filter((g) => !db.validGame(g)), tours: tours.filter((t) => !db.validTour(t)) };
  S.newColor = nextColor();
  S.newBotColor = nextColor();
  S.lastExport = (await db.getMeta('lastExport')) || null;
}

async function boot() {
  document.documentElement.lang = LANG;
  loadSetups();
  S.prefs = loadPrefs();
  S.statsFilter = loadStatsFilter();
  try {
    await loadAll();
  } catch (e) {
    $app.innerHTML = `<main class="page"><h2>${tr('Speicher nicht verfügbar')}</h2><p>${esc(e.message)}</p><p>${tr('Im Inkognito-Modus oder mit blockierten Website-Daten kann die App nichts speichern.')}</p></main>`;
    return;
  }
  render(true);
  try { sessionStorage.removeItem('oche.retry'); } catch { /* Zähler aus index.html, nur Komfort */ }
  const unread = S.broken.games.length + S.broken.players.length + S.broken.tours.length;
  if (unread) toast(trn(unread, '1 Eintrag lässt sich nicht lesen und wird übersprungen. Mehr unter „Daten“.', '{n} Einträge lassen sich nicht lesen und werden übersprungen. Mehr unter „Daten“.'));
  S.persisted = await db.requestPersistence().catch(() => null);

  if ('serviceWorker' in navigator) {
    // controllerchange feuert auch, wenn der erste Worker die Seite per clients.claim() übernimmt.
    // Neu laden darf nur ein Update, also ein Wechsel von einem vorhandenen Worker zu einem neuen.
    const hadController = Boolean(navigator.serviceWorker.controller);
    const reg = await navigator.serviceWorker.register('./sw.js').catch(() => null);
    // Ein neuer Worker wartet, bis er übernehmen darf. Der Hinweis hing bis 0.7.0 nur an updatefound, also am
    // Moment der Installation. Lag der Worker beim Start schon bereit (Seite neu geladen, Hinweis nie angetippt),
    // kam kein Hinweis mehr, und die alte Version lief weiter. Deshalb prüft der Start auch reg.waiting.
    // S.update hält den wartenden Worker, die Startseite zeigt ihn an (updateBanner). Ein neuerer ersetzt den vorigen.
    const offer = (w) => { S.update = w; if (S.view === 'home') render(); };
    if (reg?.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg?.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
      });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
  }
}

boot();
