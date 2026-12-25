# Darthur – Dart Counter

Bis 0.19.1 hieß die App Oche. Repository, Adresse (`/oche/`) und die internen Speichernamen heißen weiter `oche`, damit Spieldaten, Installation und alte Sicherungen erhalten bleiben.

Web-App (PWA) für das Android-Tablet: X01 und Cricket sowie 35 Party- und Trainingsspiele, Spielerprofile, Statistik und Export/Import für den Gerätewechsel. Jeder Modus erklärt seine Regeln in der App (Knopf „Regeln" im Setup und im Spielmenü ☰). Läuft nach der Installation offline, im Hoch- und im Querformat (quer mit zweispaltigen Seiten).

Eine „Runde" sind die drei Darts eines Spielers (im Turnierdarts „Aufnahme"). In den Rundenspielen wirft jeder Spieler genau eine Runde je Ziel, 121 und Shooting Gallery zählen stattdessen „Versuche".

## Auf das Tablet bringen (GitHub Pages, kostenlos)

1. Auf github.com ein Konto anlegen.
2. **+ → New repository**. Name `oche`, **Public**, nichts anhaken, **Create repository**.
3. **Settings → Pages → Build and deployment → Source: GitHub Actions** wählen.
4. Zurück zu **Code**, Link **uploading an existing file**. Den *Inhalt* des Ordners `oche` hineinziehen (nicht den Ordner selbst). **Commit changes**.
5. Prüfen, ob `.github/workflows/deploy.yml` im Repository liegt. Beim Hochladen per Ziehen aus dem Windows-Explorer in Firefox kam der Ordner `.github` nicht an, alle anderen schon (Ursache nicht geklärt, vermutlich lässt der Browser-Upload Ordner mit Punkt aus). Dann: **Add file → Create new file**, Name `.github/workflows/deploy.yml` (mit Punkt am Anfang, jedes `/` legt einen Ordner an), Inhalt aus der Datei kopieren, **Commit changes**.
6. Reiter **Actions**: Der Lauf „Deploy" muss grün werden (1 bis 2 Minuten). Die Adresse steht danach unter **Settings → Pages**, z. B. `https://DEINNAME.github.io/oche/`.
7. Auf dem Tablet die Adresse in **Chrome** öffnen, **⋮ → Zum Startbildschirm hinzufügen → Installieren**.

## Updates

1. Geänderte Dateien im Repository hochladen (gleiche Namen überschreiben), **Commit changes**. Neue Dateien in Unterordnern (z. B. `js/rules/golf.js`) im passenden Ordner hochladen: Ordner im Repository öffnen, dann **Add file → Upload files**.
2. GitHub prüft die Regeln (`test/`), baut die Seite (`tools/build.mjs`) und veröffentlicht sie. Cache-Version und Dateiliste des Offline-Caches entstehen dabei automatisch aus dem Inhalt. Nichts mehr von Hand hochzählen.
3. Schlägt ein Test oder die Dateiprüfung fehl, wird der Lauf rot und die alte Version bleibt online. Häufigste Ursache: Eine neue Datei fehlt. Die Meldung im Lauf nennt sie.
4. Liegt eine neue Version bereit, zeigt die App das auf der Startseite: „Neue Version verfügbar“ mit dem Knopf **Aktualisieren** (bis 0.19.3 auch im Spiel, über den Tasten). Die Fußzeile zeigt den Build, der gerade läuft.

## Startseite

Die Startseite zeigt nur laufende Spiele. Beendete Spiele stehen unter der Kachel **Ergebnisse**, neueste zuerst, mit gewonnenen Legs bzw. Sets je Spieler. Die Kacheln: Neues Spiel, Turnier (ab 0.17.0), Training (ab 0.19.0), Spieler, Statistik, Daten, Ergebnisse. Ein laufendes Turnier steht über den laufenden Spielen.

**Zurück-Geste** (ab 0.10.0): Von jeder Seite und aus dem Spiel führt die Geste zur Startseite, ein offener Dialog schließt sich. Auf der Startseite verlässt sie die App. Ein laufendes Spiel bleibt gespeichert, die Geste nimmt keinen Dart zurück.

