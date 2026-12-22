// Spielerklärungen für alle Modi. Eine Stelle je Modus: Ziel, Ablauf einer Runde, Wertung, Sieg,
// Bedeutung jeder Setup-Option (Schlüssel wie in modes.js) und ein kurzes Beispiel.
// Fachbegriffe erklärt TERMS. Die App hängt an jede Erklärung die Begriffe an, die darin vorkommen.
// Englisch steht in help-en.js (ab 0.13.0). TERMS und HELP liefern die Fassung der eingestellten Sprache.
import { LANG } from './i18n.js';
import { TERMS_EN, HELP_EN } from './help-en.js';

const TERMS_DE = {
  Runde: 'Deine drei Darts hintereinander. Danach ist der Nächste dran. Im Turnierdarts heißt das „Aufnahme".',
  Leg: 'Ein einzelnes Spiel. Wer es gewinnt, bekommt ein Leg. „First to 3" heißt: Wer zuerst 3 Legs hat, gewinnt das Match.',
  Set: 'Mehrere Legs bilden ein Set. Mit Sets gewinnt, wer zuerst die eingestellte Zahl Sets hat.',
  Single: 'Das breite Feld einer Zahl. Es zählt einfach.',
  Double: 'Der äußere schmale Ring. Er zählt doppelt.',
  Doppel: 'Der äußere schmale Ring. Er zählt doppelt. Bull (50) gilt auch als Doppel.',
  Triple: 'Der innere schmale Ring. Er zählt dreifach.',
  Bull: 'Der innere Punkt in der Mitte, 50 Punkte. Der grüne Ring darum heißt 25.',
  Bust: 'Überworfen. Die ganze Runde zählt nicht, dein Stand springt auf den Wert davor zurück.',
  Checkout: 'Das Beenden mit dem letzten nötigen Dart, meist auf ein Doppel. „Checken" heißt genau auf 0 kommen.',
  Marks: 'Treffer, die ein Feld schließen. Single bringt 1 Mark, Double 2, Triple 3.',
  MPR: 'Marks pro Runde: Schnitt deiner Marks je Runde.',
  Stechen: 'Entscheidung bei Gleichstand. Nur die Punktgleichen werfen weiter, bis einer vorn liegt.',
  Inning: 'Ein Spielabschnitt. Beim Baseball ist es eine Runde mit eigener Zielzahl. Beim English Cricket dauert es, bis alle Wickets des Batters weg sind.',
  Runs: 'Die Punkte beim Baseball (Single 1, Double 2, Triple 3) und beim English Cricket (alles über 40 in einer Runde).',
  Wicket: 'Das Leben des Batters beim English Cricket. 25 nimmt eins, Bull zwei.',
  Batter: 'Beim English Cricket die Seite, die schlägt. Nur sie sammelt Runs.',
  Bowler: 'Beim English Cricket die Seite, die auf 25 und Bull wirft und Wickets nimmt.',
  Stopper: 'Beim Scram der Spieler, der Zahlen schließt. Er punktet nicht.',
  Scorer: 'Beim Scram der Spieler, der auf offenen Zahlen Punkte sammelt.',
  Break: 'Beim Snooker die Punkte, die du hintereinander ohne Fehlwurf sammelst.',
  Foul: 'Beim Snooker ein Regelverstoß. Der Nächste bekommt Strafpunkte, dein Break endet.',
  Ansage: 'Beim Snooker tippst du vor dem Wurf auf die Farbe, die du treffen willst.',
  Vorwahl: 'Das Tastenfeld wählt Double bzw. Triple schon vor, weil in diesem Spiel nur dieser Ring zählt. Hast du ein Single getroffen, tippe die Taste weg und dann die Zahl. Die Vorwahl kommt mit jedem Dart wieder. 25 und Bull haben eigene Tasten.',
};

// Zweierteams gibt es in jedem Spiel. Der Text steht einmal, Besonderheiten eines Spiels in TEAM_NOTES.
const TEAMS_DE = 'Einzeln: Jeder spielt für sich. Zweierteams: Je zwei Spieler teilen sich einen Stand und werfen abwechselnd. Die Reihenfolge der Auswahl ist die Wurfreihenfolge: Bei vier Spielern bilden der 1. und 3. ein Team, der 2. und 4. das andere, geworfen wird 1, 2, 3, 4. In der Statistik zählen deine eigenen Darts, der Sieg zählt für beide im Team.';
const TWO_DE = 'Für dieses Spiel brauchst du genau zwei Teams, also vier Spieler.';
const LAST_DE = 'Leben hat das Team gemeinsam.';
const ATTEMPT_DE = 'Einen Versuch spielt ihr zusammen: Nach drei Darts wirft der Partner auf den gleichen Rest weiter. Die Checkout-Quote in der Statistik zählt deshalb nur Einzelspiele.';
const TEAM_NOTES_DE = {
  killer: `Jedes Team hat eine Zahl. ${LAST_DE} Wird einer Killer, ist es auch der Partner.`,
  blindkiller: `Jedes Team hat eine geheime Zahl. ${LAST_DE} Beide Partner dürfen sie ansehen.`,
  knockout: LAST_DE,
  highlow: LAST_DE,
  follow: `${LAST_DE} Eine Extra-Runde wirft derselbe Spieler.`,
  scram: `${TWO_DE} Beide Partner haben dieselbe Rolle.`,
  ttt: TWO_DE,
  engcricket: `${TWO_DE} Beide Partner haben dieselbe Rolle. Nimmt ein Bowler das letzte Wicket, schlägt danach sein Partner zuerst.`,
  hare: 'Zwei bis vier Teams. Ein Team ist gemeinsam der Hase.',
  snooker: 'Solange dein Break läuft, wirfst du weiter. Danach ist das andere Team dran.',
  c121: ATTEMPT_DE,
  gallery: ATTEMPT_DE,
  jdc: 'Ihr spielt die Übung gemeinsam. Die Stufe zeigt die App nur im Einzelspiel.',
};

