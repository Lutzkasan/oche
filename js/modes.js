// Alles, was die Oberfläche je Modus braucht, an einer Stelle. Spielregeln liegen in js/rules/, Erklärtexte in help.js.
//   label, group      Name und Gruppe im Modusmenü (classic, party, training)
//   opts              Setup-Optionen [Schlüssel, Beschriftung, [[Wert, Text], …], Vorgabe, wann(setup)]. Ohne Vorgabe gilt
//                     der erste Wert. wann (optional): Das Setup zeigt die Option nur, wenn wann(setup) wahr ist.
//                     config(setup) lässt eine verborgene Option weg. Die Regelerklärung zeigt immer alle.
//   config(setup)     Regelparameter                  prepare(cfg, n, playerIds)  Vorbereitung je Match (optional). Zufall je Leg: draw in der Regel
//   board(st)         Spielbrett                      nums(st)         Zahlentasten
//   targets(st)       hervorgehobene Tasten [[Zahl, Farbe]]            mult(st) Doppel/Triple-Taste markieren (2/3)
//   pre(st)           Doppel/Triple vorwählen (2/3, ab 0.10.0). Nur in Modi, in denen das ganze Spiel lang allein
//                     Doppel bzw. Triple zählt (Wunsch des Nutzers). Die Vorwahl gilt je Dart, Abwählen gilt für einen
//                     Dart. Golf bleibt ohne, dort zählt ein Single 3 Schläge. Halve-It, Bermuda, JDC und Follow the
//                     Leader auch, dort verlangen nur einzelne Runden Doppel/Triple.
//   turnSum(turn, st) Summenfeld der Runde (3 Darts)         homeScore(st, p) Stand in „Laufende Spiele"
//   col               [Kopf, Wert(matchLine)] im Match-Overlay          overlaySub(st, ev), bar(st)  optional
//   stopLabel(st)     Beschriftung der Taste „Fertig" (optional, Follow the Leader: „Passen")
//   entry(st, s, m)   Zusatz zum Dart-Eintrag (optional, Snooker: angesagte Farbe). Liefert ein Objekt zum
//                     Anhängen oder einen Text: Dann zählt der Dart nicht, die App zeigt den Text als Meldung.
//   stats(s, h)       Abschnitt in der Statistik (s = Zähler aus stats.js, h = Bausteine aus app.js)
//   setupExtra(s)     zusätzliches Eingabefeld im Setup (optional, Shooting Gallery: eigene Ziele, ab 0.10.0)
//   setupCheck(s)     Grund, warum das Spiel so nicht starten kann, sonst leer (optional)
import { matchLine, dartLabel } from './engine.js';
import { tr, trn, LANG } from './i18n.js';
import { suggestCheckout } from './checkout.js';
import { atcTargets, chaseTargets, chaseLabel } from './rules/atc.js';
import { shanghaiTarget } from './rules/shanghai.js';
import { bobsTarget } from './rules/bobs.js';
import { HALVE_SETS, BERMUDA, halveTarget, halveLabel, halveKey } from './rules/halveit.js';
import { NEED, cricketRows } from './rules/cricket.js';
import { ROUTE, hareTarget } from './rules/hare.js';
import { golfHole, golfTarget } from './rules/golf.js';
import { jdcVisit, jdcDartTarget, jdcGrade } from './rules/jdc.js';
import { galleryOut, galleryOwn, TARGETS_MIN, TARGETS_MAX, TARGETS_COUNT } from './rules/gallery.js';
import { bandsFor } from './rules/cotrain.js';
import { weakRests, weakFor } from './training.js';
import { INNINGS, baseballTarget } from './rules/baseball.js';
import { STEEPLE } from './rules/steeples.js';
import { canPass, passAllowed } from './rules/follow.js';
import { usesBeds, parseBed } from './rules/ttt.js';
import { warFields, warOpen, warScore, warRounds, warPoints } from './rules/war.js';
import { scramNums } from './rules/scram.js';
import { ecRuns, ecLast, ecLeft, RUN_LIMIT } from './rules/engcricket.js';
import { HALVES, tnBull, tnServing, tnCall } from './rules/tennis.js';
import { atc180Rounds, atc180Target } from './rules/atc180.js';
import { COUNTUP_ROUNDS } from './rules/countup.js';
import { startOf } from './rules/start.js';
import { snTable, snIsRed, snValue, snColourName, snOn, snNeedsCall } from './rules/snooker.js';
import {
  S, MODES, esc, num, pct, tLabel, signed, sumBy, ALL_NUMS, player, pcolor, pname,
  MARK_SVG, turnSlots, legSetLine, playerGrid, legTurns, roundTrack, posTrack, pips, tiebreakNote, checkoutHint, nameHtml, escName, sides, sideName,
} from './ui.js';

export const GROUPS = [['classic', tr('Klassiker')], ['party', tr('Party')], ['training', tr('Training')]];
// Wer gerade wirft, im Team ein Mitglied der Seite
const throwerHtml = (st) => nameHtml(player(S.game.playerIds[st.who]));
const B = [[1, tr('Ja')], [0, tr('Nein')]];
const PCT = LANG === 'en' ? '%' : ' %'; // Einheit hinter Prozentwerten in „Letzte Matches“

// ---------- Bretter ----------
function boardX01(st) {
  return playerGrid(st, (p, pl, active) => {
    const ml = matchLine(st, p);
    const rem = st.leg.rem[p];
    const hint = active && st.leg.opened[p] ? checkoutHint(suggestCheckout(rem, 3 - st.turn.darts.length, st.cfg.out)) : '';
    const last = ml.last ? (ml.last.bust ? 'Bust' : ml.last.points) : '–';
    return {
      body: `<div class="p-rem">${rem}</div>
      <div class="p-meta"><span>Ø <b>${num(ml.avg)}</b></span><span>${tr('Letzte')} <b>${last}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
      after: `${hint}
      ${!st.leg.opened[p] && st.cfg.in !== 'single' ? `<div class="p-note">${st.cfg.in === 'double' ? tr('Doppel zum Einstieg') : tr('Doppel/Triple zum Einstieg')}</div>` : ''}`,
    };
  });
}

// Felder-Brett für Cricket, Mickey Mouse und Shove Ha'penny. Zeilen aus der Regel (rule.rows).
function boardMarks(st) {
  const g = S.game, rows = st.rule.rows(st.cfg), leg = st.leg;
  const scored = st.rule.id === 'cricket' || st.cfg.points;
  const closed = (p) => rows.filter((r) => leg.marks[p][r.key] >= NEED).length;
  const allClosed = (r) => leg.marks.every((m) => m[r.key] >= NEED);
  return `<div class="cboard" style="--cols:${st.n}">
    <div class="c-row c-head"><span></span>${sides(g).map((pl, p) => {
      const active = st.current === p && !st.finished;
      return `<span class="c-player ${active ? 'active' : ''}" style="--pc:${pl.color}"><b>${sideName(st, p, pl)}</b><em>${scored ? leg.score[p] : `${closed(p)}/${rows.length}`}</em><small>${legSetLine(st, p)} MPR ${num(matchLine(st, p).mpr, 2)}</small></span>`;
    }).join('')}</div>
    ${rows.map((r) => `<div class="c-row ${allClosed(r) ? 'closed' : ''}"><span class="c-num">${r.label}</span>
      ${sides(g).map((_, p) => `<span class="c-mark m${Math.min(leg.marks[p][r.key], 3)} ${st.current === p ? 'active' : ''}">${MARK_SVG[Math.min(leg.marks[p][r.key], 3)]}</span>`).join('')}</div>`).join('')}
    ${st.turn ? `<div class="c-turn" style="--pc:${pcolor(st.current)}"><span>${throwerHtml(st)}</span>${turnSlots(st)}</div>` : ''}
  </div>`;
}

// Zielfolge mit Position: Around the Clock, Doppel-Training, Chase the Dragon
function boardSeq(labels, fmtCur) {
  return (st) => playerGrid(st, (p) => {
    const pos = st.leg.pos[p], ml = matchLine(st, p), lab = labels(st.cfg);
    return {
      body: `<div class="p-rem">${pos < lab.length ? `<span class="p-lbl">${tr('Ziel')}</span>${fmtCur(st.cfg, pos)}` : '✓'}</div>
      ${posTrack(lab, pos)}
      <div class="p-meta"><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span><span>${tr('Geschafft')} <b>${pos}/${lab.length}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
    };
  });
}
const atcLabels = (cfg) => atcTargets(cfg).map((t) => (t === 25 ? 'B' : t));
const boardAtc = boardSeq(atcLabels, (cfg, pos) => tLabel(atcTargets(cfg)[pos]));
const boardDbl = boardSeq(atcLabels, (cfg, pos) => { const t = atcTargets(cfg)[pos]; return t === 25 ? 'Bull' : 'D' + t; });
const boardChase = boardSeq((cfg) => chaseTargets(cfg).map(chaseLabel), (cfg, pos) => chaseLabel(chaseTargets(cfg)[pos]));