**Doppel/Triple-Vorwahl** (ab 0.10.0): In Spielen, in denen nur Doppel bzw. Triple zählt (Doppel-Training, Bob's 27, Blind Killer, Chase the Dragon, Killer „Nur Doppel“, Around the Clock „Nur Doppel“/„Nur Triple“), ist die Taste schon gewählt. Ein Single: erst die Taste abwählen, dann die Zahl. Die Vorwahl kommt mit jedem Dart wieder. Die Taste 25 gibt immer 25, das Bull hat seine eigene Taste.

**Volle Bretter** (ab 0.19.4): Passen die Spielerkarten nicht aufs Brett, werden sie schrittweise kleiner. Reicht das nicht, scrollt das Brett, und die Karte der Person am Zug bleibt im Bild. Das gilt auch am Handy, hoch und quer, dort bleiben alle Tasten erreichbar.

## Spiele

Das Modusmenü gruppiert in Klassiker, Party und Training. Die vollständigen Regeln stehen in der App und in `js/help.js`, die Regellogik in `js/rules/`.

| Gruppe | Spiel | Kennzahl in der Statistik |
|---|---|---|
| Klassiker | X01 (301–1001, Single/Double/Master In und Out) | 3-Dart-Ø, First 9, Checkout-Quote, Doppelquote |
| Klassiker | Cricket (Standard, Cut-Throat, je mit 15–20 oder Zufallszahlen) | MPR |
| Party | Killer | Ø Darts bis Killer, genommene Leben |
| Party | Blind Killer | Doppeltreffer, genommene Leben |
| Party | Tic-Tac-Toe (genau 2 Spieler) | Trefferquote, Ø Felder je Leg |
| Party | Hare and Hounds (2–4 Spieler) | Trefferquote, Siege als Hase und als Hund |
| Party | Follow the Leader | Ziel getroffen je Versuch, verlorene Leben |
| Party | Knockout | Ø Runde, Striche |
| Party | Gotcha | 3-Dart-Ø, Gotchas |
| Party | Mickey Mouse | MPR |
| Party | Shove Ha'penny | MPR |
| Party | Shanghai | Ø Punkte je Runde, Shanghais |
| Party | Halve-It | Ø und bester Endstand, Halbierungen |
| Party | Bermuda Triangle | Ø und bester Endstand, Halbierungen |
| Party | Golf | Ø Schläge je Loch, beste Runde, Hole in One |
| Party | Nine Lives | Trefferquote, verlorene Leben |
| Party | Baseball | Ø und beste Runs, Ø Runs je Inning, perfekte Innings |
| Party | Fives (Fifty-One by Fives) | Ø Punkte je Runde, teilbare Runden, Busts |
| Party | Steeples | Trefferquote, Rückschritte |
| Party | War (ab 2 Spielern) | Ø Felder bzw. Ø Punkte je Leg, Eroberungen, Rückeroberungen |
| Party | Scram (genau 2 Spieler) | Ø Punkte als Scorer, Ø Darts als Stopper |
| Party | English Cricket (genau 2 Spieler) | Ø Runs je Schlagrunde, beste Schlagrunde, Darts je Wicket |
| Party | Football | Torquote, Darts bis zum Ball, bestes Leg |
| Party | Castle (ab 2 Spielern) | Ø Steine je Runde, abgerissene Steine, bestes Leg |
| Party | Tennis (genau 2 Spieler) | Punkte bei Aufschlag und Rückschlag, Asse, Doppelfehler |
| Party | High / Low (ab 2 Spielern) | Vorgabe geschafft, verlorene Leben |
| Party | Snooker (15 Rote oder kurz mit 9 Roten) | Ø und beste Punkte, höchstes Break, Fouls |
| Training | Around the Clock (aufsteigend, absteigend, zufällig) | Trefferquote, bestes Leg |
| Training | 180 Around the Clock | Ø und beste Punkte, Ø je Runde, Triple-Quote |
| Training | Doppel-Training | Darts je Doppel |
| Training | Chase the Dragon | Trefferquote, bestes Leg |
| Training | Bob's 27 | Ø und bester Endstand, Doppelquote |
| Training | 121 | höchstes Ziel, Checkout-Quote, Ø Darts je Check |
| Training | Checkout-Trainer (ab 0.19.0) | Checkout-Quote gesamt, je Stufe und je Rest, Ø Darts je Check |
| Training | Shooting Gallery | Ø Punkte, Checkout-Quote, Ø Darts je Check |
| Training | Count-Up | Ø und beste Punkte, Ø je Runde |
| Training | JDC Challenge | Ø Gesamt, Teilsummen, Stufe White bis Black |

### Regelquellen und Optionen

Wo sich Quellen widersprechen, ist die Abweichung eine Setup-Option. Wo keine Quelle etwas sagt, steht die gewählte Regel in der Regeldatei.

- Cricket mit Zufallszahlen: sechs ausgeloste Zahlen und Bull, sonst wie Standard (DARTSLIVE „Random Cricket"). ANNAHME: ausgelost aus 1–20, DARTSLIVE nennt keinen Bereich. Mit Cut-Throat kombinierbar.
- Around the Clock, Reihenfolge: aufsteigend, absteigend mit Bull zuerst, zufällig mit Bull an beliebiger Stelle (dartcounter.net). D/T springt nie über Bull hinweg.
- Tic-Tac-Toe: 1 Treffer je Feld (darts501, World Dolf Federation) oder 4 Marks (Phoenix, Granboard, Arachnid). Volles Raster ohne Reihe: mehr Felder gewinnt (Phoenix) oder Unentschieden (WDF, ab 0.14.0, das Leg zählt für niemanden). Felder ab 0.14.0: Zahlen, fest nach WDF/dolfdarts (T9, kleine 14, D2 / T5, Bull, kleine 17 / große 6, T7, D1) oder ausgelost (acht Zahlen mit Triple, Double, kleinem oder großem Single). Bei festen und ausgelosten Feldern zählt nur das genaue Feld.
- Hare and Hounds: Hunde starten auf 5 (Darts Corner, WDF) oder 12 (darts501). Double/Triple 1 Feld (WDF) oder 2/3 Felder (Tiny Monkey). Einholen (WDF) oder Überholen (darts501). Ab 0.14.0 hält die Statistik die Strecke des Hasen fest (darts501: „record the distance the hare travelled“). Eine Punktwertung nach Abstand kennen die Quellen nicht.
- Follow the Leader: Standard ist die Kneipenregel „erster Treffer": Der erste Treffer legt das Ziel fest und beendet die Runde. Wer das Ziel trifft und noch Darts hat, legt mit dem nächsten Treffer neu fest, sonst bleibt das Ziel stehen. Als Option „letzter Dart" nach darts501 und Darts Corner. 3 oder 5 Leben. Kommt das eigene Ziel zurück, darf der Setzer es versuchen oder mit der Taste „Passen" aussetzen (darts501, ab 0.8.1). Ab 0.14.0 Option „Single: klein und groß getrennt“ (darts501, Darts Corner „big single“).
- Chase the Dragon: 1 oder 3 Durchgänge (darts501 „Three-headed Dragon").
- Golf: Schlagtabelle D1/T2/S3/5 (GLD Products) oder D1/T3/S4/5 (darthelp). Letzter Dart mit Aufhören (beide Quellen) oder bester Dart. Stechen über weitere Löcher, die Quellen schweigen dazu.
- Knockout: Vorwerfer schlagen (Darts Corner) oder Höchstwert des Legs (darts501), 3 oder 5 Striche.
- Nine Lives: 3 Leben (darts501, darthelp) oder 9 (Darts Corner).
- Blind Killer: Zahlen sichtbar, Besitzer verdeckt (darts501). 3 oder 5 Leben, Triple zählt nicht oder kostet 2 (Tiny Monkey).
- Mickey Mouse: Doppel-/Triple-Feld ja/nein (darts501), beliebige Reihenfolge oder der Reihe nach (Darts Corner), mit Punkten (darts501). Mit Punkten zählt auf Doppel- und Triple-Feld der Wert des Darts (ab 0.8.1, ANNAHME: darts501 nennt keinen Wert). Bis 0.8.0 brachten diese Felder nie Punkte.
- Bermuda Triangle: Folge 12, 13, 14, Doppel, 15, 16, 17, Triple, 18, 19, 20, 25, Bull (darthelp). Abrunden voreingestellt, Aufrunden wählbar. Tiny Monkey beschreibt unter dem Namen ein anderes Spiel, das nicht eingebaut ist.
- Gotcha: Ziel 201/301/501, Überwerfen Bust (WDF, darthelp) oder Rest zurück (darthelp, Arachnid), Finish beliebig oder Doppel (WDF).
- Shove Ha'penny: Bull mit (darts501) oder ohne (WDF). Überzählige Marks gehen an einen Gegner, der das Feld braucht (beide).
- JDC Challenge: Standard (WDF, GoDartsPro) oder Lang mit 5 Durchgängen (mydartpfeil).
- Checkout-Trainer (ab 0.19.0): eigenes Spiel ohne Regelquelle. Darthur gibt einen Rest vor, dafür hast du eine Runde, Double Out. 10 oder 20 Aufgaben, leicht (2–40), mittel (41–100), schwer (101–170) oder gemischt. Alle Spieler bekommen dieselben Reste. Meiste Checks gewinnen, bei Gleichstand Stechen. Etwa die Hälfte der Aufgaben sind Problemzahlen (siehe Training).
- Shooting Gallery: Ab 0.10.0 Option „Ziele: 121–130 / Eigene“ (Wunsch des Nutzers). Eigene: bis zu 20 Ziele von 2 bis 501 über ein Ziffernfeld im Setup, gespielt in dieser Reihenfolge, Stechen mit dem letzten Ziel + 1 (ANNAHME). Ø Punkte, Bestwert und Verlauf zählen nur Spiele mit 121–130 (ANNAHME), die Checkout-Quote alle.
- Shooting Gallery: Punktetabelle nach GoDartsPro. Ab 0.8.0 zwei Optionen (Wunsch aus dem Tablet-Test): Überwerfen „Checkt“ (Vorgabe, 0 oder drunter reicht) oder „Bust“ (genau 0, bis 0.8.1 „Ziel: 0 oder drunter / Genau auf 0“ beschriftet), Finish „Beliebig“ (Vorgabe), Double Out oder Master Out. Der Dart, der checkt, muss die Finish-Regel erfüllen, sonst Bust wie in X01. Spiele bis 0.7.1 rechnen weiter mit Double Out auf genau 0. UNSICHER: Ob die Quelle ein Doppel verlangt, ist nicht nachgeprüft.
- Baseball: 9 Innings, Inning n zählt nur die n, Single/Double/Triple = 1/2/3 Runs, nicht mit der Inning-Nummer malgenommen (GLD Products, darts501, dartspiks). Gleichstand: Extra-Innings auf Bull mit 25 = 1 und Bull = 2 (darts501, dartspiks) oder weiter mit 10, 11 … (GLD als zweite Möglichkeit). Option „7th Inning Catch": ohne Run im 7. Inning halbiert (darts501, getgamesgo). ANNAHME: abgerundet.
- Fives: Summe ÷ 5, nur wenn durch 5 teilbar, ein Dart daneben macht die Runde ungültig (darts501, darthelp, dolfdarts). Ziel 51 (darthelp, dolfdarts, darting.com) oder 50/100 (darts501, darts-uk). Überwerfen: Bust (darthelp, dolfdarts) oder Erreichen reicht (ANNAHME für darts501/darts-uk, die das nicht regeln). Double/Triple voll (darts501, darthelp) oder wie Single (darts-uk). Ab 0.8.1 endet die Runde mit Bust, sobald ein Dart über das Ziel bringt (Wunsch aus dem Tablet-Test). Nicht eingebaut: feste Rundenzahl (Tiny Monkey).
- Steeples: einzige Quelle Tiny Monkey. Kurs 1–20 und Bull, Double überspringt eine Zahl, Triple zwei, Treffer außer der Reihe → zurück. Was „zurück auf die vorige Zahl" heißt, ist offen: ein Feld zurück, zurück auf den Rundenbeginn oder ohne Strafe. Vorgabe ab 0.8.0 ist die Hausregel „Runde ohne Treffer“: Fehltreffer kosten nichts, nur eine Runde ganz ohne Treffer aufs Ziel kostet ein Feld. Die strenge Regel dauert am Brett zu lange. Steeplechase (darthelp, GLD, dartbase) ist ein anderes Spiel und nicht eingebaut.
- War „Wertung“ (ab 0.11.0, Wunsch des Nutzers): „Felder zählen“ wie bisher oder „Punktwert“: Jedes gehaltene Feld zählt seine Zahl, Bull 25. Gilt für beide Spielarten. Spiele ohne diese Angabe zählen Felder.
- War: einzige Quelle Tiny Monkey. Felder 15–20 + Bull oder 1–20 + Bull, erobern mit 3 Marks oder 1 Treffer. Ab 0.9.0 zweite Spielart „Runden“ (Regel des Nutzers): 10 bis 30 Runden je Spieler, auf jedem Feld sammelt jeder Treffer (Marks oder Treffer), das Feld gehört dem mit den meisten, Gleichziehen reicht nicht. Am Ende gewinnen die meisten Felder, Gleichstand → Extra-Runden nur für die Gleichen an der Spitze. Stärke und Rückeroberung zählen Single 1, Double 2, Triple 3, ab 0.8.1 auch bei „1 Treffer“ (Wunsch aus dem Tablet-Test). Annahmen zu Stärke, Rückeroberung, Ende und Gleichstand stehen in `js/rules/war.js`. DartoUSA beschreibt unter „War" eine Killer-Variante, nicht eingebaut.
- Follow the Leader ohne Passen (ab 0.9.0, Wunsch des Nutzers): Option „Eigenes Ziel kommt zurück: Muss werfen“. Der Setzer verliert beim Verfehlen ein Leben, das Ziel bleibt stehen, bis es jemand trifft.
- Count-Up: 8 Runden, jeder Dart zählt (DARTSLIVE, darthelp). ANNAHME: Bull 25/50 wie am Steeldart-Brett, Gleichstand → Stechen.
- High / Low (darthelp): Vorlage mit zwei Darts, danach übertreffen (High) bzw. unterbieten (Low), gleich reicht nicht, sonst Leben weg, 3 Leben. Low: Bull −50, 25 −25, daneben +25. Varianten der Quelle als Optionen: genau um 1 geschafft gibt ein Leben zurück, 180 kostet ein Leben außer gegen 177. ANNAHME: Wer das Leg anwirft, legt vor.
- Snooker 15 Rote (darts501): Rote 1–15, Farben 16–20 und Bull als Schwarz. Rote werden eingelocht, das Break läuft über mehrere Runden (darts501, Darts Corner). Fouls nach darts501, Option „Mit Ansage“ (Farbe vor dem Dart antippen) oder „Ohne Ansage“. Snooker kurz (Tiny Monkey): Rote 1–9, Farben 10–15, Bull 8, 1 bis 15 Runden. Annahmen in `js/rules/snooker.js`.
- Scram: 1–20 + Bull (GLD, dolfdarts, china-tungsten-dart) oder nur 1–20 (darts501 und darts-uk als „Scam", dartspiks). Jeder Treffer des Stoppers schließt die Zahl. Gleichstand: je ein Dart aufs Bull (dolfdarts). ANNAHME: Bull schlägt 25 schlägt den Rest, weil die Eingabe keinen Abstand kennt.
- English Cricket (ab 0.15.0): Der Batter bekommt nur, was über 40 je Runde liegt, als Runs. Für den Bowler nimmt 25 ein Wicket, Bull zwei. 10 Wickets (dolfdarts, GLD, darting.com, Wikipedia, Darts Corner) oder 11 (darts501, darts-uk). Ein Innings je Seite (dolfdarts, GLD) oder zwei (darts501, darts-uk). Bull beim Schlagen zählt Punkte (dolfdarts) oder kostet Wickets (darts501, darts-uk). Variante „Jeder Punkt“ (darts501). Gleichstand ist ein Unentschieden (dolfdarts). ANNAHMEN: Wer das Leg anwirft, schlägt zuerst. Im letzten Innings gewinnt der Batter, sobald er vorn liegt. Mit „Kostet Wickets“ bringt das Bull keine Punkte.
- Football (ab 0.15.0): Bull bringt den Ball, danach ist jedes Doppel ein Tor, zuerst 10 Tore (darts501, darts-uk, Darts Corner). Option zweimal 25 statt Bull (darts501, darts-uk). 5 Tore sind eine kürzere Fassung ohne Quelle. ANNAHME: Das Bull zum Ballgewinn ist kein Tor. „American Football“ (GLD) ist ein anderes Spiel.
- Castle (ab 0.16.0): Treffer auf die eigene Zahl bauen 1, 2 oder 3 Steine, Treffer auf fremde Zahlen reißen genauso viele ab, nie unter 0, zuerst 15 (darthelp). Die Quelle lässt die Zahl mit der schwachen Hand werfen, Darthur lost sie je Leg aus. 10 Steine sind eine kürzere Fassung ohne Quelle.
- Tennis (ab 0.16.0): Hälften links und rechts, 20 und 3 als Netz, Ass mit Doppel beim ersten Dart, 40:40 aufs Bull bis 3 (darts501, dolfdarts). Punktverlust, wenn die ersten beiden Aufschlag-Darts die Hälfte verfehlen (darts501, darthelp). Satz kurz: zuerst 4 Spiele, Tiebreak bei 3:3 bis 3. Satz lang: zuerst 6 mit zwei Vorsprung, Tiebreak bei 6:6 bis 7 (darts501). dolfdarts spielt den kurzen Tiebreak bis 7. „Ohne Ass“ nach dolfdarts. ANNAHMEN: Beim Bull ist nur die 50 mit dem ersten Dart ein Ass, auf Bull gibt es keinen Doppelfehler, wer das Leg anwirft, schlägt zuerst auf.
- 180 Around the Clock (ab 0.16.0): eine Runde je Zahl 1 bis 20, Triple 3, Single und Double 1 (darts501, dolfdarts). Optionen: 21. Runde aufs Bull mit 3 und 1 Punkt (dolfdarts), Runde ohne Treffer friert den Stand ein (darts501). Gleichstand: Stechen aufs Bull. ANNAHME: Eingefrorene werfen im Stechen mit.

Weitere Details:
- Zufallswerte (Cricket-Zufallszahlen, Around the Clock „Zufällig", Killer- und Blind-Killer-Zahlen, Tic-Tac-Toe-Raster, Halve-It „Zufall", Doppel-Training „Zufällig") werden für jedes Leg neu ausgelost. Das Spiel speichert dafür einen Startwert (`seed`), daraus entstehen die Werte jedes Legs immer gleich. Spiele vor 0.6.1 haben keinen Startwert und behalten ihre Werte für alle Legs.
- Golf und Follow the Leader zeigen eine Taste „Fertig" (in Follow the Leader beim eigenen Ziel „Passen", nicht mit „Muss werfen“). Sie beendet die Runde vor dem dritten Dart, Passen auch ohne Dart, und wird als Stopp-Eintrag gespeichert. Rückgängig nimmt sie zurück.
- Regelversion (ab 0.8.1): Jedes neue Spiel speichert die Regelversion, mit der es angelegt wurde (`config.rv`). Ändert eine spätere App eine Regel, rechnet sie alte Spiele weiter nach den alten Regeln. Spiele bis 0.8.0 haben keine Regelversion und bleiben bei Fives, War und Mickey Mouse beim alten Verhalten. Eine Revanche spielt nach den aktuellen Regeln.
- Regelversion 2 (ab 0.10.0): Im Satzmodus wirft jeden Satz der Nächste an, im Satz wechselt der Anwurf je Leg (vorher je Leg über das ganze Match). Cut-Throat-Cricket: Wer alles zu hat, gewinnt sofort, sobald er die wenigsten Punkte hat, auch durch fremde Würfe (vorher erst mit dem eigenen nächsten Treffer).
- Regelversion 3 (ab 0.19.1, Funde des Testdurchlaufs): Mickey Mouse der Reihe nach mit Punkten: Zugemachte Felder punkten weiter, solange ein Gegner sie offen hat. Gotcha mit Double Out und „Bust“: Bleibt nach dem Dart genau 1 Punkt bis zum Ziel, ist es ein Bust. Checkout-Trainer: Ab der vierten Runde im Stechen kommen leichte Reste (2–40). Tic-Tac-Toe: Ein volles Raster beendet die Runde sofort. Snooker im Team: Entscheidet das wieder aufgesetzte Schwarz das Leg, wirft im nächsten Leg der andere Partner.
- Killer „Ganzes Feld“: Triffst du deine eigene Zahl als Nicht-Killer mit Double oder Triple, macht dich der erste Treffer zum Killer, die übrigen verfallen (Entscheidung des Nutzers).
- Hare and Hounds und Scram vergeben die Rollen nach dem Anwurf: Wer das Leg anwirft, ist Hase bzw. in der ersten Hälfte Stopper. Neues Leg und Revanche tauschen die Rollen.
- Mit einem Spieler heißt das Siegerfenster „Leg beendet" bzw. „Match beendet".

## Bots

Ab 0.11.0 gibt es Bots als Gegner. Unter **Spieler → Neuer Bot** legst du einen an: Name, Stärke 1 bis 100 und auf Wunsch „Passt sich an“. Du kannst beliebig viele Bots mit verschiedenen Stufen anlegen. In Spielerliste, Spielerauswahl, Statistik und am Brett trägt ein Bot ein Roboter-Symbol. Ab 0.12.0 wählst du die Farbe schon beim Anlegen, Ohren und Antenne des Symbols tragen sie.

- **Stärke**: 1 trifft wie ein blutiger Anfänger, 100 wirft auf Weltmeisterniveau. Die Stufen sind linear im 3-Dart-Average im Spiel 501 Double Out verteilt, Stufe 1 etwa 18, Stufe 100 etwa 105. Der Regler zeigt den Average, der zur Stufe gehört.
- **So wirft der Bot**: Er zielt auf ein Feld, der Treffpunkt streut zufällig um den Zielpunkt. Aus Treffpunkt und den genormten Maßen der Scheibe folgt der Dart. Doppelquote, Checkouts und Fehlwürfe kommen alle aus derselben Streuung. Die Streuung je Stufe ist per Simulation geeicht (`tools/calibrate-bot.mjs`).
- **Passt sich an**: Der Bot startet jedes Spiel mit der Stufe, die zum X01-Average seiner menschlichen Gegner aus deren letzten 10 Spielen passt. Ohne solche Spiele gilt die eingestellte Stufe. Die Stufe steht im Spiel fest (`config.botLevels`).
- **Am Brett**: Ist der Bot dran, sind die Tasten gesperrt und er wirft Dart für Dart von selbst. **Pause** hält ihn an. **Zurück** nimmt deinen letzten eigenen Dart zurück und die Bot-Darts danach gleich mit.
- **Alle Spiele**: Der Bot spielt jeden Modus. Eigene Taktik haben X01, 121, Shooting Gallery (Checkout nach Profi-Tabelle), Cricket, Mickey Mouse, Shove Ha'penny, Killer, Blind Killer, Tic-Tac-Toe, War, Follow the Leader, Golf, Fives, Gotcha, Scram, Snooker (mit Ansage) und High / Low. In den Zielfolge- und Rundenspielen zielt er auf das aktuelle Ziel.
- **Statistik**: Bot-Darts zählen wie alle Darts, der Bot hat eine eigene Statistik. Die Gesamtbilanz zeigt die Siege gegen Bots in einer eigenen Kachel.
- **Im Team**: Ein Bot kann Partner in einem Zweierteam sein, auch zwei Bots zusammen.

## Teams

Jedes Spiel geht auf Wunsch in Zweierteams (X01 und Cricket ab 0.12.0, alle anderen ab 0.15.0): im Setup **Spielweise → Zweierteams**. Du brauchst eine gerade Zahl Spieler, mindestens 4. Die Wahl gilt für alle Spiele, bis du sie zurückstellst.

- **Aufteilung**: Die Reihenfolge der Auswahl legt Teams und Wurffolge fest. Wählst du A1, B1, A2, B2, spielen A1 und A2 gegen B1 und B2. Geworfen wird A1, B1, A2, B2. Die Vorschau im Setup zeigt die Teams.
- **Genau zwei Teams**: Tic-Tac-Toe, Scram und English Cricket. Hare and Hounds geht mit zwei bis vier Teams.
- **Leben und Zahlen**: In Killer und Blind Killer hat jedes Team eine Zahl und gemeinsame Leben. Wird einer Killer, ist es auch der Partner. In Knockout, High / Low und Follow the Leader hat das Team gemeinsame Leben.
- **Zusatzrunden**: Ein Break im Snooker und die Extra-Runde in Follow the Leader wirft derselbe Spieler weiter. Im English Cricket schlägt nach dem letzten Wicket der Partner des Bowlers zuerst.
- **Punktestand**: Ein Team hat einen gemeinsamen Stand, etwa Rest (X01), Marks und Punkte (Cricket) oder Leben (Killer). Am Brett steht der Teamname, wer gerade wirft, ist unterstrichen.
- **Legs**: Der Anwurf wechselt zwischen den Teams wie zwischen Einzelspielern. Innerhalb eines Teams läuft die Reihenfolge über das Leg hinaus weiter.
- **Statistik**: Jeder Spieler zählt nur seine eigenen Darts. Ein Teamsieg zählt bei beiden als gewonnenes Match. Werte, die ein ganzes Leg oder einen Versuch über mehrere Runden bewerten, zählen in Teamspielen nicht, weil sie zwei Spielern gehören: bestes Leg, Endstand und Bestwert, Checkout-Quote in 121 und Shooting Gallery, Darts bis zum Killer, Felder in War, Strecke des Hasen. „Passt sich an“ beim Bot berücksichtigt nur Einzelspiele.
- **Revanche**: Das nächste Team wirft an, die Paare bleiben.

## Turnier

Ab 0.17.0 unter **Turnier → Neues Turnier**. Jedes der 37 Spiele geht, mit einem festen Spiel samt Einstellungen, Legs und Sets für das ganze Turnier. Gespielt wird nur einzeln, Bots zählen als Spieler.

- **Jeder gegen jeden** (3 bis 12 Spieler): Spielplan in Runden, einfach oder mit Hin- und Rückrunde. Bei ungerader Zahl hat je Runde jemand spielfrei. Der Anwurf verteilt sich bis auf ein Spiel gleichmäßig.
- **Tabelle**: Siege, dann Leg-Differenz, gewonnene Legs, direkter Vergleich (mit Sätzen zählen Sätze). Sind danach mehrere auf Platz 1 gleich, spielen sie ein **Stechen**, notfalls mehrmals. Alternativ **Titel teilen**.
- **K.-o.** (3 bis 16 Spieler): Paarungen auslosen oder nach Setzliste (Reihenfolge der Auswahl, Stärkste zuerst). Geht die Zahl nicht auf, bekommen die Ersten der Liste ein Freilos. **Spiel um Platz 3** auf Wunsch, sonst teilen sich die Verlierer der Halbfinals den dritten Platz.
- **Begegnung antippen**: Wer anwirft, wählst du beim Start, etwa nach dem Ausbullen. Du kannst jede offene Begegnung vorziehen. Pause führt zurück zum Turnier.
- **Zwei Bots**: zuschauen oder **Sofort ausspielen**.
- **Ohne Spiel werten**: Sieg für eine Seite, wenn jemand fehlt. Zählt mit voller Leg-Zahl zu null, aber nicht in der Statistik. Lässt sich zurücknehmen, solange kein späteres Spiel davon abhängt.
- Turnierspiele sind normale Spiele: Sie stehen in Ergebnissen und Statistik, tragen dort den Turniernamen und bleiben auch, wenn du das Turnier löschst.

## Direktvergleich

Ab 0.17.0 unter **Statistik → Direktvergleich**. Zwei Spieler antippen, vorgewählt ist das Paar mit den meisten Spielen gegeneinander. Zeitraum und Spiel filterst du wie in der Einzelstatistik.

- Zu sehen sind Siege, Legs, laufende Serie, Form der letzten 12 Spiele, Siege und Wert je Spiel, bei X01 zusätzlich Average, First 9, Checkout-Quote, höchstes Finish und hohe Runden. Der Verlauf zeigt den Wert je Match für beide (höchstens die letzten 30 Spiele), bei „Alle Spiele“ für das meistgespielte Spiel.
- Alte Spiele zählen mit. Beendete Spiele zählen, nicht gewertete fehlen.
- **Eins gegen eins** ist die Vorgabe. **Auch größere Runden** nimmt Spiele mit mehr Spielern und Teamspiele dazu, in denen beide Gegner waren.

## Handicap

Ab 0.18.0 im Setup unter der Spielerauswahl: **Handicap → An**. Jeder Spieler (im Team jede Seite) bekommt einen eigenen Startwert. Die App merkt sich die Werte je Spiel, Grundwert und Spieler.

- **X01**: eigene Startpunkte von 101 bis 1501 in 50er-Schritten, etwa 301 gegen 501.
- **Killer, Knockout, High / Low, Follow the Leader, Nine Lives**: eigene Leben, 1 bis 9.
- **Count-Up, Gotcha, Fives** (Punkte), **Football** (Tore), **Castle** (Steine): Vorsprung.
- **Cricket, Mickey Mouse, Shove Ha'penny**: Marks als Vorsprung, der Reihe nach je eins auf jedes Feld, höchstens zwei je Feld.
- Andere Spiele haben kein Handicap. Blind Killer auch nicht, weil ungleiche Leben die verdeckte Zahl verraten würden.
- **Turnier**: Das Handicap gilt je Spieler für das ganze Turnier. **Revanche** behält es bei.
- **Statistik**: X01-Spiele zählen beim eigenen Startwert. Ein Vorsprung zählt nicht zu Bestwerten.

## Training

Ab 0.19.0 auf der Startseite unter **Training**. Alles entsteht aus den beendeten, gewerteten Spielen, alte Spiele zählen also mit. Gespeichert wird nichts Neues.

- **Wochenplan**: fünf Übungen von Montag bis Sonntag, der schwächste Bereich kommt zweimal dran. Fehlen in den meisten Bereichen noch Daten, sind es vier. Der Plan richtet sich nach den Spielen vor Montag und bleibt die Woche über gleich.
- **Bereiche**: Punkten, Doppel, Checkout, Zahlen treffen. Als Maßstab dienen simulierte Bots, die Einordnung ist deshalb eine Schätzung.
- **Wird es besser?** Verglichen werden die letzten Versuche mit den Versuchen davor. „Besser“ oder „schlechter“ steht nur da, wenn der Unterschied größer ist als die übliche Schwankung, sonst „kein klarer Unterschied“.
- **Problemzahlen**: Reste, die du mindestens dreimal versucht und seltener gecheckt hast als deinen Schnitt in dieser Stufe. Es zählen die letzten zehn Versuche je Rest, aus X01 mit Double Out, 121 und Checkout-Trainer.

## Rekorde und Erfolge

Ab 0.18.0 unter **Statistik → Rekorde**. Beides entsteht aus den beendeten, gewerteten Spielen, alte Spiele zählen also mit. Wer ein Spiel zurücknimmt, löscht oder nicht wertet, nimmt auch Rekord und Erfolg zurück. Bots sammeln nichts.

- **Rekorde**: in X01 höchste Runde, höchstes Finish, bester Match-Average (ab 9 Darts) und kürzestes Leg je Startwert und Finish. In jedem anderen Spiel ein Bestwert je Einstellung.
- **Erfolge**: 29 Abzeichen, etwa erste 180, Checkout ab 100, fünf Siege in Folge. Offene zeigen den Zwischenstand.
- **Meldung**: Die Sieg-Tafel nennt neue Bestleistungen mit dem alten Wert und neue Erfolge. Der allererste Wert gilt nicht als neue Bestleistung.

## Sprache

Darthur gibt es auf Deutsch, Englisch (ab 0.13.0, britisches Englisch, „Runde“ heißt „Round“) und Spanisch (ab 0.16.0, Spanisch aus Spanien, „Runde“ heißt „ronda“).

- Beim ersten Start folgt die Sprache dem Gerät: Ein deutsches Tablet zeigt Deutsch, ein spanisches Spanisch, jede andere Gerätesprache Englisch.
- Umstellen unter **Daten → Einstellungen → Sprache**. Der Wechsel lädt die App neu, ein laufendes Spiel bleibt erhalten.
- Gespeichert wird die Wahl als `oche.lang` im Browser. **Zurücksetzen** löscht sie mit.
- Spielerklärungen und Begriffe gibt es in allen drei Sprachen. Sicherungen enthalten keinen Oberflächentext, eine deutsche Sicherung lässt sich in der englischen App einlesen und umgekehrt. Das Schema änderte sich dadurch nicht.
- Grenze: Manifest und App-Name gibt es nur einmal. Der Name „Darthur – Dart Counter“ passt für alle Sprachen, die Beschreibung im Manifest bleibt deutsch.
- Für Entwickler: Deutscher Text bleibt im Code und steht in `tr('…')` bzw. `trn(n, 'ein…', '{n} …')`. `js/lang/en.js` und `js/lang/es.js` ordnen jedem deutschen Text die Übersetzung zu, `js/help-en.js` und `js/help-es.js` enthalten die Hilfe. Eine weitere Sprache braucht diese zwei Dateien, einen Eintrag in `LANGS`, `DICTS` und `LOCALES` (`js/i18n.js`) und die Auswahl am Ende von `js/help.js`. `node tools/i18n-keys.mjs` listet fehlende und überflüssige Einträge, die Regeltests schlagen bei fehlenden Übersetzungen fehl.

## Unterstützen, Impressum und Datenschutz

Ab 0.19.3 steht unter **Daten** die Karte „Darthur unterstützen“ mit PayPal-Knopf und QR-Code. Der Code liegt als `icons/paypal-qr.svg` in der App und funktioniert offline. An PayPal geht erst etwas, wenn jemand den Knopf antippt oder den Code scannt. Impressum und Datenschutz sind in der Fußzeile der Startseite und der Daten-Seite verlinkt und liegen auf darthur.org.

## Daten

Die Kachel **Daten** ist die Verwaltungsseite: Sichern, Wiederherstellen, Einstellungen, Archiv der Profile und Zurücksetzen.

- Alles liegt im Browserspeicher (IndexedDB) des Tablets. Jeder einzelne Dart wird gespeichert, Statistiken werden daraus berechnet.
- **Teilen** schickt die Sicherung per Mail, WhatsApp, Google Drive oder an jede andere App im Android-Teilen-Menü. Sie geht als `.txt` hinaus: Chrome teilt nur Dateitypen von seiner Freigabeliste, `.json` steht nicht darauf. Der Inhalt ist JSON. **Als Datei speichern** legt dieselbe Sicherung als `.json` ab. **Sicherung importieren** auf dem neuen Tablet liest beide und holt alles zurück. Mehrfaches Importieren legt nichts doppelt an.
- **Einstellungen** (ab 0.11.0): **Score-Ansage per Sprachausgabe** sagt nach jeder Runde die Punkte an (X01, Count-Up, Knockout, High / Low, Gotcha), in X01 dazu den Rest, wenn er sich auschecken lässt, sonst Ereignisse wie Bust oder Erobert. Es spricht die Stimme des Tablets in der gewählten Sprache.
- **Speicher**: Die App bittet beim Start um dauerhaften Speicher. Eine Karte erscheint nur, wenn Chrome ihn nicht gewährt hat, denn dann darf Android die Daten bei Speichermangel löschen (bis 0.10.0 stand der Status immer da).
- **Profile**: **Bearbeiten** ändert Name und Farbe (32 Farben in zwei Reihen, ab 0.11.0), bei einem Bot auch Stärke und „Passt sich an“. Ein Profil mit Spielen wird archiviert, nicht gelöscht. Es fehlt dann in Spielerauswahl und Statistik, seine Spiele zählen weiter, auch für die Mitspieler. Archivierte Profile stehen unter **Daten → Archiv**. Dort holst du ein Profil zurück oder **vergisst** es: Es wird endgültig gelöscht, gemeinsame Spiele bleiben beim Mitspieler mit dem Namen „Vergessen". Ein Profil ohne Spiele wird direkt gelöscht.
- **Spiele aus der Wertung nehmen**: In der Statistik listet „Spiele" alle Spiele im Filter. **Nicht werten** nimmt ein Spiel aus allen Kennzahlen, für alle Spieler. Es bleibt sichtbar und lässt sich mit **Wieder werten** zurückholen.
- **Löschen** (Spiel im Spielmenü, Profil ohne Spiele) hinterlässt einen Lösch-Vermerk. Er reist mit der Sicherung und gewinnt gegen ältere Kopien. Ohne ihn käme ein gelöschter Eintrag mit jeder älteren Sicherung zurück.
- **Zurücksetzen** löscht alle Spieler, Spiele, Turniere, Lösch-Vermerke und Einstellungen. Vorher bietet die App eine Sicherung an (Teilen oder als Datei), dann musst du `LÖSCHEN` eintippen. Eine danach importierte Sicherung holt alles zurück. Das ist gewollt: So stellt eine Sicherung den alten Stand wieder her.
- **Nicht lesbare Einträge** (ab 0.7.1): Import und Start prüfen jeden Eintrag (Form, erlaubte Zeichen, beim Import zusätzlich ein Probelauf des Spiels). Was die Prüfung nicht besteht, überspringt die App und meldet es. Die Einträge bleiben im Speicher und in jeder Sicherung. Unter **Daten** steht dann die Karte „Nicht lesbare Einträge" mit **Endgültig entfernen**. Ein einzelnes kaputtes Spiel legt so nicht mehr die ganze App lahm.
- **Statistik und Solo-Spiele** (ab 0.7.1): Siege zählen nur aus Spielen mit Gegner. Spiele allein stehen als eigene Kachel „Solo-Spiele", im Verlauf und in den Listen als „Solo".
- **Verlauf je Leg** (ab 0.10.0): Das Diagramm zeigt einen Punkt je beendetem Leg (vorher je Match), mit Sieg oder Niederlage im Leg. Die Liste „Letzte Matches“ bleibt je Match.
- **X01 je Startwert** (ab 0.10.0): Kommen im Filter mehrere Startwerte vor, steht unter den Kacheln eine Tabelle je Startwert. „Bestes Leg“ steht dann nur dort, gemischt wäre es nicht vergleichbar.
- **Gesamtbilanz** (ab 0.9.0): Bei „Alle Spiele“ steht oben auf der Statistikseite die Bilanz über alle Modi im Filter: gespielt, gewonnen, verloren, Siegquote (nur Matches mit Gegner) und Solo-Spiele getrennt.
- **Vollbild** (ab 0.8.0): Die installierte App läuft ohne Status- und Navigationsleiste (`display: fullscreen` im Manifest). Android übernimmt das für eine schon installierte App verzögert. Bleiben die Leisten, App neu installieren und vorher eine Sicherung ziehen.
- **Kleines und großes Single** (ab 0.14.0): In Tic-Tac-Toe mit Feldern und in Follow the Leader mit „klein und groß getrennt“ erscheint die Taste **Klein**. Sie gilt für den nächsten Dart. Ohne sie zählt ein Single als großes (äußeres). In allen anderen Spielen bleibt die Eingabe wie bisher.
- Sicherungen ab Version 0.19.0 tragen Schema 19 (Checkout-Trainer). Turniere sind ab 0.17.0 enthalten (0.18.0: 18, 0.17.0: 17, 0.16.0: 16, 0.15.0: 15, 0.14.0: 14, 0.12.0 und 0.13.0: 13, 0.11.0: 12, 0.10.0: 11, 0.9.0: 10, 0.8.1: 9, 0.8.0: 8, 0.7.0: 7, 0.6.1: 6, 0.6.0: 5, 0.5.0: 4, 0.4.0: 3, 0.3.0: 2). Eine ältere App lehnt sie mit dem Hinweis „zuerst aktualisieren" ab. Ab 0.4.0 prüft der Import zusätzlich jeden Spielmodus einzeln.
- Grenze: Löschst du in Chrome die Website-Daten oder deinstallierst die App, sind die Daten auf dem Gerät weg. Nur die Sicherung schützt davor. Die App erinnert nach 7 Tagen mit neuen Spielen an eine Sicherung.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/rules/*.js` | Spielregeln je Modus. Ein Dart rein, Annotationen raus |
| `js/rules/rounds.js` | Gemeinsame Auswertung für Rundenspiele mit Stechen (auch Baseball, Count-Up, War „Runden“, Snooker kurz) |
| `js/rules/checks.js` | Gemeinsame Checkout-Logik (121, Shooting Gallery, Checkout-Trainer) |
| `js/rules/cricket.js` | Felder-Spiele mit Marks (Cricket, Mickey Mouse, Shove Ha'penny) |
| `js/rules/atc.js` | Zielfolgen (Around the Clock, Doppel-Training, Chase the Dragon) |
| `js/engine.js` | Aufnahmen, Spielerwechsel, Legs, Sets. Spielstand = Replay aller Darts |
| `js/modes.js` | Oberfläche je Modus (`MODES`): Setup-Optionen, Spielbrett, Tasten, Overlay, Statistik-Abschnitt |
| `js/help.js` | Spielerklärungen und Begriffe (deutsch), wählt je Sprache |
| `js/help-en.js` | Spielerklärungen und Begriffe (englisch, ab 0.13.0) |
| `js/help-es.js` | Spielerklärungen und Begriffe (spanisch, ab 0.16.0) |
| `js/i18n.js` | Sprache, `tr`/`trn`, Datums- und Stimmen-Locale (ab 0.13.0) |
| `js/lang/en.js`, `js/lang/es.js` | Englische und spanische Texte, Schlüssel ist der deutsche Text |
| `js/ui.js` | Gemeinsamer Zustand und Bausteine (Dialog, Spielerkarten, Leisten) |
| `js/app.js` | Ansichten (Start, Setup, Turnier, Spiel, Training, Statistik, Direktvergleich, Ergebnisse, Daten) und Aktionen |
| `js/checkout.js` | Checkout-Vorschläge: Profi-Tabelle für Double Out (ab 0.11.0), eigene Wege für 50 und bei zwei Darts für 61 bis 70 (`BY_DARTS`, ab 0.19.4), sonst Löser |
| `js/bot.js` | Bots (ab 0.11.0): Scheibe, Streuung je Stufe, Taktik je Modus |
| `js/stats.js` | Statistik aus denselben Replays (`STATS` je Modus), Filter |
| `js/tournament.js` | Turniere (ab 0.17.0): Spielplan, Tabelle, K.-o.-Baum, Stechen. Rechnet alles aus Vorgaben und Spielen |
| `js/duel.js` | Direktvergleich zweier Spieler (ab 0.17.0) |
| `js/handicap.js`, `js/rules/start.js` | Handicap (ab 0.18.0): Spannen je Spiel, Prüfung, Startwert je Seite in den Regeln |
| `js/awards.js` | Rekorde und Erfolge (ab 0.18.0), berechnet aus den Spielen |
| `js/training.js` | Trainingsplan (ab 0.19.0): Bereiche, Problemzahlen, Vergleich, Wochenplan. Berechnet aus den Spielen |
| `js/charts.js` | Verlaufsdiagramme und Dartscheiben-Heatmap (SVG) |
| `js/db.js` | IndexedDB, Export/Import, Lösch-Vermerke, Zusammenführen (`mergeItems`), Zurücksetzen |
| `sw.js` | Offline-Cache (Version und Dateiliste setzt der Build) |
| `fonts/` | Barlow Condensed und Inter (SIL Open Font License, Lizenztexte liegen bei) |
| `icons/logo.svg` | Logo (Turnierscheibe), erzeugt von `tools/make-icons.py` |
| `tools/build.mjs` | Baut `_site/`, prüft Verweise, stempelt Cache-Version |
| `tools/make-icons.py` | Einzige Quelle der Logo-Geometrie: erzeugt `icons/logo.svg` und die PNG-Icons |
| `tools/calibrate-bot.mjs` | Eicht die Bot-Stärke per Simulation, erzeugt die Tabelle `SIGMA` in `js/bot.js` |
| `tools/calibrate-training.mjs` | Simuliert die Vergleichswerte, erzeugt die Tabelle `LEVELS` in `js/training.js` |
| `tools/i18n-keys.mjs` | Listet fehlende und überflüssige Übersetzungen |
| `tools/check-browser.cjs` | Browserprüfung mit Playwright (ab 0.10.0) in 16 unabhängigen Teilen, läuft nicht im GitHub-Workflow |
| `.github/workflows/deploy.yml` | Test, Build und Veröffentlichung bei jedem Upload |

### Neuer Spielmodus

1. Datei in `js/rules/` mit dem Regelvertrag, beschrieben oben in `engine.js`:
   - Pflicht: `id`, `title(cfg)`, `subtitle(cfg)`, `initLeg(cfg, n, starter)`, `score(leg, p)`, `applyDart(leg, p, d, cfg, dartIdx)`, `line(st, p)`.
   - `applyDart` liefert `{ pts, marks, bust, won }`, optional `endTurn` und `event` (Flash).
   - Optional: `active(leg, p)`, `turnEnd(leg, p, cfg, turn)` mit `{ winner }`, `{ event }` oder `{ again }`, `canStop(...)` für die Taste „Fertig", `minPlayers`, `maxPlayers`.
2. In `engine.js` bei `RULES` eintragen.
3. In `modes.js` einen Eintrag in `MODES` anlegen (Gruppe, Optionen, `config`, Spielbrett, Tasten, Overlay, Statistik-Abschnitt). Eine Option, die nur zu bestimmten anderen Werten passt, bekommt als fünftes Element eine Bedingung `(setup) => …`, das Setup blendet sie sonst aus.
4. In `help.js` die Erklärung schreiben, in `stats.js` den `STATS`-Eintrag, in `test/rules.test.mjs` die Regeln testen.
   Dazu in `awards.js` prüfen, welche Größe der Rekord ist (`KIND`, sonst der Wert des Matches), und bei einem Startwert je Seite `HANDICAP` in `handicap.js` ergänzen.
5. In `db.js` `SCHEMA` um eins erhöhen. Apps bis 0.3.0 prüfen nur diese Nummer.
6. Zufallswerte nur über `draw(cfg, n, rnd)` in der Regel auslosen, mit dem übergebenen `rnd`. Die Engine ruft `draw` je Leg mit einem Generator aus `config.seed` auf. `Math.random` in einer Regel ergäbe bei jedem Laden ein anderes Spiel.
7. Bestehende Regel ändern: `RV` in `engine.js` um eins erhöhen, in der Regel den neuen Zweig mit `cfg.rv >= RV-Wert` einbauen, den alten stehen lassen, `SCHEMA` erhöhen und einen Test für alte und neue Spiele schreiben.

Den Offline-Cache ergänzt der Build selbst.

Start (ab 0.19.1): Bricht der Browser beim Laden eine Programmdatei ab, lädt `index.html` die Seite bis zu zweimal neu und zeigt danach eine Meldung mit „Neu laden“. Vorher blieb der Bildschirm schwarz.

Tests: `node test/rules.test.mjs`. Lokaler Build: `node tools/build.mjs`, danach `_site/` mit einem Webserver ausliefern. Browserprüfung: `python3 -m http.server 8765` in `_site/`, dann `node tools/check-browser.cjs`. Schneller geht es mit einzelnen Teilen nebeneinander, etwa `node tools/check-browser.cjs http://127.0.0.1:8765/ fx-quer`. Die Liste der Teile steht im Kopf der Datei.
