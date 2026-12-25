// Browserprüfung (ab 0.10.0, Bots, War-Punktwert, Farben und Einstellungen ab 0.11.0, Teams und Bot-Farbe ab 0.12.0,
// Englisch ab 0.13.0: alle Modi auf Englisch ohne deutsche Wörter, Sprachwechsel, Tic-Tac-Toe-Felder und Follow mit kleinem Single ab 0.14.0,
// English Cricket, Football und Teams in allen Modi ab 0.15.0, Spanisch, Castle, Tennis und 180 Around the Clock ab 0.16.0,
// Turnier und Direktvergleich ab 0.17.0, Handicap, Rekorde und Erfolge ab 0.18.0, Checkout-Trainer und Training ab 0.19.0): Fußzeile, Statistik je Leg und je Startwert, Zurück-Geste, D/T-Vorwahl,
// Gallery mit eigenen Zielen, Regression aller Modi (Start, Dart, Undo, Zurück), Konsolenfehler. Quer und hoch.
const { chromium } = require('playwright');
// Aufruf: _site mit python3 -m http.server 8765 ausliefern, dann node tools/check-browser.cjs [URL] [Teil]
// Teil: quer, hoch, EN, ES (alles bis 0.17.0), neu-quer, neu-hoch, neu-EN, neu-ES (0.18.0), tr-quer, tr-hoch, tr-EN, tr-ES (0.19.0),
// fx-quer, fx-hoch, fx-EN, fx-ES (0.19.4). Die Teile sind unabhängig
// und dürfen gleichzeitig laufen (vier auf einmal bei vier Kernen), ohne Teil laufen alle.
// Braucht Playwright mit Chromium (in der Sitzungsumgebung vorinstalliert). Läuft nicht im GitHub-Workflow.
const URL = process.argv[2] || "http://127.0.0.1:8765/";
const PART = process.argv[3];
// Die Version steht nur in js/app.js
const VERSION = require('fs').readFileSync(require('path').join(__dirname, '../js/app.js'), 'utf8').match(/APP_VERSION = '([^']+)'/)[1];
const results = [];
const ok = (name, cond, extra = '') => { const r = [cond ? 'OK ' : 'FAIL', name, extra]; results.push(r); console.log(r.join('  ')); };
// Deutsche Reste in der englischen und spanischen Oberfläche
const GERMAN = /[äöüÄÖÜß„]|\b(und|mit|ohne|nicht|Runde|Runden|Leben|Ziel|Treffer|Zahl|Spieler|Spiel|Spiele|zurück|Punkte|Stechen|Quote|Geschafft|Daneben|Fertig|Noch|von|bis|je|gewonnen|verloren|Schnitt|Sieg|Niederlage|Sichern|Daten|Einstellungen|Regeln)\b/;
const germanIn = (t) => { const m = t.match(GERMAN); return m ? `…${t.slice(Math.max(0, m.index - 30), m.index + 30)}…` : ''; };
// ---------- 0.19.3: Unterstützen, Impressum, Datenschutz ----------
async function supportCheck(page, tag, pages) {
  await page.goto(URL); await page.waitForSelector('.foot');
  const links = () => page.$$eval('.legal a', (l) => l.map((a) => a.href + a.target).join());
  const want = pages.map((p) => `https://darthur.org${p}_blank`).join();
  ok(`${tag} Startseite: Links zu Impressum und Datenschutz`, (await links()) === want, await links());
  await page.click('[data-a="nav"][data-v="data"]'); await page.waitForSelector('.support');
  await page.waitForFunction(() => document.querySelector('.support img').complete);
  ok(`${tag} Daten: QR-Code geladen, PayPal-Link stimmt, Links in der Fußzeile`, await page.$eval('.support img', (i) => i.naturalWidth > 0)
    && (await page.$eval('.support a', (a) => a.href)) === 'https://paypal.me/CLLudwig' && (await links()) === want);
  ok(`${tag} Daten: nichts ragt seitlich heraus`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('.support').screenshot({ path: `/tmp/oche-support-${tag}.png` });
}
// ---------- 0.17.0: Turnier und Direktvergleich ----------
// Eigener Kontext je Teil. Beginnt mit einer Datenbank im Stand von 0.16.0 (Version 1, ohne tours), prüft also den Umbau mit.
// german: Suche nach deutschen Resten (EN, ES), sonst null.
async function tourCheck(browser, { w, h, locale, tag, german }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const de = !german;
  const clean = async (name) => { if (!german) return; const g = german(await page.textContent('body')); ok(`${tag} ${name} übersetzt`, !g, g); };
  const fits = async (name) => ok(`${tag} ${name}: nichts ragt seitlich heraus`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const shot = (name) => page.screenshot({ path: `/tmp/oche-t-${name}-${tag}.png`, fullPage: true });
  const wait = (ms = 120) => page.waitForTimeout(ms);
  const click = async (sel) => { await page.click(sel); await wait(); };
  await page.goto(URL + 'manifest.webmanifest'); // gleiche Herkunft, App läuft noch nicht
  await page.evaluate(async () => {
    const db = await new Promise((r, j) => {
      const q = indexedDB.open('oche', 1);
      q.onupgradeneeded = () => { for (const s of ['players', 'games']) q.result.createObjectStore(s, { keyPath: 'id' }); q.result.createObjectStore('meta', { keyPath: 'key' }); };
      q.onsuccess = () => r(q.result); q.onerror = j;
    });
    const put = (s, o) => new Promise((r, j) => { const t = db.transaction(s, 'readwrite'); t.objectStore(s).put(o); t.oncomplete = r; t.onerror = j; });
    const now = Date.now(), P = (id, name, color, bot) => put('players', { id, name, color, archived: false, createdAt: now, updatedAt: now, ...(bot ? { bot } : {}) });
    await P('pa', 'Anna', '#e5484d'); await P('pb', 'Ben', '#30a46c'); await P('pc', 'Maximilian-Alexander', '#3e9bff');
    await P('b1', 'Robo Eins', '#f5b83d', { level: 60, adapt: false }); await P('b2', 'Robo Zwei', '#b07cf5', { level: 80, adapt: false });
    const T = { s: 20, m: 3 }, S = { s: 20, m: 1 }, O = { s: 0, m: 1 }, F = { s: 20, m: 2 };
    for (let i = 0; i < 9; i++) {
      const at = now - (10 - i) * 864e5, win = i % 3 !== 1;
      const a = [i % 2 ? T : S, S, S], b = [S, i % 2 ? O : T, S];
      const darts = win ? [...a, ...b, ...[0, 1, 2].flatMap(() => [...a, ...b]).slice(0, 0), T, T, F] : [...a, ...b, S, S, O, T, T, F];
      await put('games', { id: 'g' + i, mode: 'x01', config: { start: win ? 160 + (i % 2 ? 100 : 60) : 160 + (i % 2 ? 40 : 100), in: 'single', out: 'double', legs: 1, sets: 1, rv: 2 }, playerIds: ['pa', 'pb'], darts, status: 'finished', winnerId: win ? 'pa' : 'pb', createdAt: at, updatedAt: at, finishedAt: at });
    }
    db.close();
  });
  await page.goto(URL); await page.waitForSelector('.foot');
  ok(`${tag} Datenbank aus 0.16.0 übernommen`, (await page.textContent('.tiles')).includes('5') && await page.evaluate(async () => (await indexedDB.databases()).find((d) => d.name === 'oche').version) === 2);
  await shot('home');
  // Direktvergleich
  await click('[data-a="nav"][data-v="stats"]'); await click('[data-a="statsTab"][data-v="duel"]');
  const score = (await page.textContent('.d-score b')).trim();
  ok(`${tag} Direktvergleich: 6 : 3 aus alten Spielen`, score === '6 : 3', score);
  ok(`${tag} Direktvergleich: Verlauf mit zwei Linien, X01-Tabelle`, (await page.$$('.dchart .ser polyline')).length === 2 && (await page.$$('.table-card')).length === 2);
  await page.click('.dchart .hit', { position: { x: 60, y: 60 } }); await wait();
  ok(`${tag} Direktvergleich: Ablesen im Verlauf`, /\d/.test(await page.textContent('.dchart [data-k="a"]')));
  await fits('Direktvergleich'); await clean('Direktvergleich'); await shot('duel');
  await click('[data-a="duelPick"][data-v="b1"]');
  ok(`${tag} Direktvergleich: Paar ohne Spiele meldet das`, (await page.$('.d-score')) === null);
  await clean('Direktvergleich leer');
  await click('[data-a="statsTab"][data-v="player"]'); await click('[data-a="nav"][data-v="home"]');
  // Setup: jeder gegen jeden mit drei Menschen und zwei Bots
  await click('[data-a="nav"][data-v="tours"]'); await clean('Turnierliste leer');
  await click('[data-a="nav"][data-v="tourSetup"]');
  ok(`${tag} Turnier: Start ohne Spieler gesperrt, keine Teams`, await page.$eval('[data-a="startTour"]', (b) => b.disabled) && await page.$('[data-k="teams"]') === null);
  await page.fill('[data-input="tourName"]', 'Cup <b>1</b>');
  await click('[data-a="setup"][data-k="start"][data-v="301"]');
  for (const id of ['pa', 'pb', 'pc', 'b1', 'b2']) await click(`[data-a="togglePlayer"][data-v="${id}"]`);
  ok(`${tag} Turnier: Name bleibt beim Zeichnen stehen, 10 Spiele angekündigt`, await page.inputValue('[data-input="tourName"]') === 'Cup <b>1</b>' && (await page.textContent('.tour-opts')).includes('10'));
  await fits('Turnier-Setup'); await clean('Turnier-Setup'); await shot('setup');
  await click('[data-a="startTour"]');
  ok(`${tag} Turnier: Tabelle mit 5 Zeilen, 10 Begegnungen, Name maskiert`, (await page.$$('.tour-table td:first-child')).length === 5 && (await page.$$('.mcard')).length === 10 && (await page.textContent('.topbar h2')).includes('Cup <b>1</b>'));
  await fits('Turnier'); await clean('Turnier'); await shot('rr');
  const inDb = (store) => page.evaluate(async (s) => {
    const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
    const all = await new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
    db.close(); return all;
  }, store);
  // Paare der Begegnungen aus der Anzeige: zwei Bots sofort ausspielen, ein Spiel von Hand, der Rest ohne Spiel
  const cards = () => page.$$eval('.mcard', (l) => l.map((c) => ({ key: c.dataset.v, cls: c.className, t: [...c.querySelectorAll('.mc-p i')].map((x) => x.textContent) })));
  const bots = (await cards()).find((c) => c.t.every((x) => x.startsWith('Robo')));
  await click(`.t-rounds [data-v="${bots.key}"]`); await clean('Dialog zwei Bots'); await click('dialog [value="sim"]'); await wait(300);
  let games = (await inDb('games')).filter((g) => g.tour);
  ok(`${tag} Turnier: zwei Bots sofort ausgespielt und gespeichert`, games.length === 1 && games[0].status === 'finished' && games[0].tmatch === bots.key && games[0].darts.length > 10, `${games[0]?.darts.length} Darts`);
  const human = (await cards()).find((c) => c.cls.includes('open') && c.t.every((x) => ['Anna', 'Ben'].includes(x)));
  await click(`.t-rounds [data-v="${human.key}"]`); await clean('Dialog Anwurf'); await shot('dialog');
  await click('dialog [value="b"]');
  games = (await inDb('games')).filter((g) => g.tour && g.status === 'active');
  ok(`${tag} Turnier: gewählter Anwurf gilt`, { pa: 'Anna', pb: 'Ben' }[games[0].playerIds[0]] === human.t[1]);
  await click('[data-a="dart"][data-v="20"]');
  await click('[data-a="gameMenu"]'); await click('dialog [value="home"]');
  ok(`${tag} Turnier: Pause führt zum Turnier, Begegnung läuft`, (await page.$('.mcard.running')) !== null && (await page.$('.tour-next')) !== null);
  await click('.tour-next [data-a="tourMatch"]');
  // 301: Rest 281 nach S20. T20 T20 (161) – T20 T20 1 (40) – D20
  const d = async (m, v) => { if (m > 1) await page.click(`[data-a="mult"][data-v="${m}"]`); await page.click(`[data-a="dart"][data-v="${v}"]`); await wait(60); };
  const miss = async () => { for (let i = 0; i < 3; i++) await d(1, 0); };
  await d(3, 20); await d(3, 20); await miss(); await d(3, 20); await d(3, 20); await d(1, 1); await miss(); await d(2, 20); await wait(200);
  ok(`${tag} Turnier: Sieg-Tafel führt zum Turnier statt zur Revanche`, (await page.$('.overlay [data-a="openTour"]')) !== null && (await page.$('.overlay [data-a="rematch"]')) === null);
  await clean('Sieg-Tafel'); await shot('overlay');
  await click('.overlay [data-a="undo"]');
  await d(2, 20); await wait(200);
  await click('.overlay [data-a="openTour"]');
  const row = await page.$$eval('.tour-table tr', (l, n) => l.map((r) => [...r.children].map((c) => c.textContent.trim())).find((r) => r[1] === n), human.t[1]);
  ok(`${tag} Turnier: Sieg steht in der Tabelle`, row[2] === '1' && row[3] === '1' && row[4] === '1:0', JSON.stringify(row));
  // Neu laden: Turnier läuft weiter
  await page.reload(); await page.waitForSelector('.foot');
  ok(`${tag} Turnier: nach Neuladen auf der Startseite`, (await page.textContent('.tour-row')).includes('Cup'));
  await fits('Startseite mit Turnier'); await clean('Startseite mit Turnier'); await shot('home2');
  await click('.tour-row');
  // Rest ohne Spiel werten, Anna gewinnt immer, sonst der erste Name. Bei Gleichstand läuft das Stechen mit.
  for (let i = 0; i < 40 && await page.$('.tour-next [data-a="tourMatch"]'); i++) {
    await click('.tour-next [data-a="tourMatch"]'); await click('dialog [value="wo"]');
    await click(await page.$eval('dialog', (x) => x.querySelector('[value="b"]').textContent === 'Anna') ? 'dialog [value="b"]' : 'dialog [value="a"]');
  }
  ok(`${tag} Turnier: beendet mit Sieger`, (await page.$('.tour-win h2')) !== null && (await page.$('.tour-next')) === null);
  await clean('Turnier beendet'); await fits('Turnier beendet'); await shot('rr-done');
  // Umbenennen, dann K.-o. mit fünf Spielern in Setzliste: drei Freilose, Spiel um Platz 3
  await click('[data-a="renameTour"]'); await page.fill('dialog input[name="v"]', 'Winter Cup'); await click('dialog .btn.primary');
  ok(`${tag} Turnier: umbenannt`, (await page.textContent('.topbar h2')) === 'Winter Cup');
  await click('.topbar [data-a="nav"]'); await click('[data-a="nav"][data-v="tourSetup"]');
  await click('[data-k="tFormat"][data-v="ko"]'); await click('[data-k="tDraw"][data-v="order"]'); await click('[data-k="tThird"][data-v="1"]');
  await clean('Turnier-Setup K.-o.');
  await click('[data-a="startTour"]');
  ok(`${tag} K.-o.: drei Runden, drei Freilose, Spiel um Platz 3`, (await page.$$('.b-col')).length === 3 && (await page.$$('.mcard.bye')).length === 3 && (await page.$$('.mcard')).length === 8);
  await fits('K.-o.'); await clean('K.-o.'); await shot('ko');
  // Halbfinale 1 ohne Spiel, zurücknehmen, wieder werten
  await click('.tour-next [data-a="tourMatch"]'); await click('dialog [value="wo"]'); await click('dialog [value="a"]');
  ok(`${tag} K.-o.: Wertung ohne Spiel sichtbar`, (await page.$('.mcard.done')) !== null);
  await click('.mcard.done'); await clean('Dialog Wertung'); await click('dialog [value="ok"]');
  ok(`${tag} K.-o.: Wertung zurückgenommen`, (await page.$('.mcard.done')) === null);
  for (let i = 0; i < 10 && await page.$('.tour-next [data-a="tourMatch"]'); i++) { await click('.tour-next [data-a="tourMatch"]'); await click('dialog [value="wo"]'); await click('dialog [value="a"]'); }
  ok(`${tag} K.-o.: Sieger und Plätze 2 und 3`, /2.*3/s.test(await page.textContent('.tour-win')));
  await clean('K.-o. beendet'); await shot('ko-done');
  // Sicherung enthält die Turniere, Löschen hinterlässt einen Vermerk, die Spiele bleiben
  await click('.topbar [data-a="nav"]');
  ok(`${tag} Turnierliste: zwei beendete`, (await page.$$('.tour-row')).length === 2); await clean('Turnierliste'); await shot('list');
  await page.click('.tour-row:has-text("Winter Cup")'); await wait();
  const before = (await inDb('games')).length;
  await click('[data-a="deleteTour"]'); await clean('Dialog Löschen'); await click('dialog [value="ok"]');
  const tours = await inDb('tours');
  ok(`${tag} Turnier gelöscht, Spiele bleiben`, tours.length === 2 && tours.filter((x) => x.deleted).length === 1 && (await inDb('games')).length === before && (await page.$$('.tour-row')).length === 1);
  await click('[data-a="nav"][data-v="home"]'); await click('[data-a="nav"][data-v="data"]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="exportFile"]')]);
  const file = `/tmp/oche-backup-${tag}.json`; await dl.saveAs(file);
  const backup = JSON.parse(require('fs').readFileSync(file, 'utf8'));
  ok(`${tag} Sicherung mit Turnieren`, backup.schema === 19 && backup.tours.length === 2);
  // Neues Tablet: leere App, Sicherung einlesen
  const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, locale }), p2 = await ctx2.newPage();
  await p2.goto(URL); await p2.waitForSelector('.foot');
  await p2.click('[data-a="nav"][data-v="data"]'); await p2.setInputFiles('[data-change="import"]', file); await p2.waitForSelector('dialog');
  const msg = await p2.textContent('dialog p');
  ok(`${tag} Import nennt das Turnier`, /1 (Turnier|tournament|torneo)/.test(msg), msg);
  await p2.click('dialog .btn.primary'); await p2.click('.topbar [data-a="nav"]'); await p2.click('[data-a="nav"][data-v="tours"]');
  ok(`${tag} Turnier auf dem neuen Tablet`, (await p2.$$('.tour-row')).length === 1);
  await ctx2.close();
  ok(`${tag} Turnier: keine Konsolenfehler`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- 0.18.0: Handicap, Rekorde, Erfolge ----------
async function awardCheck(browser, { w, h, locale, tag, german }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const wait = (ms = 100) => page.waitForTimeout(ms);
  const click = async (sel) => { await page.click(sel); await wait(); };
  const clean = async (name) => { if (!german) return; const g = german(await page.textContent('body')); ok(`${tag} ${name} übersetzt`, !g, g); };
  const fits = async (name) => ok(`${tag} ${name}: nichts ragt seitlich heraus`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const shot = (name, fullPage = true) => page.screenshot({ path: `/tmp/oche-a-${name}-${tag}.png`, fullPage });
  const d = async (m, v) => { if (m > 1) await page.click(`[data-a="mult"][data-v="${m}"]`); await page.click(`[data-a="dart"][data-v="${v}"]`); await wait(50); };
  const throwAll = async (l) => { for (const [m, v] of l) await d(m, v); };
  const O = [1, 0], T = [3, 20];
  const inDb = (store) => page.evaluate(async (s) => {
    const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
    const all = await new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
    db.close(); return all;
  }, store);
  await page.goto(URL); await page.waitForSelector('.foot');
  await click('[data-a="nav"][data-v="players"]');
  for (const n of ['Anna', 'Maximilian-Alexander', 'Cleo', 'Dora']) { await page.fill('.add-player input', n); await click('.add-player .btn'); }
  await page.fill('.add-bot input[name="name"]', 'Robo'); await click('.add-bot .btn.primary');
  const id = Object.fromEntries((await inDb('players')).map((p) => [p.name, p.id]));
  const A = id.Anna, M = id['Maximilian-Alexander'];
  await click('[data-a="nav"][data-v="home"]');
  // Rekorde ohne Spiele
  await click('[data-a="nav"][data-v="stats"]'); await click('[data-a="statsTab"][data-v="awards"]');
  ok(`${tag} Rekorde: leer, 29 Erfolge offen, kein Bot in der Auswahl`, await page.$('.rec-table') === null && (await page.$$('.badge-card')).length === 29 && await page.$('.badge-card.got') === null && !(await page.textContent('.awards .chips')).includes('Robo'));
  await clean('Rekorde leer');
  await click('[data-a="nav"][data-v="home"]'); await click('[data-a="nav"][data-v="setup"]');
  // Handicap: erst ohne Spieler, dann je Spieler
  const val = (k) => page.$eval(`[data-a="hcStep"][data-k="${k}"]`, (b) => b.parentElement.querySelector('b').textContent);
  const set = async (k, v, n) => { for (let i = 0; i < n; i++) { await page.click(`[data-a="hcStep"][data-k="${k}"][data-v="${v}"]`); await wait(30); } };
  await click('[data-k="hc"][data-v="1"]');
  ok(`${tag} Handicap: verlangt erst Spieler`, await page.$('.hc-row') === null);
  await click(`[data-a="togglePlayer"][data-v="${A}"]`); await click(`[data-a="togglePlayer"][data-v="${M}"]`);
  await set(A, -1, 8);
  ok(`${tag} Handicap X01: 501 auf 101, untere Grenze gesperrt`, /^101 /.test(await val(A)) && /^501 /.test(await val(M)) && await page.$eval(`[data-a="hcStep"][data-k="${A}"][data-v="-1"]`, (b) => b.disabled));
  await fits('Handicap im Setup'); await clean('Handicap im Setup'); await shot('setup');
  await click('[data-a="help"]'); ok(`${tag} Handicap steht in den Regeln`, /H[aá]ndicap/.test(await page.textContent('dialog'))); await clean('Regeln mit Handicap'); await click('dialog .btn.primary');
  await click('[data-k="start"][data-v="301"]');
  ok(`${tag} Handicap: anderer Startwert hat eigene Werte`, /^301 /.test(await val(A)));
  await click('[data-k="start"][data-v="501"]'); await page.reload(); await page.waitForSelector('.foot'); await click('[data-a="nav"][data-v="setup"]');
  ok(`${tag} Handicap: Werte bleiben gemerkt`, /^101 /.test(await val(A)));
  await click('[data-a="start"]');
  const rems = () => page.$$eval('.p-rem', (l) => l.map((x) => x.textContent.trim()));
  ok(`${tag} Handicap: Brett startet mit 101 und 501`, (await rems()).join() === '101,501' && /H[aá]ndicap/.test(await page.textContent('.g-title')));
  await clean('Brett mit Handicap'); await shot('board', false);
  await click('[data-a="gameMenu"]'); await click('dialog [value="help"]');
  ok(`${tag} Handicap: Spielregeln nennen die Werte`, /101.*501/.test(await page.textContent('.help')) && (await page.textContent('.help')).includes('Maximilian')); await click('dialog .btn.primary');
  await throwAll([[3, 17]]); await page.click('[data-a="bull"]'); await wait(200);
  // 101 aus: Checkout ab 100, Bull-Finish, Erste 100, Erster Sieg
  ok(`${tag} Sieg-Tafel: Erfolge, keine Bestleistung im ersten Spiel`, (await page.$$('.news .aw')).length >= 3 && await page.$('.news .up') === null);
  await fits('Sieg-Tafel mit Erfolgen'); await clean('Sieg-Tafel mit Erfolgen'); await shot('overlay1', false);
  await click('.overlay [data-a="undo"]'); await page.click('[data-a="bull"]'); await wait(200);
  await click('.overlay [data-a="rematch"]');
  ok(`${tag} Revanche: Handicap wandert mit dem Spieler`, (await rems()).join() === '501,101');
  // Maximilian daneben, Anna 57 weg, dann 44 aus: kein Rekord, Maximilian wirft 180
  await throwAll([T, T, T, [3, 19], O, O, T, T, T]);
  await throwAll([[1, 4], [2, 20]]); await wait(200);
  ok(`${tag} Sieg-Tafel: keine Bestleistung ohne Verbesserung, 180 des Verlierers zählt`, await page.$('.news .up') === null && (await page.$$('.news')).length === 1 && (await page.textContent('.news h4')).includes('Maximilian'));
  await shot('overlay2', false);
  await click('.overlay [data-a="nav"]');
  // Ohne Handicap: Anna verbessert höchste Runde und Finish
  await click('[data-a="nav"][data-v="setup"]'); await click('[data-k="hc"][data-v="0"]'); await click('[data-k="start"][data-v="301"]'); await click('[data-a="start"]');
  ok(`${tag} Handicap aus: beide starten gleich`, (await rems()).join() === '301,301');
  await throwAll([T, T, T, O, O, O, T, [1, 11], O]); await throwAll([O, O, O, O, O, O, O, O, O, [1, 10], [2, 20]]); await wait(200);
  const up = await page.$$eval('.news li', (l) => l.map((x) => x.textContent));
  ok(`${tag} Sieg-Tafel: neue Bestleistung mit altem Wert`, up.some((x) => x.includes('180') && x.includes('101')), up.join(' | '));
  await clean('Sieg-Tafel mit Bestleistung'); await fits('Sieg-Tafel mit Bestleistung'); await shot('overlay3', false);
  await click('.overlay [data-a="nav"]');
  await click('[data-a="nav"][data-v="stats"]');
  if (await page.$(`[data-a="statsFor"][data-v="${A}"]`)) await click(`[data-a="statsFor"][data-v="${A}"]`);
  const opts = await page.$$eval('[data-change="statsMode"] option', (l) => l.map((o) => o.value));
  ok(`${tag} Statistik: Anna hat 101 und 301 als Startwert, nicht 501`, opts.includes('101') && opts.includes('301') && !opts.includes('501'), opts.join());
  await click('[data-a="statsTab"][data-v="awards"]');
  const rows = await page.$$eval('.rec-table tr', (l) => l.map((r) => r.textContent));
  ok(`${tag} Rekorde: höchste Runde, Finish, zwei Startwerte`, rows.some((r) => r.includes('180')) && rows.some((r) => /101 .*2 /.test(r)) && rows.some((r) => r.startsWith('301')), rows.join(' | '));
  await fits('Rekorde'); await clean('Rekorde'); await shot('records');
  await click('[data-a="nav"][data-v="home"]'); await click('[data-a="nav"][data-v="results"]');
  ok(`${tag} Ergebnisse markieren Handicap`, (await page.$$('.games-list .t-tag')).length === 2); await shot('results');
  await click('[data-a="nav"][data-v="home"]'); await click('[data-a="nav"][data-v="setup"]');
  // Jeder Modus mit Handicap: Setup, Brett, Dart, Undo
  await click('[data-k="hc"][data-v="1"]');
  const bad = [], done = [];
  for (const m of await page.$$eval('.mtile', (l) => l.map((b) => b.dataset.v))) {
    await click(`.mtile[data-v="${m}"]`);
    if (!await page.$('[data-k="hc"]')) continue;
    done.push(m);
    try {
      const vv = Number((await val(A)).match(/\d+/)[0]);
      await page.click(`[data-a="hcStep"][data-k="${A}"][data-v="1"]`); await wait(40);
      if (Number((await val(A)).match(/\d+/)[0]) <= vv) bad.push(m + ' Schritt');
      if (german) { const g = german(await page.textContent('body')); if (g) bad.push(`${m} Setup ${g}`); }
      await click('[data-a="start"]');
      const g0 = await page.$eval('.board', (b) => b.innerHTML);
      const key = await page.$('.nums .key'); await key.click(); await wait(50); await click('[data-a="undo"]');
      if (await page.$eval('.board', (b) => b.innerHTML) !== g0) bad.push(m + ' Undo');
      if (german) { const g = german(await page.textContent('body')); if (g) bad.push(`${m} Brett ${g}`); }
      if (!/H[aá]ndicap/.test(await page.textContent('.g-title'))) bad.push(m + ' Kennzeichen');
      if (['cricket', 'killer', 'football', 'castle'].includes(m)) await shot('board-' + m, false);
      const games = (await inDb('games')).filter((g) => !g.deleted), last = games.sort((a, b) => b.createdAt - a.createdAt)[0];
      if (last.mode !== m || !Array.isArray(last.config.handicap)) bad.push(m + ' gespeichert');
      await click('[data-a="gameMenu"]'); await click('dialog [value="del"]'); await click('dialog [value="ok"]');
      await click('[data-a="nav"][data-v="setup"]');
    } catch (e) { bad.push(`${m}: ${e.message.split('\n')[0]}`); await page.goto(URL); await page.waitForSelector('.foot'); await click('[data-a="nav"][data-v="setup"]'); }
  }
  ok(`${tag} Handicap in ${done.length} Spielen`, bad.length === 0 && done.length === 14, bad.join(' | ') + ' ' + done.join());
  // Team: ein Wert je Team
  await click('.mtile[data-v="x01"]'); await click(`[data-a="togglePlayer"][data-v="${id.Cleo}"]`); await click(`[data-a="togglePlayer"][data-v="${id.Dora}"]`); await click('[data-k="teams"][data-v="1"]');
  ok(`${tag} Handicap im Team: zwei Zeilen`, (await page.$$('.hc-row')).length === 2);
  await set([A, id.Cleo].join('+'), 1, 1); await fits('Handicap im Team'); await shot('team');
  await click('[data-a="start"]'); ok(`${tag} Handicap im Team: Brett`, (await rems()).join() === '351,301', (await rems()).join());
  await click('[data-a="gameMenu"]'); await click('dialog [value="home"]');
  // Turnier: Handicap je Spieler, Anna 151 gegen die anderen 301
  await click('[data-a="nav"][data-v="tours"]'); await click('[data-a="nav"][data-v="tourSetup"]');
  await click('[data-k="start"][data-v="301"]');
  for (const p of [A, M, id.Cleo]) await click(`[data-a="togglePlayer"][data-v="${p}"]`);
  await click('[data-k="hc"][data-v="1"]');
  if (Number((await val(A)).match(/\d+/)[0]) === 301) await set(A, -1, 3); else ok(`${tag} Turnier-Setup: Handicap startet beim Grundwert`, false, await val(A));
  await clean('Turnier-Setup mit Handicap'); await click('[data-a="startTour"]');
  ok(`${tag} Turnier: Handicap in der Übersicht`, /H[aá]ndicap.*151/.test(await page.textContent('.tour-info'))); await fits('Turnier mit Handicap'); await clean('Turnier mit Handicap'); await shot('tour');
  await click('.mcard:has-text("Anna")'); await click('dialog [value="b"]');
  const tg = (await inDb('games')).find((g) => g.tour && !g.deleted);
  ok(`${tag} Turnier: Handicap folgt dem Spieler`, tg.config.handicap[tg.playerIds.indexOf(A)] === 151 && tg.config.handicap[1 - tg.playerIds.indexOf(A)] === 301, JSON.stringify(tg.config.handicap));
  await click('[data-a="gameMenu"]'); await click('dialog [value="del"]'); await click('dialog [value="ok"]');
  let toast = '';
  for (let i = 0; i < 6 && await page.$('.tour-next [data-a="tourMatch"]'); i++) {
    await click('.tour-next [data-a="tourMatch"]'); await click('dialog [value="wo"]');
    await click(await page.$eval('dialog', (x) => x.querySelector('[value="b"]').textContent === 'Anna') ? 'dialog [value="b"]' : 'dialog [value="a"]');
    toast = await page.$eval('.toasts', (x) => x.textContent).catch(() => '');
  }
  ok(`${tag} Turniersieg ohne eigenes Spiel: Erfolg als Meldung`, toast.includes('Anna') && toast.includes('·'), toast);
  ok(`${tag} Handicap und Rekorde: keine Konsolenfehler`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- 0.19.1: Bricht der Browser beim Start eine Programmdatei ab, lädt die Seite selbst neu ----------
async function startCheck(browser, w, h) {
  for (const [fails, started] of [[2, true], [99, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', serviceWorkers: 'block' }), page = await ctx.newPage();
    let n = 0;
    await page.route('**/js/lang/en.js', (r) => (n++ < fails ? r.abort('aborted') : r.continue()));
    await page.goto(URL); await page.waitForSelector(started ? '.foot' : '#app button', { timeout: 5000 }).catch(() => {});
    ok(`${w}x${h} Start mit ${fails} abgebrochenen Ladeversuchen`, started ? Boolean(await page.$('.foot')) : n === 3 && (await page.textContent('#app')).includes('Neu laden'), String(n));
    await ctx.close();
  }
}

// ---------- 0.19.0: Checkout-Trainer und Training ----------
async function trainCheck(browser, { w, h, locale, tag, german }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const wait = (ms = 100) => page.waitForTimeout(ms);
  const click = async (sel) => { await page.click(sel); await wait(); };
  const clean = async (name) => { if (!german) return; const g = german(await page.textContent('body')); ok(`${tag} ${name} übersetzt`, !g, g); };
  const fits = async (name) => ok(`${tag} ${name}: nichts ragt seitlich heraus`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const shot = (name, fullPage = true) => page.screenshot({ path: `/tmp/oche-tr-${name}-${tag}.png`, fullPage });
  const text = (sel) => page.textContent(sel);
  const miss3 = async () => { for (let i = 0; i < 3; i++) { await page.click('[data-a="dart"][data-v="0"]'); await wait(30); } };
  const last = () => page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
    const all = await new Promise((r) => { const q = db.transaction('games').objectStore('games').getAll(); q.onsuccess = () => r(q.result); });
    db.close(); return all.filter((g) => !g.deleted).sort((a, b) => b.createdAt - a.createdAt)[0];
  });
  // Weg aus der Anzeige werfen
  const route = async () => {
    const l = await page.$$eval('.checkout span', (x) => x.map((y) => y.textContent));
    for (const t of l) {
      if (t === 'BULL') await page.click('[data-a="bull"]');
      else {
        const m = t[0] === 'T' ? 3 : t[0] === 'D' ? 2 : 1;
        if (m > 1) await page.click(`[data-a="mult"][data-v="${m}"]`);
        await page.click(`[data-a="dart"][data-v="${m > 1 ? t.slice(1) : t}"]`);
      }
      await wait(40);
    }
  };
  await page.goto(URL); await page.waitForSelector('.foot');
  await shot('home', false); await fits('Startseite');
  await click('[data-a="nav"][data-v="training"]');
  ok(`${tag} Training ohne Spieler`, await page.$('.drill') === null); await clean('Training ohne Spieler');
  // Anna: X01 vor vier Wochen bis vor acht Tagen, Rest 40 meist verfehlt, Rest 68 nie geschafft. Cleo hat nichts gespielt.
  await page.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
    const put = (s, o) => new Promise((r, j) => { const t = db.transaction(s, 'readwrite'); t.objectStore(s).put(o); t.oncomplete = r; t.onerror = j; });
    const now = Date.now(), D = (s, m = 1) => ({ s, m }), O = D(0);
    await put('players', { id: 'pa', name: 'Anna', color: '#e5484d', archived: false, createdAt: now, updatedAt: now });
    await put('players', { id: 'pc', name: 'Maximilian-Alexander', color: '#3e9bff', archived: false, createdAt: now, updatedAt: now });
    await put('players', { id: 'b1', name: 'Robo', color: '#f5b83d', bot: { level: 60, adapt: false }, archived: false, createdAt: now, updatedAt: now });
    for (let i = 0; i < 24; i++) {
      const at = now - (32 - i) * 864e5, hi = i > 11;
      const scoring = hi ? [D(20, 3), D(20, 3), D(20), D(20, 3), D(20), D(20), D(20, 3), D(20), D(1)] : [D(20), D(20), D(20), D(20), D(1), D(5), D(20), D(20), D(20)];
      const left = 501 - scoring.reduce((a, d) => a + d.s * d.m, 0), rest = i % 2 ? 68 : i % 4 ? 32 : 40;
      const fill = []; let r = left - rest;
      while (r > 0) { const v = r >= 60 ? D(20, 3) : r > 20 ? D(20) : D(r); fill.push(v); r -= v.s * v.m; }
      while (fill.length % 3) fill.push(O);
      const end = rest === 32 ? [D(16, 2)] : rest === 68 ? [O, O, O, O, O, O, D(20, 3), D(4, 2)] : [O, O, O, D(20, 2)];
      await put('games', { id: 'g' + i, mode: 'x01', config: { start: 501, in: 'single', out: 'double', legs: 1, sets: 1, rv: 2 }, playerIds: ['pa'], darts: [...scoring, ...fill, ...end], status: 'finished', winnerId: 'pa', createdAt: at, updatedAt: at, finishedAt: at });
    }
    db.close();
  });
  await page.reload(); await page.waitForSelector('.foot');
  await click('[data-a="nav"][data-v="training"]');
  if (await page.$('[data-a="statsFor"][data-v="pa"]')) await click('[data-a="statsFor"][data-v="pa"]');
  ok(`${tag} Training: vier Übungen, schwächster Bereich zweimal, kein Bot`, (await page.$$('.drill')).length === 4 && (await page.$$eval('.dr-count', (l) => l.map((x) => x.textContent))).join() === '0/2,0/1,0/1,0/1' && !(await text('.training .chips')).includes('Robo'), (await page.$$eval('.dr-count', (l) => l.map((x) => x.textContent))).join());
  ok(`${tag} Training: Problemzahl mit Zählung`, (await page.$$('.weak-n')).length >= 1, await text('.weak').catch(() => ''));
  ok(`${tag} Training: Punkten klar besser`, await page.$('.area .up') !== null && (await page.$$('.area .lchart')).length >= 2);
  await page.click('.area .lchart .hit', { position: { x: 80, y: 60 } }); await wait();
  ok(`${tag} Training: Ablesen im Verlauf`, /\d/.test(await text('.area .readout')));
  await fits('Training'); await clean('Training'); await shot('training');
  await click('[data-a="statsFor"][data-v="pc"]');
  ok(`${tag} Training ohne Spiele: vier Übungen, keine Problemzahlen`, (await page.$$('.drill')).length === 4 && await page.$('.weak-n') === null);
  await clean('Training ohne Spiele'); await fits('Training ohne Spiele'); await shot('training-leer');
  await click('[data-a="statsFor"][data-v="pa"]');
  // Übung starten: Checkout-Trainer aus dem Plan
  await click('[data-a="startDrill"][data-v="checkout"]');
  let g = await last();
  ok(`${tag} Übung startet den Checkout-Trainer allein`, g.mode === 'cotrain' && g.playerIds.join() === 'pa' && g.config.count === 10 && Array.isArray(g.config.weak) && g.config.targets.length === 20, JSON.stringify(g.config));
  ok(`${tag} Trainer: Rest und Weg`, (await text('.p-rem')).includes(String(g.config.targets[0])) && (await page.$$('.checkout span')).length >= 1);
  await fits('Trainer'); await clean('Trainer'); await shot('board', false);
  await click('[data-a="coHint"]'); ok(`${tag} Trainer: Weg ausgeblendet`, await page.$('.checkout') === null);
  await click('[data-a="coHint"]'); ok(`${tag} Trainer: Weg wieder da`, await page.$('.checkout') !== null);
  await route(); ok(`${tag} Trainer: gecheckt, nächster Rest`, (await page.$$('.co-track .on')).length === 1 && (await text('.p-rem')).includes(String(g.config.targets[1])));
  await click('[data-a="undo"]'); ok(`${tag} Trainer: Zurück holt die Aufgabe wieder`, (await page.$$('.co-track .on')).length === 0);
  while ((await page.$$('.co-track .on')).length === 0) await route();
  for (let i = 0; i < 9; i++) await miss3();
  await wait(200);
  ok(`${tag} Trainer: Ende nach zehn Aufgaben`, /1 \D+ 10/.test(await text('.ov-sub')) && await page.$('.overlay [data-v="training"]') !== null, await text('.ov-sub'));
  await clean('Trainer Ende'); await fits('Trainer Ende'); await shot('overlay', false);
  await click('.overlay [data-v="training"]');
  ok(`${tag} Training: Übung zählt für die Woche`, (await page.$eval('[data-a="startDrill"][data-v="checkout"]', (b) => b.closest('.drill').querySelector('.dr-count').textContent)).includes('1/'));
  for (const a of ['scoring', 'doubles', 'aim']) {
    await click(`[data-a="startDrill"][data-v="${a}"]`); g = await last();
    ok(`${tag} Übung ${a} startet`, g.mode === { scoring: 'countup', doubles: 'bobs', aim: 'atc' }[a] && await page.$('.board') !== null);
    await click('[data-a="gameMenu"]'); await click('dialog [value="del"]'); await click('dialog [value="ok"]'); await click('[data-a="nav"][data-v="training"]');
  }
  // Setup, Statistik, zu zweit, Bot
  await click('[data-a="nav"][data-v="home"]'); await click('[data-a="nav"][data-v="setup"]'); await click('.mtile[data-v="cotrain"]');
  await click('[data-a="togglePlayer"][data-v="pa"]'); await click('[data-k="ctLevel"][data-v="easy"]');
  ok(`${tag} Setup nennt Problemzahlen`, /: \d/.test(await text('.setup-side .card .muted.small')), await text('.setup-side .card .muted.small'));
  await fits('Trainer-Setup'); await clean('Trainer-Setup'); await shot('setup');
  await click('[data-a="togglePlayer"][data-v="pc"]'); await click('[data-k="ctCount"][data-v="20"]'); await click('[data-k="ctHint"][data-v="0"]'); await click('[data-a="start"]');
  ok(`${tag} Trainer zu zweit: ohne Weg gestartet`, await page.$('.checkout') === null && (await page.$$('.pcard')).length === 2);
  await miss3(); await miss3(); await fits('Trainer zu zweit'); await shot('two', false);
  await click('[data-a="gameMenu"]'); await click('dialog [value="home"]');
  await click('[data-a="nav"][data-v="setup"]'); await click('[data-a="togglePlayer"][data-v="b1"]'); await click('[data-k="ctLevel"][data-v="mix"]'); await click('[data-a="start"]');
  await miss3(); await miss3(); await page.waitForTimeout(4200);
  g = await last(); ok(`${tag} Trainer mit Bot zu dritt`, g.darts.length > 6 && g.mode === 'cotrain', String(g.darts.length)); await fits('Trainer zu dritt'); await shot('three', false);
  await click('[data-a="gameMenu"]'); await click('dialog [value="home"]');
  await click('[data-a="nav"][data-v="stats"]'); await click('[data-a="statsFor"][data-v="pa"]'); await page.selectOption('[data-change="statsMode"]', 'cotrain'); await wait();
  ok(`${tag} Statistik: Quote je Rest`, (await page.$$('.mstats .dbl')).length >= 10); await fits('Trainer-Statistik'); await clean('Trainer-Statistik'); await shot('stats');
  ok(`${tag} Training: keine Konsolenfehler`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- 0.19.4: Funde der Prüfung vom 25.12.2026 ----------
// Korrektur des letzten Darts, Update-Hinweis, Ansagen bei Unentschieden und Teams, volle Bretter, Tasten am Handy quer, Import, lange Namen
async function fixCheck(browser, { w, h, locale, tag, german }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale, hasTouch: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const wait = (ms = 100) => page.waitForTimeout(ms);
  const click = async (sel) => { await page.click(sel); await wait(); };
  const clean = async (name, t) => { if (!german) return; const g = german(t ?? await page.textContent('body')); ok(`${tag} ${name} übersetzt`, !g, g); };
  const lang = locale.slice(0, 2), say = (de, en, es) => ({ de, en, es }[lang]);
  // Nachgebauter Service Worker, der eine neue Version bereithält, und eine Stimme, die nur mitschreibt
  await page.addInitScript(() => {
    window.sent = []; window.said = [];
    const reg = { waiting: { postMessage: (m) => window.sent.push(m) }, addEventListener() {} };
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: {}, register: async () => reg, addEventListener() {} } });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u) => window.said.push(u.text), cancel() {}, getVoices: () => [], addEventListener() {} } });
  });
  const D = (txt) => txt.split(/\s+/).filter(Boolean).map((t) => (t === '-' ? { s: 0, m: 1 } : t === 'BULL' ? { s: 25, m: 2 } : /^[DT]/.test(t) ? { s: Number(t.slice(1)), m: t[0] === 'D' ? 2 : 3 } : { s: Number(t), m: 1 }));
  const ids = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  const G = (id, mode, config, n, darts) => ({ id, mode, config: { legs: 1, sets: 1, rv: 3, ...config }, playerIds: ids.slice(0, n), darts: D(darts) });
  // Bretter mit den Vorgaben des Setups, die Einstellungen kommen aus dem Code der App
  const js = (f) => import(require('url').pathToFileURL(require('path').join(__dirname, '../js', f)).href);
  const { prepareConfig } = await js('engine.js'), { MODES, setupDefaults } = await js('modes.js');
  const board = (mode, n, darts) => {
    const c = { ...MODES[mode].config({ ...setupDefaults(), mode, players: ids.slice(0, n) }), legs: 3, sets: 1 };
    return G('b-' + mode, mode, prepareConfig(mode, MODES[mode].prepare ? MODES[mode].prepare(c, n) : c, n), n, darts);
  };
  const games = [
    G('fix', 'countup', {}, 2, '- '.repeat(42) + '20 20 20  20 20'),
    G('draw', 'ttt', { need: 1, cells: 'nums', full: 'draw', grid: [1, 2, 3, 4, 25, 5, 6, 7, 8] }, 2, '1 3 4  2 25 5  7 8 -'),
    G('team', 'x01', { start: 40, in: 'single', out: 'double', team: [0, 1, 0, 1] }, 4, ''),
    G('ga1', 'gallery', { over: 'under', out: 'single' }, 2, 'T20 1'), G('ga2', 'gallery', { over: 'exact', out: 'double' }, 2, 'T20'),
    G('tb', 'c121', { start: 121, turns: 1, attempts: 5, fail: 'down', lock: true }, 3, `T20 T15 D8  - - -  T20 T15 D8  ${'- - -  '.repeat(12)}`),
    board('x01', 8, 'T20 T20 T20  '.repeat(16) + 'T20 T20'), board('bermuda', 8, '12 12 12  '.repeat(8) + '13 13'), board('ninelives', 8, '1 2 3  '.repeat(8) + '4 5'),
    board('killer', 8, '- - -  '.repeat(8) + '- -'), board('steeples', 4, '1 2 3  '.repeat(4) + '4 5'), board('cricket', 4, 'T20 T19'),
  ];
  await page.goto(URL + 'manifest.webmanifest');
  await page.evaluate(async ({ games, ids }) => {
    const db = await new Promise((r) => { const q = indexedDB.open('oche', 2); q.onupgradeneeded = () => { for (const s of ['players', 'games', 'tours']) q.result.createObjectStore(s, { keyPath: 'id' }); q.result.createObjectStore('meta', { keyPath: 'key' }); }; q.onsuccess = () => r(q.result); });
    const t = db.transaction(['players', 'games'], 'readwrite'), now = Date.now(), col = ['#e5484d', '#30a46c', '#f5b83d', '#3e9bff', '#b07cf5', '#ff8a3d', '#2ec5b6', '#e86fb0'];
    ['Anna', 'Ben', 'W'.repeat(24), 'Maximilian-Alexander', 'Eva', 'Tom', 'Kim', 'Jo'].forEach((name, i) => t.objectStore('players').put({ id: ids[i], name, color: col[i], archived: false, createdAt: now, updatedAt: now }));
    games.forEach((g, i) => t.objectStore('games').put({ ...g, darts: g.darts.map((d, k) => ({ ...d, t: now - 1e6 + k })), status: 'active', winnerId: null, finishedAt: null, createdAt: now - 1e6 + i, updatedAt: now - i }));
    await new Promise((r, j) => { t.oncomplete = r; t.onerror = j; }); db.close();
    localStorage.setItem('oche.prefs', JSON.stringify({ speech: true }));
  }, { games, ids });
  const open = async (id) => { await page.goto(URL); await page.waitForSelector('.foot'); await click(`[data-a="resume"][data-v="${id}"]`); await page.evaluate(() => { window.said = []; }); };
  const dart = async (s, m = 1) => { if (m > 1 && !(await page.$(`[data-a="mult"][data-v="${m}"].on`))) await page.click(`[data-a="mult"][data-v="${m}"]`); if (m === 1) for (const b of await page.$$('[data-a="mult"].on')) await b.click(); await page.click(`[data-a="dart"][data-v="${s}"]`); await wait(200); };

  // Update-Hinweis: auf der Startseite, nie im Spiel
  await page.goto(URL); await page.waitForSelector('.foot'); await wait(200);
  ok(`${tag} Neue Version: Hinweis auf der Startseite`, await page.$('.banner [data-a="update"]') !== null); await clean('Startseite mit Hinweis');
  await click('[data-a="update"]'); ok(`${tag} Neue Version: Knopf löst das Update aus`, JSON.stringify(await page.evaluate(() => window.sent)) === '["skipWaiting"]');
  await open('fix'); ok(`${tag} Neue Version: kein Hinweis im Spiel`, await page.$('.toast, .banner') === null);

  // Letzter Dart korrigiert: Tafel und Ergebnisse nennen denselben Sieger
  const winner = () => page.textContent('.ov-card h2');
  await dart(20, 2); const first = await winner();
  await click('.overlay [data-a="undo"]'); await dart(1); const second = await winner();
  await page.goto(URL); await page.waitForSelector('.foot'); // Neustart wäre schon vor 0.19.4 richtig gewesen, deshalb unten dasselbe ohne Neuladen
  await page.evaluate(async () => { const db = await new Promise((r) => { const q = indexedDB.open('oche', 2); q.onsuccess = () => r(q.result); }); const t = db.transaction('games', 'readwrite'), s = t.objectStore('games'); const g = await new Promise((r) => { const q = s.get('fix'); q.onsuccess = () => r(q.result); }); g.darts.pop(); s.put({ ...g, status: 'active', winnerId: null, finishedAt: null }); await new Promise((r) => { t.oncomplete = r; }); db.close(); });
  await open('fix'); await dart(20, 2); await click('.overlay [data-a="undo"]'); await dart(1);
  await page.goBack(); await wait(200); await click('[data-a="nav"][data-v="results"]');
  const res = await page.$$eval('.row .win', (l) => l.map((x) => x.textContent.trim().split(' ')[0]));
  ok(`${tag} Korrigierter letzter Dart: Tafel und Ergebnisse stimmen überein`, first === 'Ben' && second === 'Anna' && res.join() === 'Anna', `${first} → ${second}, Ergebnisse ${res.join()}`);

  // Ansagen
  await open('draw'); await dart(6); let said = (await page.evaluate(() => window.said)).join(' ');
  ok(`${tag} Ansage: Unentschieden ohne Sieger`, said.includes(say('Unentschieden', 'Draw', 'Empate')) && !/Anna|Ben/.test(said), said);
  await open('team'); await dart(20, 2); said = (await page.evaluate(() => window.said)).join(' ');
  ok(`${tag} Ansage: Team in der Mehrzahl`, said.includes(say('gewinnen das Match', 'win the match', 'ganan la partida')) && said.includes(say('Anna und ', 'Anna and ', 'Anna y ')), said);

  // Stechen: Wer nicht mehr dabei ist, bekommt einen Haken statt des nächsten Ziels
  await open('tb'); const gone = await page.$$eval('.pcard.out', (l) => l.map((e) => `${e.querySelector('.p-rem').textContent} ${e.querySelector('.p-meta b').textContent}`));
  ok(`${tag} Stechen: ausgeschieden heißt fertig`, gone.join() === '✓ 5/5', gone.join()); await clean('Stechen');

  // Shooting Gallery: Rest 60 mit freiem Finish checkt jeder Dart ab 60, Rest 61 mit Doppel braucht einen Weg
  await open('ga1'); const any = await page.textContent('.pcard.active .p-note').catch(() => ''); await open('ga2'); const way = await page.$$eval('.pcard.active .checkout span', (l) => l.map((e) => e.textContent).join(' '));
  ok(`${tag} Shooting Gallery: Hinweis passt zur Finish-Regel`, any.includes('60') && !/D\d/.test(any) && way === 'T11 D14', `${any} | ${way}`);

  // Bretter: nichts abgeschnitten, Karte am Zug im Bild, jede Taste erreichbar
  for (const [bw, bh] of w > h ? [[1280, 800], [1024, 600], [844, 390]] : [[800, 1280], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width: bw, height: bh });
    const bad = [];
    for (const { id } of games.filter((g) => g.id.startsWith('b-'))) {
      await open(id);
      const r = await page.evaluate(() => {
        const b = document.querySelector('.board'), q = b.getBoundingClientRect(), out = [], a = b.querySelector('.pcard.active, .c-player.active').getBoundingClientRect();
        if ([...b.querySelectorAll('.pcard')].some((e) => e.scrollHeight > e.clientHeight + 1)) out.push('Karte abgeschnitten');
        if (a.height <= q.height && (a.top < q.top - 2 || a.bottom > q.bottom + 2)) out.push('Karte am Zug nicht im Bild');
        if (document.documentElement.scrollWidth > innerWidth) out.push('breiter als der Bildschirm');
        for (const k of document.querySelectorAll('.pad button')) { const z = k.getBoundingClientRect(), e = document.elementFromPoint(z.left + z.width / 2, z.top + z.height / 2); if (e !== k && !k.contains(e)) { out.push(`Taste ${k.textContent.trim()} verdeckt`); break; } }
        return out;
      });
      bad.push(...r.map((x) => `${id} ${x}`));
    }
    ok(`${tag} Volle Bretter bei ${bw}×${bh}: nichts abgeschnitten, alle Tasten erreichbar`, bad.length === 0, bad.join(', '));
    await page.screenshot({ path: `/tmp/oche-fx-${bw}-${tag}.png` });
  }

  // Lange Namen: 24 Zeichen am Stück schieben keine Ansicht zur Seite
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(URL); await page.waitForSelector('.foot');
  const wide = [];
  for (const v of ['home', 'setup', 'players', 'stats', 'training', 'tours', 'results', 'data']) {
    if (v !== 'home') await click(`[data-a="nav"][data-v="${v}"]`);
    if (!(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))) wide.push(v);
    if (v !== 'home') { await page.goBack(); await wait(); }
  }
  ok(`${tag} Name mit 24 Zeichen am Stück bei 360 Breite: nichts ragt seitlich heraus`, wide.length === 0, wide.join());

  // Turnier: Jedes Spiel lässt sich anlegen, und seine Turnierseite geht auf. Bei Halve-It kam bis 0.19.3 nur eine Fehlermeldung
  await page.setViewportSize({ width: w, height: h });
  await click('[data-a="nav"][data-v="tours"]'); await click('[data-a="nav"][data-v="tourSetup"]');
  for (const id of ids.slice(0, 3)) await click(`[data-a="togglePlayer"][data-v="${id}"]`);
  const tours = await page.$$eval('.mtile', (l) => l.map((x) => x.dataset.v)), shut = [], infos = [];
  for (const m of tours) {
    await click(`.mtile[data-v="${m}"]`); await click('[data-a="startTour"]');
    if (await page.$('.tour-info')) { infos.push(await page.textContent('.tour-info')); await click('.topbar [data-a="nav"]'); }
    else { shut.push(m); await page.goto(URL); await page.waitForSelector('.foot'); await click('[data-a="nav"][data-v="tours"]'); }
    await click('[data-a="nav"][data-v="tourSetup"]');
  }
  ok(`${tag} Turnierseite geht bei allen ${tours.length} Spielen auf`, tours.length === Object.keys(MODES).length && shut.length === 0 && !/undefined|NaN/.test(infos.join()), shut.join());
  await clean('Turnierseiten aller Spiele', infos.join(' '));
  await page.goto(URL); await page.waitForSelector('.foot');

  // Import: beschädigte Datei, danach dieselbe noch einmal
  await page.setViewportSize({ width: w, height: h });
  await click('[data-a="nav"][data-v="data"]');
  const msgs = [];
  for (let i = 0; i < 2; i++) {
    await page.setInputFiles('[data-change="import"]', { name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{ "app": "oche", ') });
    await page.waitForSelector('dialog[open]'); msgs.push(await page.textContent('dialog[open]')); await click('dialog[open] button');
  }
  ok(`${tag} Beschädigte Sicherung: verständliche Meldung, auch beim zweiten Mal`, msgs.length === 2 && msgs.every((m) => m.includes(say('lässt sich nicht lesen', 'can’t be read', 'no se puede leer'))), msgs[0]);
  await clean('Import-Meldung', msgs[0]);
  ok(`${tag} 0.19.4: keine Konsolenfehler`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

(async () => { try {
  const browser = await chromium.launch();
  for (const [name, o] of Object.entries({ 'neu-quer': { w: 1280, h: 800, locale: 'de-DE', tag: 'quer' }, 'neu-hoch': { w: 800, h: 1280, locale: 'de-DE', tag: 'hoch' }, 'neu-EN': { w: 1280, h: 800, locale: 'en-GB', tag: 'EN', german: germanIn }, 'neu-ES': { w: 800, h: 1280, locale: 'es-ES', tag: 'ES', german: germanIn } })) {
    if (!PART || PART === name) await awardCheck(browser, o);
    if (!PART || PART === name.replace('neu', 'tr')) await trainCheck(browser, o);
    if (!PART || PART === name.replace('neu', 'fx')) await fixCheck(browser, o);
  }
  for (const [w, h] of [[1280, 800], [800, 1280]]) {
    if (PART && PART !== (w > h ? 'quer' : 'hoch')) continue;
    await startCheck(browser, w, h);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-DE' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(URL);
    await page.waitForSelector('.foot');
    const tag = `${w}x${h}`;
    ok(`${tag} Fußzeile ${VERSION}`, (await page.textContent('.foot')).includes(VERSION));
    await supportCheck(page, tag, ['/impressum/', '/datenschutz/']); await page.goto(URL); await page.waitForSelector('.foot');
    ok(`${tag} Name Darthur in Titel, Kopf und Manifest`, (await page.title()) === 'Darthur' && (await page.textContent('.brand h1')) === 'Darthur'
      && await page.evaluate(async () => (await (await fetch('manifest.webmanifest')).json()).short_name) === 'Darthur');
    ok(`${tag} kein „Oche“ mehr auf der Startseite`, !/\boche\b/i.test(await page.textContent('main')));
    ok(`${tag} Logo lädt`, await page.evaluate(() => { const i = document.querySelector('.brand .logo'); return i.complete && i.naturalWidth > 0; }));
    // Testdaten: zwei Spieler, X01-Spiele auf 301 und 501 (beendet)
    await page.evaluate(async () => {
      const db = await new Promise((r, j) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); q.onerror = j; });
      const put = (store, o) => new Promise((r, j) => { const t = db.transaction(store, 'readwrite'); t.objectStore(store).put(o); t.oncomplete = r; t.onerror = j; });
      const now = Date.now();
      await put('players', { id: 'pa', name: 'Anna', color: '#e5484d', archived: false, createdAt: now, updatedAt: now });
      await put('players', { id: 'pb', name: 'Ben', color: '#2fa266', archived: false, createdAt: now, updatedAt: now });
      const D = (str, t0) => str.split(/\s+/).filter(Boolean).map((x, i) => {
        const m = x.startsWith('D') ? 2 : x.startsWith('T') ? 3 : 1;
        return { s: x === '-' ? 0 : Number(x.replace(/^[DT]/, '')), m: x === '-' ? 1 : m, t: t0 + i };
      });
      const G = (id, start, darts, t0) => ({ id, mode: 'x01', config: { start, in: 'single', out: 'double', legs: 2, sets: 1, rv: 2 }, playerIds: ['pa', 'pb'], darts: D(darts, t0), status: 'finished', winnerId: 'pa', createdAt: t0, updatedAt: t0 + 100, finishedAt: t0 + 100 });
      // 61: T7 D20 je Leg, Ben wirft daneben
      await put('games', G('g1', 61, 'T7 D20  - - -  T7 D20', now - 5e6));
      await put('games', G('g2', 41, '1 D20  - - -  1 D20', now - 4e6));
    });
    await page.reload(); await page.waitForSelector('.foot');
    // Statistik: Verlauf je Leg, Tabelle je Startwert
    await page.click('[data-a="nav"][data-v="stats"]');
    await page.waitForTimeout(200);
    const statsText = await page.textContent('body');
    ok(`${tag} Statistik zeigt Verlauf je Leg`, statsText.includes('je Leg'));
    // Modus X01 im Filter wählen, falls nötig
    const sel = await page.$('select');
    if (sel) {
      const opts = await page.$$eval('select option', (o) => o.map((x) => x.value));
      const v = opts.find((x) => x === 'x01');
      if (v) { await page.selectOption('select', v); await page.waitForTimeout(200); }
    }
    const st2 = await page.textContent('body');
    ok(`${tag} Tabelle je Startwert`, st2.includes('Je Startwert') && /\b41\b/.test(st2) && /\b61\b/.test(st2), st2.slice(0, 0));
    await page.screenshot({ path: `/tmp/oche-stats-${tag}.png`, fullPage: true });
    // Zurück-Geste: Statistik → zurück → Start
    await page.goBack(); await page.waitForTimeout(200);
    ok(`${tag} Zurück von Statistik zur Startseite`, (await page.textContent('body')).includes('Neues Spiel') && !(await page.textContent('body')).includes('Noch keine Spieler') && await page.evaluate(() => history.state === null));
    // Setup: Doppel-Training mit Anna
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="dbl"]'); await page.waitForTimeout(100);
    const annaOn = await page.$('[data-a="togglePlayer"][data-v="pa"].on');
    if (!annaOn) await page.click('[data-a="togglePlayer"][data-v="pa"]');
    for (const b of await page.$$('[data-a="togglePlayer"].on')) { if ((await b.getAttribute('data-v')) !== 'pa') await b.click(); }
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    ok(`${tag} Doppel-Training: Double vorgewählt`, await page.$('.mod.d.on') !== null);
    await page.click('[data-a="dart"][data-v="1"]'); await page.waitForTimeout(100);
    let slots = await page.$$eval('.slot', (s) => s.map((x) => x.textContent));
    ok(`${tag} Vorwahl: Taste 1 ergibt D1`, slots[0] === 'D1', JSON.stringify(slots));
    ok(`${tag} Vorwahl kommt nach dem Dart wieder`, await page.$('.mod.d.on') !== null);
    await page.click('[data-a="mult"][data-v="2"]'); await page.waitForTimeout(50);
    await page.click('[data-a="dart"][data-v="2"]'); await page.waitForTimeout(100);
    slots = await page.$$eval('.slot', (s) => s.map((x) => x.textContent));
    ok(`${tag} Abgewählt: Taste 2 ergibt Single 2`, slots[1] === '2', JSON.stringify(slots));
    await page.click('[data-a="dart"][data-v="25"]'); await page.waitForTimeout(100);
    // nach drei Darts neue Runde: letzter Dart steht in der vorherigen Runde. Undo holt die Runde zurück.
    await page.click('[data-a="undo"]'); await page.waitForTimeout(100);
    ok(`${tag} Undo setzt Vorwahl wieder`, await page.$('.mod.d.on') !== null);
    await page.click('[data-a="dart"][data-v="25"]'); await page.waitForTimeout(100);
    const g = await page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
      const all = await new Promise((r) => { const q = db.transaction('games').objectStore('games').getAll(); q.onsuccess = () => r(q.result); });
      return all.find((x) => x.mode === 'dbl');
    });
    ok(`${tag} Gespeichert: D1, 2, 25 (Taste 25 bleibt 25)`, JSON.stringify(g.darts.map((d) => [d.s, d.m])) === '[[1,2],[2,1],[25,1]]', JSON.stringify(g.darts.map((d) => [d.s, d.m])));
    // Zurück im Spiel → Startseite, Spiel läuft weiter
    await page.goBack(); await page.waitForTimeout(200);
    const home = await page.textContent('body');
    ok(`${tag} Zurück im Spiel → Startseite mit laufendem Spiel`, home.includes('Doppel-Training') && await page.$('[data-a="resume"]') !== null);
    // Golf: keine Vorwahl
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="golf"]'); await page.waitForTimeout(100);
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    ok(`${tag} Golf ohne Vorwahl`, await page.$('.mod.d.on') === null);
    await page.goBack(); await page.waitForTimeout(200);
    // Shooting Gallery eigene Ziele
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="gallery"]'); await page.waitForTimeout(100);
    await page.click('[data-a="setup"][data-k="gaSet"][data-v="own"]'); await page.waitForTimeout(100);
    ok(`${tag} Gallery eigen: Start gesperrt ohne Ziele`, await page.$eval('[data-a="start"]', (b) => b.disabled));
    const key = async (k) => { await page.click(`[data-a="gaKey"][data-v="${k}"]`); await page.waitForTimeout(40); };
    for (const k of ['4', '0', 'add', '6', '1', 'add', '9', '9', '9', 'add', '1', 'add']) await key(k);
    let chips = await page.$$eval('.tgt-chip', (c) => c.map((x) => x.textContent.trim()));
    ok(`${tag} Gallery: 40 und 61 übernommen, 999 und 1 abgewiesen`, chips.length === 2 && chips[0].includes('40') && chips[1].includes('61'), JSON.stringify(chips));
    await page.screenshot({ path: `/tmp/oche-gallery-setup-${tag}.png`, fullPage: true });
    for (const k of ['del', 'del', 'del', '7', '7', 'add']) await key(k);
    await page.click('.tgt-chip >> nth=0'); await page.waitForTimeout(80);
    chips = await page.$$eval('.tgt-chip', (c) => c.map((x) => x.textContent.trim()));
    ok(`${tag} Gallery: Entfernen per Tipp`, chips.length === 2 && chips[0].includes('61') && chips[1].includes('77'), JSON.stringify(chips));
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    const bar = await page.textContent('body');
    ok(`${tag} Gallery-Spiel startet mit Ziel 61 von 2`, bar.includes('Ziel 61') && bar.includes('von 2'), '');
    await page.screenshot({ path: `/tmp/oche-gallery-game-${tag}.png` });
    await page.goBack(); await page.waitForTimeout(200);
    // Zurück auf der Startseite verlässt die App (Verlauf hat davor nur about:blank)
    const before = page.url();
    await page.goBack(); await page.waitForTimeout(200);
    ok(`${tag} Zurück auf der Startseite verlässt die App`, page.url() !== before, page.url());
    // Regression: jeder Modus mit zwei Spielern starten, werfen, zurücknehmen, zurück zur Startseite
    await page.goto(URL); await page.waitForSelector('.foot');
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    const modes = await page.$$eval('[data-a="setup"][data-k="mode"]', (b) => b.map((x) => x.dataset.v));
    let bad = [];
    for (const m of modes) {
      try {
        if (!(await page.$('[data-a="setup"][data-k="mode"]'))) { await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(100); }
        await page.click(`[data-a="setup"][data-k="mode"][data-v="${m}"]`); await page.waitForTimeout(60);
        for (const id of ['pa', 'pb']) if (!(await page.$(`[data-a="togglePlayer"][data-v="${id}"].on`))) await page.click(`[data-a="togglePlayer"][data-v="${id}"]`);
        await page.waitForTimeout(60);
        await page.click('[data-a="start"]'); await page.waitForTimeout(150);
        const k = await page.$('[data-a="dart"][data-v="5"]') || await page.$('[data-a="dart"][data-v="0"]');
        await k.click(); await page.waitForTimeout(80);
        await page.click('[data-a="undo"]'); await page.waitForTimeout(80);
        await page.goBack(); await page.waitForTimeout(150);
        if (!(await page.textContent('body')).includes('Neues Spiel')) bad.push(m + ':nicht-start');
        await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(100);
      } catch (e) { bad.push(m + ':' + e.message.split('\n')[0]); await page.goto(URL); await page.waitForSelector('.foot'); await page.click('[data-a="nav"][data-v="setup"]'); }
    }
    ok(`${tag} Regression ${modes.length} Modi (Start, Dart, Undo, Zurück)`, bad.length === 0 && modes.length >= 37, bad.join(' | '));

    // ---------- 0.11.0 ----------
    await page.goto(URL); await page.waitForSelector('.foot');
    await page.click('[data-a="nav"][data-v="players"]'); await page.waitForTimeout(150);
    ok(`${tag} 32 Farben beim Anlegen`, (await page.$$('.add-player .sw')).length === 32);
    const rows = await page.$$eval('.add-player .sw', (l) => new Set(l.map((b) => Math.round(b.getBoundingClientRect().top))).size);
    ok(`${tag} Farben in zwei Reihen`, rows === 2, `${rows} Reihen`);
    ok(`${tag} kein Satz unter dem Stärke-Regler`, !(await page.textContent('.add-bot')).includes('blutig'));
    const botColor = await page.$$eval('.add-bot .sw', (l) => l[5].dataset.v);
    await page.click(`.add-bot .sw[data-v="${botColor}"]`); await page.waitForTimeout(80);
    ok(`${tag} Bot-Farbe färbt die Ohren in der Vorschau`, await page.$eval('.add-bot [data-out="boticon"]', (el, c) => el.innerHTML.toLowerCase().includes(c.toLowerCase()), botColor));
    await page.fill('.add-bot input[name="name"]', 'Robo');
    await page.$eval('.add-bot input[type=range]', (el) => { el.value = '63'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    ok(`${tag} Regler zeigt Stärke und Average`, (await page.textContent('.add-bot [data-out="level"]')) === '63' && (await page.textContent('.add-bot [data-out="avg"]')).includes('72'));
    await page.click('.add-bot button.btn.primary'); await page.waitForTimeout(150);
    const prow = await page.textContent('.list');
    ok(`${tag} Bot angelegt und als Bot erkennbar`, prow.includes('Robo') && prow.includes('Bot · Stärke 63') && await page.$('.list .boticon') !== null);
    ok(`${tag} Bot trägt die gewählte Farbe`, await page.evaluate((c) => [...document.querySelectorAll('.row.bot')].some((r) => r.textContent.includes('Robo') && r.querySelector('.boticon').innerHTML.toLowerCase().includes(c.toLowerCase())), botColor));
    await page.$eval('.add-bot input[type=range]', (el) => { el.value = '10'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('.add-bot button.btn.primary'); await page.waitForTimeout(150);
    ok(`${tag} Zweiter Bot mit anderer Stufe`, (await page.textContent('.list')).includes('Bot 10'));
    await page.screenshot({ path: `/tmp/oche-players-${tag}.png`, fullPage: true });
    // Bot bearbeiten: Stärke 70, passt sich an
    const roboId = await page.evaluate(() => [...document.querySelectorAll('.row.bot')].find((r) => r.textContent.includes('Robo')).querySelector('[data-a="editPlayer"]').dataset.v);
    await page.click(`[data-a="editPlayer"][data-v="${roboId}"]`); await page.waitForTimeout(150);
    await page.$eval('dialog input[type=range]', (el) => { el.value = '70'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('dialog .btn.primary'); await page.waitForTimeout(150);
    ok(`${tag} Bot bearbeitet`, (await page.textContent('.list')).includes('Bot · Stärke 70'));
    // Setup: Anna gegen Robo, X01 301
    await page.click('[data-a="nav"][data-v="home"]'); await page.waitForTimeout(100);
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="x01"]'); await page.waitForTimeout(60);
    await page.click('[data-a="setup"][data-k="start"][data-v="301"]'); await page.waitForTimeout(60);
    for (let b; (b = await page.$('[data-a="togglePlayer"].on'));) { await b.click(); await page.waitForTimeout(40); }
    await page.click('[data-a="togglePlayer"][data-v="pa"]'); await page.click(`[data-a="togglePlayer"][data-v="${roboId}"]`); await page.waitForTimeout(80);
    ok(`${tag} Setup zeigt Bot mit Stufe`, await page.$(`[data-a="togglePlayer"][data-v="${roboId}"] .boticon`) !== null);
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    for (let i = 0; i < 3; i++) { await page.click('[data-a="dart"][data-v="20"]'); await page.waitForTimeout(60); }
    await page.waitForTimeout(300);
    ok(`${tag} Bot am Zug: Tasten gesperrt, Hinweis sichtbar`, await page.$eval('[data-a="dart"][data-v="20"]', (b) => b.disabled) && (await page.textContent('.bot-bar')).includes('Robo'));
    await page.screenshot({ path: `/tmp/oche-botturn-${tag}.png` });
    await page.waitForTimeout(3600);
    const gs = async () => page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
      const all = await new Promise((r) => { const q = db.transaction('games').objectStore('games').getAll(); q.onsuccess = () => r(q.result); });
      return all.filter((x) => x.mode === 'x01' && x.status === 'active').sort((a, b) => b.createdAt - a.createdAt)[0];
    });
    let bg = await gs();
    ok(`${tag} Bot hat seine Aufnahme geworfen, Stärke im Spiel festgehalten`, bg.darts.length >= 4 && JSON.stringify(bg.config.botLevels) === '[null,70]', `${bg.darts.length} Darts ${JSON.stringify(bg.config.botLevels)}`);
    // Warten, bis der Bot fertig ist (Anna wieder dran), dann Zurück: entfernt die Bot-Darts und Annas letzten Dart
    for (let i = 0; i < 20 && await page.$('.bot-bar'); i++) await page.waitForTimeout(300);
    bg = await gs();
    const beforeUndo = bg.darts.length;
    await page.click('[data-a="undo"]'); await page.waitForTimeout(200);
    bg = await gs();
    ok(`${tag} Zurück überspringt die Bot-Darts`, bg.darts.length === 2 && beforeUndo >= 4 && !(await page.$('.bot-bar')), `${beforeUndo} → ${bg.darts.length}`);
    await page.click('[data-a="dart"][data-v="20"]'); await page.waitForTimeout(150);
    await page.click('[data-a="botPause"]'); await page.waitForTimeout(2500);
    const paused = (await gs()).darts.length;
    ok(`${tag} Pause hält den Bot an`, paused === 3 && (await page.textContent('.bot-bar')).includes('pausiert'), String(paused));
    await page.click('[data-a="botPause"]'); await page.waitForTimeout(1600);
    ok(`${tag} Weiter: Bot wirft wieder`, (await gs()).darts.length > 3);
    await page.goBack(); await page.waitForTimeout(200);
    // War: Option Punktwert
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="war"]'); await page.waitForTimeout(80);
    ok(`${tag} War: Option Wertung mit Punktwert`, (await page.textContent('.setup-side')).includes('Punktwert'));
    await page.click('[data-a="setup"][data-k="warScore"][data-v="points"]'); await page.waitForTimeout(60);
    for (let b; (b = await page.$('[data-a="togglePlayer"].on'));) { await b.click(); await page.waitForTimeout(40); }
    await page.click('[data-a="togglePlayer"][data-v="pa"]'); await page.click('[data-a="togglePlayer"][data-v="pb"]'); await page.waitForTimeout(60);
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    await page.click('[data-a="mult"][data-v="3"]'); await page.click('[data-a="dart"][data-v="20"]'); await page.waitForTimeout(100);
    ok(`${tag} War Punktwert: T20 erobert, 20 Punkte`, (await page.textContent('.tt-heads')).includes('20') && (await page.textContent('.tt-heads')).includes('Punkte'));
    await page.screenshot({ path: `/tmp/oche-warpoints-${tag}.png` });
    await page.goBack(); await page.waitForTimeout(200);
    // ---------- 0.12.0: Zweierteams ----------
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="x01"]'); await page.waitForTimeout(60);
    await page.click('[data-a="setup"][data-k="start"][data-v="301"]'); await page.waitForTimeout(60);
    ok(`${tag} X01: Option Zweierteams`, (await page.textContent('.setup-side')).includes('Zweierteams'));
    await page.click('[data-a="setup"][data-k="teams"][data-v="1"]'); await page.waitForTimeout(60);
    for (let b; (b = await page.$('[data-a="togglePlayer"].on'));) { await b.click(); await page.waitForTimeout(40); }
    await page.click('[data-a="togglePlayer"][data-v="pa"]'); await page.click('[data-a="togglePlayer"][data-v="pb"]'); await page.click(`[data-a="togglePlayer"][data-v="${roboId}"]`); await page.waitForTimeout(80);
    ok(`${tag} Teams: ungerade Zahl gesperrt`, await page.$eval('[data-a="start"]', (b) => b.disabled) && (await page.textContent('body')).includes('gerade Zahl'));
    const bot10 = await page.evaluate(() => [...document.querySelectorAll('[data-a="togglePlayer"]')].find((b) => b.textContent.includes('Bot 10')).dataset.v);
    await page.click(`[data-a="togglePlayer"][data-v="${bot10}"]`); await page.waitForTimeout(80);
    const prev = await page.textContent('.team-preview');
    ok(`${tag} Teams: Vorschau Anna & Robo gegen Ben & Bot 10`, prev.includes('Anna & Robo') && prev.includes('Ben & Bot 10'), prev);
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    ok(`${tag} Teams: Kopf zeigt Werferin Anna`, (await page.textContent('.thrower')).includes('Anna'));
    for (let i = 0; i < 3; i++) { await page.click('[data-a="dart"][data-v="20"]'); await page.waitForTimeout(60); }
    await page.waitForTimeout(200);
    ok(`${tag} Teams: Ben ist nach Anna dran`, (await page.textContent('.thrower')).includes('Ben'));
    for (let i = 0; i < 3; i++) { await page.click('[data-a="dart"][data-v="1"]'); await page.waitForTimeout(60); }
    await page.waitForTimeout(300);
    ok(`${tag} Teams: dann wirft Robo für Team 1`, (await page.textContent('.bot-bar')).includes('Robo'));
    await page.screenshot({ path: `/tmp/oche-teams-${tag}.png` });
    for (let i = 0; i < 40 && await page.$('.bot-bar'); i++) await page.waitForTimeout(300);
    const tg = await page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
      const all = await new Promise((r) => { const q = db.transaction('games').objectStore('games').getAll(); q.onsuccess = () => r(q.result); });
      return all.filter((x) => Array.isArray(x.config.team)).sort((a, b) => b.createdAt - a.createdAt)[0];
    });
    ok(`${tag} Teams: Spiel mit config.team gespeichert`, tg && JSON.stringify(tg.config.team) === '[0,1,0,1]' && tg.darts.length >= 12, tg && `${JSON.stringify(tg.config.team)} ${tg.darts.length} Darts`);
    ok(`${tag} Teams: nach beiden Bots ist Anna wieder dran`, (await page.textContent('.thrower')).includes('Anna'));
    await page.goBack(); await page.waitForTimeout(200);
    // ---------- 0.14.0: Tic-Tac-Toe feste Felder und Unentschieden, Follow mit kleinem Single ----------
    const lastGame = () => page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
      const all = await new Promise((r) => { const q = db.transaction('games').objectStore('games').getAll(); q.onsuccess = () => r(q.result); });
      return all.sort((a, b) => b.createdAt - a.createdAt)[0];
    });
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="ttt"]'); await page.waitForTimeout(80);
    await page.click('[data-a="setup"][data-k="teams"][data-v="0"]'); await page.waitForTimeout(60); // die Wahl gilt für alle Spiele
    const tside = await page.textContent('.setup-side');
    ok(`${tag} TTT: Optionen Felder und volles Raster`, tside.includes('Fest: T9') && tside.includes('Unentschieden'));
    await page.click('[data-a="setup"][data-k="tCells"][data-v="fixed"]'); await page.waitForTimeout(60);
    ok(`${tag} TTT: „Feld nehmen mit“ bei festen Feldern ausgeblendet`, !(await page.textContent('.setup-side')).includes('Feld nehmen mit'));
    await page.click('[data-a="setup"][data-k="tFull"][data-v="draw"]'); await page.waitForTimeout(60);
    for (let b; (b = await page.$('[data-a="togglePlayer"].on'));) { await b.click(); await page.waitForTimeout(40); }
    await page.click('[data-a="togglePlayer"][data-v="pa"]'); await page.click('[data-a="togglePlayer"][data-v="pb"]'); await page.waitForTimeout(60);
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    const grid = await page.textContent('.tt-grid');
    ok(`${tag} TTT: Raster zeigt T9, 14 klein, 6 groß`, grid.includes('T9') && grid.includes('14 klein') && grid.includes('6 groß'), grid);
    ok(`${tag} TTT: Taste „Klein“ da`, Boolean(await page.$('[data-a="small"]')));
    // Anna: 9 (zählt nicht), Klein + 14 (nimmt Feld 2), -
    await page.click('[data-a="dart"][data-v="9"]'); await page.waitForTimeout(60);
    await page.click('[data-a="small"]'); await page.click('[data-a="dart"][data-v="14"]'); await page.waitForTimeout(60);
    await page.click('[data-a="dart"][data-v="0"]'); await page.waitForTimeout(100);
    const tg2 = await lastGame();
    ok(`${tag} TTT: Ringe gespeichert (9 groß, 14 klein)`, tg2.darts[0].r === 'o' && tg2.darts[1].r === 'i' && tg2.darts[2].r === undefined && tg2.config.cells === 'fixed' && tg2.config.full === 'draw', JSON.stringify(tg2.darts));
    ok(`${tag} TTT: kleines Single nimmt das Feld, Taste wieder aus`, (await page.$$('.t-cell.own')).length === 1 && !(await page.$('[data-a="small"].on')));
    await page.screenshot({ path: `/tmp/oche-tttbeds-${tag}.png` });
    await page.goBack(); await page.waitForTimeout(200);
    // Follow the Leader: Single klein/groß getrennt
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    await page.click('[data-a="setup"][data-k="mode"][data-v="follow"]'); await page.waitForTimeout(80);
    await page.click('[data-a="setup"][data-k="flSet"][data-v="first"]'); await page.waitForTimeout(40);
    await page.click('[data-a="setup"][data-k="flRing"][data-v="1"]'); await page.waitForTimeout(60);
    for (let b; (b = await page.$('[data-a="togglePlayer"].on'));) { await b.click(); await page.waitForTimeout(40); }
    await page.click('[data-a="togglePlayer"][data-v="pa"]'); await page.click('[data-a="togglePlayer"][data-v="pb"]'); await page.waitForTimeout(60);
    await page.click('[data-a="start"]'); await page.waitForTimeout(200);
    await page.click('[data-a="small"]'); await page.click('[data-a="dart"][data-v="16"]'); await page.waitForTimeout(120);
    ok(`${tag} Follow: Ziel „16 klein“`, (await page.textContent('.ftarget')).includes('16 klein'));
    for (let i = 0; i < 3; i++) { await page.click('[data-a="dart"][data-v="16"]'); await page.waitForTimeout(60); }
    await page.waitForTimeout(100);
    const fg = await lastGame();
    ok(`${tag} Follow: große 16 trifft nicht, Ben verliert ein Leben`, fg.config.ring === true && fg.darts.slice(1).every((d) => d.r === 'o') && fg.darts.length === 4 && (await page.textContent('.ftarget')).includes('16 klein'), JSON.stringify(fg.darts));
    await page.screenshot({ path: `/tmp/oche-followring-${tag}.png` });
    await page.goBack(); await page.waitForTimeout(200);
    // ---------- 0.15.0: English Cricket, Football, Teams in allen Modi ----------
    const setup = async (mode, ids, opts = {}) => {
      if (!(await page.$('[data-a="setup"][data-k="mode"]'))) { await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(120); }
      await page.click(`[data-a="setup"][data-k="mode"][data-v="${mode}"]`); await page.waitForTimeout(60);
      for (const [k, v] of Object.entries(opts)) { await page.click(`[data-a="setup"][data-k="${k}"][data-v="${v}"]`); await page.waitForTimeout(40); }
      for (let b; (b = await page.$('[data-a="togglePlayer"].on'));) { await b.click(); await page.waitForTimeout(30); }
      for (const id of ids) { await page.click(`[data-a="togglePlayer"][data-v="${id}"]`); await page.waitForTimeout(30); }
    };
    const start = async () => { await page.click('[data-a="start"]'); await page.waitForTimeout(180); };
    const throwD = async (str) => {
      for (const x of str.split(/\s+/)) {
        if (x === 'BULL') await page.click('[data-a="bull"]');
        else {
          const m = x[0] === 'D' ? 2 : x[0] === 'T' ? 3 : 1, n = x === '-' ? 0 : Number(x.replace(/^[DT]/, ''));
          if (m > 1 && !(await page.$(`[data-a="mult"][data-v="${m}"].on`))) await page.click(`[data-a="mult"][data-v="${m}"]`);
          if (m === 1 && n && n !== 25) { const on = await page.$('[data-a="mult"].on'); if (on) await on.click(); }
          await page.click(`[data-a="dart"][data-v="${n}"]`);
        }
        await page.waitForTimeout(50);
      }
    };
    const shot = (n) => page.screenshot({ path: `/tmp/oche-${n}-${tag}.png` });
    const body = () => page.textContent('body');
    await page.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); });
      const put = (o) => new Promise((r) => { const t = db.transaction('players', 'readwrite'); t.objectStore('players').put(o); t.oncomplete = r; });
      const now = Date.now();
      await put({ id: 'pc', name: 'Carla', color: '#3e63dd', archived: false, createdAt: now, updatedAt: now });
      await put({ id: 'pd', name: 'David', color: '#f5a524', archived: false, createdAt: now, updatedAt: now });
    });
    await page.reload(); await page.waitForSelector('.foot');
    await setup('engcricket', ['pa', 'pb', 'pc'], { teams: 0 });
    ok(`${tag} English Cricket: drei Spieler gesperrt`, await page.$eval('[data-a="start"]', (b) => b.disabled) && (await body()).includes('höchstens 2'));
    await setup('engcricket', ['pa', 'pb']); await start();
    await throwD('T20 20'); await shot('engcricket');
    ok(`${tag} English Cricket: laufende Summe 80, 40 Runs`, (await body()).includes('Summe 80') && (await body()).includes('40 Runs'));
    await throwD('5 BULL BULL BULL - - - BULL 25');
    ok(`${tag} English Cricket: 45 Runs, ein Wicket übrig`, (await page.textContent('.board')).includes('45') && (await page.$$('.board .lives i.on')).length === 1);
    await throwD('25'); await page.waitForTimeout(80);
    ok(`${tag} English Cricket: Innings 2, Ziel 46 Runs`, (await page.textContent('.g-round')).includes('46') && (await page.textContent('.g-round')).includes('2'), await page.textContent('.g-round'));
    await shot('engcricket2');
    await throwD('T20 T20'); await page.waitForTimeout(150);
    ok(`${tag} English Cricket: Ben gewinnt sofort`, (await page.textContent('.overlay')).includes('Ben') && (await page.textContent('.overlay')).includes('80'));
    await shot('engcricket-end');
    await page.click('.overlay [data-a="nav"]'); await page.waitForTimeout(150);
    await setup('football', ['pa', 'pb'], { fbGoals: 5, fbKick: 'bull' }); await start();
    await throwD('20'); ok(`${tag} Football: ohne Ball keine Vorwahl`, !(await page.$('[data-a="mult"].on')));
    await throwD('BULL'); ok(`${tag} Football: am Ball steht die Vorwahl auf Double`, Boolean(await page.$('[data-a="mult"][data-v="2"].on')));
    await throwD('D16'); await throwD('- 25 -'); await shot('football');
    await throwD('D16 BULL D1 - - - D1'); await page.waitForTimeout(150);
    ok(`${tag} Football: fünf Tore gewinnen`, (await page.textContent('.overlay')).includes('Anna'));
    await page.click('.overlay [data-a="nav"]'); await page.waitForTimeout(150);
    // ---------- 0.16.0: Castle, Tennis, 180 Around the Clock ----------
    await setup('castle', ['pa', 'pb'], { caGoal: 10 }); await start();
    const [na, nb] = (await lastGame()).config.numbers;
    await throwD(`T${na} T${na} ${nb}`); await throwD(`T${nb} D${na} -`); await shot('castle');
    ok(`${tag} Castle: Anna 4 Steine, Ben 3`, (await page.$$('.board .lives')).length === 2 && (await page.$$('.board .pcard:nth-child(1) .lives i.on')).length === 4 && (await page.$$('.board .pcard:nth-child(2) .lives i.on')).length === 3);
    await throwD(`T${na} T${na}`); await page.waitForTimeout(150);
    ok(`${tag} Castle: Anna gewinnt`, (await page.textContent('.overlay')).includes('Anna'));
    await page.click('.overlay [data-a="nav"]'); await page.waitForTimeout(150);
    await setup('tennis', ['pa', 'pb', 'pc']);
    ok(`${tag} Tennis: drei Spieler gesperrt`, await page.$eval('[data-a="start"]', (b) => b.disabled));
    await setup('tennis', ['pa', 'pb'], { tnSet: 'short', tnAce: 1 }); await start();
    ok(`${tag} Tennis: linke Hälfte markiert`, (await page.$$('.pad .key.tgt')).length === 9 && (await page.textContent('.g-round')).includes('links')); await shot('tennis');
    await throwD('11 T11 8'); await page.waitForTimeout(80); await shot('tennis2');
    ok(`${tag} Tennis: 4 zu schlagen`, (await page.textContent('.g-round')).includes('11') && (await page.textContent('.g-round')).includes('4'), await page.textContent('.g-round'));
    await throwD('T11 D11'); ok(`${tag} Tennis: Punkt für Ben`, (await page.textContent('.flash')).includes('Ben') && (await page.textContent('.board .pcard:nth-child(2) .p-rem')).trim() === '15');
    await throwD('D6 D11 D6'); ok(`${tag} Tennis: 40 zu 15`, (await page.textContent('.board .pcard:nth-child(1) .p-rem')).trim() === '40');
    await throwD('- -'); await throwD('- -'); await shot('tennis-deuce');
    ok(`${tag} Tennis: Einstand aufs Bull`, (await page.textContent('.g-round')).includes('Einstand') && (await page.$$('.pad .key.tgt')).length >= 1, await page.textContent('.g-round'));
    await throwD('BULL BULL BULL'); ok(`${tag} Tennis: Spiel für Anna, Ben schlägt auf`, (await page.textContent('.board .pcard:nth-child(2)')).includes('Aufschlag'));
    await page.goBack(); await page.waitForTimeout(150);
    await setup('atc180', ['pa', 'pb'], { a1Freeze: 1, a1Bull: 0 }); await start();
    await throwD('T1 1 D1 - - -'); await page.waitForTimeout(80); await shot('atc180');
    ok(`${tag} 180: Anna 5 Punkte, Ben eingefroren, Anna wirft weiter`, (await page.textContent('.board .pcard:nth-child(1) .p-rem')).trim() === '5' && (await page.textContent('.board .pcard:nth-child(2)')).includes('Eingefroren') && Boolean(await page.$('.board .pcard:nth-child(1).active')));
    await page.goBack(); await page.waitForTimeout(150);
    // Teams: Jeder Modus startet mit vier Spielern, drei Runden, Brett passt in die Breite
    bad = [];
    for (const m of modes) {
      try {
        await setup(m, ['pa', 'pb', 'pc', 'pd'], { teams: 1 }); await start();
        const h1 = await page.textContent('.board');
        if (!h1.includes('Anna') || !h1.includes('Carla')) bad.push(m + ':Namen');
        for (let i = 0; i < 9 && !(await page.$('.overlay')); i++) {
          const k = await page.$('[data-a="dart"][data-v="5"]') || await page.$('[data-a="dart"][data-v="0"]');
          await k.click(); await page.waitForTimeout(45);
        }
        await shot('team-' + m);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad.push(m + ':zu breit');
        await page.goBack(); await page.waitForTimeout(120);
      } catch (e) { bad.push(m + ':' + e.message.split('\n')[0]); await page.goto(URL); await page.waitForSelector('.foot'); }
    }
    ok(`${tag} Teams: ${modes.length} Modi mit vier Spielern`, bad.length === 0, bad.join(' | '));
    await setup('scram', ['pa', 'pb'], { teams: 1 });
    ok(`${tag} Teams: zwei Spieler gesperrt mit Hinweis`, await page.$eval('[data-a="start"]', (b) => b.disabled) && (await body()).includes('Spielweise'));
    await setup('killer', ['pa', 'pb', 'pc', 'pd']); await start();
    ok(`${tag} Killer im Team: eine Zahl je Team`, (await lastGame()).config.numbers.length === 2);
    await page.goBack(); await page.waitForTimeout(150);
    await setup('x01', ['pa', 'pb'], { teams: 0 }); await page.goBack(); await page.waitForTimeout(150);
    // Daten: Einstellungen da, alte Speicher-Karte weg (Warnung nur bei nicht dauerhaftem Speicher)
    await page.click('[data-a="nav"][data-v="data"]'); await page.waitForTimeout(150);
    const dt = await page.textContent('body');
    ok(`${tag} Daten: Einstellungen mit Score-Ansage`, dt.includes('Score-Ansage') && await page.$('[data-change="speech"]') !== null);
    const persisted = await page.evaluate(() => navigator.storage.persisted());
    ok(`${tag} Daten: Speicher-Karte nur als Warnung`, persisted ? !dt.includes('Speicher nicht dauerhaft') : dt.includes('Speicher nicht dauerhaft'), `persisted=${persisted}`);
    await page.click('[data-change="speech"]'); await page.waitForTimeout(100);
    ok(`${tag} Score-Ansage bleibt gespeichert`, await page.evaluate(() => JSON.parse(localStorage.getItem('oche.prefs')).speech === true));
    await page.screenshot({ path: `/tmp/oche-data-${tag}.png`, fullPage: true });
    ok(`${tag} keine Konsolenfehler`, errors.length === 0, errors.join(' | '));
    await ctx.close();
    await tourCheck(browser, { w, h, locale: 'de-DE', tag });
  }

  // ---------- 0.13.0: Englisch, 0.16.0: Spanisch ----------
  for (const L of [
    { tag: 'EN', code: 'en', locale: 'en-GB', word: 'New game' },
    { tag: 'ES', code: 'es', locale: 'es-ES', word: 'Nueva partida' },
  ]) {
    if (PART && PART !== L.tag) continue;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: L.locale });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const tag = L.tag;
    await page.goto(URL); await page.waitForSelector('.foot');
    // Deutsche Spuren: Umlaute, deutsche Anführungszeichen, häufige Wörter. Namen der Testspieler sind neutral.
    const home = await page.textContent('body');
    ok(`${tag} Gerätesprache: Startseite übersetzt`, home.includes(L.word) && /Versi[oó]n /.test(home) && home.includes(VERSION) && !germanIn(home), germanIn(home));
    await supportCheck(page, tag, { EN: ['/en/legal-notice/', '/en/privacy/'], ES: ['/es/aviso-legal/', '/es/privacidad/'] }[tag]);
    { const g = germanIn(await page.textContent('body')); ok(`${tag} Daten-Seite übersetzt`, !g, g); }
    await page.goto(URL); await page.waitForSelector('.foot');
    ok(`${tag} html lang=${L.code}`, await page.evaluate(() => document.documentElement.lang) === L.code);
    await page.evaluate(async () => {
      const db = await new Promise((r, j) => { const q = indexedDB.open('oche'); q.onsuccess = () => r(q.result); q.onerror = j; });
      const put = (o) => new Promise((r, j) => { const t = db.transaction('players', 'readwrite'); t.objectStore('players').put(o); t.oncomplete = r; t.onerror = j; });
      const now = Date.now();
      await put({ id: 'pa', name: 'Anna', color: '#e5484d', archived: false, createdAt: now, updatedAt: now });
      await put({ id: 'pb', name: 'Ben', color: '#30a46c', archived: false, createdAt: now, updatedAt: now });
    });
    await page.reload(); await page.waitForSelector('.foot');
    await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(150);
    const modes = await page.$$eval('[data-a="setup"][data-k="mode"]', (b) => b.map((x) => x.dataset.v));
    const bad = [];
    for (const m of modes) {
      try {
        if (!(await page.$('[data-a="setup"][data-k="mode"]'))) { await page.click('[data-a="nav"][data-v="setup"]'); await page.waitForTimeout(100); }
        await page.click(`[data-a="setup"][data-k="mode"][data-v="${m}"]`); await page.waitForTimeout(60);
        for (const id of ['pa', 'pb']) if (!(await page.$(`[data-a="togglePlayer"][data-v="${id}"].on`))) await page.click(`[data-a="togglePlayer"][data-v="${id}"]`);
        await page.waitForTimeout(60);
        let g = germanIn(await page.textContent('main'));
        if (g) bad.push(`${m} Setup ${g}`);
        await page.click('[data-a="help"]'); await page.waitForTimeout(80);
        g = germanIn(await page.textContent('dialog'));
        if (g) bad.push(`${m} Regeln ${g}`);
        await page.click('dialog .btn.primary'); await page.waitForTimeout(60);
        await page.click('[data-a="start"]'); await page.waitForTimeout(150);
        g = germanIn(await page.textContent('body'));
        if (g) bad.push(`${m} Brett ${g}`);
        for (let i = 0; i < 4; i++) {
          if (await page.$('.overlay')) break; // Blind Killer: Ist die ausgeloste Zahl die 5, ist das Spiel nach drei Doppeln vorbei
          const k = await page.$('[data-a="dart"][data-v="5"]:not([disabled])') || await page.$('[data-a="dart"][data-v="0"]:not([disabled])');
          if (k) { await k.click(); await page.waitForTimeout(70); }
        }
        g = germanIn(await page.textContent('body'));
        if (g) bad.push(`${m} nach Darts ${g}`);
        if (await page.$('.overlay [data-a="undo"]')) { await page.click('.overlay [data-a="undo"]'); await page.waitForTimeout(80); }
        await page.click('[data-a="gameMenu"]'); await page.waitForTimeout(60);
        g = germanIn(await page.textContent('dialog'));
        if (g) bad.push(`${m} Menü ${g}`);
        await page.click('dialog [value="x"]'); await page.waitForTimeout(60);
        await page.goBack(); await page.waitForTimeout(120);
      } catch (e) { bad.push(m + ':' + e.message.split('\n')[0] + ' ' + (e.message.match(/waiting for [^\n]*/) || [''])[0]); await page.screenshot({ path: `/tmp/oche-${L.code}-fail-${m}.png` }); await page.goto(URL); await page.waitForSelector('.foot'); }
    }
    ok(`${tag} ${modes.length} Modi übersetzt (Setup, Regeln, Brett, Menü)`, bad.length === 0 && modes.length >= 37, bad.join(' | '));
    await page.screenshot({ path: `/tmp/oche-${L.code}-home.png` });
    for (const v of ['players', 'stats', 'results', 'data']) {
      await page.click(`[data-a="nav"][data-v="${v}"]`); await page.waitForTimeout(150);
      const g = germanIn(await page.textContent('body'));
      ok(`${tag} Seite ${v} übersetzt`, !g, g);
      await page.screenshot({ path: `/tmp/oche-${L.code}-${v}.png`, fullPage: true });
      await page.goBack(); await page.waitForTimeout(120);
    }
    // Sprachwechsel unter Daten: lädt neu, bleibt gespeichert
    await page.click('[data-a="nav"][data-v="data"]'); await page.waitForTimeout(150);
    await Promise.all([page.waitForEvent('load'), page.selectOption('[data-change="lang"]', 'de')]);
    await page.waitForSelector('.foot');
    ok(`${tag} Wechsel auf Deutsch`, (await page.textContent('body')).includes('Neues Spiel') && await page.evaluate(() => localStorage.getItem('oche.lang')) === 'de');
    await page.reload(); await page.waitForSelector('.foot');
    ok(`${tag} Deutsch bleibt nach Neuladen`, (await page.textContent('body')).includes('Neues Spiel'));
    ok(`${tag} keine Konsolenfehler`, errors.length === 0, errors.join(' | '));
    await ctx.close();
    await tourCheck(browser, { w: 1280, h: 800, locale: L.locale, tag, german: germanIn });
  }
  await browser.close();
  } catch (e) { console.log('ABBRUCH', e.message.split('\n').slice(0, 4).join(' | '), (e.stack.match(/check-browser\.cjs:\d+/g) || []).join(' ')); }
  console.log(results.filter((r) => r[0] === 'OK ').length + ' / ' + results.length);
  process.exit(results.every((r) => r[0] === 'OK ') ? 0 : 1); // nach einem Abbruch ist der Browser noch offen, sonst endet der Lauf nie
})();
