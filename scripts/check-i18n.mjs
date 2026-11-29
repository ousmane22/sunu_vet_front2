#!/usr/bin/env node
/**
 * Vérifie les fichiers de traduction (public/i18n) :
 *  1. fr et en ont exactement les mêmes clés, pour la racine et chaque portée ;
 *  2. toute clé utilisée dans le code (`'scope.cle' | transloco`, `translate('scope.cle')`, `t('scope.cle')`) existe ;
 *  3. les paramètres {{x}} sont identiques dans les deux langues.
 * Usage : npm run i18n:check  (option --unused pour lister les clés jamais utilisées)
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const I18N = 'public/i18n';
const SRC = 'src/app';
const LANGS = ['fr', 'en'];
const showUnused = process.argv.includes('--unused');
let errors = 0;
const err = (m) => { errors++; console.error('✘ ' + m); };

const flatten = (obj, prefix = '') => Object.entries(obj).flatMap(([k, v]) =>
  v && typeof v === 'object' ? flatten(v, prefix + k + '.') : [[prefix + k, String(v)]]);

// scope -> lang -> Map(key -> text). La racine a pour portée "" ; les clés d'une portée sont préfixées par son nom.
const scopes = { '': {} };
for (const lang of LANGS) scopes[''][lang] = new Map(flatten(JSON.parse(readFileSync(`${I18N}/${lang}.json`, 'utf8'))));
for (const dir of readdirSync(I18N).filter((d) => statSync(join(I18N, d)).isDirectory())) {
  scopes[dir] = {};
  for (const lang of LANGS) {
    const f = `${I18N}/${dir}/${lang}.json`;
    if (!existsSync(f)) { err(`${f} manquant`); scopes[dir][lang] = new Map(); continue; }
    scopes[dir][lang] = new Map(flatten(JSON.parse(readFileSync(f, 'utf8'))).map(([k, v]) => [`${dir}.${k}`, v]));
  }
}

// 1 + 3 : parité des clés et des paramètres
for (const [scope, byLang] of Object.entries(scopes)) {
  const [a, b] = LANGS;
  for (const k of byLang[a].keys()) if (!byLang[b].has(k)) err(`[${scope || 'racine'}] « ${k} » absente de ${b}`);
  for (const k of byLang[b].keys()) if (!byLang[a].has(k)) err(`[${scope || 'racine'}] « ${k} » absente de ${a}`);
  for (const [k, v] of byLang[a]) {
    const w = byLang[b].get(k);
    if (w === undefined) continue;
    const params = (s) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort().join(',');
    if (params(v) !== params(w)) err(`[${scope || 'racine'}] « ${k} » : paramètres différents (${params(v)} ≠ ${params(w)})`);
    if (!w.trim()) err(`[${scope || 'racine'}] « ${k} » vide en ${b}`);
  }
}

// 2 : clés utilisées
const all = new Set(Object.values(scopes).flatMap((s) => [...s.fr.keys()]));
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(html|ts)$/.test(f) && !/\.spec\.ts$/.test(f) && files.push(p); } })(SRC);
const used = new Set();
const patterns = [
  /'([a-z][\w-]*(?:\.[\w-]+)+)'\s*\|\s*transloco/g,
  /"([a-z][\w-]*(?:\.[\w-]+)+)"\s*\|\s*transloco/g,
  /\b(?:translate|selectTranslate|instant)\(\s*'([a-z][\w-]*(?:\.[\w-]+)+)'/g,
  /\bt\(\s*'([a-z][\w-]*(?:\.[\w-]+)+)'/g,
  /\bi18n\.t\(\s*'([a-z][\w-]*(?:\.[\w-]+)+)'/g,
];
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const re of patterns) for (const m of text.matchAll(re)) {
    used.add(m[1]);
    if (!all.has(m[1])) err(`${relative('.', f)} : clé « ${m[1]} » introuvable dans public/i18n`);
  }
}
if (showUnused) for (const k of all) if (!used.has(k)) console.log('· inutilisée : ' + k);

const total = [...all].length;
console.log(errors ? `\n${errors} problème(s).` : `✔ i18n OK — ${total} clés, ${LANGS.join('/')} synchronisés, ${used.size} utilisées.`);
process.exit(errors ? 1 : 0);