const HELP_DE = {
  x01: {
    goal: 'Bring deinen Punktestand vom Startwert genau auf 0.',
    turn: 'Du wirfst drei Darts. Ihre Werte ziehst du vom Rest ab. Double zählt doppelt, Triple dreifach.',
    score: 'Überwirfst du den Rest, ist das ein Bust. Bei Double Out ist auch Rest 1 ein Bust, denn 1 lässt sich mit keinem Doppel beenden.',
    win: 'Wer zuerst genau 0 erreicht, gewinnt das Leg. Sobald ein Checkout möglich ist, zeigt die App dir einen Weg.',
    opts: {
      start: 'Mit wie vielen Punkten jeder startet.',
      in: 'Single In: Jeder Dart zählt sofort. Double In: Deine Darts zählen erst ab dem ersten Doppel. Master In: Doppel oder Triple öffnet.',
      out: 'Single Out: Jeder Dart darf beenden. Double Out: Der letzte Dart muss ein Doppel sein. Master Out: Doppel oder Triple.',
    },
    example: 'Du hast noch 40 bei Double Out. D20 gewinnt das Leg. 20 und dann D10 auch. Triffst du 20 und 19, bleibt 1: Bust, du stehst wieder bei 40.',
  },
  cricket: {
    goal: 'Schließe die Felder 15 bis 20 und Bull und hol dabei mehr Punkte als dein Gegner. Mit Zufall spielst du sechs ausgeloste Zahlen statt 15 bis 20.',
    turn: 'Drei Darts. Treffer auf die Spielfelder bringen Marks: Single 1, Double 2, Triple 3. 25 bringt 1 Mark, Bull 2.',
    score: 'Mit drei Marks ist ein Feld zu. Weitere Treffer darauf zählen den Feldwert als Punkte, solange ein Gegner das Feld offen hat. Haben alle ein Feld zu, ist es tot.',
    win: 'Wer alle Felder zu hat und mindestens so viele Punkte wie jeder Gegner, gewinnt das Leg.',
    opts: {
      variant: 'Standard: Überzählige Treffer zählen für dich, die höchste Punktzahl gewinnt. Cut-Throat: Überzählige Treffer geben jedem Gegner mit offenem Feld Punkte. Dann gewinnt die niedrigste Punktzahl.',
      crNums: '15–20 + Bull: die üblichen Felder. Zufall: Jedes Leg bekommt sechs ausgeloste Zahlen aus 1 bis 20, Bull kommt immer dazu (so spielen es DARTSLIVE-Automaten als „Random Cricket"). Sonst gelten alle Regeln wie oben. Kombinierbar mit Cut-Throat.',
    },
    example: 'Deine 20 ist zu, die deines Gegners nicht. Du triffst T20: 60 Punkte für dich. Bei Cut-Throat bekommt er die 60.',
  },
  killer: {
    goal: 'Nimm den anderen alle Leben und bleib als Letzter übrig.',
    turn: 'Jeder bekommt zu Beginn jedes Legs eine neue zufällige Zahl. Triff zuerst deine eigene Zahl, dann bist du Killer. Erst als Killer wirfst du auf die Zahlen der anderen.',
    score: 'Jeder Killer-Treffer auf eine fremde Zahl kostet ihren Besitzer ein Leben. Das Tastenfeld zeigt dir, welche Zahlen du gerade treffen sollst.',
    win: 'Wer keine Leben mehr hat, ist raus. Der Letzte mit Leben gewinnt.',
    opts: {
      kLives: 'Wie viele Leben jeder hat.',
      kZone: 'Nur Doppel: Nur das Doppel der Zahl zählt, als ein Treffer. Die Vorwahl steht dann auf Double. Ganzes Feld: Jeder Treffer zählt, Single 1, Double 2, Triple 3 Leben. Bist du noch kein Killer und triffst deine Zahl mit Double oder Triple, macht dich der erste Treffer zum Killer, die übrigen verfallen.',
      kSelf: 'Kostet Leben: Triffst du als Killer deine eigene Zahl, verlierst du selbst ein Leben. Zählt nicht: Eigentreffer haben keine Folgen.',
    },
    example: 'Du hast die 7 und triffst D7: Du bist Killer. Danach triffst du D12. Wer die 12 hat, verliert ein Leben.',
  },
  blindkiller: {
    goal: 'Bleib als Letzter übrig, obwohl niemand weiß, welche Zahl wem gehört.',
    turn: 'Zu Beginn jedes Legs bekommt jeder verdeckt eine neue Zahl. Die Zahlen im Spiel stehen auf dem Brett, ihre Besitzer nicht. Alle werfen auf beliebige Doppel. Die Vorwahl steht auf Double.',
    score: 'Jedes Doppel auf eine Zahl im Spiel kostet ihren Besitzer ein Leben. Das gilt auch für deine eigene Zahl. Mit „Meine Zahl ansehen" schaust du nach, die anderen schauen kurz weg. Einen Killer-Status gibt es hier nicht.',
    win: 'Wer keine Leben mehr hat, ist raus, und seine Zahl wird aufgedeckt. Der Letzte gewinnt.',
    opts: {
      bkLives: 'Wie viele Leben jede Zahl hat.',
      bkTriple: 'Zählt nicht: Nur Doppel nehmen Leben. Kostet 2 Leben: Ein Triple auf eine Zahl im Spiel nimmt zwei Leben.',
    },
    example: 'Im Spiel sind 3, 11 und 17. Du triffst D11. Wer die 11 hat, verliert ein Leben. Erst beim Ausscheiden siehst du, wer es war.',
  },
  ttt: {
    goal: 'Hol dir drei Felder in einer Reihe: waagrecht, senkrecht oder diagonal.',
    turn: 'Das Raster hat neun Felder. In der Mitte steht Bull, außen acht Zahlen, die jedes Leg neu ausgelost werden. In deiner Runde nimmst du Felder, indem du ihre Zahl triffst.',
    score: 'Ein genommenes Feld gehört dir für das ganze Leg. Treffer auf besetzte Felder zählen nicht. Genau zwei Spieler.',
    win: 'Drei in einer Reihe gewinnt sofort. Ist das Raster voll ohne Reihe, entscheidet die Einstellung „Volles Raster ohne Reihe“.',
    opts: {
      tCells: 'Zahlen: Jedes Feld ist eine Zahl, jeder Teil der Zahl zählt (siehe „Feld nehmen mit“). Fest: Jedes Feld ist ein genaues Feld der Scheibe, nach der World Dolf Federation: T9, kleine 14, D2, T5, Bull, kleine 17, große 6, T7, D1. Ausgelost: acht Zahlen mit Triple, Double, kleinem oder großem Single, jedes Leg neu, Bull in der Mitte. Bei festen und ausgelosten Feldern nimmt ein Treffer genau auf das Feld es, die 25 zählt nicht fürs Bull. Klein ist das Single zwischen Bull und Triple, groß das zwischen Triple und Double. Für ein kleines Single tippst du vorher „Klein“, sonst zählt ein Single als großes.',
      tFull: 'Mehr Felder gewinnt: Bei neun Feldern hat immer einer mehr. Unentschieden: Das Leg zählt für niemanden, das nächste Leg beginnt (World Dolf Federation).',
      tNeed: '1 Treffer: Der erste Treffer auf die Zahl nimmt das Feld. 4 Marks: Du brauchst vier Marks auf dem Feld. Single bringt 1, Double 2, Triple 3, bei Bull die 25 einen und das Bull zwei. Wer zuerst vier hat, bekommt das Feld.',
    },
    example: 'Oben stehen 5, 14 und 9. Hast du 5 und 14 schon, gewinnt ein Treffer auf die 9 das Leg. Mit festen Feldern steht dort T9: Eine einfache 9 nimmt das Feld nicht.',
  },
  hare: {
    goal: 'Als Hase läufst du einmal um die Scheibe. Als Hund holst du den Hasen ein.',
    turn: 'Die Strecke folgt der Scheibe im Uhrzeigersinn: 20, 1, 18, 4, 13 und so weiter bis zur 5. Du wirfst drei Darts auf dein nächstes Feld. Jeder Treffer rückt dich ein Feld vor.',
    score: 'Der Hase startet auf der 20. Die Hunde starten dahinter. Wer das Leg anwirft, ist der Hase. Im nächsten Leg und bei der Revanche wechseln die Rollen. 2 bis 4 Spieler.',
    win: 'Der Hase gewinnt, wenn er nach 20 Feldern wieder bei der 20 ankommt. Ein Hund gewinnt, sobald er den Hasen einholt. Die Statistik hält fest, wie weit der Hase kam (Strecke als Hase, nach darts501).',
    opts: {
      hhStart: '5: Die Hunde sind ein Feld hinter dem Hasen. 12: zwei Felder.',
      hhSkip: '1 Feld: Double und Triple zählen wie ein Single. 2 bzw. 3 Felder: Double rückt zwei Felder vor, Triple drei.',
      hhCatch: 'Einholen: Ein Hund gewinnt, sobald er auf dem Feld des Hasen steht. Überholen: Er muss am Hasen vorbei.',
    },
    example: 'Der Hase steht auf der 4, der Hund auf der 18. Trifft der Hund die 18, steht er auf der 4 und hat den Hasen eingeholt.',
  },
  follow: {
    goal: 'Triff das Feld, das dir vorgegeben wird, und gib den anderen schwere Felder vor.',
    turn: 'Das Ziel ist ein genaues Feld, zum Beispiel T20 oder D5. Wer anfängt, legt es mit seinem ersten Treffer fest, daneben zählt nicht. Danach hat jeder drei Darts, um das Ziel zu treffen. Wer trifft und noch Darts hat, legt mit seinem nächsten Treffer das neue Ziel fest. Damit endet seine Runde.',
    score: 'Triffst du das Ziel nicht, verlierst du ein Leben, und der Nächste muss dasselbe Ziel treffen. Triffst du das Ziel mit dem letzten Dart oder danach nur daneben, bleibt das Ziel für den Nächsten stehen. Kommt dein eigenes Ziel zu dir zurück, darfst du es versuchen oder mit „Passen“ aussetzen. Beides kostet kein Leben, beim Passen bleibt das Ziel für den Nächsten stehen. Mit „Muss werfen“ gibt es kein Passen: Verfehlst du dein eigenes Ziel, kostet das ein Leben.',
    win: 'Wer keine Leben mehr hat, ist raus. Der Letzte gewinnt.',
    opts: {
      flSet: 'Erster Treffer: wie oben. Letzter Dart (darts501): Nach dem Treffer legt dein letzter Dart das Ziel fest, „Fertig" beendet die Runde früher. Triffst du das Ziel erst mit dem dritten Dart, bekommst du eine Extra-Runde zum Festlegen. Landet ein festlegender Dart daneben, kostet das ein Leben.',
      flLives: 'Wie viele Leben jeder hat.',
      flPass: 'Passen erlaubt: Kommt dein Ziel zurück, darfst du werfen oder passen, beides ohne Strafe. Muss werfen: Du wirfst wie alle anderen. Verfehlst du, verlierst du ein Leben, und das Ziel geht weiter, bis es jemand trifft.',
      flRing: 'Klein und groß gleich: Ein Single ist ein Feld, egal in welchem Ring. Klein und groß getrennt (darts501, „Big Single“): Das kleine Single (zwischen Bull und Triple) und das große (zwischen Triple und Double) sind verschiedene Ziele. Für ein kleines Single tippst du vorher „Klein“, sonst zählt ein Single als großes.',
    },
    example: 'Anna trifft mit dem ersten Dart T20, das ist das Ziel. Ben trifft T20 mit dem ersten Dart und mit dem zweiten D5. Jetzt muss Carla D5 treffen. Trifft Carla D5 erst mit dem dritten Dart, muss auch David D5 treffen. Mit „Klein und groß getrennt“ ist „16 klein“ ein eigenes Ziel: Die große 16 trifft es nicht.',
  },
  knockout: {
    goal: 'Übertriff mit jeder Runde die Vorgabe.',
    turn: 'Drei Darts, die Punkte zählen wie in X01. Die erste Runde im Leg gibt nur die Vorgabe.',
    score: 'Wer die Vorgabe nicht übertrifft, bekommt einen Strich. Gleich viele Punkte reichen nicht.',
    win: 'Mit der eingestellten Zahl Striche bist du raus. Der Letzte gewinnt.',
    opts: {
      koLives: 'Nach wie vielen Strichen du raus bist.',
      koBar: 'Vorwerfer: Du musst die Runde direkt vor dir schlagen, auch eine schwache. Höchstwert: Du musst die beste Runde des Legs schlagen.',
    },
    example: 'Dein Vorwerfer hat 45. Mit 45 bekommst du einen Strich, mit 46 bist du durch. Dann muss der Nächste 46 schlagen.',
  },
  gotcha: {
    goal: 'Zähl von 0 hoch und erreiche genau das Ziel.',
    turn: 'Drei Darts. Ihre Werte kommen zu deinem Stand dazu.',
    score: 'Erreichst du genau den Stand eines Gegners, fällt er auf 0 zurück. Das ist ein Gotcha. Was beim Überwerfen passiert, stellst du ein.',
    win: 'Wer genau das Ziel erreicht, gewinnt.',
    opts: {
      goGoal: 'Die Punktzahl, die du genau treffen musst.',
      goOver: 'Bust: Die Runde zählt nicht, du stehst wieder beim Wert davor. Ein Gegner, den du in dieser Runde schon auf 0 gesetzt hast, bleibt bei 0. Rest zurück: Was du zu viel hast, geht vom Ziel ab, und du wirfst weiter.',
      goOut: 'Beliebig: Jeder Dart darf beenden. Doppel: Der letzte Dart muss ein Doppel sein.',
    },
    example: 'Du hast 120, dein Gegner 140. Du triffst 20: Gotcha, er fällt auf 0.',
  },
  mickey: {
    goal: 'Schließe 20 bis 12, ein Doppel-Feld, ein Triple-Feld und Bull.',
    turn: 'Wie Cricket: Treffer bringen Marks, Single 1, Double 2, Triple 3. Drei Marks schließen ein Feld. Das Doppel-Feld schließt du mit drei beliebigen Doppeln, das Triple-Feld mit drei beliebigen Triples.',
    score: 'Ein Doppel oder Triple auf 12 bis 20 schließt zuerst seine Zahl. Erst wenn die Zahl zu ist, zählt es für das Doppel- oder Triple-Feld.',
    win: 'Wer zuerst alles zu hat, gewinnt. Mit Punkten brauchst du zusätzlich mindestens so viele Punkte wie jeder Gegner.',
    opts: {
      mmDt: 'Ja: mit Doppel- und Triple-Feld. Nein: nur 20 bis 12 und Bull.',
      mmOrder: 'Beliebig: Du schließt die Felder in jeder Reihenfolge. Der Reihe nach: erst 20, dann 19 und so weiter bis Bull. Treffer auf spätere Felder zählen vorher nicht.',
      mmPoints: 'Ohne: Es zählt nur das Schließen. Wie Cricket: Überzählige Treffer auf ein geschlossenes Feld bringen Punkte, solange ein Gegner es offen hat. Auf Doppel- und Triple-Feld zählt der Wert des Darts, D5 bringt 10. Hast du die Zahl und das Doppel- oder Triple-Feld schon zu, punktet der Dart dort, wo ein Gegner noch offen hat.',
    },
    example: 'Du hast zwei Marks auf der 20 und triffst D20. Ein Mark schließt die 20, der zweite verfällt. Ist die 20 schon zu, zählt D20 als ein Doppel.',
  },
  shove: {
    goal: 'Triff 1 bis 9 und Bull je dreimal.',
    turn: 'Drei Darts. Single bringt 1 Mark, Double 2, Triple 3. Bei Bull zählen 25 und Bull je 1 Mark. Andere Zahlen zählen nicht.',
    score: 'Hast du ein Feld schon zu, gehen überzählige Marks an einen Gegner, der das Feld noch braucht. Damit hilfst du ihm. Wirf also genau.',
    win: 'Wer zuerst alle Felder zu hat, gewinnt. Macht dein Geschenk einen Gegner fertig, gewinnt er. Schließt du in derselben Runde selbst alles, gewinnst du.',
    opts: { shBull: 'Mit Bull: Bull ist das zehnte Feld. Ohne Bull: nur 1 bis 9.' },
    example: 'Deine 3 ist zu. Du triffst T3: Dein Gegner bekommt drei Marks auf die 3.',
  },
  shanghai: {
    goal: 'Hol in festen Runden möglichst viele Punkte.',
    turn: 'Runde 1 zählt nur die 1, Runde 2 nur die 2 und so weiter. Treffer zählen ihren Feldwert.',
    score: 'Single, Double und Triple der Zielzahl in derselben Runde heißen Shanghai.',
    win: 'Nach der letzten Runde gewinnt die höchste Punktzahl. Bei Gleichstand gibt es ein Stechen auf die nächste Zahl.',
    opts: {
      shRounds: 'Bis zu welcher Zahl gespielt wird.',
      shInstant: 'Gewinnt sofort: Ein Shanghai beendet das Leg mit Sieg. Nur Punkte: Er zählt nur seine Punkte.',
    },
    example: 'Runde 4: Du triffst 4, D4 und T4. Das sind 24 Punkte und ein Shanghai.',
  },
  halveit: {
    goal: 'Hol möglichst viele Punkte, ohne halbiert zu werden.',
    turn: 'Jede Runde hat ein Ziel, etwa 20, jedes Doppel, jedes Triple oder Bull. Jeder Treffer aufs Ziel zählt seinen Feldwert.',
    score: 'Triffst du in einer Runde gar nicht, wird dein Stand halbiert.',
    win: 'Nach der letzten Runde gewinnt der höchste Stand. Gleichstand geht ins Stechen auf Bull.',
    opts: {
      hSet: 'Standard: 20 · Doppel · 19 · Triple · 18 · 17 · 16 · 15 · Bull. Kurz: 20 · 19 · Doppel · 18 · Triple · Bull. Zufall: sechs Zahlen, Doppel und Triple werden jedes Leg neu ausgelost, Bull bleibt am Ende.',
      hRound: 'Was bei ungeraden Ständen passiert. Aufrunden: 21 wird 11. Abrunden: 21 wird 10.',
    },
    example: 'Du hast 45 und verfehlst die 17 dreimal. Aufgerundet stehst du danach bei 23.',
  },
  bermuda: {
    goal: 'Sammle in 13 Runden möglichst viele Punkte, ohne halbiert zu werden.',
    turn: 'Die Ziele: 12, 13, 14, Doppel, 15, 16, 17, Triple, 18, 19, 20, 25, Bull. Treffer aufs Ziel zählen ihren Feldwert.',
    score: 'Triffst du in einer Runde gar nicht, wird dein Stand halbiert. In der 25-Runde zählen 25 und Bull je 25 Punkte. In der letzten Runde zählt nur das Bull mit 50.',
    win: 'Höchster Stand nach 13 Runden gewinnt. Gleichstand geht ins Stechen auf Bull.',
    opts: { beRound: 'Was bei ungeraden Ständen passiert. Abrunden: 21 wird 10. Aufrunden: 21 wird 11.' },
    example: 'Runde Doppel: D18 und D5 bringen 36 und 10, zusammen 46 Punkte.',
  },
  golf: {
    goal: 'Spiel 9 oder 18 Löcher mit möglichst wenigen Schlägen.',
    turn: 'Loch 1 ist die 1, Loch 2 die 2 und so weiter. Eine Runde spielt ein Loch.',
    score: 'Jeder Dart ergibt Schläge: Doppel 1 (Hole in One), Triple 2, Single 3, verfehlt 5. Ein Doppel beendet das Loch sofort.',
    win: 'Nach dem letzten Loch gewinnt die kleinste Summe. Bei Gleichstand gibt es ein Stechen auf den nächsten Löchern: 19, 20, dann Bull.',
    opts: {
      gHoles: 'Wie viele Löcher gespielt werden.',
      gCount: 'Letzter Dart: Es zählt der letzte Dart, den du wirfst. Bist du zufrieden, drückst du „Fertig". Bester Dart: Es zählt dein bester Dart, du wirfst immer alle drei.',
      gTable: 'Die Quellen werten unterschiedlich. D1 · T2 · S3 · 5: Doppel 1, Triple 2, Single 3, verfehlt 5. D1 · T3 · S4 · 5: Doppel 1, Triple 3, Single 4, verfehlt 5.',
    },
    example: 'Loch 4: Du triffst T4, das sind 2 Schläge, und drückst „Fertig". Wirfst du weiter und triffst nur noch die 4, zählen 3.',
  },
  ninelives: {
    goal: 'Triff 1 bis 20 der Reihe nach, bevor deine Leben ausgehen.',
    turn: 'Drei Darts. Jeder Treffer aufs Ziel bringt dich zur nächsten Zahl.',
    score: 'Triffst du in einer Runde gar nicht, verlierst du ein Leben. Double und Triple bringen nichts extra.',
    win: 'Wer zuerst die 20 trifft, gewinnt. Bleibt nur einer mit Leben übrig, gewinnt er.',
    opts: { nlLives: '3: so spielen es die meisten Regeln. 9: wie der Name sagt.' },
    example: 'Du stehst auf 6 und triffst 6 und 7. Weiter geht es mit der 8.',
  },
  baseball: {
    goal: 'Hol in neun Innings möglichst viele Runs.',
    turn: 'Inning 1 zählt nur die 1, Inning 2 nur die 2 und so weiter bis zur 9. Jeder wirft drei Darts je Inning.',
    score: 'Single bringt 1 Run, Double 2, Triple 3. Andere Zahlen zählen nicht. Höchstens 9 Runs je Inning, 81 im ganzen Spiel. Die Runs werden nicht mit der Inning-Nummer malgenommen.',
    win: 'Nach dem neunten Inning gewinnt, wer die meisten Runs hat. Bei Gleichstand gibt es Extra-Innings, nur die Punktgleichen werfen weiter, bis nach einem Inning einer vorn liegt.',
    opts: {
      bbExtra: 'Extra-Innings auf Bull: 25 bringt 1 Run, Bull 2 (so spielen es die meisten Quellen). Weiter mit 10, 11 …: Die Extra-Innings gehen auf die nächsten Zahlen, nach der 20 aufs Bull.',
      bbSeventh: 'Ohne Run halbiert („7th Inning Catch"): Wer im siebten Inning keinen Run holt, verliert die Hälfte seiner Runs, abgerundet.',
    },
    example: 'Inning 4: Du triffst 4, D4 und T4. Das sind 1 + 2 + 3 = 6 Runs.',
  },
  fives: {
    goal: 'Sammle Fünfer-Punkte, bis du genau das Ziel erreichst.',
    turn: 'Du wirfst drei Darts und addierst ihre Werte. Ist die Summe durch 5 teilbar, bekommst du Summe geteilt durch 5 Punkte.',
    score: 'Eine Summe, die nicht durch 5 teilbar ist, zählt nicht. Geht ein Dart daneben, zählt die ganze Runde nicht. Die App zeigt dir während der Runde die Summe und wie viel bis zur nächsten Fünf fehlt.',
    win: 'Wer zuerst das Ziel erreicht, gewinnt.',
    opts: {
      fvGoal: 'Wie viele Punkte du brauchst. 51 heißt das Spiel „Fifty-One by Fives", 50 und 100 sind in englischen Pubs üblich.',
      fvOver: 'Genau treffen (Bust): Würdest du über das Ziel kommen, zählt die Runde nicht. Das steht oft schon nach dem ersten oder zweiten Dart fest, dann endet die Runde sofort mit Bust. Erreichen reicht: Überschreiten gewinnt auch.',
      fvDt: 'Voller Wert: Double und Triple zählen doppelt und dreifach. Wie Single: Ein Double oder Triple zählt nur den Zahlenwert. Bull zählt immer 25 oder 50.',
    },
    example: 'T20, 20 und 5 sind 85. 85 geteilt durch 5 ergibt 17 Punkte. Mit 20, 20 und 3 hast du 43, das zählt nicht.',
  },
  steeples: {
    goal: 'Lauf den Kurs von 1 bis 20 und zum Schluss Bull als Erster.',
    turn: 'Drei Darts auf deine aktuelle Zahl. Jeder Treffer bringt dich weiter. Double überspringt die nächste Zahl, Triple die nächsten zwei. Über Bull springst du nicht hinweg.',
    score: 'Je nach Einstellung kostet dich eine Runde ein Feld. Runde ohne Treffer: Trifft keiner deiner drei Darts das Ziel, gehst du ein Feld zurück. Fehltreffer: Triffst du eine andere Zahl des Kurses, also außer der Reihe, musst du nach der Runde zurück. Das gilt auch für Bull, solange es nicht dein Ziel ist. Daneben hat dann keine Folgen, mehrere Fehltreffer in einer Runde kosten nur einmal. Vor die 1 fällt niemand.',
    win: 'Wer zuerst Bull trifft, gewinnt.',
    opts: {
      stBack: 'Runde ohne Treffer: die schnellere Hausregel, ein Treffer je Runde reicht, andere Zahlen kosten nichts. Fehltreffer, 1 Feld: die strenge Regel der Quelle, sie sagt nur „zurück auf die vorige Zahl", du verlierst ein Ziel. Fehltreffer, Rundenbeginn: Du stehst wieder dort, wo deine Runde begann, ihr Fortschritt verfällt. Nie: kein Rückschritt.',
    },
    example: 'Ziel 7 mit „Runde ohne Treffer": Du triffst D7 und stehst auf 9, die 16 danach kostet nichts. Mit „Fehltreffer: 1 Feld" geht es nach derselben Runde auf der 8 weiter.',
  },
  war: {
    goal: 'Erobere mehr Felder als die anderen und halte sie.',
    turn: 'Drei Darts. Treffer auf ein freies Feld bringen dir Marks darauf. Wer zuerst genug Marks hat, erobert das Feld. Deine Marks auf freien Feldern bleiben über die Runden stehen.',
    score: 'Nach einer Eroberung hat jeder andere Spieler genau eine Runde, um das Feld zurückzuerobern. Dazu muss er in dieser Runde mehr Marks darauf werfen, als der Halter hat. Die Stärke steht im Feld. Danach ist das Feld gesichert. Gelingt die Rückeroberung, beginnt das Ganze von vorn.',
    win: 'Sind alle Felder gesichert, gewinnt, wer die meisten hält (bei „Punktwert“: die höchste Summe). Bei Gleichstand werfen die Gleichen je eine Runde aufs Bull, 25 zählt 1 Mark, Bull 2. Mehr Marks gewinnt.',
    opts: {
      warStyle: 'Erobern und halten: wie oben. Runden: Jeder wirft die eingestellte Zahl Runden. Auf jedem Feld sammelst du über das ganze Spiel Treffer. Das Feld gehört dem, der darauf am meisten hat. Wer gleichzieht, muss überbieten, bis dahin behält der Halter das Feld. Nach der letzten Runde gewinnt, wer die meisten Felder hält. Steht es gleich, werfen die Gleichen an der Spitze Extra-Runden mit je drei Darts, bis nach einer Runde einer vorn liegt. Ihre Treffer zählen weiter auf die Felder.',
      warRounds: 'Nur bei „Runden“: wie viele Runden jeder wirft.',
      warCount: 'Nur bei „Runden“. Marks: Single 1, Double 2, Triple 3, 25 zählt 1, Bull 2. Treffer: Jeder Treffer zählt 1, egal welcher Ring.',
      warSet: '15–20 + Bull: sieben Felder wie beim Cricket. 1–20 + Bull: alle 21 Felder, das dauert deutlich länger.',
      warScore: 'Felder zählen: Jedes gehaltene Feld zählt 1. Punktwert: Jedes gehaltene Feld zählt seine Zahl, die 20 bringt 20 Punkte, die 15 bringt 15, Bull 25. Damit sind die hohen Zahlen härter umkämpft. Am Ende gewinnt die höchste Summe. Gilt für beide Spielarten.',
      warNeed: 'Nur bei „Erobern und halten“. 3 Marks: Single 1, Double 2, Triple 3, 25 zählt 1, Bull 2. 1 Treffer: Jeder Treffer erobert ein freies Feld sofort. Stärke und Rückeroberung zählen auch hier Single 1, Double 2, Triple 3.',
    },
    example: 'Anna erobert die 20 mit T20, Stärke 3. In seiner nächsten Runde trifft Ben T20 und 20, das sind 4 Marks. Die 20 gehört jetzt Ben, und Anna hat eine Runde für den Gegenangriff.',
  },
  scram: {
    goal: 'Hol als Scorer mehr Punkte als dein Gegner.',
    turn: 'Einer ist Stopper, einer Scorer. Der Stopper wirft zuerst, dann wechseln sich beide mit je drei Darts ab. Jeder Treffer des Stoppers schließt die getroffene Zahl, egal welcher Ring.',
    score: 'Der Scorer punktet nur auf offenen Zahlen, mit dem vollen Wert: T20 bringt 60, Bull 50. Sobald der Stopper die letzte Zahl schließt, ist die Hälfte vorbei, auch mitten in seiner Runde. Dann tauscht ihr die Rollen. Genau zwei Spieler.',
    win: 'Nach beiden Hälften gewinnt die höhere Scorer-Summe. Bei Gleichstand wirft jeder einen Dart aufs Bull: Bull schlägt 25, 25 schlägt alles andere. Steht es wieder gleich, geht es so weiter.',
    opts: {
      scBull: '1–20 + Bull: Auch Bull ist eine Zahl, 25 und Bull schließen es beide. 1–20: ohne Bull.',
    },
    example: 'Als Stopper triffst du 20, T19 und 18: Alle drei sind zu. Dein Gegner wirft als Scorer jetzt auf die 17 und tiefer.',
  },
  highlow: {
    goal: 'Übertriff bei High die Vorgabe, unterbiete sie bei Low.',
    turn: 'Wer das Leg anwirft, legt mit zwei Darts vor. Danach hat jeder drei Darts. Dein Ergebnis ist die neue Vorgabe für den Nächsten, auch wenn du sie nicht geschafft hast.',
    score: 'High: Die Felder zählen wie in X01. Low: Die Felder zählen ihren Wert, Bull zählt −50, 25 zählt −25, daneben +25. Summen unter 0 sind möglich. Gleich viel reicht in beiden Fällen nicht: Wer die Vorgabe nicht schafft, verliert ein Leben.',
    win: 'Jeder hat 3 Leben. Wer keine mehr hat, ist raus. Der Letzte gewinnt.',
    opts: {
      hlDir: 'High: höher werfen als die Vorgabe. Low: niedriger werfen.',
      hlPlus: 'Leben zurück: Schaffst du die Vorgabe um genau 1, bekommst du ein verlorenes Leben zurück.',
      hl180: 'Nur bei High. Kostet ein Leben: Wer 180 wirft, verliert ein Leben. Ausnahme: Die Vorgabe ist 177, dann schlägt nur 180 sie.',
    },
    example: 'High: Anna legt mit zwei Darts 45 vor. Ben wirft 60 und schafft es, jetzt muss Carla mehr als 60 werfen. Low: Die Vorgabe ist 12. Du wirfst 1, 1 und Bull, das sind −48.',
  },
  snooker: {
    goal: 'Hol mit Roten und Farben mehr Punkte als die anderen.',
    turn: 'Erst eine Rote, dann eine Farbe, dann wieder eine Rote. 15 Rote: Rot sind 1 bis 15 (je 1 Punkt), die Farben sind 16 Gelb 2, 17 Grün 3, 18 Braun 4, 19 Blau 5, 20 Rosa 6, Bull und 25 Schwarz 7. Dein Break läuft über mehrere Runden weiter, solange du triffst. Kurz: Rot sind 1 bis 9, Farben 10 Gelb 2 bis 15 Schwarz 7, Bull 8. Jeder wirft drei Darts je Runde. Der Ring ist egal, Double und Triple zählen wie Single.',
    score: '15 Rote: Eine getroffene Rote ist eingelocht und danach weg, die Farben bleiben, solange Rote liegen. Daneben, eine schon eingelochte Rote oder Rot statt Farbe beendet dein Break ohne Strafe. Triffst du eine Farbe, wenn Rot dran ist, ist das ein Foul: Der Nächste bekommt 4 Punkte, bei Blau, Rosa oder Schwarz deren Wert. Sind alle Roten weg, folgen die Farben der Reihe nach von Gelb bis Schwarz. Kurz: Die Roten bleiben im Spiel. Ein Fehlwurf zählt nicht, danach musst du wieder Rot treffen. Fouls gibt es nicht.',
    win: '15 Rote: Wenn alles eingelocht ist, gewinnt die höchste Summe. Bei Gleichstand wird Schwarz wieder aufgesetzt: Wer zuerst Bull trifft, gewinnt. Kurz: Nach der letzten Runde gewinnt die höchste Summe, Gleichstand geht ins Stechen.',
    opts: {
      snVar: '15 Rote (darts501): das lange Spiel mit Break und Fouls. Kurz: 9 Rote, feste Rundenzahl.',
      snCall: 'Nur bei 15 Roten. Mit Ansage: Vor dem Wurf auf eine Farbe tippst du sie an. Triffst du eine andere Farbe, ist das ein Foul, der Nächste bekommt den höheren Wert von angesagter und getroffener Farbe, mindestens 4. Auch in der Farbfolge am Ende ist eine falsche Farbe ein Foul. Ohne Ansage: Jede Farbe nach einer Roten zählt, ein Foul gibt es nur bei einer Farbe statt Rot.',
      snRounds: 'Nur bei Kurz: wie viele Runden jeder wirft.',
    },
    example: '15 Rote mit Ansage: Du triffst 7 (Rot, 1 Punkt), sagst Rosa an und triffst 20 (6 Punkte). Dann triffst du 3 (Rot). Nach drei Darts geht dein Break in der nächsten Runde weiter. Sagst du Blau an und triffst 18 (Braun), ist das ein Foul: Der Nächste bekommt 5.',
  },
  engcricket: {
    goal: 'Hol am Schlag mehr Runs als die andere Seite und wirf als Bowler ihre Wickets schnell ab.',
    turn: 'Eine Seite ist Batter, die andere Bowler. Der Batter wirft zuerst, danach geht es mit je drei Darts abwechselnd weiter. Der Batter wirft auf hohe Punkte, der Bowler auf 25 und Bull. Wer das Leg anwirft, schlägt zuerst.',
    score: 'Batter: Von der Summe deiner drei Darts zählt nur, was über 40 liegt, als Runs. 60 bringt 20 Runs, 40 oder weniger bringt nichts. Bowler: 25 nimmt ein Wicket, Bull zwei. Alles andere zählt nicht. Ist das letzte Wicket weg, endet das Innings sofort, auch mitten in der Runde. Dann tauscht ihr die Rollen. Genau zwei Spieler oder zwei Teams.',
    win: 'Nach allen Innings gewinnt die höhere Summe. Liegt der Batter im letzten Innings vorn, gewinnt er sofort. Bei gleich vielen Runs endet das Leg unentschieden und zählt für niemanden.',
    opts: {
      ecWickets: 'Wie viele Wickets der Bowler nehmen muss. Die meisten Quellen nennen 10, darts501 nennt 11.',
      ecInnings: '1: Jede Seite schlägt einmal. 2: Jede Seite schlägt zweimal, immer abwechselnd, das Spiel dauert etwa doppelt so lang.',
      ecRuns: 'Nur über 40: wie oben. Jeder Punkt: Alle Punkte des Batters zählen als Runs.',
      ecBull: 'Zählt Punkte: 25 und Bull bringen dem Batter 25 und 50 Punkte. Kostet Wickets (darts501): Trifft der Batter 25, verliert er selbst ein Wicket, beim Bull zwei. Punkte gibt es dafür nicht.',
    },
    example: 'Du bist Batter und wirfst T20, 20 und 5. Das sind 85 Punkte, also 45 Runs. Dein Gegner wirft 25, Bull und 3: Du hast drei Wickets weniger.',
  },
  football: {
    goal: 'Hol dir mit dem Bull den Ball und schieß dann Tore auf die Doppel.',
    turn: 'Drei Darts pro Runde. Triff zuerst das Bull, dann bist du am Ball. Hast du in dieser Runde noch Darts, wirfst du damit schon auf Tore.',
    score: 'Am Ball ist jedes Doppel ein Tor, auch dasselbe mehrmals. Bull zählt als Doppel. Das Bull, das dir den Ball bringt, ist noch kein Tor. Den Ball behältst du bis zum Ende des Legs, jeder Spieler hat seinen eigenen. Sobald du am Ball bist, steht die Vorwahl auf Double.',
    win: 'Wer zuerst die eingestellte Zahl Tore hat, gewinnt das Leg. Allein spielst du auf möglichst wenige Darts.',
    opts: {
      fbGoals: 'Wie viele Tore zum Sieg nötig sind. Die Quellen nennen 10, mit 5 geht es schneller.',
      fbKick: 'Nur Bull: Nur die 50 bringt dir den Ball. Bull oder 2 × 25: Auch zwei Treffer auf die 25 reichen, sie dürfen in verschiedenen Runden fallen.',
    },
    example: 'Du triffst Bull und bist am Ball. Mit dem zweiten Dart triffst du D20: 1:0. Der dritte landet in der 5 und zählt nicht.',
  },
  countup: {
    goal: 'Wirf in acht Runden so viele Punkte wie möglich.',
    turn: 'Drei Darts je Runde, jedes Feld zählt seinen Wert. Double doppelt, Triple dreifach, 25 zählt 25, Bull 50.',
    score: 'Alle Punkte werden addiert, es gibt kein Überwerfen.',
    win: 'Nach acht Runden gewinnt die höchste Summe. Bei Gleichstand werfen nur die Punktgleichen je eine weitere Runde. Allein spielst du auf einen hohen Endstand.',
    opts: {},
    example: 'T20, T20 und 20 sind 140 Punkte in einer Runde. Acht solche Runden ergeben 1120.',
  },
  atc: {
    goal: 'Triff die Zahlen 1 bis 20 der Reihe nach, auf Wunsch absteigend oder in zufälliger Reihenfolge.',
    turn: 'Drei Darts auf deine aktuelle Zahl. Jeder Treffer bringt dich zur nächsten, auch mehrmals in einer Runde.',
    score: 'Andere Zahlen zählen nicht. Das Tastenfeld hebt dein Ziel in deiner Farbe hervor.',
    win: 'Wer zuerst durch ist, gewinnt das Leg. Allein spielst du auf möglichst wenige Darts.',
    opts: {
      atcBull: 'Mit Bull musst du zusätzlich das Bull treffen, aufsteigend als letztes Ziel.',
      atcOrder: 'Aufsteigend: 1 bis 20, dann Bull. Absteigend: erst Bull, dann 20 bis 1. Zufällig: Alle Ziele kommen in einer ausgelosten Reihenfolge, Bull irgendwo dazwischen. Jedes Leg lost neu aus. Das Brett zeigt die Folge.',
      atcZone: 'Jedes Feld: Single, Double und Triple zählen gleich. D/T springt: Double bringt dich zwei Ziele weiter, Triple drei. Über Bull springst du nicht hinweg, Bull musst du selbst treffen. Nur Doppel bzw. Nur Triple: Nur dieser Ring zählt, beim Bull nur das Bull. Die Vorwahl steht dann auf diesem Ring.',
    },
    example: 'Du stehst auf 5. Mit „D/T springt" bringt dich T5 auf die 8.',
  },
  dbl: {
    goal: 'Triff jedes Doppel einmal, mit möglichst wenigen Darts.',
    turn: 'Drei Darts auf dein aktuelles Doppel. Erst ein Treffer bringt dich zum nächsten. Die Vorwahl steht auf Double.',
    score: 'Nur das Doppel der Zielzahl zählt. Die Statistik misst, wie viele Darts du je Doppel brauchst.',
    win: 'Wer zuerst alle Doppel hat, gewinnt. Allein zählen deine Darts.',
    opts: {
      dbOrder: 'In welcher Reihenfolge du die Doppel spielst. Zufällig wird jedes Leg neu ausgelost.',
      dbBull: 'Ja: Bull kommt als letztes Ziel dazu.',
    },
    example: 'Ziel D16. Du triffst 16, D8 und D16. Erst der dritte Dart zählt, dann geht es mit dem nächsten Doppel weiter.',
  },
  chase: {
    goal: 'Triff T10 bis T20 der Reihe nach, dann 25, dann Bull.',
    turn: 'Drei Darts auf dein aktuelles Ziel. Jeder Treffer bringt dich ein Ziel weiter. Die Vorwahl steht auf Triple.',
    score: 'Nur das genaue Feld zählt. Bei T15 zählen weder 15 noch D15. Bei 25 zählt das Bull nicht und umgekehrt.',
    win: 'Wer zuerst durch ist, gewinnt.',
    opts: { chLaps: '3 (Three-headed): Du spielst die ganze Folge dreimal hintereinander.' },
    example: 'Du stehst auf T12 und triffst T12 und T13. Weiter geht es mit T14.',
  },
  bobs: {
    goal: 'Doppeltraining: Bring deine 27 Startpunkte durch alle Doppel.',
    turn: 'Runde 1 zielt auf D1, Runde 2 auf D2 und so weiter bis D20, auf Wunsch zum Schluss Bull. Die Vorwahl steht auf Double.',
    score: 'Jeder Treffer aufs Ziel-Doppel bringt dessen Wert. Trifft keiner deiner drei Darts, wird der Wert abgezogen.',
    win: 'Bei mehreren Spielern liegt vorn, wer weiter kommt, dann der höhere Stand. Gleichstand geht ins Stechen auf Bull.',
    opts: {
      bBull: 'Mit oder ohne Bull (50) als letzte Runde.',
      bHard: 'Ausscheiden: Wer unter 0 fällt, ist raus. Weiterspielen: Du spielst mit negativem Stand weiter.',
    },
    example: 'Runde 3 mit 25 Punkten: D3 bringt 6, du hast 31. Verfehlst du dreimal, sind es 19.',
  },
  c121: {
    goal: 'Checke von 121 aus mit einem Doppel und arbeite dich nach oben.',
    turn: 'Du zählst wie in X01 herunter. Für jeden Versuch hast du die eingestellte Zahl Darts.',
    score: 'Geschafft: Dein nächstes Ziel ist eins höher. Nicht geschafft: eins tiefer oder zurück auf 121. Du fällst nie unter 121 und nie unter ein gesichertes Ziel. Überwerfen ist ein Bust.',
    win: 'Nach allen Versuchen zählt das höchste gecheckte Ziel, dann die Zahl der Checks.',
    opts: {
      cTurns: 'Wie viele Darts du für einen Versuch hast.',
      cAttempts: 'Wie viele Versuche jeder bekommt.',
      cFail: 'Ziel −1: Nach einem Fehlversuch geht es eins tiefer. Zurück auf 121: Du fängst wieder unten an.',
      cLock: 'Check in 3 Darts sichert: Schaffst du ein Ziel mit höchstens drei Darts, fällst du nie mehr darunter. Nie: Es gibt keine Sicherung.',
    },
    example: 'Ziel 121: T20, T11, D14 ist ein Check in drei Darts. Dein nächstes Ziel ist 122 und 121 ist gesichert.',
  },
  gallery: {
    goal: 'Checke 121 bis 130 oder deine eigenen Ziele nacheinander mit möglichst wenigen Darts.',
    turn: 'Für jede Zahl hast du höchstens 9 Darts, also 3 Runden. Du zählst wie in X01 herunter. Wann die Zahl gecheckt ist, legen die Einstellungen fest.',
    score: 'Punkte je Check: mit 3 Darts 12, mit 4 Darts 8, mit 5 Darts 6, mit 6 Darts 5, mit 7 Darts 3, mit 8 Darts 2, mit 9 Darts 1. Ohne Check gibt es 0 und es geht mit der nächsten Zahl weiter. Ein Bust setzt dich auf den Stand vor der Runde zurück.',
    win: 'Die höchste Summe nach allen Zielen gewinnt (bei 121–130 höchstens 120). Gleichstand geht ins Stechen mit dem letzten Ziel + 1.',
    opts: {
      gaSet: '121–130: die zehn Zahlen der Reihe nach. Eigene: Du tippst im Setup bis zu 20 Ziele zwischen 2 und 501 ins Ziffernfeld, gespielt wird in dieser Reihenfolge. Spiele mit eigenen Zielen zählen in der Statistik nur bei der Checkout-Quote, weil ihre Punkte nicht mit 121–130 vergleichbar sind.',
      gaOver: 'Checkt: Die Zahl ist gecheckt, sobald dein Rest 0 erreicht oder darunter fällt. Bust: Nur genau 0 checkt, wer überwirft, hat einen Bust.',
      gaOut: 'Beliebig: Jeder Dart darf checken. Double Out: Der checkende Dart muss ein Doppel sein, Bull zählt als Doppel. Master Out: Doppel oder Triple. Checkt ein anderer Dart, ist das ein Bust.',
    },
    example: '122 mit T20, T18, D4 ist ein Check in drei Darts und bringt 12 Punkte. Mit „Überwerfen: Checkt" und „Finish: Beliebig" reichen auch T20, T20 und die 5.',
  },
  jdc: {
    goal: 'Hol in drei Teilen möglichst viele Punkte.',
    turn: 'Teil 1: je eine Runde auf 10, 11, 12, 13, 14 und 15. Teil 2: je ein Dart auf D1 bis D20, dann auf Bull. Teil 3: je eine Runde auf 15 bis 20.',
    score: 'In Teil 1 und 3 zählt der Feldwert. Single, Double und Triple der Zahl in einer Runde sind ein Shanghai und bringen 100 extra. In Teil 2 bringt jedes getroffene Doppel 50, das Bull 100.',
    win: 'Allein zählt deine Summe als Stufe: White bis 149, Purple ab 150, Yellow ab 300, Green ab 450, Blue ab 600, Red ab 700, Black ab 850. Mehrere Spieler: Die höchste Summe gewinnt.',
    opts: { jdReps: 'Standard: wie oben, so beschreiben es die meisten Quellen. Lang: fünf Runden je Zahl und fünf Durchgänge der Doppel. Die Stufen gelten nur für Standard.' },
    example: 'Auf die 12 triffst du 12, D12 und T12: 72 Punkte plus 100 für den Shanghai.',
  },
};

for (const [m, h] of Object.entries(HELP_DE)) h.opts.teams = [TEAMS_DE, TEAM_NOTES_DE[m]].filter(Boolean).join(' ');

export const TERMS = LANG === 'en' ? TERMS_EN : TERMS_DE;
export const HELP = LANG === 'en' ? HELP_EN : HELP_DE;
export { TERMS_DE, HELP_DE };
