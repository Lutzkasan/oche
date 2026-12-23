// Sammelt die Texte aller tr()- und trn()-Aufrufe (ab 0.13.0). Der Regeltest prüft damit, dass jede Datei in
// js/lang jeden Text kennt. Aufruf von Hand: node tools/i18n-keys.mjs → listet je Sprache fehlende Einträge als JS-Zeilen.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Liest ein String-Literal ab Position i ('…', "…" oder `…` ohne ${}). Liefert [Text, Ende] oder null.
function literal(src, i) {
  const q = src[i];
  if (q !== "'" && q !== '"' && q !== '`') return null;
  let out = '';
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j];
    if (c === '\\') {
      const n = src[++j];
      out += n === 'n' ? '\n' : n === 't' ? '\t' : n;
      continue;
    }
    if (q === '`' && c === '$' && src[j + 1] === '{') return null;
    if (c === q) return [out, j + 1];
    out += c;
  }
  return null;
}
const skipWs = (src, i) => { while (/\s/.test(src[i])) i++; return i; };
// Überspringt einen Ausdruck bis zum Komma auf oberster Ebene (für das erste Argument von trn)
function skipArg(src, i) {
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') {
      const q = c;
      for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++;
      continue;
    }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (depth === 0) return -1; depth--; }
    else if (c === ',' && depth === 0) return i + 1;
  }
  return -1;
}

export function extract(src, file = '') {
  const keys = [], bad = [];
  const re = /(?<![\w$.])(trn?)\(/g;
  for (let m; (m = re.exec(src));) {
    const line = src.slice(0, m.index).split('\n').length;
    if (/^\s*(\/\/|\*)/.test(src.slice(src.lastIndexOf('\n', m.index) + 1, m.index))) continue; // Kommentarzeile
    let i = m.index + m[0].length;
    const want = m[1] === 'trn' ? 2 : 1;
    if (m[1] === 'trn') { i = skipArg(src, i); if (i < 0) { bad.push(`${file}:${line}`); continue; } }
    for (let k = 0; k < want; k++) {
      i = skipWs(src, i);
      const lit = literal(src, i);
      if (!lit) { bad.push(`${file}:${line}`); break; }
      keys.push({ key: lit[0], at: `${file}:${line}` });
      i = skipWs(src, lit[1]);
      if (k < want - 1) { if (src[i] !== ',') { bad.push(`${file}:${line}`); break; } i++; }
    }
  }
  return { keys, bad };
}

export function sourceFiles() {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) { if (p !== join('js', 'lang')) walk(p); } else if (e.name.endsWith('.js') && e.name !== 'i18n.js') out.push(p);
    }
  };
  walk('js');
  return out;
}

export function allKeys() {
  const keys = [], bad = [];
  for (const f of sourceFiles()) {
    const r = extract(readFileSync(join(ROOT, f), 'utf8'), f);
    keys.push(...r.keys); bad.push(...r.bad);
  }
  return { keys, bad };
}
export const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { keys, bad } = allKeys();
  const used = new Set(keys.map((k) => k.key));
  for (const f of readdirSync(join(ROOT, 'js/lang'))) {
    const dict = Object.values(await import(pathToFileURL(join(ROOT, 'js/lang', f)).href))[0];
    const seen = new Set();
    for (const { key, at } of keys) {
      if (key in dict || seen.has(key)) continue;
      seen.add(key);
      console.log(`  ${JSON.stringify(key)}: '', // ${at}`);
    }
    for (const k of Object.keys(dict)) if (!used.has(k)) console.error(`unbenutzt in ${f}:`, JSON.stringify(k));
    console.error(`${f}: ${seen.size} fehlen, ${used.size} Texte insgesamt`);
  }
  for (const b of bad) console.error('kein Literal:', b);
}
