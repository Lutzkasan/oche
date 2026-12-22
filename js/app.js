import * as db from './db.js';
import { tr, trn, LANG, LANGS, LANG_KEY, setLang, LOCALE } from './i18n.js';
import { replay, RULES, matchLine, canStop, prepareConfig } from './engine.js';
import { playerStats, filterGames, rolling, hasPlay, hasDarts, gameTime, replayCached } from './stats.js';
import { lineChart, bindCharts, boardHeatmap, fieldLabel } from './charts.js';
import { HELP, TERMS } from './help.js';
import { GROUPS, setupDefaults, gaList } from './modes.js';
import { TARGETS_MIN, TARGETS_MAX, TARGETS_COUNT } from './rules/gallery.js';
import { suggestCheckout } from './checkout.js';
import { botEntry, levelForAvg, clampLevel, avgFor, LEVEL_MIN, LEVEL_MAX } from './bot.js';
import {
  S, MODES, COLORS, esc, uid, num, pct, day, player, pcolor, pname,
  dialog, toast, flash, clearFlash, seg, stepper, isBot, nameHtml, botIcon, sides, sideOf, sideIds, sideCount, isWinner,
} from './ui.js';

export const APP_VERSION = '0.15.0';
export const BUILD = 'dev'; // setzt tools/build.mjs beim Deploy
const BACKUP_DAYS = 7;
// Alles, was die App außerhalb von IndexedDB ablegt. Zurücksetzen löscht genau diese Schlüssel.
const LOCAL_KEYS = ['oche.setup', 'oche.statsFilter', 'oche.prefs', LANG_KEY];
const RESET_WORD = tr('LÖSCHEN');

const $app = document.getElementById('app');

// ---------- Hilfen ----------
function loadSetup() {
  const def = { mode: 'x01', legs: 1, sets: 1, players: [], ...setupDefaults() };
  try { return { ...def, ...JSON.parse(localStorage.getItem(LOCAL_KEYS[0]) || '{}') }; } catch { return def; }
}
function saveSetup() { try { localStorage.setItem(LOCAL_KEYS[0], JSON.stringify(S.setup)); } catch { /* nur Komfort */ } }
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
};

