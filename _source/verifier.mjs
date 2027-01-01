// Contrôle du site construit. Sort en erreur au premier problème réel.
import fs from 'node:fs'; import path from 'node:path';
const R = path.join(import.meta.dirname, '..'), SITE = 'https://ouaisfieu.github.io/reves/';
const pages = ['.', 'articles', 'reperes', 'outils', 'apropos'].flatMap((d) => fs.readdirSync(path.join(R, d)).filter((f) => f.endsWith('.html') && !f.startsWith('google')).map((f) => path.posix.join(d, f)));
const html = Object.fromEntries(pages.map((p) => [p, fs.readFileSync(path.join(R, p), 'utf8')])), err = [], dit = (p, m) => err.push(`${p} : ${m}`);
const ids = Object.fromEntries(pages.map((p) => [p, new Set([...html[p].matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const VIDES = new Set('area base br col embed hr img input link meta source track wbr path circle rect use'.split(' '));
let liens = 0, mots = 0; const titres = new Map(), descs = new Map();
for (const p of pages) {
  const h = html[p], sans = h.replace(/<script[\s\S]*?<\/script>/g, ''), tous = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  tous.filter((x, i) => tous.indexOf(x) !== i).forEach((x) => dit(p, `identifiant en double « ${x} »`));
  for (const [, a, u] of sans.matchAll(/<(?:a|link|script|img|use)\b[^>]*?\s(href|src)="([^"]*)"/g)) {
    if (/^(https?:|mailto:|tel:|data:|#lune-)/.test(u)) continue; liens++;
    const [f, anc] = u.replace(/&amp;/g, '&').split('#'), c = f ? path.posix.normalize(path.posix.join(p === '404.html' ? '.' : path.posix.dirname(p), f.split('?')[0])) : p;
    if (!fs.existsSync(path.join(R, c))) dit(p, `lien mort ${u}`); else if (anc && ids[c] && !ids[c].has(anc) && !/=/.test(anc)) dit(p, `ancre absente ${u}`);
  }
  for (const [, t, u] of h.matchAll(/<(script|img|link|iframe|video|audio|source)\b[^>]*?\s(?:src|href)="(https?:[^"]+)"/g)) if (!u.startsWith(SITE)) dit(p, `ressource externe ${t} ${u}`);
  if (/\[\[|\]\]|\[@|@@B|:::|::figure|undefined|NaN|\[object/.test(sans)) dit(p, `balisage non converti « ${sans.match(/.{0,30}(\[\[|\]\]|\[@|@@B|:::|::figure|undefined|NaN|\[object).{0,30}/)[0]} »`);
  if ((h.match(/<h1\b/g) || []).length !== 1) dit(p, 'il faut un seul h1');
  let n = 0; for (const [, k] of sans.matchAll(/<h([1-6])\b/g)) { if (+k > n + 1 && n) dit(p, `saut de niveau h${n} → h${k}`); n = +k; }
  const t = h.match(/<title>(.*?)<\/title>/)[1], d = h.match(/name="description" content="([^"]*)"/)[1]; if (titres.has(t)) dit(p, `titre déjà pris par ${titres.get(t)}`); titres.set(t, p); if (descs.has(d)) dit(p, 'description en double'); descs.set(d, p); if (!d || d.length < 20) dit(p, `description trop courte`);
  const pile = []; for (const [, f, b, , auto] of sans.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g)) { const x = b.toLowerCase(); if (auto || (VIDES.has(x) && !f) || x === 'meta') continue; if (f) { if (VIDES.has(x)) continue; const y = pile.pop(); if (y !== x) { dit(p, `balise </${x}> ferme <${y}>`); break; } } else pile.push(x); }
  for (const [, i] of sans.matchAll(/<(?:input|select|textarea)\b[^>]*\sid="([^"]+)"/g)) if (!sans.includes(`for="${i}"`) && !new RegExp(`<label[^>]*>\\s*<input[^>]*id="${i}"`).test(sans) && !new RegExp(`id="${i}"[^>]*aria-label|aria-label[^>]*id="${i}"|type="hidden"[^>]*id="${i}"`).test(sans) && i !== 'q') dit(p, `champ sans étiquette ${i}`);
  mots += sans.replace(/<[^>]+>/g, ' ').split(/\s+/).length;
}
console.log(`${pages.length} pages, ${liens} liens internes, environ ${Math.round(mots / 1000)} 000 mots affichés.`);
if (err.length) { console.log(err.slice(0, 60).join('\n')); console.log(`${err.length} problème(s).`); process.exit(1); } else console.log('Aucun problème.');