function boardShanghai(st) {
  const cont = st.leg.contenders;
  return playerGrid(st, (p) => {
    const ml = matchLine(st, p), out = cont && !cont.includes(p);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${st.leg.score[p]}</div>
      <div class="p-meta"><span>${tr('Runden')} <b>${st.leg.rounds[p]}</b></span><span>${tr('Ø/Runde')} <b>${num(ml.ppr)}</b></span><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span></div>
      ${cont && !out ? '<div class="p-note">' + tr('Im Stechen') + '</div>' : ''}`,
    };
  });
}

function boardKiller(st) {
  const cfg = st.cfg;
  return playerGrid(st, (p) => {
    const lives = st.leg.lives[p], out = lives <= 0, ml = matchLine(st, p);
    const need = cfg.zone === 'double' ? 'D' + cfg.numbers[p] : cfg.numbers[p];
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem"><span class="p-lbl">${tr('Zahl')}</span>${cfg.numbers[p]}</div>
      ${pips(startOf(cfg, p, cfg.lives), lives)}
      <div class="p-note">${out ? tr('Raus') : st.leg.killer[p] ? '<span class="badge">' + tr('Killer') + '</span>' : tr('Braucht {x} zum Killer', { x: need })}</div>
      <div class="p-meta"><span>${tr('Leben genommen')} <b>${ml.taken}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
    };
  });
}

// Blind Killer: Die Zahlen im Spiel sind sichtbar, ihre Besitzer nicht. Aufsteigend sortiert, damit die
// Reihenfolge nichts über die Spielerreihenfolge verrät. Ausgeschiedene Zahlen zeigen ihren Besitzer.
function boardBlind(st) {
  const cfg = st.cfg, leg = st.leg;
  const order = cfg.numbers.map((nr, q) => [nr, q]).sort((a, b) => a[0] - b[0]);
  const nums = order.map(([nr, q]) => {
    const out = leg.lives[q] <= 0;
    return `<div class="bk-num ${out ? 'out' : ''}" style="${out ? `--pc:${pcolor(q)}` : ''}"><b>${nr}</b>${pips(cfg.lives, leg.lives[q])}<small>${out ? escName(pname(q)) : '?'}</small></div>`;
  }).join('');
  return `<div class="bk"><div class="bk-nums" style="--cnt:${order.length}">${nums}</div>
    ${playerGrid(st, (p, pl, active) => {
      const out = leg.lives[p] <= 0;
      return {
        cls: out ? 'out' : '',
        body: `<div class="p-note">${out ? tr('Raus · Zahl {n}', { n: cfg.numbers[p] }) : tr('Im Spiel')}</div>
        <div class="p-meta"><span>${tr('Leben genommen')} <b>${matchLine(st, p).taken}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
        after: active ? '<button class="btn sm peek" data-a="peek">' + tr('Meine Zahl ansehen') + '</button>' : '',
      };
    })}</div>`;
}

// Im Stechen nicht mehr dabei: wirft nicht mehr. Bis 0.19.3 zeigte die Karte trotzdem das nächste Ziel und eine Runde zu viel.
const tbOut = (leg, p) => Boolean(leg.contenders) && !leg.contenders.includes(p);
// „3/10“: laufende Runde, nach dem Ausscheiden im Stechen die letzte gespielte
const roundNo = (leg, p) => (tbOut(leg, p) ? `${leg.rounds[p]}/${leg.rounds[p]}` : `${Math.min(leg.rounds[p] + 1, leg.stage)}/${leg.stage}`);

function boardBobs(st) {
  const labels = Array.from({ length: st.cfg.bull ? 21 : 20 }, (_, i) => (i < 20 ? i + 1 : 'B'));
  return playerGrid(st, (p) => {
    const leg = st.leg, ml = matchLine(st, p);
    const out = leg.contenders ? !leg.contenders.includes(p) : leg.out[p];
    const t = bobsTarget(leg, p);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${leg.score[p]}</div>
      ${roundTrack(st, p, labels)}
      <div class="p-meta"><span>${tr('Ziel')} <b>${leg.out[p] && !leg.contenders ? '–' : !out && leg.rounds[p] < leg.stage ? (t === 25 ? 'Bull' : 'D' + t) : '✓'}</b></span><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>
      ${leg.out[p] && !leg.contenders ? '<div class="p-note">' + tr('Raus, unter 0') + '</div>' : tiebreakNote(st, p)}`,
    };
  });
}

function boardHalveit(st) {
  const labels = st.cfg.targets.map((t) => (t === 'B' || t === 'DB' ? 'B' : t));
  return playerGrid(st, (p) => {
    const leg = st.leg, ml = matchLine(st, p);
    const out = tbOut(leg, p);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${leg.score[p]}</div>
      ${roundTrack(st, p, labels)}
      <div class="p-meta"><span>${tr('Ziel')} <b>${!out && leg.rounds[p] < leg.stage ? halveLabel(halveTarget(leg, p, st.cfg)) : '✓'}</b></span><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span><span>${tr('Halbiert')} <b>${ml.halved}</b></span></div>
      ${tiebreakNote(st, p)}`,
    };
  });
}

function boardC121(st) {
  return playerGrid(st, (p, pl, active) => {
    const leg = st.leg, cfg = st.cfg;
    const out = tbOut(leg, p), done = out || leg.rounds[p] >= leg.stage;
    const lock = leg.floor[p] > cfg.start ? ` · ${tr('gesichert')} ${leg.floor[p]}` : '';
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${done ? '✓' : `<span class="p-lbl">${tr('Ziel')} ${leg.target[p]}${lock}</span>${leg.rem[p]}`}</div>
      <div class="p-meta"><span>${tr('Versuch')} <b>${roundNo(leg, p)}</b></span><span>${tr('Darts')} <b>${leg.attemptDarts[p]}/${cfg.turns * 3}</b></span><span>${tr('Bestes')} <b>${leg.best[p] || '–'}</b></span><span>${tr('Checks')} <b>${leg.checks[p]}</b></span></div>
      ${tiebreakNote(st, p)}`,
      after: active ? checkoutHint(suggestCheckout(leg.rem[p], 3 - st.turn.darts.length, 'double')) : '',
    };
  });
}

// Checkout-Trainer: Rest groß, Leiste der Aufgaben (gecheckt, verfehlt, offen), Weg zum Ein- und Ausblenden
function boardCotrain(st) {
  const show = S.coHint ?? st.cfg.hint;
  return playerGrid(st, (p, pl, active) => {
    const leg = st.leg, ml = matchLine(st, p), out = tbOut(leg, p), done = out || leg.rounds[p] >= leg.stage, turns = legTurns(st, p);
    const cells = Array.from({ length: st.cfg.count }, (_, i) => `<i class="${i < leg.rounds[p] ? (turns[i]?.infos.some((x) => x.checkout) ? 'on' : 'miss') : i === leg.rounds[p] && active ? 'cur' : ''}">${i < leg.rounds[p] || (i === leg.rounds[p] && active) ? st.cfg.targets[i] : '·'}</i>`).join('');
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${done ? '✓' : `<span class="p-lbl">${tr('Checke')} ${leg.target[p]}</span>${leg.rem[p]}`}</div>
      <div class="track co-track">${cells}</div>
      <div class="p-meta"><span>${tr('Gecheckt')} <b>${leg.checks[p]}/${leg.rounds[p]}</b></span><span>${tr('Quote')} <b>${pct(ml.rate)}</b></span></div>
      ${tiebreakNote(st, p)}`,
      after: active ? `${show ? checkoutHint(suggestCheckout(leg.rem[p], 3 - st.turn.darts.length, 'double')) : ''}<button class="btn sm peek" data-a="coHint" data-v="${show ? 0 : 1}">${show ? tr('Weg ausblenden') : tr('Weg zeigen')}</button>` : '',
    };
  });
}
// Im Setup: welche Reste häufiger drankommen, damit die Auswahl nachvollziehbar ist
function cotrainNote(s) {
  const ids = s.players.filter((id) => !player(id).bot);
  if (!ids.length || S.view === 'tourSetup') return '';
  const weak = weakFor(ids, S.games, s.ctLevel);
  return `<p class="muted small">${weak.length ? tr('Kommt öfter dran: {x}', { x: weak.slice(0, 12).join(', ') + (weak.length > 12 ? ' …' : '') }) : tr('Die Reste sind zufällig, bis Darthur in dieser Stufe Problemzahlen kennt. Deine X01-Spiele mit Double Out zählen dafür mit.')}</p>`;
}

// „0 oder drunter": Ab welchem Wurf checkt ein einzelner Dart den Rest? Leer, solange kein Dart reicht.
function underHint(rem, out) {
  const note = (t) => `<div class="p-note">${t}</div>`;
  if (out === 'single') return rem <= 60 ? note(tr('Jeder Dart ab {n} Punkten checkt', { n: rem })) : '';
  const parts = [];
  if (rem <= 40) parts.push(tr('Doppel ab D{n}', { n: Math.ceil(rem / 2) })); else if (rem <= 50) parts.push('Bull');
  if (out === 'master' && rem <= 60) parts.push(tr('Triple ab T{n}', { n: Math.ceil(rem / 3) }));
  return parts.length ? note(tr('{x} checkt', { x: parts.join(tr(' oder ')) })) : '';
}

function boardGallery(st) {
  const { out, over } = galleryOut(st.cfg);
  return playerGrid(st, (p, pl, active) => {
    const leg = st.leg, ml = matchLine(st, p);
    const gone = tbOut(leg, p), done = gone || leg.rounds[p] >= leg.stage; // out ist hier die Finish-Regel
    return {
      cls: gone ? 'out' : '',
      body: `<div class="p-rem">${done ? '✓' : `<span class="p-lbl">${tr('Ziel')} ${leg.target[p]}</span>${leg.rem[p]}`}</div>
      <div class="p-meta"><span>${tr('Punkte')} <b>${leg.score[p]}</b></span><span>${tr('Versuch')} <b>${roundNo(leg, p)}</b></span><span>${tr('Darts')} <b>${leg.attemptDarts[p]}/9</b></span><span>${tr('Checks')} <b>${ml.checks}</b></span></div>
      ${tiebreakNote(st, p)}`,
      after: !active ? '' : over === 'under' ? underHint(leg.rem[p], out) : checkoutHint(suggestCheckout(leg.rem[p], 3 - st.turn.darts.length, out)),
    };
  });
}

function boardTtt(st) {
  const g = st.cfg.grid, leg = st.leg, sym = ['✕', '◯'];
  const heads = sides(S.game).map((pl, p) => {
    const active = st.current === p && !st.finished;
    return `<span class="c-player ${active ? 'active' : ''}" style="--pc:${pl.color}"><b>${['✕', '○'][p]} ${sideName(st, p, pl)}</b><em>${leg.owner.filter((o) => o === p).length}</em><small>${legSetLine(st, p) || tr('Felder')}</small></span>`;
  }).join('');
  const cells = g.map((v, i) => {
    const o = leg.owner[i];
    const prog = st.cfg.need > 1 && o < 0 ? sides(S.game).map((_, p) => (leg.marks[p][i] ? `<i style="--pc:${pcolor(p)}">${leg.marks[p][i]}/${st.cfg.need}</i>` : '')).join('') : '';
    const lbl = usesBeds(st.cfg) ? dartLabel(parseBed(st.cfg.beds[i])) : v === 25 ? 'Bull' : v;
    return `<div class="t-cell ${o >= 0 ? 'own' : ''}" ${o >= 0 ? `style="--pc:${pcolor(o)}"` : ''}><b>${lbl}</b>${o >= 0 ? `<span>${sym[o]}</span>` : ''}${prog ? `<small>${prog}</small>` : ''}</div>`;
  }).join('');
  return `<div class="ttt"><div class="tt-heads">${heads}</div><div class="tt-grid">${cells}</div>
    ${st.turn ? `<div class="c-turn" style="--pc:${pcolor(st.current)}"><span>${throwerHtml(st)}</span>${turnSlots(st)}</div>` : ''}</div>`;
}

const ring = (pos) => ((pos % 20) + 20) % 20;
function boardHare(st) {
  const leg = st.leg;
  const race = ROUTE.map((nr, i) => {
    const here = sides(S.game).map((_, q) => q).filter((q) => leg.pos[q] < 20 && ring(leg.pos[q]) === i);
    return `<i class="${here.length ? 'occ' : ''}"><b>${nr}</b>${here.map((q) => `<em style="--pc:${pcolor(q)}">${q === leg.hare ? 'H' : '●'}</em>`).join('')}</i>`;
  }).join('');
  return `<div class="hare"><div class="race">${race}</div>${playerGrid(st, (p) => {
    const isHare = p === leg.hare, gap = leg.pos[leg.hare] - leg.pos[p];
    return {
      head: `<span class="role ${isHare ? 'h' : ''}">${isHare ? tr('Hase') : tr('Hund')}</span>`,
      body: `<div class="p-rem"><span class="p-lbl">${tr('Ziel')}</span>${leg.pos[p] >= 20 ? '✓' : hareTarget(leg, p)}</div>
      <div class="p-meta">${isHare ? `<span>${tr('Geschafft')} <b>${leg.pos[p]}/20</b></span>` : `<span>${tr('Abstand')} <b>${gap}</b></span>`}<span>${tr('Quote')} <b>${pct(matchLine(st, p).hitRate)}</b></span></div>`,
    };
  })}</div>`;
}

// Muss der Werfer gerade das Ziel treffen? Vor dem ersten Dart stammen mode und hitAt noch aus der Vor-Aufnahme.
const hunting = (st) => Boolean(st.turn && st.leg.target && (st.turn.darts.length === 0 || (st.leg.mode === 'hit' && st.leg.hitAt < 0)));
function boardFollow(st) {
  const leg = st.leg;
  const t = leg.target;
  const head = t ? `<span class="p-lbl">${tr('Ziel')}</span><b>${dartLabel(t)}</b><small>${tr('von {x}', { x: escName(pname(leg.setter)) })}</small>` : '<span class="p-lbl">' + tr('Ziel') + '</span><b>?</b><small>' + tr('wird festgelegt') + '</small>';
  return `<div class="follow"><div class="ftarget">${head}</div>${playerGrid(st, (p, pl, active) => {
    const out = leg.lives[p] <= 0;
    let note = out ? tr('Raus') : '';
    if (active && !out) {
      note = !hunting(st) ? (st.cfg.set === 'first' ? tr('Dein nächster Treffer legt das neue Ziel fest') : tr('Dein letzter Dart legt das neue Ziel fest'))
        : leg.setter === p ? (passAllowed(st.cfg) ? tr('Dein Ziel kam zurück: treffen oder „Passen“') : tr('Dein Ziel kam zurück: Triff {x}, sonst −1 Leben', { x: dartLabel(leg.target) }))
          : tr('Triff {x}', { x: dartLabel(leg.target) });
    }
    return {
      cls: out ? 'out' : '',
      body: `${pips(startOf(st.cfg, p, st.cfg.lives), leg.lives[p])}<div class="p-note">${note}</div>
      <div class="p-meta"><span>${tr('Getroffen')} <b>${pct(matchLine(st, p).hitRate)}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
    };
  })}</div>`;
}

function boardGolf(st) {
  return playerGrid(st, (p) => {
    const leg = st.leg, turns = legTurns(st, p), done = leg.rounds[p];
    const out = tbOut(leg, p), cnt = out ? done : Math.max(leg.stage, done + (st.current === p ? 1 : 0));
    const cells = Array.from({ length: cnt }, (_, i) => {
      if (i < done) { const s = turns[i]?.strokes; return `<i class="${s === 1 ? 'ace' : s <= 3 ? 'on' : 'miss'}">${s}</i>`; }
      return `<i class="${i === done && st.current === p && !st.finished ? 'cur' : ''}">${tLabel(golfTarget(i + 1))}</i>`;
    }).join('');
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${leg.strokes[p]}<span class="p-unit">${tr('Schläge')}</span></div>
      <div class="track" style="--cnt:${cnt}">${cells}</div>
      <div class="p-meta"><span>${tr('Loch')} <b>${!out && (done < leg.stage || leg.contenders) ? tLabel(golfTarget(golfHole(leg, p))) : '✓'}</b></span><span>${tr('Ø/Loch')} <b>${num(matchLine(st, p).perHole)}</b></span><span>${tr('Hole in One')} <b>${matchLine(st, p).aces}</b></span></div>
      ${tiebreakNote(st, p)}`,
    };
  });
}

function boardKnockout(st) {
  const leg = st.leg;
  return playerGrid(st, (p) => {
    const out = leg.lives[p] <= 0, turns = legTurns(st, p), last = turns.at(-1);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${last ? last.points : '–'}<span class="p-unit">${tr('zuletzt')}</span></div>
      ${pips(startOf(st.cfg, p, st.cfg.lives), leg.lives[p])}
      <div class="p-meta"><span>${tr('Ø Runde')} <b>${num(matchLine(st, p).ppr)}</b></span><span>${tr('Striche')} <b>${startOf(st.cfg, p, st.cfg.lives) - leg.lives[p]}</b></span></div>
      ${out ? '<div class="p-note">' + tr('Raus') + '</div>' : ''}`,
    };
  });
}

function boardNine(st) {
  const labels = ALL_NUMS;
  return playerGrid(st, (p) => {
    const leg = st.leg, out = leg.lives[p] <= 0, ml = matchLine(st, p);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${leg.pos[p] >= 20 ? '✓' : `<span class="p-lbl">${tr('Ziel')}</span>${leg.pos[p] + 1}`}</div>
      ${posTrack(labels, leg.pos[p])}
      ${pips(startOf(st.cfg, p, st.cfg.lives), leg.lives[p])}
      <div class="p-meta"><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>
      ${out ? '<div class="p-note">' + tr('Raus') + '</div>' : ''}`,
    };
  });
}

function boardGotcha(st) {
  return playerGrid(st, (p) => {
    const s = st.leg.score[p], ml = matchLine(st, p);
    return {
      body: `<div class="p-rem">${s}</div>
      <div class="p-meta"><span>${tr('Noch')} <b>${st.cfg.goal - s}</b></span><span>Ø <b>${num(ml.avg)}</b></span><span>${tr('Gotchas')} <b>${ml.kills}</b></span></div>`,
    };
  });
}

const jdcVisitLabel = (v) => (v.kind === 'sh' ? String(v.n) : v.kind === 'dbl' ? v.dbl.map((t) => (t === 25 ? 'Bull' : 'D' + t)).join(' ') : 'Bull');
function boardJdc(st) {
  return playerGrid(st, (p) => {
    const leg = st.leg, ml = matchLine(st, p), out = tbOut(leg, p), done = out || (leg.rounds[p] >= leg.stage && !leg.contenders);
    const v = jdcVisit(leg, p, st.cfg);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${leg.score[p]}</div>
      <div class="p-meta"><span>${tr('Teil')} <b>${done ? '✓' : v.part || tr('Stechen')}</b></span><span>${tr('Ziel')} <b>${done ? '–' : jdcVisitLabel(v)}</b></span><span>${tr('Runde')} <b>${roundNo(leg, p)}</b></span></div>
      <div class="p-meta"><span>${tr('Teil 1')} <b>${leg.parts[p][1]}</b></span><span>${tr('Teil 2')} <b>${leg.parts[p][2]}</b></span><span>${tr('Teil 3')} <b>${leg.parts[p][3]}</b></span>${st.cfg.reps === 1 && !st.base.team ? `<span>${tr('Stufe')} <b>${jdcGrade(leg.score[p])}</b></span>` : ''}</div>
      ${tiebreakNote(st, p)}`,
    };
  });
}

// Baseball: Runs je Inning, Leiste über die neun Innings
function boardBaseball(st) {
  const labels = Array.from({ length: INNINGS }, (_, i) => i + 1);
  return playerGrid(st, (p) => {
    const leg = st.leg, ml = matchLine(st, p);
    const out = tbOut(leg, p);
    const next = !out && leg.rounds[p] < leg.stage ? tLabel(baseballTarget(leg.rounds[p] + 1, st.cfg)) : '✓';
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${leg.score[p]}<span class="p-unit">${tr('Runs')}</span></div>
      ${roundTrack(st, p, labels)}
      <div class="p-meta"><span>${tr('Ziel')} <b>${next}</b></span><span>${tr('Ø/Inning')} <b>${num(ml.ppi)}</b></span><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span></div>
      ${tiebreakNote(st, p)}`,
    };
  });
}
const baseballBar = (st) => {
  if (!st.turn) return '';
  const i = st.leg.rounds[st.current] + 1;
  return `${st.leg.contenders ? tr('Extra-Inning') : `${tr('Inning')} ${i}<small>${tr('von {x}', { x: INNINGS })}</small>`} · ${tr('Ziel')} <b>${tLabel(baseballTarget(i, st.cfg))}</b>`;
};

// Fives: Stand, Rest bis zum Ziel und die laufende Summe mit Abstand zur nächsten Fünf
const fivesSum = (t) => t.infos.reduce((a, x) => a + x.value, 0);
function boardFives(st) {
  return playerGrid(st, (p, pl, active) => {
    const leg = st.leg, ml = matchLine(st, p);
    let note = '';
    if (active && st.turn.darts.length) {
      const sum = fivesSum(st.turn);
      note = st.turn.darts.some((d) => d.s === 0) ? tr('Dart daneben: Diese Runde zählt nicht')
        : sum % 5 ? tr('Summe {s} · {n} bis zur nächsten Fünf', { s: sum, n: 5 - (sum % 5) }) : `${tr('Summe {s}', { s: sum })} · ${trn(sum / 5, '1 Punkt', '{n} Punkte')}`;
    }
    return {
      body: `<div class="p-rem">${leg.score[p]}</div>
      <div class="p-meta"><span>${tr('Noch')} <b>${Math.max(0, st.cfg.goal - leg.score[p])}</b></span><span>${tr('Ø/Runde')} <b>${num(ml.ppr)}</b></span><span>${tr('Teilbar')} <b>${pct(ml.fiveRate)}</b></span></div>`,
      after: note ? `<div class="p-note">${note}</div>` : '',
    };
  });
}

