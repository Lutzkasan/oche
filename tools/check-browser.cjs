// Browserprüfung (ab 0.10.0, Bots, War-Punktwert, Farben und Einstellungen ab 0.11.0, Teams und Bot-Farbe ab 0.12.0,
// Englisch ab 0.13.0: alle Modi auf Englisch ohne deutsche Wörter, Sprachwechsel, Tic-Tac-Toe-Felder und Follow mit kleinem Single ab 0.14.0,
// English Cricket, Football und Teams in allen Modi ab 0.15.0): Fußzeile, Statistik je Leg und je Startwert, Zurück-Geste, D/T-Vorwahl,
// Gallery mit eigenen Zielen, Regression aller Modi (Start, Dart, Undo, Zurück), Konsolenfehler. Quer und hoch.
const { chromium } = require('playwright');
// Aufruf: _site mit python3 -m http.server 8765 ausliefern, dann node tools/check-browser.cjs [URL]
// Braucht Playwright mit Chromium (in der Sitzungsumgebung vorinstalliert). Läuft nicht im GitHub-Workflow.
const URL = process.argv[2] || "http://127.0.0.1:8765/";
const results = [];
const ok = (name, cond, extra = '') => { const r = [cond ? 'OK ' : 'FAIL', name, extra]; results.push(r); console.log(r.join('  ')); };
(async () => { try {
  const browser = await chromium.launch();
  for (const [w, h] of [[1280, 800], [800, 1280]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-DE' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(URL);
    await page.waitForSelector('.foot');
    const tag = `${w}x${h}`;
    ok(`${tag} Fußzeile 0.15.0`, (await page.textContent('.foot')).includes('0.15.0'));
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
    ok(`${tag} Regression ${modes.length} Modi (Start, Dart, Undo, Zurück)`, bad.length === 0 && modes.length >= 33, bad.join(' | '));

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
  }

  // ---------- 0.13.0: Englisch ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-GB' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const tag = 'EN';
    await page.goto(URL); await page.waitForSelector('.foot');
    // Deutsche Spuren: Umlaute, deutsche Anführungszeichen, häufige Wörter. Namen der Testspieler sind neutral.
    const GERMAN = /[äöüÄÖÜß„]|\b(und|mit|ohne|nicht|Runde|Runden|Leben|Ziel|Treffer|Zahl|Spieler|Spiel|Spiele|zurück|Punkte|Stechen|Quote|Geschafft|Daneben|Fertig|Noch|von|bis|je|Einstellungen|Regeln)\b/;
    const germanIn = (t) => { const m = t.match(GERMAN); return m ? `…${t.slice(Math.max(0, m.index - 30), m.index + 30)}…` : ''; };
    const home = await page.textContent('body');
    ok(`${tag} Gerätesprache Englisch: Startseite englisch`, home.includes('New game') && home.includes('Version 0.15.0') && !germanIn(home), germanIn(home));
    ok(`${tag} html lang=en`, await page.evaluate(() => document.documentElement.lang) === 'en');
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
      } catch (e) { bad.push(m + ':' + e.message.split('\n')[0] + ' ' + (e.message.match(/waiting for [^\n]*/) || [''])[0]); await page.screenshot({ path: `/tmp/oche-en-fail-${m}.png` }); await page.goto(URL); await page.waitForSelector('.foot'); }
    }
    ok(`${tag} ${modes.length} Modi englisch (Setup, Regeln, Brett, Menü)`, bad.length === 0 && modes.length >= 33, bad.join(' | '));
    await page.screenshot({ path: '/tmp/oche-en-home.png' });
    for (const v of ['players', 'stats', 'results', 'data']) {
      await page.click(`[data-a="nav"][data-v="${v}"]`); await page.waitForTimeout(150);
      const g = germanIn(await page.textContent('body'));
      ok(`${tag} Seite ${v} englisch`, !g, g);
      await page.screenshot({ path: `/tmp/oche-en-${v}.png`, fullPage: true });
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
  }
  await browser.close();
  } catch (e) { console.log('ABBRUCH', e.message.split('\n')[0]); }
  console.log(results.filter((r) => r[0] === 'OK ').length + ' / ' + results.length);
})();