function paint() {
  $app.innerHTML = VIEWS[S.view]();
  $app.dataset.view = S.view;
  if (S.view === 'stats') bindCharts($app);
}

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
    <footer class="foot">Oche ${APP_VERSION} · Build ${BUILD}</footer></main>`;
}

// Fehler in einer Aktion (Tippen auf einen Knopf): betroffene Spiele beiseitelegen, sonst den Fehler melden.
function failed(e) {
  console.error(e);
  if (setAside()) render(); else toast(tr('Das hat nicht geklappt: {x}', { x: e?.message || e }));
}

function topbar(title, extra = '', back = 'home') {
  return `<header class="topbar"><button class="icon-btn" data-a="nav" data-v="${back}" aria-label="${tr('Zurück')}">‹</button><h2>${title}</h2>${extra}</header>`;
}

const swatches = (sel, action) => `<div class="swatches">${COLORS.map((c) => `<button type="button" class="sw ${c === sel ? 'on' : ''}" style="--pc:${c}" data-a="${action}" data-v="${c}" aria-label="${tr('Farbe')}"></button>`).join('')}</div>`;

// Neue Profile bekommen die erste Farbe, die kein sichtbares Profil trägt
const nextColor = () => { const used = new Set(visiblePlayers().map((p) => p.color)); return COLORS.find((c) => !used.has(c)) || COLORS[S.players.length % COLORS.length]; };

// Logo „Turnierscheibe". Die Geometrie steht nur in tools/make-icons.py, das icons/logo.svg und die App-Icons erzeugt.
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

function gameTitle(g) {
  const r = RULES[g.mode];
  return `${esc(r.title(g.config))} <small>${esc(r.subtitle(g.config))}</small>`;
}

// Startseite: nur laufende Spiele. Beendete Spiele stehen unter „Ergebnisse".
function viewHome() {
  const running = S.games.filter((g) => g.status === 'active').sort((a, b) => b.updatedAt - a.updatedAt);
  const finished = S.games.filter((g) => g.status === 'finished').length;
  const more = Object.values(MODES).filter((u) => u.group !== 'classic').length;
  return `<main class="home"><div class="home-main">
    <header class="brand">${logo()}<div><h1>Oche</h1><span>Dart Counter</span></div></header>
    ${backupBanner()}
    <nav class="tiles">
      <button class="tile big" data-a="nav" data-v="setup"><span class="t-ico">▶</span><b>${tr('Neues Spiel')}</b><span>X01 · Cricket · ${tr('{n} Party- und Trainingsspiele', { n: more })}</span></button>
      <button class="tile" data-a="nav" data-v="players"><b>${tr('Spieler')}</b><span>${trn(visiblePlayers().length, '1 Profil', '{n} Profile')}</span></button>
      <button class="tile" data-a="nav" data-v="stats"><b>${tr('Statistik')}</b><span>${tr('Averages, Doppel, Trefferquoten')}</span></button>
      <button class="tile" data-a="nav" data-v="data"><b>${tr('Daten')}</b><span>${tr('Sichern · Einstellungen · Archiv')}</span></button>
      <button class="tile" data-a="nav" data-v="results"><b>${tr('Ergebnisse')}</b><span>${trn(finished, '1 beendetes Spiel', '{n} beendete Spiele')}</span></button>
    </nav></div><div class="home-side">
    <section><h3 class="sec">${tr('Laufende Spiele')}</h3>${running.length ? `<div class="list">${running.map((g) => {
      const st = replay(g), ui = MODES[g.mode];
      return `<button class="row" data-a="resume" data-v="${g.id}">
        <span class="r-main">${gameTitle(g)}</span>
        <span class="r-sub">${sides(g).map((pl, i) => `<i style="--pc:${pl.color}">${nameHtml(pl)} ${ui.homeScore(st, i)}</i>`).join(' · ')}</span>
        <span class="r-go">${tr('Fortsetzen ›')}</span></button>`;
    }).join('')}</div>` : '<p class="muted">' + tr('Kein Spiel offen. Beendete Spiele stehen unter „Ergebnisse".') + '</p>'}</section>
    </div><footer class="foot">${tr('Version')} ${APP_VERSION} · Build ${BUILD}</footer>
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
const levelSlider = (v) => `<label class="lvl"><span>${tr('Stärke')} <b data-out="level">${v}</b> <small data-out="avg">Average ≈ ${Math.round(avgFor(v))}</small></span>
  <input type="range" name="level" min="${LEVEL_MIN}" max="${LEVEL_MAX}" value="${v}" data-input="botLevel"></label>
`;
const adaptBox = (on) => `<label class="check"><input type="checkbox" name="adapt" ${on ? 'checked' : ''}> ${tr('Passt sich an: startet mit dem X01-Average der Gegner aus ihren letzten {n} Spielen', { n: ADAPT_GAMES })}</label>`;