// Steeples: Kurs 1–20 und Bull wie Around the Clock, mit Hinweis auf den drohenden Rückschritt
const steepleLabels = STEEPLE.map((t) => (t === 25 ? 'B' : t));
function boardSteeples(st) {
  return playerGrid(st, (p, pl, active) => {
    const leg = st.leg, pos = leg.pos[p], ml = matchLine(st, p);
    const back = st.cfg.back === 'start' ? tr('zurück auf {x}', { x: tLabel(STEEPLE[leg.from[p]]) }) : tr('ein Feld zurück');
    // 'miss': Hinweis, solange in der laufenden Runde noch kein Treffer steht und es ein Feld zu verlieren gibt
    const open = active && st.cfg.back === 'miss' && st.turn.darts.length > 0 && !leg.hit[p] && pos > 0;
    return {
      body: `<div class="p-rem">${pos < STEEPLE.length ? `<span class="p-lbl">${tr('Ziel')}</span>${tLabel(STEEPLE[pos])}` : '✓'}</div>
      ${posTrack(steepleLabels, pos)}
      <div class="p-meta"><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span><span>${tr('Geschafft')} <b>${pos}/${STEEPLE.length}</b></span><span>${tr('Zurück')} <b>${ml.backs}</b></span></div>`,
      after: active && leg.slip[p] ? `<div class="p-note">${tr('Außer der Reihe getroffen: nach dieser Runde {x}', { x: back })}</div>`
        : open ? '<div class="p-note">' + tr('Noch kein Treffer: ohne Treffer geht es ein Feld zurück') + '</div>' : '',
    };
  });
}

// War „Runden“: je Feld der Halter und die Treffer jedes Spielers darauf
function warRoundsCell(st, f) {
  const leg = st.leg, o = leg.owner[f];
  const counts = sides(S.game).map((_, q) => (leg.prog[q][f] ? `<i style="--pc:${pcolor(q)}">${leg.prog[q][f]}</i>` : '')).join('');
  return `<div class="w-cell ${o >= 0 ? 'own' : ''}" ${o >= 0 ? `style="--pc:${pcolor(o)}"` : ''}><b>${f === 25 ? 'Bull' : f}</b>${o >= 0 ? `<em>${escName(pname(o))}</em>` : ''}${counts ? `<small>${counts}</small>` : ''}</div>`;
}

// War: Felder mit Halter, Stärke und Stand der Eroberung. Gesichert ist ein Feld, wenn niemand mehr zurückerobern darf.
function boardWar(st) {
  const leg = st.leg, cfg = st.cfg, fields = warFields(cfg);
  if (warRounds(cfg)) return boardWarRounds(st, fields);
  const heads = sides(S.game).map((pl, p) => {
    const active = st.current === p && !st.finished;
    return `<span class="c-player ${active ? 'active' : ''}" style="--pc:${pl.color}"><b>${sideName(st, p, pl)}</b><em>${warScore(leg, p)}</em><small>${legSetLine(st, p) || (leg.pts ? tr('Punkte') : tr('Felder'))}</small></span>`;
  }).join('');
  const cells = fields.map((f) => {
    const o = leg.owner[f];
    const prog = o < 0 ? sides(S.game).map((_, q) => (leg.prog[q][f] ? `<i style="--pc:${pcolor(q)}">${leg.prog[q][f]}/${cfg.need}</i>` : '')).join('') : '';
    const state = o < 0 ? '' : leg.locked[f] ? '<em>' + tr('gesichert') + '</em>' : `<em>${tr('Stärke')} ${leg.strength[f]}</em>`;
    const open = st.turn && !leg.tb && warOpen(leg, f, st.current);
    return `<div class="w-cell ${o >= 0 ? 'own' : ''} ${leg.locked[f] ? 'locked' : ''} ${open ? 'open' : ''}" ${o >= 0 ? `style="--pc:${pcolor(o)}"` : ''}><b>${f === 25 ? 'Bull' : f}</b>${state}${prog ? `<small>${prog}</small>` : ''}</div>`;
  }).join('');
  return `<div class="war">${leg.tb ? '<div class="sc-head">' + tr('Stechen auf Bull: 25 = 1 Mark, Bull = 2') + '</div>' : ''}<div class="tt-heads" style="--n:${st.n}">${heads}</div>
    <div class="w-grid" style="--cols:${fields.length > 7 ? 7 : 4}">${cells}</div>
    ${st.turn ? `<div class="c-turn" style="--pc:${pcolor(st.current)}"><span>${throwerHtml(st)}</span>${turnSlots(st)}</div>` : ''}</div>`;
}

function boardWarRounds(st, fields) {
  const leg = st.leg;
  const heads = sides(S.game).map((pl, p) => {
    const active = st.current === p && !st.finished, out = tbOut(leg, p);
    return `<span class="c-player ${active ? 'active' : ''} ${out ? 'out' : ''}" style="--pc:${pl.color}"><b>${sideName(st, p, pl)}</b><em>${warScore(leg, p)}</em><small>${legSetLine(st, p) || `${tr('Runde')} ${Math.min(leg.rounds[p] + 1, leg.stage)}/${leg.stage}`}</small></span>`;
  }).join('');
  return `<div class="war"><div class="tt-heads" style="--n:${st.n}">${heads}</div>
    <div class="w-grid" style="--cols:${fields.length > 7 ? 7 : 4}">${fields.map((f) => warRoundsCell(st, f)).join('')}</div>
    ${st.turn ? `<div class="c-turn" style="--pc:${pcolor(st.current)}"><span>${throwerHtml(st)}</span>${turnSlots(st)}</div>` : ''}</div>`;
}

// Scram: Zahlenleiste (geschlossen durchgestrichen), Rollen im Kartenkopf
function boardScram(st) {
  const leg = st.leg, nums = scramNums(st.cfg);
  const open = nums.filter((x) => !leg.closed[x]).length;
  const head = leg.tb ? tr('Stechen: je ein Dart aufs Bull') : `${tr('Hälfte {n} von 2', { n: leg.half })} · ${trn(open, '1 Zahl offen', '{n} Zahlen offen')}`;
  return `<div class="scram"><div class="sc-head">${head}</div>
    <div class="sc-nums">${nums.map((x) => `<i class="${leg.closed[x] ? 'closed' : ''}">${x === 25 ? 'B' : x}</i>`).join('')}</div>
    ${playerGrid(st, (p) => ({
      head: leg.tb ? '' : `<span class="role ${p === leg.stopper ? 'h' : ''}">${p === leg.stopper ? 'Stopper' : 'Scorer'}</span>`,
      body: `<div class="p-rem">${leg.score[p]}<span class="p-unit">${tr('Punkte')}</span></div>
      <div class="p-meta"><span>${tr('Stopper-Darts')} <b>${matchLine(st, p).stopDarts}</b></span></div>`,
    }))}</div>`;
}

// Count-Up: Summe und Leiste über die acht Runden
function boardCountup(st) {
  const labels = Array.from({ length: COUNTUP_ROUNDS }, (_, i) => i + 1);
  return playerGrid(st, (p) => {
    const leg = st.leg, ml = matchLine(st, p);
    return {
      cls: tbOut(leg, p) ? 'out' : '',
      body: `<div class="p-rem">${leg.score[p]}</div>
      ${roundTrack(st, p, labels, (t) => t && t.points > 0)}
      <div class="p-meta"><span>${tr('Ø/Runde')} <b>${num(ml.ppr)}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>
      ${tiebreakNote(st, p)}`,
    };
  });
}

// English Cricket: Runs, Rolle im Kartenkopf, stehende Wickets der schlagenden Seite
function boardEngcricket(st) {
  const leg = st.leg, cfg = st.cfg;
  return playerGrid(st, (p, pl, active) => {
    const bat = p === leg.bat, ml = matchLine(st, p);
    let note = '';
    if (active && !bat) note = tr('Triff 25 (1 Wicket) oder Bull (2 Wickets)');
    else if (active && cfg.runs !== 'all') {
      const sum = st.turn.darts.length ? leg.sum : 0, r = ecRuns(sum, cfg);
      note = r ? `${tr('Summe {s}', { s: sum })} · ${trn(r, '1 Run', '{n} Runs')}` : tr('Summe {s}, Runs zählen über {n}', { s: sum, n: RUN_LIMIT });
    }
    return {
      head: st.finished ? '' : `<span class="role ${bat ? 'h' : ''}">${bat ? 'Batter' : 'Bowler'}</span>`,
      body: `<div class="p-rem">${leg.runs[p]} <span class="p-unit">${tr('Runs')}</span></div>
      ${bat ? pips(cfg.wickets, ecLeft(leg, cfg), trn(ecLeft(leg, cfg), '1 Wicket', '{n} Wickets')) : ''}
      <div class="p-meta"><span>${tr('Wickets genommen')} <b>${ml.taken}</b></span><span>${tr('Ø Runs/Runde')} <b>${num(ml.perTurn)}</b></span></div>`,
      after: note ? `<div class="p-note">${note}</div>` : '',
    };
  });
}
const engcricketBar = (st) => {
  if (!st.turn) return '';
  const leg = st.leg, cfg = st.cfg;
  return `${tr('Innings')} ${leg.inn}<small>${tr('von {x}', { x: cfg.innings * 2 })}</small>${ecLast(leg, cfg) ? ` · ${tr('Ziel')} <b>${trn(leg.runs[1 - leg.bat] + 1, '1 Run', '{n} Runs')}</b>` : ''}`;
};

// Football: Tore und ob die Seite schon am Ball ist
function boardFootball(st) {
  const leg = st.leg, cfg = st.cfg;
  return playerGrid(st, (p) => {
    const ml = matchLine(st, p);
    const note = leg.ball[p] ? tr('Jedes Doppel ist ein Tor')
      : cfg.kick !== 'outer' ? tr('Triff zuerst das Bull')
        : leg.outer[p] ? tr('Noch einmal 25 oder Bull') : tr('Triff Bull oder zweimal 25');
    return {
      head: leg.ball[p] ? `<span class="role h">${tr('Am Ball')}</span>` : '',
      body: `<div class="p-rem">${leg.goals[p]} <span class="p-unit">${tr('von {x}', { x: cfg.goals })}</span></div>
      ${pips(cfg.goals, leg.goals[p], trn(leg.goals[p], '1 Tor', '{n} Tore'))}
      <div class="p-meta"><span>${tr('Torquote')} <b>${pct(ml.rate)}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
      after: st.finished ? '' : `<div class="p-note">${note}</div>`,
    };
  });
}

// Castle: eigene Zahl groß, die Burg als Reihe aus Steinen
function boardCastle(st) {
  return playerGrid(st, (p) => {
    const ml = matchLine(st, p), n = st.leg.bricks[p];
    return {
      head: `<span class="role">${tr('Zahl')} ${st.cfg.numbers[p]}</span>`,
      body: `<div class="p-rem">${n} <span class="p-unit">${tr('von {x}', { x: st.cfg.goal })}</span></div>
      ${pips(st.cfg.goal, n, trn(n, '1 Stein', '{n} Steine'))}
      <div class="p-meta"><span>${tr('Abgerissen')} <b>${ml.razed}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>`,
    };
  });
}

// Tennis: Punktestand im Spiel groß, Spiele im Satz und Asse klein. Die Leiste nennt Hälfte oder Ziel und was zu schlagen ist.
function boardTennis(st) {
  const leg = st.leg;
  return playerGrid(st, (p, pl, active) => {
    const ml = matchLine(st, p);
    let note = '';
    if (active) {
      const x = tnBull(leg) ? 'Bull' : leg.target;
      note = !tnServing(leg) ? tr('Triff {x} öfter als {n}', { x, n: leg.bar })
        : x === null ? (leg.half === 0 ? tr('Aufschlag in die linke Hälfte') : tr('Aufschlag in die rechte Hälfte'))
          : tr('Sammle Treffer auf {x}', { x });
    }
    return {
      head: leg.server === p && !st.finished ? `<span class="role h">${tr('Aufschlag')}</span>` : '',
      body: `<div class="p-rem">${tnCall(leg, p)}</div>
      <div class="p-meta"><span>${tr('Gewonnene Spiele')} <b>${leg.games[p]}</b></span><span>${tr('Asse')} <b>${ml.aces}</b></span><span>${tr('Doppelfehler')} <b>${ml.faults}</b></span></div>`,
      after: note ? `<div class="p-note">${note}</div>` : '',
    };
  });
}
const tennisBar = (st) => {
  if (!st.turn) return '';
  const leg = st.leg, what = leg.phase === 'set' ? tr('Satz-Tiebreak') : leg.phase === 'deuce' ? tr('Einstand') : `${tr('Spiel {n}', { n: leg.games[0] + leg.games[1] + 1 })}`;
  const target = tnBull(leg) ? 'Bull' : leg.target ?? (leg.half === 0 ? tr('links') : tr('rechts'));
  return `${what} · ${tr('Ziel')} <b>${target}</b>${tnServing(leg) ? '' : ` · ${tr('Zu schlagen')} <b>${leg.bar}</b>`}`;
};

// 180 Around the Clock: Summe, Rundenleiste, Ø je Runde. Eingefroren: Der Stand bleibt, die Runde steht dabei.
function boardAtc180(st) {
  const leg = st.leg, labels = Array.from({ length: atc180Rounds(st.cfg) }, (_, i) => (i === 20 ? 'B' : i + 1));
  return playerGrid(st, (p) => {
    const ml = matchLine(st, p), ice = leg.frozen[p], turns = legTurns(st, p), done = ice || leg.rounds[p];
    const cells = labels.map((l, i) => `<i class="${i < done ? (turns[i]?.points ? 'on' : 'miss') : i === done && !ice && st.current === p && !st.finished ? 'cur' : ''}">${l}</i>`).join('');
    return {
      cls: (leg.contenders ? !leg.contenders.includes(p) : ice) ? 'out' : '',
      body: `<div class="p-rem">${leg.score[p]}</div>
      <div class="track" style="--cnt:${labels.length}">${cells}</div>
      <div class="p-meta"><span>${tr('Ø/Runde')} <b>${num(ml.ppr)}</b></span><span>${tr('Quote')} <b>${pct(ml.hitRate)}</b></span></div>
      ${tiebreakNote(st, p) || (ice ? `<div class="p-note">${tr('Eingefroren in Runde {n}', { n: ice })}</div>` : '')}`,
    };
  });
}

// High / Low: letzte Runde, Leben, Quote der geschafften Vorgaben
function boardHighlow(st) {
  const leg = st.leg;
  return playerGrid(st, (p) => {
    const out = leg.lives[p] <= 0, last = legTurns(st, p).at(-1);
    return {
      cls: out ? 'out' : '',
      body: `<div class="p-rem">${last ? last.points : '–'}<span class="p-unit">${tr('zuletzt')}</span></div>
      ${pips(startOf(st.cfg, p, st.cfg.lives), leg.lives[p])}
      <div class="p-meta"><span>${tr('Geschafft')} <b>${pct(matchLine(st, p).rate)}</b></span><span>${tr('Darts')} <b>${st.legDarts[p]}</b></span></div>
      ${out ? '<div class="p-note">' + tr('Raus') + '</div>' : ''}`,
    };
  });
}
const highlowBar = (st) => {
  if (!st.turn) return '';
  if (st.leg.bar === null) return `${tr('Vorlage')} <b>${tr('2 Darts')}</b>`;
  return `${st.cfg.dir === 'low' ? tr('Unterbieten') : tr('Übertreffen')} <b>${st.leg.bar}</b>`;
};

// Snooker: Tisch (Rote, Farben), was dran ist, Ansage, Spielerkarten mit Punkten und Break
const snLabel = (cfg, s) => (s === 'red' ? tr('Rot') : s === 'colour' ? tr('Farbe') : `${snColourName(cfg, s)} (${s === 25 ? 'Bull' : s})`);
function boardSnooker(st) {
  const leg = st.leg, cfg = st.cfg, t = snTable(cfg), tm = cfg.variant === 'tm';
  const on = snOn(leg);
  const reds = t.reds.map((r) => `<i class="red ${!tm && !leg.reds[r] ? 'closed' : ''}">${r}</i>`).join('');
  const cols = t.order.map((c, i) => {
    const gone = !tm && leg.phase === 'colours' && i < leg.on;
    return `<i class="col c${i} ${gone ? 'closed' : ''} ${on === c ? 'on' : ''}" title="${snColourName(cfg, c)}">${c === 25 ? 'B' : c}<small>${t.values[c]}</small></i>`;
  }).join('');
  const call = st.turn && snNeedsCall(leg, cfg)
    ? `<div class="sn-call"><span>${tr('Ansage')}</span>${t.order.map((c, i) => `<button class="col c${i} ${S.call === c ? 'on' : ''}" data-a="snCall" data-v="${c}">${snColourName(cfg, c)}</button>`).join('')}</div>` : '';
  const head = leg.phase === 'respot' ? tr('Gleichstand: Schwarz wieder aufgesetzt, Bull trifft und gewinnt')
    : `${tr('Dran:')} <b>${snLabel(cfg, on)}</b>${!tm && leg.brk ? ` · Break ${leg.brk}` : ''}`;
  return `<div class="snooker"><div class="sn-table"><div class="sn-reds">${reds}</div><div class="sn-cols">${cols}</div></div>
    <div class="sc-head">${head}</div>${call}
    ${playerGrid(st, (p) => {
      const ml = matchLine(st, p);
      const out = tbOut(leg, p) || (leg.phase === 'respot' && !leg.pool.includes(p));
      return {
        cls: out ? 'out' : '',
        body: `<div class="p-rem">${leg.score[p]}<span class="p-unit">${tr('Punkte')}</span></div>
        <div class="p-meta"><span>${tr('Höchstes Break')} <b>${leg.best[p]}</b></span>${tm ? `<span>${tr('Runde')} <b>${roundNo(leg, p)}</b></span>` : `<span>${tr('Fouls')} <b>${ml.fouls}</b></span>`}</div>
        ${tm ? tiebreakNote(st, p) : ''}`,
      };
    })}</div>`;
}
function snTargets(st) {
  if (!st.turn) return [];
  const leg = st.leg, cfg = st.cfg, t = snTable(cfg), c = pcolor(st.current), on = snOn(leg);
  if (on === 'red') return t.reds.filter((r) => cfg.variant === 'tm' || leg.reds[r]).map((r) => [r, c]);
  if (on === 'colour') return (S.call && snNeedsCall(leg, cfg) ? [S.call] : t.order).map((x) => [x, c]);
  return [[on, c]];
}

// Shooting Gallery „Eigene“: Ziffernfeld im Setup. Die Liste steht in setup.gaTargets, die laufende Eingabe in S.gaInput.
// Die gemerkte Liste kommt aus localStorage und wird deshalb bei jedem Lesen geprüft
export const gaList = (s) => (Array.isArray(s.gaTargets) ? s.gaTargets : [])
  .filter((v) => Number.isInteger(v) && v >= TARGETS_MIN && v <= TARGETS_MAX).slice(0, TARGETS_COUNT);
function galleryPad(s) {
  const tl = gaList(s);
  const list = tl.map((v, i) => `<button class="chip tgt-chip" data-a="gaRemove" data-v="${i}" aria-label="${tr('{x} entfernen', { x: v })}"><em>${i + 1}</em>${v} ✕</button>`).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'add'];
  const label = { del: '⌫', add: '+' };
  const full = tl.length >= TARGETS_COUNT;
  return `<label>${tr('Eigene Ziele')} <small>${tr('{n} von höchstens {max}, je {a} bis {b}. Antippen entfernt.', { n: tl.length, max: TARGETS_COUNT, a: TARGETS_MIN, b: TARGETS_MAX })}</small></label>
    <div class="chips tgt-list">${list || '<span class="muted">' + tr('Noch keine Ziele') + '</span>'}</div>
    <div class="ga-pad"><div class="ga-show">${S.gaInput || '<span class="muted">' + tr('Zahl') + '</span>'}</div>
      <div class="ga-keys">${keys.map((k) => `<button class="key ${k === 'add' ? 'ga-add' : ''}" data-a="gaKey" data-v="${k}" ${full && k !== 'del' ? 'disabled' : ''}>${label[k] || k}</button>`).join('')}</div></div>`;
}

// ---------- Leisten über dem Brett ----------
const roundBar = (st, r, of, target) => `${st.leg.contenders ? tr('Stechen') : `${tr('Runde')} ${r}<small>${tr('von {x}', { x: of })}</small>`} · ${tr('Ziel')} <b>${target}</b>`;
const one = (st, n) => (st.turn ? [[n, pcolor(st.current)]] : []);
const ATC_PRE = { double: 2, triple: 3 }; // Around the Clock „Nur Doppel“ / „Nur Triple“

// ---------- Statistik-Abschnitte ----------
const endsStats = (title, label) => (e, h) => `<div class="stats">
    ${h.tile(tr('Ø Endstand'), num(e.avgScore, 0), trn(e.finishedLegs, '1 Leg', '{n} Legs'))}
    ${h.tile(tr('Bester Endstand'), e.bestScore ?? '–')}
    ${h.tile(tr('Trefferquote'), pct(e.hitRate), tr('{a} von {b} Darts aufs Ziel', { a: e.hits, b: e.darts }))}
    ${'halved' in e ? h.tile(tr('Halbiert'), e.halved, tr('in {a} Runden', { a: e.turns })) : ''}
    ${h.matchTiles(e)}
  </div>${h.trend(e.legHistory, label, 0)}${h.recent(e.history, title, label, 0)}`;
const hitStats = (title, extra = () => '') => (a, h) => `<div class="stats">
    ${h.tile(tr('Trefferquote'), pct(a.hitRate), tr('{a} von {b} Darts aufs Ziel', { a: a.hits, b: a.darts }))}
    ${'bestLeg' in a ? h.tile(tr('Bestes Leg'), a.bestLeg ? a.bestLeg + tr(' Darts') : '–') : ''}
    ${extra(a, h)}${h.matchTiles(a)}
  </div>${h.trend(a.legHistory, tr('Trefferquote in %'), 1)}${h.recent(a.history, title, tr('Trefferquote'), 1, PCT)}`;
const mprStats = (title) => (c, h) => `<div class="stats">${h.tile('MPR', num(c.mpr, 2), trn(c.darts, '1 Dart', '{n} Darts'))}${h.matchTiles(c)}</div>
  ${h.trend(c.legHistory, 'MPR', 2)}${h.recent(c.history, title, 'MPR', 2)}`;

// ---------- Modi ----------
const marksSum = (t) => sumBy(t, 'marks') + ' M';
const ptsSum = (t) => String(sumBy(t, 'pts'));
const advSum = (t) => '+' + sumBy(t, 'adv');

Object.assign(MODES, {
  x01: {
    label: 'X01', group: 'classic',
    opts: [
      ['start', tr('Startpunkte'), [[301, '301'], [501, '501'], [701, '701'], [1001, '1001']], 501],
      ['in', tr('Einstieg'), [['single', 'Single In'], ['double', 'Double In'], ['master', 'Master In']]],
      ['out', tr('Finish'), [['single', 'Single Out'], ['double', 'Double Out'], ['master', 'Master Out']], 'double'],
    ],
    config: (s) => ({ start: s.start, in: s.in, out: s.out }),
    board: boardX01,
    turnSum: ptsSum,
    homeScore: (st, p) => st.leg.rem[p],
    col: ['Ø', (ml) => num(ml.avg)],
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Checkout {n} mit {x}', { n: ev.turn.before, x: ev.turn.darts.map(dartLabel).join(' ') })}</p>`,
    stats: (x, h) => {
      const doubles = Object.entries(x.doubles).sort((u, v) => v[1].tries - u[1].tries).slice(0, 12);
      // Mehrere Startwerte: „Bestes Leg“ nur je Startwert in der Tabelle, gemischt wäre es nicht vergleichbar
      const starts = Object.entries(x.byStart).sort((u, v) => u[0] - v[0]);
      const mixed = starts.length > 1;
      return `<div class="stats">
      ${h.tile(tr('3-Dart-Ø'), num(x.avg, 2), trn(x.darts, '1 Dart', '{n} Darts'))}
      ${h.tile('First 9 Ø', num(x.f9, 2))}
      ${h.tile(tr('Checkout-Quote'), pct(x.coRate), tr('{a} von {b} Darts', { a: x.checkouts, b: x.atDouble }))}
      ${h.tile(tr('Höchstes Finish'), x.highOut || '–')}
      ${mixed ? '' : h.tile(tr('Bestes Leg'), x.bestLeg ? x.bestLeg + tr(' Darts') : '–')}
      ${h.matchTiles(x)}
      ${h.tile(tr('Höchste Runde'), x.high || '–')}
      ${h.tile('180 · 140+ · 100+', `${x.t180} · ${x.t140} · ${x.t100}`)}
    </div>
    ${mixed ? `<h3 class="sec">${tr('Je Startwert')}</h3><div class="card table-card"><table class="stable">
      <tr><th>${tr('Start')}</th><th>${tr('Matches')}</th><th>${tr('3-Dart-Ø')}</th><th>${tr('First 9 Ø')}</th><th>${tr('Bestes Leg')}</th><th>${tr('Checkout')}</th><th>${tr('Höchstes Finish')}</th></tr>
      ${starts.map(([k, v]) => `<tr><td>${k}</td><td>${v.matches ? `${v.won} / ${v.matches}` : v.solo ? `${v.solo} ${tr('solo')}` : '–'}</td><td>${num(v.avg, 2)}</td><td>${num(v.f9, 2)}</td>
        <td>${v.bestLeg ? v.bestLeg + tr(' Darts') : '–'}</td><td>${pct(v.coRate)}</td><td>${v.highOut || '–'}</td></tr>`).join('')}
    </table></div>` : ''}
    ${h.trend(x.legHistory, tr('3-Dart-Ø'), 1)}
    ${doubles.length ? `<h3 class="sec">${tr('Doppelquote')} <small>${tr('Darts mit Ein-Dart-Finish (Double Out)')}</small></h3>
      <div class="doubles">${doubles.map(([key, v]) => `<div class="dbl"><b>${key}</b><span class="bar"><i style="width:${Math.round((v.hits / v.tries) * 100)}%"></i></span><small>${v.hits}/${v.tries} · ${pct(v.hits / v.tries)}</small></div>`).join('')}</div>` : ''}
    ${h.recent(x.history, 'X01', tr('3-Dart-Ø'), 2)}`;
    },
  },
  cricket: {
    label: 'Cricket', group: 'classic',
    opts: [
      ['variant', tr('Variante'), [['standard', tr('Standard')], ['cutthroat', 'Cut-Throat']]],
      ['crNums', tr('Zahlen'), [['std', '15–20 + Bull'], ['random', tr('Zufall: 6 + Bull')]]],
    ],
    config: (s) => ({ variant: s.variant, random: s.crNums === 'random' }),
    // Revanche übernimmt die alte config. Ohne Zufall darf keine alte Zahlenliste mitreisen.
    prepare: (cfg) => { const { numbers, ...rest } = cfg; return rest; },
    board: boardMarks,
    nums: (st) => cricketRows(st.cfg).filter((r) => r.value && r.value !== 25).map((r) => r.value),
    turnSum: marksSum,
    homeScore: (st, p) => st.leg.score[p],
    col: ['MPR', (ml) => num(ml.mpr, 2)],
    stats: mprStats('Cricket'),
  },

  // ---------- Party ----------
  killer: {
    label: 'Killer', group: 'party',
    opts: [
      ['kLives', tr('Leben'), [[1, '1'], [3, '3'], [5, '5']], 3],
      ['kZone', tr('Treffer'), [['double', tr('Nur Doppel')], ['segment', tr('Ganzes Feld')]]],
      ['kSelf', tr('Eigene Zahl als Killer'), [[1, tr('Kostet Leben')], [0, tr('Zählt nicht')]]],
    ],
    config: (s) => ({ lives: s.kLives, zone: s.kZone, selfHit: Boolean(s.kSelf) }),
    board: boardKiller,
    targets: (st) => {
      if (!st.turn) return [];
      const p = st.current;
      if (!st.leg.killer[p]) return [[st.cfg.numbers[p], pcolor(p)]];
      return st.cfg.numbers.map((nr, q) => [nr, pcolor(q), q]).filter(([, , q]) => q !== p && st.leg.lives[q] > 0);
    },
    mult: (st) => (st.turn && st.cfg.zone === 'double' ? 2 : 0),
    pre: (st) => (st.cfg.zone === 'double' ? 2 : 0),
    turnSum: (t) => { const k = sumBy(t, 'taken'); return k ? '−' + k : '0'; },
    homeScore: (st, p) => (st.leg.lives[p] > 0 ? st.leg.lives[p] + ' ♥' : tr('raus')),
    col: [tr('−Leben'), (ml) => ml.taken],
    stats: (k, h) => `<div class="stats">
      ${h.tile(tr('Ø Darts bis Killer'), num(k.avgToKiller, 1), trn(k.killerLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Leben genommen'), k.taken, tr('{a} je Leg', { a: num(k.takenPerLeg, 1) }))}
      ${h.matchTiles(k)}
    </div>${h.trend(k.legHistory, tr('Darts bis Killer'), 1)}${h.recent(k.history, 'Killer', tr('Darts bis Killer'), 1)}`,
  },
  blindkiller: {
    label: 'Blind Killer', group: 'party',
    opts: [
      ['bkLives', tr('Leben'), [[3, '3'], [5, '5']]],
      ['bkTriple', 'Triple', [[0, tr('Zählt nicht')], [1, tr('Kostet 2 Leben')]]],
    ],
    config: (s) => ({ lives: s.bkLives, triple: Boolean(s.bkTriple) }),
    board: boardBlind,
    targets: (st) => (st.turn ? st.cfg.numbers.filter((nr, q) => st.leg.lives[q] > 0).map((nr) => [nr, 'var(--gold)']) : []),
    mult: (st) => (st.turn ? 2 : 0),
    pre: () => 2,
    turnSum: (t) => { const k = sumBy(t, 'taken') + sumBy(t, 'lost'); return k ? '−' + k : '0'; },
    homeScore: (st, p) => (st.leg.lives[p] > 0 ? tr('im Spiel') : tr('raus')),
    col: [tr('−Leben'), (ml) => ml.taken],
    // Am Leg-Ende ist st.cfg schon das nächste Leg. Die aufgedeckten Zahlen stehen beim beendeten Leg.
    overlaySub: (st) => `<p class="ov-sub">${tr('Zahlen:')} ${sides(S.game).map((_, q) => `${escName(pname(q))} ${st.legResults.at(-1).cfg.numbers[q]}`).join(' · ')}</p>`,
    stats: (b, h) => `<div class="stats">
      ${h.tile(tr('Doppeltreffer'), pct(b.hitRate), tr('{a} von {b} Darts auf Zahlen im Spiel', { a: b.hits, b: b.darts }))}
      ${h.tile(tr('Leben genommen'), b.taken, tr('{a} je Leg', { a: num(b.takenPerLeg, 1) }))}
      ${h.tile(tr('Eigentreffer'), b.lost)}
      ${h.matchTiles(b)}
    </div>${h.trend(b.legHistory, tr('Leben genommen je Leg'), 1)}${h.recent(b.history, tr('Blind-Killer'), tr('Leben genommen je Leg'), 1)}`,
  },
  ttt: {
    label: 'Tic-Tac-Toe', group: 'party',
    opts: [
      ['tCells', tr('Felder'), [['nums', tr('Zahlen')], ['fixed', tr('Fest: T9, D2 …')], ['random', tr('Ausgelost')]]],
      ['tNeed', tr('Feld nehmen mit'), [[1, tr('1 Treffer')], [4, tr('4 Marks')]], 1, (s) => s.tCells === 'nums'],
      ['tFull', tr('Volles Raster ohne Reihe'), [['more', tr('Mehr Felder gewinnt')], ['draw', tr('Unentschieden')]]],
    ],
    config: (s) => ({ need: s.tCells === 'nums' ? s.tNeed : 1, cells: s.tCells, full: s.tFull }),
    overlaySub: (st, ev) => (ev.draw ? `<p class="ov-sub">${tr('Raster voll, keine Reihe')}</p>` : ''),
    board: boardTtt,
    nums: (st) => st.cfg.grid.filter((v) => v !== 25).sort((a, b) => a - b),
    targets: (st) => (st.turn ? st.cfg.grid.filter((v, i) => st.leg.owner[i] < 0 && v !== 25).map((v) => [v, pcolor(st.current)]) : []),
    turnSum: (t) => '+' + t.infos.filter((x) => x.claim !== undefined).length,
    homeScore: (st, p) => st.leg.owner.filter((o) => o === p).length + tr(' Felder'),
    col: [tr('Felder'), (ml) => ml.fields],
    stats: hitStats('Tic-Tac-Toe', (a, h) => h.tile(tr('Ø Felder je Leg'), num(a.fieldsPerLeg, 1))),
  },
  hare: {
    label: 'Hare and Hounds', group: 'party',
    opts: [
      ['hhStart', tr('Hunde starten auf'), [[5, '5'], [12, '12']]],
      ['hhSkip', 'Double/Triple', [[0, tr('1 Feld')], [1, tr('2 bzw. 3 Felder')]]],
      ['hhCatch', tr('Hund gewinnt beim'), [['reach', tr('Einholen')], ['pass', tr('Überholen')]]],
    ],
    config: (s) => ({ start: s.hhStart, skip: Boolean(s.hhSkip), catch: s.hhCatch }),
    board: boardHare,
    targets: (st) => one(st, hareTarget(st.leg, st.current)),
    turnSum: advSum,
    homeScore: (st, p) => (p === st.leg.hare ? tr('Hase ') : tr('Hund ')) + Math.max(0, st.leg.pos[p]) + '/20',
    col: [tr('Quote'), (ml) => pct(ml.hitRate)],
    overlaySub: (st, ev) => {
      const r = st.legResults.at(-1), dist = r ? Math.min(20, Math.max(0, r.scores[r.starter ?? 0])) : 0;
      return `<p class="ov-sub">${ev.turn.infos.some((i) => i.event === 'caught') ? `${tr('Hase eingeholt')} · ${tr('Strecke {n}/20', { n: dist })}` : tr('Der Hase ist durch')}</p>`;
    },
    stats: hitStats(tr('Hare-and-Hounds'), (a, h) => `${h.tile(tr('Als Hase'), `${a.hareWins} / ${a.hareLegs}`, tr('Legs gewonnen'))}${h.tile(tr('Strecke als Hase'), a.hareAvg == null ? '–' : num(a.hareAvg, 1) + '/20', tr('Ø Felder bis zum Leg-Ende'))}${h.tile(tr('Als Hund'), `${a.houndWins} / ${a.houndLegs}`, tr('Legs gewonnen'))}`),
  },
  follow: {
    label: tr('Follow the Leader'), group: 'party',
    opts: [
      ['flSet', tr('Ziel festlegen'), [['first', tr('Erster Treffer')], ['last', tr('Letzter Dart (darts501)')]]],
      ['flLives', tr('Leben'), [[3, '3'], [5, '5']]],
      ['flPass', tr('Eigenes Ziel kommt zurück'), [[1, tr('Passen erlaubt')], [0, tr('Muss werfen')]]],
      ['flRing', tr('Single'), [[0, tr('Klein und groß gleich')], [1, tr('Klein und groß getrennt')]]],
    ],
    config: (s) => ({ lives: s.flLives, set: s.flSet, pass: Boolean(s.flPass), ring: Boolean(s.flRing) }),
    board: boardFollow,
    targets: (st) => (hunting(st) ? one(st, st.leg.target.s) : []),
    mult: (st) => (hunting(st) && st.leg.target.m > 1 ? st.leg.target.m : 0),
    turnSum: (t) => (t.infos.some((x) => x.hit) ? '✓' : t.infos[0]?.mode === 'set' ? tr('Ziel') : t.stopped ? tr('Pass') : '–'),
    // Passen ist nur beim eigenen Ziel möglich. Bei „erster Treffer“ gibt es nichts anderes, dort heißt die Taste immer so.
    stopLabel: (st) => (st.cfg.set === 'first' || (st.turn && canPass(st.leg, st.current, st.turn, st.cfg)) ? tr('Passen') : tr('Fertig')),
    homeScore: (st, p) => (st.leg.lives[p] > 0 ? st.leg.lives[p] + ' ♥' : tr('raus')),
    col: [tr('Getroffen'), (ml) => pct(ml.hitRate)],
    stats: (f, h) => `<div class="stats">
      ${h.tile(tr('Ziel getroffen'), pct(f.hitRate), tr('{a} von {b} Versuchen', { a: f.hits, b: f.tries }))}
      ${h.tile(tr('Leben verloren'), f.lost, tr('{a} je Leg', { a: num(f.lostPerLeg, 1) }))}
      ${h.matchTiles(f)}
    </div>${h.trend(f.legHistory, tr('Ziel getroffen in %'), 0)}${h.recent(f.history, tr('Follow-the-Leader'), tr('Ziel getroffen'), 0, PCT)}`,
  },
  knockout: {
    label: tr('Knockout'), group: 'party',
    opts: [
      ['koLives', tr('Striche bis raus'), [[3, '3'], [5, '5']]],
      ['koBar', tr('Zu schlagen'), [['prev', tr('Vorwerfer')], ['high', tr('Höchstwert')]]],
    ],
    config: (s) => ({ lives: s.koLives, bar: s.koBar }),
    board: boardKnockout,
    turnSum: ptsSum,
    homeScore: (st, p) => (st.leg.lives[p] > 0 ? st.leg.lives[p] + ' ♥' : tr('raus')),
    col: [tr('Ø Runde'), (ml) => num(ml.ppr)],
    bar: (st) => (st.turn ? (st.leg.bar === null ? tr('Erste Runde gibt vor') : `${tr('Zu schlagen')} <b>${st.leg.bar}</b>`) : ''),
    stats: (k, h) => `<div class="stats">
      ${h.tile(tr('Ø Runde'), num(k.ppr, 1), trn(k.turns, '1 Runde', '{n} Runden'))}
      ${h.tile(tr('Striche'), k.strikes, tr('{a} je Leg', { a: num(k.strikesPerLeg, 1) }))}
      ${h.matchTiles(k)}
    </div>${h.trend(k.legHistory, tr('Ø Runde'), 1)}${h.recent(k.history, tr('Knockout'), tr('Ø Runde'), 1)}`,
  },
  gotcha: {
    label: tr('Gotcha'), group: 'party',
    opts: [
      ['goGoal', tr('Ziel'), [[201, '201'], [301, '301'], [501, '501']], 301],
      ['goOver', tr('Überwerfen'), [['bust', 'Bust'], ['back', tr('Rest zurück')]]],
      ['goOut', tr('Beenden mit'), [['any', tr('Beliebig')], ['double', tr('Doppel')]]],
    ],
    config: (s) => ({ goal: s.goGoal, over: s.goOver, out: s.goOut }),
    board: boardGotcha,
    turnSum: ptsSum,
    homeScore: (st, p) => st.leg.score[p],
    col: ['Ø', (ml) => num(ml.avg)],
    stats: (g, h) => `<div class="stats">
      ${h.tile(tr('3-Dart-Ø'), num(g.avg, 1), trn(g.darts, '1 Dart', '{n} Darts'))}
      ${h.tile(tr('Gotchas'), g.kills, tr('Gegner auf 0 gesetzt'))}
      ${h.matchTiles(g)}
    </div>${h.trend(g.legHistory, tr('3-Dart-Ø'), 1)}${h.recent(g.history, tr('Gotcha'), tr('3-Dart-Ø'), 1)}`,
  },
  mickey: {
    label: tr('Mickey Mouse'), group: 'party',
    opts: [
      ['mmDt', tr('Doppel- und Triple-Feld'), B],
      ['mmOrder', tr('Reihenfolge'), [[0, tr('Beliebig')], [1, tr('Der Reihe nach')]]],
      ['mmPoints', tr('Punkte'), [[0, tr('Ohne')], [1, tr('Wie Cricket')]]],
    ],
    config: (s) => ({ dt: Boolean(s.mmDt), ordered: Boolean(s.mmOrder), points: Boolean(s.mmPoints) }),
    board: boardMarks,
    nums: (st) => (st.cfg.dt ? ALL_NUMS : [20, 19, 18, 17, 16, 15, 14, 13, 12]),
    turnSum: marksSum,
    homeScore: (st, p) => (st.cfg.points ? st.leg.score[p] : ''),
    col: ['MPR', (ml) => num(ml.mpr, 2)],
    stats: mprStats(tr('Mickey-Mouse')),
  },
  shove: {
    label: tr("Shove Ha'penny"), group: 'party',
    opts: [['shBull', 'Bull', [[1, tr('Mit Bull')], [0, tr('Ohne Bull')]]]],
    config: (s) => ({ bull: Boolean(s.shBull) }),
    board: boardMarks,
    nums: () => [1, 2, 3, 4, 5, 6, 7, 8, 9],
    turnSum: marksSum,
    homeScore: () => '',
    col: ['MPR', (ml) => num(ml.mpr, 2)],
    stats: mprStats(tr("Shove-Ha'penny")),
  },
  shanghai: {
    label: tr('Shanghai'), group: 'party',
    opts: [
      ['shRounds', tr('Runden'), [[7, '1–7'], [10, '1–10'], [20, '1–20']]],
      ['shInstant', tr('Shanghai'), [[1, tr('Gewinnt sofort')], [0, tr('Nur Punkte')]]],
    ],
    config: (s) => ({ rounds: s.shRounds, instant: Boolean(s.shInstant) }),
    board: boardShanghai,
    targets: (st) => one(st, shanghaiTarget(st.leg.rounds[st.current] + 1)),
    turnSum: ptsSum,
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.points],
    bar: (st) => (st.turn ? roundBar(st, st.leg.rounds[st.current] + 1, st.cfg.rounds, tLabel(shanghaiTarget(st.leg.rounds[st.current] + 1))) : ''),
    overlaySub: (st, ev) => (ev.turn.p === ev.p && ev.turn.infos.some((i) => i.event === 'shanghai') ? '<p class="ov-sub">' + tr('mit einem Shanghai') + '</p>' : ''),
    stats: (sh, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte je Runde'), num(sh.ppr, 1), trn(sh.turns, '1 Runde', '{n} Runden'))}
      ${h.tile(tr('Trefferquote'), pct(sh.hitRate), tr('{a} von {b} Darts auf die Zahl', { a: sh.hits, b: sh.darts }))}
      ${h.tile(tr('Beste Punktzahl'), sh.bestScore ?? '–', tr('in einem Leg'))}
      ${h.tile(tr('Shanghais'), sh.shanghais)}
      ${h.matchTiles(sh)}
    </div>${h.trend(sh.legHistory, tr('Ø Punkte je Runde'), 1)}${h.recent(sh.history, tr('Shanghai'), tr('Ø Punkte je Runde'), 1)}`,
  },
  halveit: {
    label: tr('Halve-It'), group: 'party',
    opts: [
      ['hSet', tr('Ziele'), [['std', tr('Standard (9)')], ['short', tr('Kurz (6)')], ['random', tr('Zufall (9)')]]],
      ['hRound', tr('Halbieren'), [['up', tr('Aufrunden')], ['down', tr('Abrunden')]]],
    ],
    config: (s) => ({ set: s.hSet, round: s.hRound }),
    prepare: (cfg) => ({ ...cfg, targets: cfg.set === 'random' ? [] : [...HALVE_SETS[cfg.set]] }),
    board: boardHalveit,
    targets: (st) => { const k = st.turn && halveKey(halveTarget(st.leg, st.current, st.cfg)); return k ? one(st, k) : []; },
    mult: (st) => { const t = st.turn && halveTarget(st.leg, st.current, st.cfg); return t === 'D' || t === 'DB' ? 2 : t === 'T' ? 3 : 0; },
    turnSum: (t) => signed(sumBy(t, 'pts')),
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => (st.turn ? roundBar(st, st.leg.rounds[st.current] + 1, st.leg.stage, halveLabel(halveTarget(st.leg, st.current, st.cfg))) : ''),
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Endstand')} ${st.legResults.at(-1).scores[ev.p]}</p>`,
    stats: endsStats(tr('Halve-It'), tr('Ø Endstand')),
  },
  bermuda: {
    label: tr('Bermuda Triangle'), group: 'party',
    opts: [['beRound', tr('Halbieren'), [['down', tr('Abrunden')], ['up', tr('Aufrunden')]]]],
    config: (s) => ({ round: s.beRound }),
    prepare: (cfg) => ({ ...cfg, targets: [...BERMUDA] }),
    board: boardHalveit,
    targets: (st) => { const k = st.turn && halveKey(halveTarget(st.leg, st.current, st.cfg)); return k ? one(st, k) : []; },
    mult: (st) => { const t = st.turn && halveTarget(st.leg, st.current, st.cfg); return t === 'D' || t === 'DB' ? 2 : t === 'T' ? 3 : 0; },
    turnSum: (t) => signed(sumBy(t, 'pts')),
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => {
      if (!st.turn) return '';
      const t = halveTarget(st.leg, st.current, st.cfg);
      return roundBar(st, st.leg.rounds[st.current] + 1, st.leg.stage, t === '25' ? tr('25 + Bull (je 25)') : halveLabel(t));
    },
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Endstand')} ${st.legResults.at(-1).scores[ev.p]}</p>`,
    stats: endsStats(tr('Bermuda'), tr('Ø Endstand')),
  },
  golf: {
    label: tr('Golf'), group: 'party',
    opts: [
      ['gHoles', tr('Löcher'), [[9, '9'], [18, '18']]],
      ['gCount', tr('Es zählt'), [['last', tr('Letzter Dart')], ['best', tr('Bester Dart')]]],
      ['gTable', tr('Schläge'), [['gld', 'D1 · T2 · S3 · 5'], ['darthelp', 'D1 · T3 · S4 · 5']]],
    ],
    config: (s) => ({ holes: s.gHoles, count: s.gCount, table: s.gTable }),
    board: boardGolf,
    targets: (st) => one(st, golfTarget(golfHole(st.leg, st.current))),
    mult: (st) => (st.turn ? 2 : 0),
    turnSum: (t) => (t.infos.length ? t.infos.at(-1).cur + ' S' : ''),
    homeScore: (st, p) => st.leg.strokes[p] + tr(' Schläge'),
    col: [tr('Ø/Loch'), (ml) => num(ml.perHole)],
    bar: (st) => (st.turn ? `${st.leg.contenders ? tr('Stechen') : `${tr('Loch')} ${golfHole(st.leg, st.current)}<small>${tr('von {x}', { x: st.cfg.holes })}</small>`} · ${tr('Ziel')} <b>${tLabel(golfTarget(golfHole(st.leg, st.current)))}</b>` : ''),
    overlaySub: (st, ev) => `<p class="ov-sub">${trn(st.legResults.at(-1).scores[ev.p], '1 Schlag', '{n} Schläge')}</p>`,
    stats: (g, h) => `<div class="stats">
      ${h.tile(tr('Ø Schläge je Loch'), num(g.perHole, 2), trn(g.holes, '1 Loch', '{n} Löcher'))}
      ${h.tile(tr('Beste Runde'), [9, 18].filter((k) => g.best[k] != null).map((k) => `${g.best[k]} <small>(${k})</small>`).join(' · ') || '–')}
      ${h.tile(tr('Hole in One'), g.aces)}
      ${h.matchTiles(g)}
    </div>${h.trend(g.legHistory, tr('Ø Schläge je Loch'), 2)}${h.recent(g.history, tr('Golf'), tr('Ø Schläge je Loch'), 2)}`,
  },
  ninelives: {
    label: tr('Nine Lives'), group: 'party',
    opts: [['nlLives', tr('Leben'), [[3, '3'], [9, '9']]]],
    config: (s) => ({ lives: s.nlLives }),
    board: boardNine,
    targets: (st) => (st.turn && st.leg.pos[st.current] < 20 ? one(st, st.leg.pos[st.current] + 1) : []),
    turnSum: (t) => '+' + t.infos.filter((x) => x.hit).length,
    homeScore: (st, p) => (st.leg.lives[p] > 0 ? `→ ${st.leg.pos[p] + 1} · ${st.leg.lives[p]} ♥` : tr('raus')),
    col: [tr('Quote'), (ml) => pct(ml.hitRate)],
    stats: hitStats(tr('Nine-Lives'), (a, h) => h.tile(tr('Leben verloren'), a.lost, tr('{a} je Leg', { a: num(a.lostPerLeg, 1) }))),
  },

  baseball: {
    label: tr('Baseball'), group: 'party',
    opts: [
      ['bbExtra', tr('Bei Gleichstand'), [['bull', tr('Extra-Innings auf Bull')], ['next', tr('Weiter mit 10, 11 …')]]],
      ['bbSeventh', tr('7. Inning'), [[0, tr('Normal')], [1, tr('Ohne Run halbiert')]]],
    ],
    config: (s) => ({ extra: s.bbExtra, seventh: Boolean(s.bbSeventh) }),
    board: boardBaseball,
    targets: (st) => (st.turn ? one(st, baseballTarget(st.leg.rounds[st.current] + 1, st.cfg)) : []),
    turnSum: (t) => sumBy(t, 'pts') + ' R',
    homeScore: (st, p) => st.leg.score[p] + tr(' Runs'),
    col: [tr('Runs'), (ml) => ml.score],
    bar: baseballBar,
    overlaySub: (st, ev) => `<p class="ov-sub">${trn(st.legResults.at(-1).scores[ev.p], '1 Run', '{n} Runs')}</p>`,
    stats: (b, h) => `<div class="stats">
      ${h.tile(tr('Ø Runs je Spiel'), num(b.avgScore, 1), trn(b.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Beste Runs'), b.bestScore ?? '–', tr('höchstens 81'))}
      ${h.tile(tr('Ø Runs je Inning'), num(b.ppi, 2), trn(b.turns, '1 Inning', '{n} Innings'))}
      ${h.tile(tr('Trefferquote'), pct(b.hitRate), tr('{a} von {b} Darts auf die Zahl', { a: b.hits, b: b.darts }))}
      ${h.tile(tr('Perfekte Innings'), b.perfect, tr('9 Runs in einem Inning'))}
      ${h.matchTiles(b)}
    </div>${h.trend(b.legHistory, tr('Ø Runs'), 1)}${h.recent(b.history, tr('Baseball'), tr('Runs'), 0)}`,
  },
  fives: {
    label: tr('Fives'), group: 'party',
    opts: [
      ['fvGoal', tr('Ziel'), [[51, '51'], [50, '50'], [100, '100']]],
      ['fvOver', tr('Über das Ziel'), [['bust', tr('Genau treffen (Bust)')], ['reach', tr('Erreichen reicht')]]],
      ['fvDt', tr('Double und Triple'), [['full', tr('Voller Wert')], ['single', tr('Wie Single')]]],
    ],
    config: (s) => ({ goal: s.fvGoal, over: s.fvOver, dt: s.fvDt }),
    board: boardFives,
    turnSum: (t) => String(fivesSum(t)),
    homeScore: (st, p) => `${st.leg.score[p]}/${st.cfg.goal}`,
    col: [tr('Ø/Runde'), (ml) => num(ml.ppr)],
    stats: (f, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte je Runde'), num(f.ppr, 2), trn(f.turns, '1 Runde', '{n} Runden'))}
      ${h.tile(tr('Teilbare Runden'), pct(f.fiveRate), tr('{a} von {b}', { a: f.fives, b: f.turns }))}
      ${h.tile(tr('Busts'), f.busts)}
      ${h.matchTiles(f)}
    </div>${h.trend(f.legHistory, tr('Ø Punkte je Runde'), 2)}${h.recent(f.history, tr('Fives'), tr('Ø Punkte je Runde'), 2)}`,
  },
  steeples: {
    label: tr('Steeples'), group: 'party',
    opts: [['stBack', tr('Zurück bei'), [['miss', tr('Runde ohne Treffer')], ['one', tr('Fehltreffer: 1 Feld')], ['start', tr('Fehltreffer: Rundenbeginn')], ['none', tr('Nie')]]]],
    config: (s) => ({ back: s.stBack }),
    board: boardSteeples,
    targets: (st) => { const t = st.turn && STEEPLE[st.leg.pos[st.current]]; return t ? one(st, t) : []; },
    turnSum: (t) => { const a = sumBy(t, 'adv'); return t.back || t.infos.some((x) => x.slip) ? `+${a} ↶` : '+' + a; },
    homeScore: (st, p) => { const t = STEEPLE[st.leg.pos[p]]; return t ? '→ ' + tLabel(t) : '✓'; },
    col: [tr('Quote'), (ml) => pct(ml.hitRate)],
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Durch in {n} Darts', { n: st.legResults.at(-1).darts[ev.p] })}</p>`,
    stats: hitStats(tr('Steeples'), (a, h) => h.tile(tr('Zurückgesetzt'), a.backs, tr('{a} je Leg', { a: num(a.backsPerLeg, 1) }))),
  },
  war: {
    label: tr('War'), group: 'party',
    opts: [
      ['warStyle', tr('Spielart'), [['hold', tr('Erobern und halten')], ['rounds', tr('Runden')]]],
      ['warSet', tr('Felder'), [['cricket', '15–20 + Bull'], ['all', tr('1–20 + Bull')]]],
      ['warNeed', tr('Erobern mit'), [[3, tr('3 Marks')], [1, tr('1 Treffer')]], 3, (s) => s.warStyle !== 'rounds'],
      ['warRounds', tr('Runden je Spieler'), [[10, '10'], [15, '15'], [20, '20'], [25, '25'], [30, '30']], 10, (s) => s.warStyle === 'rounds'],
      ['warCount', tr('Es zählt'), [['marks', tr('Marks')], ['hits', tr('Treffer')]], 'marks', (s) => s.warStyle === 'rounds'],
      ['warScore', tr('Wertung'), [['fields', tr('Felder zählen')], ['points', tr('Punktwert')]]],
    ],
    config: (s) => ({
      ...(s.warStyle === 'rounds'
        ? { set: s.warSet, style: 'rounds', rounds: s.warRounds, count: s.warCount }
        : { set: s.warSet, need: s.warNeed, style: 'hold' }),
      score: s.warScore,
    }),
    board: boardWar,
    nums: (st) => warFields(st.cfg).filter((v) => v !== 25).sort((a, b) => a - b),
    bar: (st) => (st.turn && warRounds(st.cfg) ? `${st.leg.contenders ? tr('Extra-Runde') : `${tr('Runde')} ${st.leg.rounds[st.current] + 1}<small>${tr('von {x}', { x: st.leg.stage })}</small>`} · ${warPoints(st.cfg) ? tr('meiste Punkte gewinnt') : tr('meiste Felder gewinnt')}` : ''),
    targets: (st) => {
      if (!st.turn) return [];
      if (warRounds(st.cfg)) return warFields(st.cfg).filter((f) => st.leg.owner[f] !== st.current).map((f) => [f, pcolor(st.current)]);
      if (st.leg.tb) return one(st, 25);
      return warFields(st.cfg).filter((f) => warOpen(st.leg, f, st.current)).map((f) => [f, pcolor(st.current)]);
    },
    turnSum: (t) => { const c = t.infos.filter((x) => x.capture !== undefined).length; return c ? '+' + c : sumBy(t, 'marks') + ' M'; },
    homeScore: (st, p) => warScore(st.leg, p) + (st.leg.pts ? tr(' Punkte') : tr(' Felder')),
    col: (st) => (st.leg.pts ? [tr('Punkte'), (ml) => ml.points] : [tr('Felder'), (ml) => ml.fields]),
    overlaySub: (st) => `<p class="ov-sub">${st.leg.pts ? tr('Punkte') : tr('Felder')}: ${sides(S.game).map((_, q) => `${escName(pname(q))} ${st.legResults.at(-1).scores[q]}`).join(' · ')}</p>`,
    stats: (w, h) => `<div class="stats">
      ${h.tile(tr('Ø Felder je Leg'), num(w.fieldsPerLeg, 1), tr('{a} Legs nach Feldern', { a: w.fieldLegs }))}
      ${w.pointLegs ? h.tile(tr('Ø Punkte je Leg'), num(w.pointsPerLeg, 1), tr('{a} Legs nach Punktwert', { a: w.pointLegs })) : ''}
      ${h.tile(tr('Eroberungen'), w.captures)}
      ${h.tile(tr('Zurückerobert'), w.recaptures)}
      ${h.tile(tr('Trefferquote'), pct(w.hitRate), tr('{a} von {b} Darts auf offene Felder', { a: w.hits, b: w.darts }))}
      ${h.matchTiles(w)}
    </div>${h.trend(w.legHistory, tr('Ø Felder je Leg'), 1)}${h.recent(w.history, tr('War'), tr('Felder je Leg'), 1)}`,
  },
  scram: {
    label: tr('Scram'), group: 'party',
    opts: [['scBull', tr('Zahlen'), [[1, tr('1–20 + Bull')], [0, '1–20']]]],
    config: (s) => ({ bull: Boolean(s.scBull) }),
    board: boardScram,
    targets: (st) => {
      if (!st.turn) return [];
      if (st.leg.tb) return one(st, 25);
      return scramNums(st.cfg).filter((x) => !st.leg.closed[x]).map((x) => [x, pcolor(st.current)]);
    },
    turnSum: (t) => (t.infos[0]?.role === 'stopper' ? '× ' + t.infos.filter((x) => x.closes).length : String(sumBy(t, 'pts'))),
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.score],
    overlaySub: (st) => `<p class="ov-sub">${tr('Scorer-Punkte:')} ${sides(S.game).map((_, q) => `${escName(pname(q))} ${st.legResults.at(-1).scores[q]}`).join(' · ')}</p>`,
    stats: (sc, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte als Scorer'), num(sc.avgScore, 0), trn(sc.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestwert'), sc.bestScore ?? '–')}
      ${h.tile(tr('Ø Darts als Stopper'), num(sc.stopPerLeg, 1), tr('bis alle Zahlen zu sind'))}
      ${h.matchTiles(sc)}
    </div>${h.trend(sc.legHistory, tr('Punkte als Scorer'), 0)}${h.recent(sc.history, tr('Scram'), tr('Punkte als Scorer'), 0)}`,
  },

  highlow: {
    label: tr('High / Low'), group: 'party',
    opts: [
      ['hlDir', tr('Richtung'), [['high', tr('High')], ['low', tr('Low')]]],
      ['hlPlus', tr('Genau um 1 geschafft'), [[0, tr('Normal')], [1, tr('Leben zurück')]]],
      ['hl180', '180', [[0, tr('Normal')], [1, tr('Kostet ein Leben')]], 0, (s) => s.hlDir !== 'low'],
    ],
    config: (s) => ({ dir: s.hlDir, lives: 3, plusOne: Boolean(s.hlPlus), ...(s.hlDir === 'low' ? {} : { ban180: Boolean(s.hl180) }) }),
    board: boardHighlow,
    turnSum: (t) => String(sumBy(t, 'pts')),
    homeScore: (st, p) => (st.leg.lives[p] > 0 ? st.leg.lives[p] + ' ♥' : tr('raus')),
    col: [tr('Geschafft'), (ml) => pct(ml.rate)],
    bar: highlowBar,
    stats: (k, h) => `<div class="stats">
      ${h.tile(tr('Vorgabe geschafft'), pct(k.rate), tr('{a} von {b} Runden', { a: k.ok, b: k.tries }))}
      ${h.tile(tr('Leben verloren'), k.lost, tr('{a} je Leg', { a: num(k.lostPerLeg, 1) }))}
      ${h.matchTiles(k)}
    </div>${h.trend(k.legHistory, tr('Vorgabe geschafft in %'), 0)}${h.recent(k.history, tr('High-Low'), tr('Vorgabe geschafft'), 0, PCT)}`,
  },
  snooker: {
    label: tr('Snooker'), group: 'party',
    opts: [
      ['snVar', tr('Variante'), [['d501', tr('15 Rote (darts501)')], ['tm', tr('Kurz: 9 Rote')]]],
      ['snCall', tr('Farbe'), [[1, tr('Mit Ansage')], [0, tr('Ohne Ansage')]], 1, (s) => s.snVar !== 'tm'],
      ['snRounds', tr('Runden'), [[1, '1'], [3, '3'], [5, '5'], [10, '10'], [15, '15']], 10, (s) => s.snVar === 'tm'],
    ],
    config: (s) => (s.snVar === 'tm' ? { variant: 'tm', rounds: s.snRounds } : { variant: 'd501', call: Boolean(s.snCall) }),
    board: boardSnooker,
    nums: (st) => (st.cfg.variant === 'tm' ? Array.from({ length: 15 }, (_, i) => i + 1) : ALL_NUMS),
    targets: snTargets,
    turnSum: (t) => { const f = sumBy(t, 'foul'); return String(sumBy(t, 'pts')) + (f ? ` F${f}` : ''); },
    // Ansage: Eine Farbe zählt erst, wenn sie vorher angesagt ist. Daneben und Rot brauchen keine Ansage.
    entry: (st, s) => {
      if (!snNeedsCall(st.leg, st.cfg) || snValue(st.cfg, s) === null) return {};
      return S.call ? { call: S.call } : tr('Erst die Farbe ansagen, dann den Dart eingeben.');
    },
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Höchstes Break'), (ml) => ml.best],
    bar: (st) => (st.turn && st.cfg.variant === 'tm' ? `${st.leg.contenders ? tr('Stechen') : `${tr('Runde')} ${st.leg.rounds[st.current] + 1}<small>${tr('von {x}', { x: st.leg.stage })}</small>`}` : ''),
    overlaySub: (st) => `<p class="ov-sub">${tr('Punkte:')} ${sides(S.game).map((_, q) => `${escName(pname(q))} ${st.legResults.at(-1).scores[q]}`).join(' · ')}</p>`,
    stats: (sn, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte'), num(sn.avgScore, 0), trn(sn.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestwert'), sn.bestScore ?? '–')}
      ${h.tile(tr('Höchstes Break'), sn.bestBreak || '–')}
      ${h.tile(tr('Treffer'), pct(sn.hitRate), tr('{a} von {b} Darts eingelocht', { a: sn.hits, b: sn.darts }))}
      ${h.tile(tr('Fouls'), sn.fouls, tr('{a} je Leg', { a: num(sn.foulsPerLeg, 1) }))}
      ${h.matchTiles(sn)}
    </div>${h.trend(sn.legHistory, tr('Ø Punkte'), 0)}${h.recent(sn.history, tr('Snooker'), tr('Punkte'), 0)}`,
  },

  engcricket: {
    label: tr('English Cricket'), group: 'party',
    opts: [
      ['ecWickets', 'Wickets', [[10, '10'], [11, '11']]],
      ['ecInnings', tr('Innings je Seite'), [[1, '1'], [2, '2']]],
      ['ecRuns', tr('Runs'), [['over40', tr('Nur über 40')], ['all', tr('Jeder Punkt')]]],
      ['ecBull', tr('Bull beim Schlagen'), [['points', tr('Zählt Punkte')], ['wicket', tr('Kostet Wickets')]]],
    ],
    config: (s) => ({ wickets: s.ecWickets, innings: s.ecInnings, runs: s.ecRuns, batBull: s.ecBull }),
    board: boardEngcricket,
    targets: (st) => (st.turn && st.current !== st.leg.bat ? one(st, 25) : []),
    turnSum: (t) => (t.infos[0]?.role === 'bowl' ? sumBy(t, 'taken') + ' W' : ptsSum(t)),
    homeScore: (st, p) => st.leg.runs[p] + tr(' Runs'),
    col: [tr('Runs'), (ml) => ml.runs],
    bar: engcricketBar,
    overlaySub: (st) => `<p class="ov-sub">${tr('Runs')}: ${sides(S.game).map((_, q) => `${escName(pname(q))} ${st.legResults.at(-1).scores[q]}`).join(' · ')}</p>`,
    stats: (e, h) => `<div class="stats">
      ${h.tile(tr('Ø Runs je Schlagrunde'), num(e.runsPerTurn, 1), trn(e.batTurns, '1 Runde', '{n} Runden'))}
      ${h.tile(tr('Beste Schlagrunde'), e.bestTurn ?? '–')}
      ${h.tile(tr('Ø Runs je Leg'), num(e.avgScore, 0), trn(e.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestwert'), e.bestScore ?? '–', tr('Runs in einem Leg'))}
      ${h.tile(tr('Wickets genommen'), e.taken)}
      ${h.tile(tr('Darts je Wicket'), num(e.dartsPerWicket, 1), tr('als Bowler'))}
      ${h.matchTiles(e)}
    </div>${h.trend(e.legHistory, tr('Ø Runs je Schlagrunde'), 1)}${h.recent(e.history, tr('English-Cricket'), tr('Ø Runs je Schlagrunde'), 1)}`,
  },
  football: {
    label: tr('Football'), group: 'party',
    opts: [
      ['fbGoals', tr('Tore zum Sieg'), [[10, '10'], [5, '5']]],
      ['fbKick', tr('An den Ball mit'), [['bull', tr('Nur Bull')], ['outer', tr('Bull oder 2 × 25')]]],
    ],
    config: (s) => ({ goals: s.fbGoals, kick: s.fbKick }),
    board: boardFootball,
    targets: (st) => (st.turn && !st.leg.ball[st.current] ? one(st, 25) : []),
    // Am Ball zählt nur noch das Doppel, vorher nur Bull und 25, die eigene Tasten haben
    mult: (st) => (st.turn && st.leg.ball[st.current] ? 2 : 0),
    pre: (st) => (st.turn && st.leg.ball[st.current] ? 2 : 0),
    turnSum: (t) => '+' + sumBy(t, 'pts'),
    homeScore: (st, p) => trn(st.leg.goals[p], '1 Tor', '{n} Tore'),
    col: [tr('Tore'), (ml) => ml.goals],
    stats: (f, h) => `<div class="stats">
      ${h.tile(tr('Torquote'), pct(f.rate), tr('{a} von {b} Darts am Ball', { a: f.goals, b: f.shots }))}
      ${h.tile(tr('Tore'), f.goals)}
      ${h.tile(tr('Darts bis zum Ball'), num(f.avgToBall, 1), trn(f.ballLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestes Leg'), f.bestLeg ? f.bestLeg + tr(' Darts') : '–')}
      ${h.matchTiles(f)}
    </div>${h.trend(f.legHistory, tr('Torquote in %'), 0)}${h.recent(f.history, tr('Football'), tr('Torquote'), 0, PCT)}`,
  },

  castle: {
    label: tr('Castle'), group: 'party',
    opts: [['caGoal', tr('Steine zum Sieg'), [[15, '15'], [10, '10']]]],
    config: (s) => ({ goal: s.caGoal }),
    board: boardCastle,
    // Alle Zahlen im Spiel in der Farbe ihrer Seite: die eigene baut, die anderen reißen ab
    targets: (st) => (st.turn ? st.cfg.numbers.flatMap((n, q) => (q === st.current || st.leg.bricks[q] > 0 ? [[n, pcolor(q)]] : [])) : []),
    turnSum: (t) => { const b = sumBy(t, 'built'), r = sumBy(t, 'razed'); return r ? `+${b} −${r}` : `+${b}`; },
    homeScore: (st, p) => trn(st.leg.bricks[p], '1 Stein', '{n} Steine'),
    col: [tr('Steine'), (ml) => ml.bricks],
    stats: (c, h) => `<div class="stats">
      ${h.tile(tr('Ø Steine je Runde'), num(c.builtPerTurn, 2), trn(c.turns, '1 Runde', '{n} Runden'))}
      ${h.tile(tr('Abgerissen'), c.razed, tr('{a} je Leg', { a: num(c.razedPerLeg, 1) }))}
      ${h.tile(tr('Trefferquote'), pct(c.hitRate), tr('{a} von {b} Darts auf Zahlen im Spiel', { a: c.hits, b: c.darts }))}
      ${h.tile(tr('Bestes Leg'), c.bestLeg ? c.bestLeg + tr(' Darts') : '–')}
      ${h.matchTiles(c)}
    </div>${h.trend(c.legHistory, tr('Ø Steine je Runde'), 2)}${h.recent(c.history, tr('Castle'), tr('Ø Steine je Runde'), 2)}`,
  },
  tennis: {
    label: tr('Tennis'), group: 'party',
    opts: [
      ['tnSet', tr('Satz'), [['short', tr('Kurz: 4 Spiele')], ['long', tr('Lang: 6 Spiele')]]],
      ['tnAce', tr('Ass'), [[1, tr('Doppel mit dem ersten Dart')], [0, tr('Ohne Ass')]]],
    ],
    config: (s) => ({ set: s.tnSet, ace: Boolean(s.tnAce) }),
    board: boardTennis,
    targets: (st) => {
      if (!st.turn) return [];
      const leg = st.leg, c = pcolor(st.current);
      return (tnBull(leg) ? [25] : leg.target !== null ? [leg.target] : HALVES[leg.half]).map((n) => [n, c]);
    },
    turnSum: ptsSum,
    homeScore: (st, p) => `${st.leg.games[p]} (${tnCall(st.leg, p)})`,
    col: [tr('Asse'), (ml) => ml.aces],
    bar: tennisBar,
    overlaySub: (st) => `<p class="ov-sub">${sides(S.game).map((_, q) => `${escName(pname(q))} ${st.legResults.at(-1).scores[q]}`).join(' · ')}</p>`,
    stats: (t, h) => `<div class="stats">
      ${h.tile(tr('Punkte bei Aufschlag'), pct(t.serveRate), tr('{a} von {b}', { a: t.servesWon, b: t.serves }))}
      ${h.tile(tr('Punkte bei Rückschlag'), pct(t.returnRate), tr('{a} von {b}', { a: t.returnsWon, b: t.returns }))}
      ${h.tile(tr('Asse'), t.aces)}
      ${h.tile(tr('Doppelfehler'), t.faults)}
      ${h.matchTiles(t)}
    </div>${h.trend(t.legHistory, tr('Punkte gewonnen in %'), 0)}${h.recent(t.history, tr('Tennis'), tr('Punkte gewonnen'), 0, PCT)}`,
  },

  // ---------- Training ----------
  atc: {
    label: tr('Around the Clock'), group: 'training',
    opts: [
      ['atcBull', tr('Ziele'), [[0, '1–20'], [1, tr('1–20 + Bull')]]],
      ['atcOrder', tr('Reihenfolge'), [['asc', tr('Aufsteigend')], ['desc', tr('Absteigend')], ['random', tr('Zufällig')]]],
      ['atcZone', tr('Treffer'), [['any', tr('Jedes Feld')], ['skip', tr('D/T springt')], ['double', tr('Nur Doppel')], ['triple', tr('Nur Triple')]]],
    ],
    config: (s) => ({ zone: s.atcZone, bull: Boolean(s.atcBull), order: s.atcOrder }),
    prepare: (cfg) => { const { targets, ...rest } = cfg; return rest; },
    board: boardAtc,
    targets: (st) => { const t = st.turn && atcTargets(st.cfg)[st.leg.pos[st.current]]; return t ? one(st, t) : []; },
    mult: (st) => (st.turn ? ATC_PRE[st.cfg.zone] || 0 : 0),
    pre: (st) => ATC_PRE[st.cfg.zone] || 0,
    turnSum: advSum,
    homeScore: (st, p) => { const t = atcTargets(st.cfg)[st.leg.pos[p]]; return t ? '→ ' + tLabel(t) : '✓'; },
    col: [tr('Quote'), (ml) => pct(ml.hitRate)],
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Durch in {n} Darts', { n: st.legResults.at(-1).darts[ev.p] })}</p>`,
    stats: hitStats(tr('Around-the-Clock')),
  },
  atc180: {
    label: tr('180 Around the Clock'), group: 'training',
    opts: [
      ['a1Bull', tr('Ziele'), [[0, '1–20'], [1, tr('1–20 + Bull')]]],
      ['a1Freeze', tr('Runde ohne Treffer'), [[0, tr('Zählt 0')], [1, tr('Friert ein')]]],
    ],
    config: (s) => ({ bull: Boolean(s.a1Bull), freeze: Boolean(s.a1Freeze) }),
    board: boardAtc180,
    targets: (st) => (st.turn ? one(st, atc180Target(st.leg, st.current)) : []),
    turnSum: ptsSum,
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => (st.turn ? roundBar(st, st.leg.rounds[st.current] + 1, atc180Rounds(st.cfg), tLabel(atc180Target(st.leg, st.current))) : ''),
    overlaySub: (st, ev) => `<p class="ov-sub">${trn(st.legResults.at(-1).scores[ev.p], '1 Punkt', '{n} Punkte')}</p>`,
    stats: (a, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte'), num(a.avgScore, 0), trn(a.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestwert'), a.bestScore ?? '–', tr('höchstens 180, mit Bull 189'))}
      ${h.tile(tr('Ø je Runde'), num(a.ppr, 1), trn(a.rounds, '1 Runde', '{n} Runden'))}
      ${h.tile(tr('Triple-Quote'), pct(a.trebleRate), tr('{a} von {b} Darts', { a: a.trebles, b: a.aimed }))}
      ${h.matchTiles(a)}
    </div>${h.trend(a.legHistory, tr('Punkte'), 0)}${h.recent(a.history, tr('180 Around the Clock'), tr('Punkte'), 0)}`,
  },
  dbl: {
    label: tr('Doppel-Training'), group: 'training',
    opts: [
      ['dbOrder', tr('Reihenfolge'), [['asc', 'D1 → D20'], ['desc', 'D20 → D1'], ['random', tr('Zufällig')]]],
      ['dbBull', tr('Bull am Ende'), [[0, tr('Nein')], [1, tr('Ja')]]],
    ],
    config: (s) => ({ zone: 'double', order: s.dbOrder, bull: Boolean(s.dbBull) }),
    board: boardDbl,
    targets: (st) => { const t = st.turn && atcTargets(st.cfg)[st.leg.pos[st.current]]; return t ? one(st, t) : []; },
    mult: (st) => (st.turn ? 2 : 0),
    pre: () => 2,
    turnSum: advSum,
    homeScore: (st, p) => { const t = atcTargets(st.cfg)[st.leg.pos[p]]; return t ? '→ ' + (t === 25 ? 'Bull' : 'D' + t) : '✓'; },
    col: [tr('Quote'), (ml) => pct(ml.hitRate)],
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Durch in {n} Darts', { n: st.legResults.at(-1).darts[ev.p] })}</p>`,
    stats: (a, h) => `<div class="stats">
      ${h.tile(tr('Darts je Doppel'), num(a.perDouble, 2), tr('{a} Doppel in {b} Darts', { a: a.hits, b: a.darts }))}
      ${h.tile(tr('Doppelquote'), pct(a.hitRate))}
      ${h.tile(tr('Bestes Leg'), a.bestLeg ? a.bestLeg + tr(' Darts') : '–')}
      ${h.matchTiles(a)}
    </div>${h.trend(a.legHistory, tr('Darts je Doppel'), 2)}${h.recent(a.history, tr('Doppel-Training'), tr('Darts je Doppel'), 2)}`,
  },
  chase: {
    label: tr('Chase the Dragon'), group: 'training',
    opts: [['chLaps', tr('Durchgänge'), [[1, '1'], [3, tr('3 (Three-headed)')]]]],
    config: (s) => ({ laps: s.chLaps }),
    board: boardChase,
    targets: (st) => { const t = st.turn && chaseTargets(st.cfg)[st.leg.pos[st.current]]; return t ? one(st, t.s) : []; },
    mult: (st) => { const t = st.turn && chaseTargets(st.cfg)[st.leg.pos[st.current]]; return t ? (t.s === 25 ? (t.m === 2 ? 2 : 0) : 3) : 0; },
    pre: () => 3, // Bull und 25 haben eigene Tasten, die die Vorwahl nicht beachten

    turnSum: advSum,
    homeScore: (st, p) => { const t = chaseTargets(st.cfg)[st.leg.pos[p]]; return t ? '→ ' + chaseLabel(t) : '✓'; },
    col: [tr('Quote'), (ml) => pct(ml.hitRate)],
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Durch in {n} Darts', { n: st.legResults.at(-1).darts[ev.p] })}</p>`,
    stats: hitStats(tr('Chase-the-Dragon')),
  },
  bobs: {
    label: tr("Bob's 27"), group: 'training',
    opts: [
      ['bBull', tr('Ziele'), [[1, tr('D1–D20 + Bull')], [0, 'D1–D20']]],
      ['bHard', tr('Unter 0'), [[1, tr('Ausscheiden')], [0, tr('Weiterspielen')]]],
    ],
    config: (s) => ({ bull: Boolean(s.bBull), hard: Boolean(s.bHard) }),
    board: boardBobs,
    targets: (st) => one(st, bobsTarget(st.leg, st.current)),
    mult: (st) => (st.turn ? 2 : 0),
    pre: () => 2,
    turnSum: (t) => signed(sumBy(t, 'pts')),
    homeScore: (st, p) => (st.leg.out[p] ? tr('raus') : st.leg.score[p]),
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => {
      if (!st.turn) return '';
      const t = bobsTarget(st.leg, st.current);
      return roundBar(st, st.leg.rounds[st.current] + 1, st.leg.stage, t === 25 ? 'Bull' : 'D' + t);
    },
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('Endstand')} ${st.legResults.at(-1).scores[ev.p]}</p>`,
    stats: (bo, h) => `<div class="stats">
      ${h.tile(tr('Ø Endstand'), num(bo.avgScore, 0), trn(bo.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bester Endstand'), bo.bestScore ?? '–')}
      ${h.tile(tr('Doppelquote'), pct(bo.hitRate), tr('{a} von {b} Darts aufs Ziel-Doppel', { a: bo.hits, b: bo.darts }))}
      ${h.tile(tr('Durchgespielt'), bo.finishedLegs ? `${bo.survived} / ${bo.finishedLegs}` : '–', tr('Legs ohne Ausscheiden'))}
      ${h.matchTiles(bo)}
    </div>${h.trend(bo.legHistory, tr('Ø Endstand'), 0)}${h.recent(bo.history, tr("Bob's-27"), tr('Ø Endstand'), 0)}`,
  },
  c121: {
    label: '121', group: 'training',
    opts: [
      ['cTurns', tr('Darts je Versuch'), [[1, '3'], [2, '6'], [3, '9']], 3],
      ['cAttempts', tr('Versuche'), [[5, '5'], [10, '10'], [20, '20']], 10],
      ['cFail', tr('Fehlversuch'), [['down', tr('Ziel −1')], ['start', tr('Zurück auf 121')]]],
      ['cLock', tr('Sichern'), [[1, tr('Check in 3 Darts sichert')], [0, tr('Nie')]]],
    ],
    config: (s) => ({ start: 121, turns: s.cTurns, attempts: s.cAttempts, fail: s.cFail, lock: Boolean(s.cLock) }),
    board: boardC121,
    turnSum: ptsSum,
    homeScore: (st, p) => '→ ' + st.leg.target[p],
    col: [tr('Bestes Ziel'), (ml) => ml.best || '–'],
    bar: (st) => (st.turn ? `${st.leg.contenders ? tr('Stechen') : `${tr('Versuch')} ${st.leg.rounds[st.current] + 1}<small>${tr('von {x}', { x: st.leg.stage })}</small>`} · ${tr('Ziel')} <b>${st.leg.target[st.current]}</b>` : ''),
    overlaySub: (st, ev) => {
      const r = st.legResults.at(-1);
      const mine = st.darts.filter((x) => x.p === ev.p && x.setNo === r.setNo && x.legNo === r.legNo && x.checkout);
      return `<p class="ov-sub">${mine.length ? `${tr('Bestes Ziel {n}', { n: Math.max(...mine.map((x) => x.target)) })} · ${trn(mine.length, '1 Check', '{n} Checks')}` : tr('Kein Check')}</p>`;
    },
    stats: (cc, h) => `<div class="stats">
      ${h.tile(tr('Höchstes Ziel'), cc.best || '–', tr('gecheckt'))}
      ${h.tile(tr('Checkout-Quote'), pct(cc.rate), tr('{a} von {b} Versuchen', { a: cc.checks, b: cc.attempts }))}
      ${h.tile(tr('Ø Darts je Check'), num(cc.dartsPerCheck, 1))}
      ${h.matchTiles(cc)}
    </div>${h.trend(cc.legHistory, tr('Checkout-Quote in %'), 0)}${h.recent(cc.history, '121', tr('Checkout-Quote'), 0, PCT)}`,
  },
  gallery: {
    label: tr('Shooting Gallery'), group: 'training',
    opts: [
      ['gaSet', tr('Ziele'), [['std', '121–130'], ['own', tr('Eigene')]]],
      ['gaOver', tr('Überwerfen'), [['under', tr('Checkt')], ['exact', 'Bust']]],
      ['gaOut', tr('Finish'), [['single', tr('Beliebig')], ['double', 'Double Out'], ['master', 'Master Out']]],
    ],
    config: (s) => ({ over: s.gaOver, out: s.gaOut, ...(s.gaSet === 'own' && gaList(s).length ? { targets: gaList(s) } : {}) }),
    setupExtra: (s) => (s.gaSet === 'own' ? galleryPad(s) : ''),
    setupCheck: (s) => (s.gaSet === 'own' && !gaList(s).length ? tr('Tippe mindestens ein Ziel ein.') : ''),
    board: boardGallery,
    turnSum: ptsSum,
    homeScore: (st, p) => `${st.leg.score[p]} P · → ${st.leg.target[p]}`,
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => (st.turn ? `${st.leg.contenders ? tr('Stechen') : `${tr('Versuch')} ${st.leg.rounds[st.current] + 1}<small>${tr('von {x}', { x: st.leg.stage })}</small>`} · ${tr('Ziel')} <b>${st.leg.target[st.current]}</b>` : ''),
    overlaySub: (st, ev) => `<p class="ov-sub">${trn(st.legResults.at(-1).scores[ev.p], '1 Punkt', '{n} Punkte')}</p>`,
    stats: (ga, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte'), num(ga.avgScore, 1), tr('{a} Legs mit 121–130, höchstens 120', { a: ga.finishedLegs }))}
      ${h.tile(tr('Bestwert'), ga.bestScore ?? '–')}
      ${h.tile(tr('Checkout-Quote'), pct(ga.rate), tr('{a} von {b} Versuchen', { a: ga.checks, b: ga.attempts }))}
      ${h.tile(tr('Ø Darts je Check'), num(ga.dartsPerCheck, 1))}
      ${h.matchTiles(ga)}
      ${ga.own ? h.tile(tr('Eigene Ziele'), ga.own, tr('Spiele, nur in der Checkout-Quote')) : ''}
    </div>${h.trend(ga.legHistory, tr('Punkte (121–130)'), 0)}${h.recent(ga.history, tr('Shooting-Gallery'), tr('Punkte (121–130)'), 0)}`,
  },
  cotrain: {
    label: tr('Checkout-Trainer'), group: 'training',
    opts: [
      ['ctCount', tr('Aufgaben'), [[10, '10'], [20, '20']]],
      ['ctLevel', tr('Schwierigkeit'), [['easy', tr('Leicht')], ['mid', tr('Mittel')], ['hard', tr('Schwer')], ['mix', tr('Gemischt')]], 'mid'],
      ['ctHint', tr('Weg anzeigen'), B],
    ],
    config: (s) => ({ count: s.ctCount, level: s.ctLevel, hint: Boolean(s.ctHint) }),
    // Problemzahlen der Menschen im Spiel, bei jeder Revanche neu
    prepare: (cfg, n, ids = []) => { const { targets, weak, ...rest } = cfg; return { ...rest, weak: weakFor(ids.filter((id) => !player(id).bot), S.games, cfg.level) }; },
    setupExtra: cotrainNote,
    board: boardCotrain,
    turnSum: ptsSum,
    homeScore: (st, p) => `${st.leg.checks[p]}/${st.leg.rounds[p]}`,
    col: [tr('Quote'), (ml) => pct(ml.rate)],
    bar: (st) => (st.turn ? `${st.leg.contenders ? tr('Stechen') : `${tr('Aufgabe')} ${st.leg.rounds[st.current] + 1}<small>${tr('von {x}', { x: st.leg.stage })}</small>`} · ${tr('Checke')} <b>${st.leg.target[st.current]}</b>` : ''),
    overlaySub: (st, ev) => `<p class="ov-sub">${tr('{a} von {b} gecheckt', { a: st.legResults.at(-1).scores[ev.p], b: st.cfg.count })}</p>`,
    stats: (c, h) => {
      const rests = Object.entries(c.rests).sort((u, v) => u[1].hits / u[1].tries - v[1].hits / v[1].tries || v[1].tries - u[1].tries || u[0] - v[0]).slice(0, 16);
      const band = (b) => pct(c.bands[b].tries ? c.bands[b].hits / c.bands[b].tries : null);
      return `<div class="stats">
      ${h.tile(tr('Checkout-Quote'), pct(c.rate), tr('{a} von {b} Aufgaben', { a: c.checks, b: c.attempts }))}
      ${h.tile(tr('Leicht · Mittel · Schwer'), bandsFor('mix').map(band).join(' · '))}
      ${h.tile(tr('Meiste Checks'), c.bestScore ?? '–', tr('in einem Leg'))}
      ${h.tile(tr('Ø Darts je Check'), num(c.dartsPerCheck, 1))}
      ${h.matchTiles(c)}
    </div>${h.trend(c.legHistory, tr('Checkout-Quote in %'), 0)}
    ${rests.length ? `<h3 class="sec">${tr('Quote je Rest')} <small>${tr('die schwächsten zuerst')}</small></h3>
      <div class="doubles">${rests.map(([r, v]) => `<div class="dbl"><b>${r}</b><span class="bar"><i style="width:${Math.round((v.hits / v.tries) * 100)}%"></i></span><small>${v.hits}/${v.tries} · ${pct(v.hits / v.tries)}</small></div>`).join('')}</div>` : ''}
    ${h.recent(c.history, tr('Checkout-Trainer'), tr('Checkout-Quote'), 0, PCT)}`;
    },
  },
  countup: {
    label: tr('Count-Up'), group: 'training',
    opts: [],
    config: () => ({}),
    board: boardCountup,
    turnSum: ptsSum,
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => (st.turn ? `${st.leg.contenders ? tr('Stechen') : `${tr('Runde')} ${st.leg.rounds[st.current] + 1}<small>${tr('von {x}', { x: COUNTUP_ROUNDS })}</small>`} · ${tr('jeder Dart zählt')}` : ''),
    overlaySub: (st, ev) => `<p class="ov-sub">${trn(st.legResults.at(-1).scores[ev.p], '1 Punkt', '{n} Punkte')}</p>`,
    stats: (c, h) => `<div class="stats">
      ${h.tile(tr('Ø Punkte'), num(c.avgScore, 0), trn(c.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestwert'), c.bestScore ?? '–')}
      ${h.tile(tr('Ø je Runde'), num(c.ppr, 1), trn(c.turns, '1 Runde', '{n} Runden'))}
      ${h.matchTiles(c)}
    </div>${h.trend(c.legHistory, tr('Punkte'), 0)}${h.recent(c.history, tr('Count-Up'), tr('Punkte'), 0)}`,
  },
  jdc: {
    label: tr('JDC Challenge'), group: 'training',
    opts: [['jdReps', tr('Umfang'), [[1, tr('Standard')], [5, tr('Lang (5 Durchgänge)')]]]],
    config: (s) => ({ reps: s.jdReps }),
    board: boardJdc,
    targets: (st) => { if (!st.turn) return []; const t = jdcDartTarget(jdcVisit(st.leg, st.current, st.cfg), st.turn.darts.length); return one(st, t.s); },
    mult: (st) => (st.turn && jdcVisit(st.leg, st.current, st.cfg).kind === 'dbl' ? 2 : 0),
    turnSum: ptsSum,
    homeScore: (st, p) => st.leg.score[p],
    col: [tr('Punkte'), (ml) => ml.score],
    bar: (st) => {
      if (!st.turn) return '';
      const v = jdcVisit(st.leg, st.current, st.cfg);
      return `${v.part ? tr('Teil {n}', { n: v.part }) : tr('Stechen')}<small>${st.leg.rounds[st.current] + 1}/${st.leg.stage}</small> ${tr('· Ziel')} <b>${jdcVisitLabel(v)}</b>`;
    },
    overlaySub: (st, ev) => { const s = st.legResults.at(-1).scores[ev.p]; return `<p class="ov-sub">${trn(s, '1 Punkt', '{n} Punkte')}${st.cfg.reps === 1 && !st.base.team ? ` · ${tr('Stufe {a}', { a: jdcGrade(s) })}` : ''}</p>`; },
    stats: (j, h) => `<div class="stats">
      ${h.tile(tr('Ø Gesamt'), num(j.avgScore, 0), trn(j.finishedLegs, '1 Leg', '{n} Legs'))}
      ${h.tile(tr('Bestwert'), j.bestScore ?? '–', j.full && j.bestScore != null ? tr('Stufe {a}', { a: jdcGrade(j.bestScore) }) : '')}
      ${h.tile(tr('Ø Teil 1 · 2 · 3'), j.partAvg.slice(1).map((v) => num(v, 0)).join(' · '))}
      ${h.tile(tr('Shanghais'), j.shanghais)}
      ${h.matchTiles(j)}
    </div>${h.trend(j.legHistory, tr('Gesamtpunkte'), 0)}${h.recent(j.history, 'JDC', tr('Gesamtpunkte'), 0)}`,
  },
});

// Zweierteams (ab 0.12.0 in X01 und Cricket, ab 0.15.0 in allen Spielen). Die Regeln rechnen mit Seiten, deshalb steht
// die Option hier einmal für alle Modi. config.team setzt app.js beim Start.
const TEAMS_OPT = ['teams', tr('Spielweise'), [[0, tr('Einzeln')], [1, tr('Zweierteams')]]];
for (const u of Object.values(MODES)) { u.teams = true; u.opts.push(TEAMS_OPT); }

// Vorgabewerte aller Setup-Optionen, abgeleitet aus opts
// Dazu Eingaben außerhalb von opts (gaTargets: Liste der Shooting Gallery)
export const setupDefaults = () => ({ ...Object.fromEntries(Object.values(MODES).flatMap((u) => u.opts.map(([k, , ch, def]) => [k, def ?? ch[0][0]]))), gaTargets: [] });
export { MODES };