function viewPlayers() {
  const list = visiblePlayers();
  const count = (id) => S.games.filter((g) => g.playerIds.includes(id)).length;
  const games = (n) => trn(n, '1 Spiel', '{n} Spiele');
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
      return `<div class="row static ${isBot(p) ? 'bot' : ''}">
      <span class="dot" style="--pc:${p.color}"></span><span class="r-main">${nameHtml(p)}</span>
      <span class="r-sub">${isBot(p) ? botText(p) + ' · ' : ''}${games(n)}</span>
      <span class="r-actions"><button class="btn sm" data-a="editPlayer" data-v="${p.id}">${tr('Bearbeiten')}</button>
      <button class="btn sm ghost" data-a="removePlayer" data-v="${p.id}">${n ? tr('Archivieren') : tr('Löschen')}</button></span></div>`;
    }).join('') || '<p class="muted">' + tr('Noch keine Spieler. Leg oben das erste Profil an.') + '</p>'}</div>
  </main>`;
}

// Gruppiertes Modusmenü: 23 Modi passen in keine Leiste. Gruppe je Modus steht in modes.js.
function modeGrid(cur) {
  return `<div class="modegrid">${GROUPS.map(([g, title]) => `<div class="mg"><h4>${title}</h4><div class="mtiles">${Object.entries(MODES).filter(([, u]) => u.group === g)
    .map(([k, u]) => `<button class="mtile ${k === cur ? 'on' : ''}" data-a="setup" data-k="mode" data-v="${k}">${esc(u.label)}</button>`).join('')}</div></div>`).join('')}</div>`;
}

function viewSetup() {
  const s = S.setup;
  if (!MODES[s.mode]) s.mode = 'x01';
  s.players = s.players.filter((id) => S.players.some((p) => p.id === id && !p.archived));
  const ui = MODES[s.mode], rule = RULES[s.mode];
  const n = s.players.length;
  const team = teamsOn(s);
  // Die Regel zählt Seiten, im Team sind das je zwei Spieler. Unter zwei Teams geht es nicht (Meldung unten).
  const minP = team ? 1 : rule.minPlayers || 1, maxP = (rule.maxPlayers || Infinity) * (team ? 2 : 1);
  const why = (n && n < minP ? tr('{x} braucht mindestens {n} Spieler.', { x: ui.label, n: minP }) : n > maxP ? tr('{x} geht mit höchstens {n} Spielern.', { x: ui.label, n: maxP }) : '')
    || (team && n && (n < 4 || n % 2) ? tr('Zweierteams brauchen eine gerade Zahl Spieler, mindestens 4. Sonst stell „Spielweise“ auf Einzeln.') : '')
    || ui.setupCheck?.(s) || '';
  return `${topbar(tr('Neues Spiel'))}<main class="page setup">
    <section class="card modes"><label>${tr('Spiel')}</label>${modeGrid(s.mode)}</section>
    <div class="setup-side"><section class="card">
      <div class="opt-head"><h3>${esc(ui.label)}</h3><button class="btn sm" data-a="help" data-v="${s.mode}">${tr('Regeln')}</button></div>
      ${ui.opts.filter(([, , , , when]) => !when || when(s)).map(([k, label, choices]) => `<label>${label}</label>${seg(k, choices)}`).join('')}
      ${ui.setupExtra?.(s) || ''}
      <div class="two"><div><label>${tr('Legs')}</label>${stepper('legs', 1, 11, (v) => tr('First to {n}', { n: v }))}</div>
      <div><label>${tr('Sets')}</label>${stepper('sets', 1, 7, (v) => (v === 1 ? tr('Ohne Sets') : tr('First to {n}', { n: v })))}</div></div></section>
    <section class="card"><label>${tr('Spieler')} <small>${tr('in Wurfreihenfolge antippen')}${maxP < Infinity ? ' · ' + tr('höchstens {n}', { n: maxP }) : ''}</small></label>
      <div class="chips">${visiblePlayers().map((p) => {
        const i = s.players.indexOf(p.id);
        return `<button class="chip ${i >= 0 ? 'on' : ''} ${isBot(p) ? 'bot' : ''}" style="--pc:${p.color}" data-a="togglePlayer" data-v="${p.id}">${i >= 0 ? `<em>${i + 1}</em>` : ''}${nameHtml(p)}${isBot(p) ? `<small>${botChipLevel(p, s.players)}</small>` : ''}</button>`;
      }).join('')}<button class="chip add" data-a="quickPlayer">${tr('+ Neuer Spieler')}</button></div>
      ${team ? teamPreview(s.players) : ''}</section>
    <button class="btn primary xl" data-a="start" ${n >= minP && n <= maxP && !why ? '' : 'disabled'}>${tr('Spiel starten')}</button>
    ${why ? `<p class="muted hint center">${why}</p>` : ''}</div>
  </main>`;
}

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

// ---------- Regeln ----------
function helpHtml(mode, cfg) {
  const h = HELP[mode], ui = MODES[mode];
  const opts = ui.opts.filter(([k]) => h.opts[k]).map(([k, label, choices]) => `<dt>${label} <small>${choices.map(([, t]) => t).join(' · ')}</small></dt><dd>${h.opts[k]}</dd>`).join('');
  const text = [h.goal, h.turn, h.score, h.win, h.example, ...Object.values(h.opts)].join(' ');
  const terms = Object.entries(TERMS).filter(([t]) => new RegExp(`\\b${t}`, 'i').test(text) || t === tr('Runde') || t === 'Leg');
  return `<div class="help">
    ${cfg ? `<p class="h-cfg">${tr('Eingestellt:')} ${esc(RULES[mode].subtitle(cfg))}</p>` : ''}
    <h4>${tr('Ziel')}</h4><p>${h.goal}</p>
    <h4>${tr('So läuft eine Runde')}</h4><p>${h.turn}</p>
    <h4>${tr('Wertung')}</h4><p>${h.score}</p>
    <h4>${tr('Sieg')}</h4><p>${h.win}</p>
    ${opts ? `<h4>${tr('Einstellungen')}</h4><dl>${opts}</dl>` : ''}
    <h4>${tr('Beispiel')}</h4><p>${h.example}</p>
    <h4>${tr('Begriffe')}</h4><dl class="terms">${terms.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>
  </div>`;
}
const showHelp = (mode, cfg) => dialog({ title: tr('Regeln: {x}', { x: MODES[mode].label }), html: helpHtml(mode, cfg), cls: 'wide', buttons: [{ label: tr('Schließen'), value: 'ok', primary: true }] });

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
    ${bot ? `<div class="bot-bar" style="--pc:${player(S.game.playerIds[st.who]).color}"><span>${botIcon(player(S.game.playerIds[st.who]))} <b>${esc(player(S.game.playerIds[st.who]).name)}</b> ${S.botPaused ? tr('pausiert') : tr('wirft …')} <small>${tr('Stärke')} ${botLevel(st.who)}</small></span>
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
    <table class="ov-table"><tr><th></th><th>${st.cfg.sets > 1 ? 'Sets' : 'Legs'}</th><th>${colHead}</th><th>${tr('Darts')}</th></tr>${rows}</table>
    <div class="ov-btns"><button class="btn" data-a="undo">${tr('Rückgängig')}</button><button class="btn" data-a="nav" data-v="home">${tr('Menü')}</button>
    <button class="btn primary" data-a="rematch">${tr('Revanche')}</button></div></div></div>`;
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
function filterBar(playerGames) {
  const F = S.statsFilter;
  const played = playerGames.filter((g) => hasPlay(g, S.statsFor));
  const has = (m) => F.mode === m || played.some((g) => g.mode === m);
  const starts = [...new Set(played.filter((g) => g.mode === 'x01').map((g) => g.config.start))];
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
  matchTiles: (s) => `${s.matches || s.vsLegs || !s.solo ? tile('Matches', `${s.won} / ${s.matches}`, tr('gewonnen · {n} verloren', { n: s.matches - s.won })) + tile('Legs', `${s.legsWon} / ${s.vsLegs}`, tr('gewonnen')) : ''}${s.solo ? tile(tr('Solo-Spiele'), s.solo, trn(s.legs - s.vsLegs, '1 Leg ohne Gegner', '{n} Legs ohne Gegner')) : ''}`,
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

function viewStats() {
  const list = visiblePlayers();
  if (!S.statsFor || !list.some((p) => p.id === S.statsFor)) S.statsFor = list[0]?.id;
  if (!S.statsFor) return `${topbar(tr('Statistik'))}<main class="page"><p class="muted">${tr('Noch keine Spieler.')}</p></main>`;
  const F = S.statsFilter;
  const playerGames = S.games.filter((g) => g.playerIds.includes(S.statsFor));
  const games = filterGames(playerGames, F);
  const head = `${topbar(tr('Statistik'))}<main class="page" style="--pc:${player(S.statsFor).color}">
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
      <p class="muted">${tr('Archivierte Profile fehlen in Spielerauswahl und Statistik. Ihre Spiele zählen weiter, auch für die Mitspieler. „Vergessen" löscht das Profil endgültig.')}</p>
      <div class="list">${arch.map((p) => `<div class="row static archived">
        <span class="dot" style="--pc:${p.color}"></span><span class="r-main">${esc(p.name)}</span>
        <span class="r-sub">${trn(count(p.id), '1 Spiel', '{n} Spiele')}</span>
        <span class="r-actions"><button class="btn sm" data-a="restorePlayer" data-v="${p.id}">${tr('Zurückholen')}</button>
        <button class="btn sm danger" data-a="forgetPlayer" data-v="${p.id}">${tr('Vergessen')}</button></span></div>`).join('')}</div>
    </section>`;
}

// Einträge, die die Prüfung (db.js) oder das Nachspielen nicht bestehen. Nur Zahl und Ausweg, keine Inhalte:
// Was hier liegt, ist ungeprüft und gehört nicht ins HTML.
function brokenCard() {
  const g = S.broken.games.length, p = S.broken.players.length;
  if (!g && !p) return '';
  const what = [g ? trn(g, '1 Spiel', '{n} Spiele') : '', p ? trn(p, '1 Profil', '{n} Profile') : ''].filter(Boolean).join(tr(' und '));
  return `<section class="card">
      <h3>${tr('Nicht lesbare Einträge')}</h3>
      <p>${g + p === 1 ? tr('{x} lässt sich mit dieser Version nicht lesen. Die App überspringt den Eintrag, damit alles andere läuft.', { x: what }) : tr('{x} lassen sich mit dieser Version nicht lesen. Die App überspringt sie, damit alles andere läuft.', { x: what })}</p>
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
      <p class="muted">${tr('{p} Spieler · {g} beendete Spiele · Letzte Sicherung: {d}', { p: S.players.length, g: finished, d: S.lastExport ? day(S.lastExport) : tr('nie') })}</p>
      <p>${tr('Die Sicherung enthält jeden einzelnen Dart. Schick sie dir per Mail oder WhatsApp oder leg sie in Google Drive ab, dann ist sie auch bei Verlust des Tablets da.')}</p>
      <div class="btn-row"><button class="btn primary" data-a="exportShare">${tr('Teilen (Mail, WhatsApp, Drive …)')}</button>
      <button class="btn" data-a="exportFile">${tr('Als Datei speichern')}</button></div>
    </section>
    <section class="card">
      <h3>${tr('Wiederherstellen / Tablet wechseln')}</h3>
      <p>${tr('Auf dem neuen Tablet die App installieren, hier die Sicherungsdatei wählen (.txt aus „Teilen" oder .json aus „Als Datei speichern"). Vorhandene Daten bleiben erhalten. Gleiche Spiele werden nicht doppelt angelegt.')}</p>
      <label class="btn file">${tr('Sicherung importieren')}<input type="file" accept="application/json,.json,text/plain,.txt" data-change="import" hidden></label>
    </section>
    <section class="card">
      <h3>${tr('Einstellungen')}</h3>
      <label class="check"><input type="checkbox" data-change="speech" ${S.prefs.speech ? 'checked' : ''}> ${tr('Score-Ansage per Sprachausgabe')}</label>
      <p class="muted">${tr('Sagt nach jeder Aufnahme die Punkte an (X01, Count-Up, Knockout, High / Low, Gotcha), in X01 dazu den Rest, wenn er sich auschecken lässt, und in den anderen Spielen Ereignisse wie Bust oder Erobert. Es spricht die Stimme des Tablets in der Sprache der App.')}</p>
      <label class="select"><span>${tr('Sprache')}</span><select data-change="lang">${LANGS.map(([v, l]) => `<option value="${v}" ${v === LANG ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <p class="muted small">${tr('Ein Wechsel lädt die App neu. Laufende Spiele bleiben erhalten.')}</p>
      <div class="btn-row"><button class="btn sm" data-a="speechTest">${tr('Stimme testen')}</button></div>
    </section>
    ${archiveCard()}
    ${brokenCard()}
    ${storageCard}
    <section class="card danger-zone">
      <h3>${tr('Zurücksetzen')}</h3>
      <p>${tr('Löscht alle Spieler, Spiele und Einstellungen auf diesem Tablet. Danach startet Oche wie neu installiert. Eine Sicherung, die du danach importierst, holt alles zurück.')}</p>
      <div class="btn-row"><button class="btn danger" data-a="reset">${tr('Alles zurücksetzen')}</button></div>
    </section>
    <footer class="foot">Oche ${APP_VERSION} · Build ${BUILD}</footer>
  </main>`;
}

// ---------- Aktionen ----------
function recompute() { S.st = replay(S.game); }

// Übernimmt den frisch berechneten Stand (S.st) ins Spiel, zeichnet und speichert.
// Wer die Dartliste ändert, rechnet vorher neu: addEntry beim Wurf, recompute beim Zurücknehmen.
function saveGame() {
  const g = S.game;
  g.updatedAt = Date.now();
  if (S.st.finished) {
    g.status = 'finished';
    g.winnerId = sideIds(g, S.st.winner)[0]; // Teams: erstes Mitglied der Siegerseite (isWinner in ui.js)
    g.finishedAt = g.finishedAt || Date.now();
  } else {
    g.status = 'active';
    g.winnerId = null;
    g.finishedAt = null;
  }
  persist('games', g);
  render();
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

function startGame(mode, config, playerIds) {
  const now = Date.now();
  // Bot-Stärke je Spieler für dieses Spiel festhalten (null = Mensch). Revanche rechnet neu (Reihenfolge, Anpassen).
  const levels = playerIds.map((id) => { const pl = player(id); return pl.bot ? startLevel(pl, playerIds) : null; });
  config = { ...config };
  delete config.botLevels;
  if (levels.some((v) => v != null)) config.botLevels = levels;
  // Erst die modusspezifische Vorbereitung, dann seed und Zufallswerte des ersten Legs (engine.js, draw)
  const prepare = MODES[mode].prepare;
  const n = sideCount({ config, playerIds }); // Zufallswerte je Seite (Killer-Zahlen), nicht je Spieler
  const cfg = prepareConfig(mode, prepare ? prepare(config, n) : config, n);
  const g = { id: uid(), mode, config: cfg, playerIds, darts: [], status: 'active', winnerId: null, createdAt: now, updatedAt: now, finishedAt: null };
  S.games.push(g);
  persist('games', g);
  openGame(g);
}

function openGame(g) {
  S.game = g;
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
const plainName = (p) => sideOf(S.game, p).name;
const throwerName = (st) => player(S.game.playerIds[st.who]).name;
// Was nach einem Dart oder einer Aufnahme angesagt wird. flashText ist der Text des Flash (announce).
function speechFor(st, flashText) {
  const ev = st.lastEvent;
  if (ev && ['leg', 'set', 'match'].includes(ev.type)) {
    if (st.n === 1) return tr('Leg beendet');
    const x = plainName(ev.p);
    return ev.type === 'match' ? tr('{x} gewinnt das Match', { x }) : ev.type === 'set' ? tr('{x} gewinnt den Satz', { x }) : tr('{x} gewinnt das Leg', { x });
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
  const base = `${tr('oche-sicherung')}-${isoDay(Date.now())}`;
  const json = JSON.stringify(data);
  const file = share ? new File([json], base + '.txt', { type: 'text/plain' }) : new File([json], base + '.json', { type: 'application/json' });
  if (share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: tr('Oche-Sicherung'), text: tr('Oche-Sicherung vom {d}', { d: day(Date.now()) }) }); }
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
    const used = S.games.some((g) => g.playerIds.includes(id));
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
    startGame(s.mode, cfg, [...s.players]);
  },
  // Revanche: nächster Spieler wirft an. startGame vergibt einen neuen seed, Zufallswerte werden neu ausgelost.
  rematch: () => {
    const g = S.game;
    startGame(g.mode, { ...g.config }, [...g.playerIds.slice(1), g.playerIds[0]]);
  },
  mult: (v) => { S.mult = S.mult === Number(v) ? 1 : Number(v); S.small = false; render(); },
  small: () => { S.small = !S.small; if (S.small) S.mult = 1; render(); },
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
    const r = await dialog({
      title: tr('Spiel'), text: tr('Das Spiel ist nach jedem Dart gespeichert und lässt sich jederzeit fortsetzen.'),
      buttons: [{ label: tr('Spiel löschen'), value: 'del', danger: true }, { label: tr('Regeln'), value: 'help' }, { label: tr('Weiterspielen'), value: 'x' }, { label: tr('Pause'), value: 'home', primary: true }],
    });
    if (r.btn === 'home') A.nav('home');
    if (r.btn === 'help') showHelp(S.game.mode, S.game.config);
    if (r.btn === 'del') {
      const c = await dialog({ title: tr('Spiel wirklich löschen?'), text: tr('Alle Würfe dieses Spiels verschwinden auch aus der Statistik.'), buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Löschen'), value: 'ok', danger: true }] });
      if (c.btn !== 'ok') return;
      await db.remove('games', S.game.id);
      S.games = S.games.filter((g) => g.id !== S.game.id);
      S.game = null; A.nav('home');
    }
  },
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
    const n = S.broken.games.length + S.broken.players.length;
    const r = await dialog({
      title: trn(n, 'Eintrag endgültig entfernen?', '{n} Einträge endgültig entfernen?'),
      text: tr('Zieh vorher eine Sicherung, wenn du die Einträge noch untersuchen lassen willst. Das Entfernen lässt sich nicht rückgängig machen.'),
      buttons: [{ label: tr('Abbrechen'), value: 'x' }, { label: tr('Entfernen'), value: 'ok', danger: true }],
    });
    if (r.btn !== 'ok') return;
    try {
      for (const store of ['players', 'games']) for (const x of S.broken[store]) await db.remove(store, x.id);
      S.broken = { players: [], games: [] };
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
      text: tr('{p} Spieler und {g} Spiele werden gelöscht, dazu alle Einstellungen. Sichere vorher, wenn du die Daten behalten willst.', { p: S.players.length, g: S.games.length }),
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
      Object.assign(S, { game: null, st: null, statsFor: null, heatSel: null, allGames: false, allResults: false });
      S.setup = loadSetup();
      S.statsFilter = loadStatsFilter();
      S.prefs = loadPrefs();
      await loadAll();
      S.view = 'home';
      render();
      toast(tr('Oche ist zurückgesetzt.'));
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
  if (e.target.dataset.input !== 'botLevel') return;
  const v = clampLevel(e.target.value), box = e.target.closest('form, .dlg');
  box.querySelector('[data-out="level"]').textContent = v;
  box.querySelector('[data-out="avg"]').textContent = `Average ≈ ${Math.round(avgFor(v))}`;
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
  try {
    const counts = await db.importAll(JSON.parse(await file.text()));
    await loadAll();
    render();
    dialog({ title: tr('Import abgeschlossen'), text: [tr('{p} Spieler und {g} Spiele übernommen oder aktualisiert.', { p: counts.players, g: counts.games }), counts.removed ? trn(counts.removed, '1 gelöschter Eintrag entfernt.', '{n} gelöschte Einträge entfernt.') : '', counts.skipped ? trn(counts.skipped, '1 Eintrag war nicht lesbar und wurde übersprungen.', '{n} Einträge waren nicht lesbar und wurden übersprungen.') : ''].filter(Boolean).join(' ') });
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
  const [players, games] = await Promise.all([db.getLive('players'), db.getLive('games')]);
  S.players = players.filter(db.validPlayer);
  S.games = games.filter(db.validGame);
  S.broken = { players: players.filter((p) => !db.validPlayer(p)), games: games.filter((g) => !db.validGame(g)) };
  S.newColor = nextColor();
  S.newBotColor = nextColor();
  S.lastExport = (await db.getMeta('lastExport')) || null;
}

async function boot() {
  document.documentElement.lang = LANG;
  S.setup = loadSetup();
  S.prefs = loadPrefs();
  S.statsFilter = loadStatsFilter();
  try {
    await loadAll();
  } catch (e) {
    $app.innerHTML = `<main class="page"><h2>${tr('Speicher nicht verfügbar')}</h2><p>${esc(e.message)}</p><p>${tr('Im Inkognito-Modus oder mit blockierten Website-Daten kann die App nichts speichern.')}</p></main>`;
    return;
  }
  render(true);
  const unread = S.broken.games.length + S.broken.players.length;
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
    // Es gibt immer nur einen Hinweis. Ein neuerer Worker ersetzt den vorigen.
    let offered = null;
    const offer = (w) => {
      offered?.remove();
      offered = toast(tr('Neue Version verfügbar.'), { label: tr('Aktualisieren'), run: () => w.postMessage('skipWaiting') });
    };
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
