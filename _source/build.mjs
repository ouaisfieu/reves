import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import MarkdownIt from 'markdown-it';
import YAML from 'yaml';
import { figure, hypnogramme } from './figures.mjs';
import { trace, SEGMENTS, DUREE } from './nuit.mjs';
import { QUESTIONS, THEORIES } from './theories-outil.mjs';
import * as OUTILS from './outils.mjs';

const ICI = import.meta.dirname, RACINE = path.join(ICI, '..');
const SITE = 'https://ouaisfieu.github.io/reves/';
const lire = (p) => fs.readFileSync(path.join(ICI, p), 'utf8');
const lignes = (f) => lire(`donnees/${f}.txt`).split('\n').filter((l) => l.trim()).map((l) => l.split('|').map((c) => c.trim()));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ancre = (s) => plat(s.replace(/<[^>]+>/g, '')).replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const md = new MarkdownIt({ html: true, linkify: false });

const BIB = JSON.parse(lire('donnees/biblio.json'));
const NOTES = Object.fromEntries(lignes('notes-biblio').map(([k, n]) => [k, n]));
const PARTIES = YAML.parse(lire('donnees/parties.yml'));
const HEURES = ['23 h', '0 h', '1 h', '2 h', '3 h', '4 h', '5 h', '6 h'];
const ROMAIN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

/* ---------- Typographie française, appliquée au texte entre les balises ---------- */
const FINE = '\u202f', INSEC = '\u00a0';
function typoTexte(t) {
  return t
    .replace(/'/g, '’')
    .replace(/« ?/g, `«${INSEC}`).replace(/ ?»/g, `${INSEC}»`)
    .replace(/ ([;!?])/g, `${FINE}$1`).replace(/ :/g, `${INSEC}:`)
    .replace(/(\d) (?=\d{3}(?!\d))/g, `$1${INSEC}`)
    .replace(/(\d) (%|€|h\b|min\b|mg\b|ans\b|hertz\b)/g, `$1${INSEC}$2`).replace(/(\d) h (\d\d)/g, `$1 h${INSEC}$2`)
    .replace(/\b([XVI]+)(er|e)\b(?=[\s,.;)’–-]|$|\u00a0|\u202f)/g, (m, r, s) => (/^(X{0,3})(IX|IV|V?I{0,3})$/.test(r) ? `${r}<sup>${s}</sup>` : m))
    .replace(/ (av\. J\.-C\.)/g, `${INSEC}av.${INSEC}J.-C.`);
}
function typoHtml(html) {
  let saute = 0;
  return html.split(/(<!--[\s\S]*?-->|<[^>]+>)/).map((m) => {
    if (m.startsWith('<')) {
      if (/^<(script|style|code|pre|textarea|title)\b/i.test(m)) saute++;
      else if (/^<\/(script|style|code|pre|textarea|title)>/i.test(m)) saute--;
      else m = m.replace(/(data-info|aria-label|placeholder|title|alt)="([^"]*)"/g, (_, a, v) => `${a}="${typoTexte(v).replace(/<\/?sup>/g, '')}"`);
      return m;
    }
    return saute ? m : typoTexte(m);
  }).join('');
}
const typoBrut = (s) => typoTexte(s).replace(/<\/?sup>/g, '');

/* ---------- Articles ---------- */
function charger(dossier) {
  return fs.readdirSync(path.join(ICI, dossier)).filter((f) => f.endsWith('.md')).map((f) => {
    const s = lire(`${dossier}/${f}`);
    const [, tete, corps] = s.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const sur = tete.replace(/^(titre|chapo): (.*)$/gm, (_, k, v) => `${k}: ${JSON.stringify(v)}`);
    return { slug: f.slice(0, -3), ...YAML.parse(sur), corps };
  });
}
const ARTICLES = charger('contenu').sort((a, b) => a.partie - b.partie || a.ordre - b.ordre);
const PAR_SLUG = Object.fromEntries(ARTICLES.map((a) => [a.slug, a]));
const PAGES = charger('pages');
const LIEUX = {
  page: { glossaire: 'reperes/glossaire.html', chronologie: 'reperes/chronologie.html', bibliographie: 'reperes/bibliographie.html', portraits: 'reperes/portraits.html', 'idees-recues': 'reperes/idees-recues.html', oeuvres: 'reperes/oeuvres.html', parcours: 'reperes/parcours.html', methode: 'apropos/methode.html', confidentialite: 'apropos/confidentialite.html', corrections: 'apropos/corrections.html', aide: 'apropos/aide.html' },
  outil: Object.fromEntries(OUTILS.LISTE.map((o) => [o.id, `outils/${o.id}.html`])),
};
function lien(cible, texte, racine) {
  const [genre, id] = cible.includes(':') ? cible.split(':') : ['article', cible];
  if (genre === 'partie') return `<a href="${racine}encyclopedie.html#partie-${id}">${texte || PARTIES[id - 1].titre}</a>`;
  if (genre === 'article') {
    if (!PAR_SLUG[id]) throw new Error(`Lien mort : ${cible}`);
    return `<a href="${racine}articles/${id}.html">${texte || PAR_SLUG[id].titre}</a>`;
  }
  if (!LIEUX[genre]?.[id]) throw new Error(`Lien mort : ${cible}`);
  return `<a href="${racine}${LIEUX[genre][id]}">${texte || id}</a>`;
}

/* ---------- Références ---------- */
const auteurs = (r) => r.auteurs.join(', ').replace(', et al.', ' et al.');
function court(k) { const r = BIB[k]; const n = r.auteurs[0].replace(/( [A-ZÉ]\.[A-ZÉ.\- ]*)+$/, ''); return `${n}${r.auteurs.length > 1 ? ' et al.' : ''}, ${r.annee}`; }
function reference(k, note = true) {
  const r = BIB[k];
  const t = r.type === 'article' ? `${esc(r.titre)}${/[?!.]$/.test(r.titre) ? '' : '.'} <cite>${esc(r.revue || '')}</cite>${r.vol ? ` ${r.vol}` : ''}${r.pages ? `, ${r.pages}` : ''}.`
    : `<cite>${esc(r.titre)}</cite>. ${esc(r.edition || '')}.`;
  const l = [r.doi && `<a href="https://doi.org/${esc(r.doi)}" rel="noopener">doi:${esc(r.doi)}</a>`, r.pmc && `<a href="https://pmc.ncbi.nlm.nih.gov/articles/${r.pmc}/" rel="noopener">texte intégral</a>`, r.url && `<a href="${esc(r.url)}" rel="noopener">en ligne</a>`].filter(Boolean);
  return `${esc(auteurs(r))} (${esc(r.annee)}). ${t.replace(/\.\.$/, '.')}${l.length ? ` ${l.join(' · ')}` : ''}${note && NOTES[k] ? `<span class="note-bib">${NOTES[k]}</span>` : ''}`;
}

/* ---------- Rendu du Markdown enrichi ---------- */
const NIVEAUX = { E: ['etabli', 'Établi'], D: ['debattu', 'Débattu'], S: ['speculatif', 'Spéculatif'], R: ['refute', 'Réfuté'] };
const lune = (c) => `<svg class="lune" aria-hidden="true"><use href="#lune-${c}"/></svg>`;
const BLOCS = { etabli: 'E', debattu: 'D', speculatif: 'S', refute: 'R' };
function rendre(corps, racine) {
  const blocs = [];
  const marque = (h) => { blocs.push(h); return `\n\n@@B${blocs.length - 1}@@\n\n`; };
  let s = corps
    .replace(/^::figure (\S+)$/gm, (_, n) => marque(inline(figure(n), racine)))
    .replace(/^:::(\w+) ?(.*)\n([\s\S]*?)\n:::$/gm, (_, type, titre, int) => {
      const n = BLOCS[type];
      return marque(`<aside class="bloc bloc-${type}">${titre ? `<h3 class="bloc-t">${n ? lune(n) : ''}<span>${n && ancre(titre) !== type ? `<b>${NIVEAUX[n][1]}.</b> ` : ''}${inline(titre, racine)}</span></h3>` : ''}${rendre(int, racine)}</aside>`);
    });
  s = md.render(inline(s, racine));
  s = s.replace(/<table>/g, '<div class="defile"><table>').replace(/<\/table>/g, '</table></div>');
  return s.replace(/<p>@@B(\d+)@@<\/p>/g, (_, i) => blocs[i]);
}
function inline(s, racine) {
  return s.replace(/\s+<span class="cite">/g, '<span class="cite">')
    .replace(/\[\[([^\]|\\]+)(?:\\?\|([^\]]+))?\]\]/g, (_, c, t) => lien(c, t, racine))
    .replace(/\s*\[((?:@[a-z0-9]+;?)+)\]/g, '<sup class="appel" data-k="$1"></sup>');
}
// Les appels sont numérotés à la fin, dans l'ordre où on les lit sur la page.
const numeroter = (html, refs) => html.replace(/<sup class="appel" data-k="([^"]+)"><\/sup>/g, (_, g) => `<sup class="appel">${g.split(';').map((k) => k.slice(1)).filter(Boolean).map((k) => {
  if (!BIB[k]) throw new Error(`Référence inconnue : ${k}`);
  if (!refs.includes(k)) refs.push(k);
  const n = refs.indexOf(k) + 1;
  return `<a href="#ref-${n}" aria-label="Référence ${n}, ${esc(court(k))}">${n}</a>`;
}).join('<span>,</span>')}</sup>`);
const texteBrut = (h) => h.replace(/<(svg|script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<sup class="appel"[\s\S]*?<\/sup>/g, '').replace(/<\/?(a|em|strong|b|i|sup|cite|code)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const minutes = (h) => Math.max(2, Math.round(texteBrut(h).split(' ').length / 220));

/* ---------- Gabarit ---------- */
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="lune-E" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="currentColor"/></symbol><symbol id="lune-D" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1a7 7 0 0 1 0 14z" fill="currentColor"/></symbol><symbol id="lune-S" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1a7 7 0 0 1 0 14 9 9 0 0 0 0-14z" fill="currentColor"/></symbol><symbol id="lune-R" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3.6 12.4 12.4 3.6" stroke="currentColor" stroke-width="1.8"/></symbol></svg>`;
const SCRIPT_THEME = `try{var t=localStorage.getItem('reves-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}document.documentElement.classList.add('js')`;
const empreinte = (s) => crypto.createHash('sha256').update(s).digest('base64');
const sources = (d) => fs.readdirSync(path.join(ICI, d), { recursive: true }).filter((f) => /\.(md|txt|json|yml|js|css)$/.test(f)).sort().map((f) => lire(`${d}/${f}`));
const version = crypto.createHash('sha256').update([...['contenu', 'pages', 'donnees', 'statique'].flatMap(sources), ...['figures.mjs', 'nuit.mjs', 'outils.mjs', 'theories-outil.mjs', 'build.mjs'].map(lire)].join('')).digest('hex').slice(0, 10);
const CSP = `default-src 'self'; script-src 'self' 'sha256-${empreinte(SCRIPT_THEME)}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'self'; object-src 'none'`;

const NAV = [['encyclopedie.html', 'Encyclopédie', 'articles'], ['reperes/index.html', 'Repères', 'reperes'], ['outils/index.html', 'Outils', 'outils'], ['apropos/methode.html', 'Méthode', 'apropos']];
function bandeNuit(racine, partie, slug) {
  const i = ARTICLES.findIndex((a) => a.slug === slug);
  let x = null;
  if (partie) { const dans = ARTICLES.filter((a) => a.partie === partie); x = (partie - 1 + (dans.findIndex((a) => a.slug === slug) + 0.5) / dans.length) * 60; }
  return `<nav class="bande" aria-label="Les huit parties, heure par heure"><svg viewBox="0 -6 480 92" preserveAspectRatio="none" aria-hidden="true"><path d="${trace(20)}"/></svg>${PARTIES.map((p) => `<a href="${racine}encyclopedie.html#partie-${p.n}" data-partie="${p.n}"${p.n === partie ? ' aria-current="true"' : ''}><span>${HEURES[p.n - 1]}</span><em>${p.titre}</em></a>`).join('')}${x !== null ? `<i style="--x:${(x / 480).toFixed(4)}"></i>` : ''}</nav>`;
}
function page({ chemin, titre, description, corps, partie, slug, section, scripts = [], jsonld, classe = '', type = 'website' }) {
  const prof = chemin.split('/').length - 1, racine = '../'.repeat(prof);
  const titreComplet = chemin === 'index.html' ? 'Rêves. Ce que l’on sait, ce que l’on croit, ce que l’on ignore' : `${typoBrut(titre)} · Rêves`;
  const url = SITE + (chemin === 'index.html' ? '' : chemin);
  const d = esc(typoBrut(description));
  const html = `<!doctype html>
<html lang="fr"${partie ? ` data-partie="${partie}"` : ''} data-racine="${racine}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<title>${esc(titreComplet)}</title>
<meta name="description" content="${d}">
${chemin === '404.html' ? '<base href="/reves/">\n<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="${type}"><meta property="og:site_name" content="Rêves"><meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(titreComplet)}"><meta property="og:description" content="${d}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}assets/partage.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f3f5f1" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#16161d" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${racine}assets/icone.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${racine}assets/icone-180.png"><link rel="manifest" href="${racine}manifest.webmanifest">
<link rel="preload" href="${racine}assets/polices/old-standard.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="${racine}assets/polices/literata.woff2" as="font" type="font/woff2" crossorigin>
<script>${SCRIPT_THEME}</script>
<link rel="stylesheet" href="${racine}assets/style.css?v=${version}">
<script src="${racine}assets/js/site.js?v=${version}" defer></script>${scripts.map((s) => `\n<script type="module" src="${racine}assets/js/${s}?v=${version}"></script>`).join('')}${jsonld ? `\n<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="${classe}">
${SPRITE}
<a class="evitement" href="#contenu">Aller au contenu</a>
<header class="tete">
<a class="marque" href="${racine}index.html">Rêves</a>
<nav class="menu" aria-label="Navigation principale">${NAV.map(([h, t, s]) => `<a href="${racine}${h}"${s === section ? ' aria-current="true"' : ''}>${t}</a>`).join('')}</nav>
<div class="actions"><button type="button" class="b-cherche" data-recherche aria-haspopup="dialog"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4.5 4.5"/></svg><span>Rechercher</span></button><button type="button" class="b-theme" data-theme-bascule aria-label="Changer de thème, clair ou sombre"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.25"/><path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" class="plein"/></svg></button></div>
</header>
${chemin === 'index.html' || chemin === '404.html' ? '' : bandeNuit(racine, partie, slug)}
<main id="contenu">
${corps}
</main>
<footer class="pied">
<div><a class="marque" href="${racine}index.html">Rêves</a><p>Encyclopédie critique et outils pratiques. Aucun traceur, aucune publicité, rien à vendre.</p></div>
<nav aria-label="Repères"><h2>Repères</h2>${[['idees-recues', 'Idées reçues'], ['chronologie', 'Chronologie'], ['glossaire', 'Glossaire'], ['portraits', 'Portraits'], ['oeuvres', 'Œuvres'], ['bibliographie', 'Bibliographie'], ['parcours', 'Parcours de lecture']].map(([k, t]) => `<a href="${racine}${LIEUX.page[k]}">${t}</a>`).join('')}</nav>
<nav aria-label="Outils"><h2>Outils</h2>${OUTILS.LISTE.map((o) => `<a href="${racine}outils/${o.id}.html">${o.titre}</a>`).join('')}</nav>
<nav aria-label="À propos"><h2>À propos</h2><a href="${racine}apropos/methode.html">Méthode et preuves</a><a href="${racine}apropos/confidentialite.html">Confidentialité</a><a href="${racine}apropos/corrections.html">Corrections</a><a href="${racine}apropos/aide.html"><strong>Trouver de l'aide</strong></a><a href="https://github.com/ouaisfieu/reves" rel="noopener">Code et sources</a></nav>
<p class="pied-note">Un projet de ouaisfieu, réalisé avec l'aide d'une intelligence artificielle. <a href="${racine}apropos/methode.html#une-aide-artificielle">Ce que cela implique</a>. Les pages de santé informent et ne remplacent pas un avis médical.</p>
</footer>
<dialog class="recherche" id="recherche" aria-label="Recherche"><form method="dialog"><input type="search" id="q" placeholder="Chercher un mot, une idée, un nom" autocomplete="off" spellcheck="false" aria-controls="resultats"><button>Fermer</button></form><div id="resultats" aria-live="polite"></div></dialog>
</body>
</html>
`;
  const sortie = path.join(RACINE, chemin);
  fs.mkdirSync(path.dirname(sortie), { recursive: true });
  fs.writeFileSync(sortie, typoHtml(html));
  if (chemin !== '404.html') PLAN.push(chemin === 'index.html' ? '' : chemin);
}
const PLAN = [], INDEX = [];
const indexer = (u, t, s, x, g) => INDEX.push({ u, t: typoBrut(t), s: typoBrut(s || ''), x: typoBrut(x), g });

/* ---------- Nettoyage des sorties précédentes ---------- */
for (const d of ['articles', 'reperes', 'outils', 'apropos', 'assets']) fs.rmSync(path.join(RACINE, d), { recursive: true, force: true });

/* ---------- Pages d'articles ---------- */
const CITES = {};
const carte = (a, racine) => `<a class="carte" data-partie="${a.partie}" href="${racine}articles/${a.slug}.html"><span>${HEURES[a.partie - 1]}</span><strong>${a.titre}</strong></a>`;
ARTICLES.forEach((a, i) => {
  const racine = '../', refs = [];
  let corps = numeroter(rendre(a.corps, racine), refs);
  const toc = [];
  corps = corps.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => { const id = ancre(t); toc.push([id, t.replace(/<[^>]+>/g, '')]); return `<h2 id="${id}">${t}</h2>`; });
  refs.forEach((k) => (CITES[k] ??= []).push(a.slug));
  const morceaux = corps.split(/(?=<h2 id=)/);
  indexer(`articles/${a.slug}.html`, a.titre, '', `${a.chapo} ${a.bref.map((b) => b[1]).join(' ')} ${morceaux[0].startsWith('<h2') ? '' : texteBrut(morceaux[0])}`, 'Article');
  morceaux.filter((m) => m.startsWith('<h2')).forEach((m) => { const [, id, t] = m.match(/^<h2 id="([^"]+)">([\s\S]*?)<\/h2>/); indexer(`articles/${a.slug}.html#${id}`, a.titre, texteBrut(t), texteBrut(m.replace(/^<h2[\s\S]*?<\/h2>/, '')), 'Article'); });
  const avant = ARTICLES[i - 1], apres = ARTICLES[i + 1], p = PARTIES[a.partie - 1];
  page({
    chemin: `articles/${a.slug}.html`, titre: a.titre, description: a.chapo, partie: a.partie, slug: a.slug, section: 'articles', type: 'article',
    jsonld: { '@context': 'https://schema.org', '@type': 'Article', headline: typoBrut(a.titre), description: typoBrut(a.chapo), inLanguage: 'fr', isPartOf: { '@type': 'WebSite', name: 'Rêves', url: SITE }, author: { '@type': 'Person', name: 'ouaisfieu' }, url: `${SITE}articles/${a.slug}.html`, datePublished: '2027-01-01' },
    corps: `<article class="article">
<header class="art-tete"><p class="art-heure"><a href="${racine}encyclopedie.html#partie-${a.partie}"><b>${HEURES[a.partie - 1]}</b><span>${p.titre}</span></a></p><h1>${a.titre}</h1><p class="chapo">${a.chapo}</p></header>
<aside class="art-rail"><nav aria-label="Dans cet article"><h2>Dans cet article</h2><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ol></nav><p class="art-meta">${minutes(corps)} min de lecture<br>${refs.length} référence${refs.length > 1 ? 's' : ''}</p></aside>
<div class="art-corps">
<section class="bref" aria-labelledby="bref-t"><h2 id="bref-t">À retenir</h2><dl>${a.bref.map(([n, t]) => `<div class="n-${n}"><dt>${lune(n)}<a href="${racine}apropos/methode.html#quatre-etiquettes">${NIVEAUX[n][1]}</a></dt><dd>${t}</dd></div>`).join('')}</dl></section>
<div class="texte">${corps}</div>
<section class="refs" aria-labelledby="refs-t"><h2 id="refs-t">Références</h2><ol>${refs.map((k, j) => `<li id="ref-${j + 1}">${reference(k, false)}</li>`).join('')}</ol></section>
<section class="suite" aria-labelledby="suite-t"><h2 id="suite-t">Lire ensuite</h2><div class="cartes">${a.lire.map((s) => carte(PAR_SLUG[s], racine)).join('')}</div></section>
<nav class="voisins" aria-label="Article précédent et suivant">${avant ? `<a rel="prev" href="${avant.slug}.html"><span>Plus tôt dans la nuit</span>${avant.titre}</a>` : '<span></span>'}${apres ? `<a rel="next" href="${apres.slug}.html"><span>Plus tard dans la nuit</span>${apres.titre}</a>` : `<a rel="next" href="${racine}index.html"><span>7 h</span>Le réveil</a>`}</nav>
</div></article>`,
  });
});

/* ---------- Encyclopédie ---------- */
page({
  chemin: 'encyclopedie.html', titre: 'Encyclopédie', section: 'articles', description: `${ARTICLES.length} articles sur les rêves, de la définition aux questions ouvertes, rangés comme les heures d'une nuit.`,
  corps: `<div class="large"><header class="page-tete"><h1>Encyclopédie</h1><p class="chapo">${ARTICLES.length} articles, huit parties, une nuit de 23 h à 7 h. On peut tout lire dans l'ordre, ou entrer par n'importe quelle heure.</p><div class="filtre"><label for="filtre">Filtrer les titres</label><input id="filtre" type="search" data-filtre=".ency li" autocomplete="off"><button type="button" data-tri-az aria-pressed="false">Ordre alphabétique</button></div></header>
<div class="ency">${PARTIES.map((p) => `<section id="partie-${p.n}" data-partie="${p.n}"><header><p class="heure">${HEURES[p.n - 1]}</p><h2>${p.titre}</h2><p>${p.texte}</p></header><ol>${ARTICLES.filter((a) => a.partie === p.n).map((a) => `<li data-partie="${p.n}"><a href="articles/${a.slug}.html"><strong>${a.titre}</strong><span>${a.chapo}</span></a></li>`).join('')}</ol></section>`).join('')}</div></div>`,
});

/* ---------- Repères ---------- */
const reperesListe = [
  ['idees-recues', 'Idées reçues', 'Vingt-huit phrases que tout le monde a entendues, et ce qu\'elles valent.'],
  ['chronologie', 'Chronologie', 'D\'une tablette sumérienne aux laboratoires d\'aujourd\'hui.'],
  ['glossaire', 'Glossaire', 'Les termes techniques, expliqués en une phrase.'],
  ['portraits', 'Portraits', 'Celles et ceux qui ont étudié, interprété ou défendu les rêves.'],
  ['oeuvres', 'Œuvres', 'Livres, tableaux, musiques, films : une sélection commentée.'],
  ['bibliographie', 'Bibliographie', `${Object.keys(BIB).length} références, filtrables, avec des notes de lecture.`],
  ['parcours', 'Parcours de lecture', 'Huit chemins à travers l\'encyclopédie, selon ce que vous cherchez.'],
];
page({ chemin: 'reperes/index.html', titre: 'Repères', section: 'reperes', description: 'Glossaire, chronologie, portraits, idées reçues, œuvres, bibliographie et parcours de lecture sur les rêves.',
  corps: `<div class="large"><header class="page-tete"><h1>Repères</h1><p class="chapo">De quoi se situer, vérifier un mot, retrouver un nom ou une date.</p></header><ul class="liste-pages">${reperesListe.map(([s, t, d]) => `<li><a href="${s}.html"><strong>${t}</strong><span>${d}</span></a></li>`).join('')}</ul></div>` });
const art = (s, t) => lien(s, t, '../');

const gloss = lignes('glossaire').sort((a, b) => plat(a[0]).localeCompare(plat(b[0]), 'fr'));
gloss.forEach(([t, d]) => indexer(`reperes/glossaire.html#${ancre(t)}`, t, '', d, 'Glossaire'));
const lettres = [...new Set(gloss.map((g) => plat(g[0])[0].toUpperCase()))];
page({ chemin: 'reperes/glossaire.html', titre: 'Glossaire', section: 'reperes', description: `${gloss.length} termes de la science et de l'histoire des rêves, définis en une phrase.`,
  corps: `<div class="large"><header class="page-tete"><h1>Glossaire</h1><p class="chapo">${gloss.length} termes. Chaque définition renvoie à l'article où le mot prend tout son sens.</p><div class="filtre"><label for="filtre">Filtrer</label><input id="filtre" type="search" data-filtre=".gloss div" autocomplete="off"></div><nav class="lettres" aria-label="Lettres">${lettres.map((l) => `<a href="#lettre-${l}">${l}</a>`).join('')}</nav></header>${lettres.map((l) => `<section class="gloss-l"><h2 id="lettre-${l}">${l}</h2><dl class="gloss">${gloss.filter((g) => plat(g[0])[0].toUpperCase() === l).map(([t, d, s]) => `<div id="${ancre(t)}"><dt>${t}</dt><dd>${d} ${s.startsWith('page:') ? art(s, 'Voir la méthode') : `<a href="../articles/${s}.html" class="vers">${PAR_SLUG[s].titre}</a>`}</dd></div>`).join('')}</dl></section>`).join('')}</div>` });

const chrono = lignes('chronologie');
chrono.forEach(([, d, t, x]) => indexer(`reperes/chronologie.html#${ancre(t)}`, t, d, x, 'Chronologie'));
const cats = { science: 'Science et médecine', idees: 'Idées et droit', culture: 'Textes et arts' };
page({ chemin: 'reperes/chronologie.html', titre: 'Chronologie', section: 'reperes', description: 'Plus de quatre mille ans d\'histoire des rêves en cinquante dates.',
  corps: `<div class="large"><header class="page-tete"><h1>Chronologie</h1><p class="chapo">Plus de quatre mille ans en ${chrono.length} dates. La moitié tient dans les soixante-quinze dernières années, ce qui en dit autant sur nos archives que sur notre curiosité.</p><div class="filtre" role="group" aria-label="Filtrer par genre">${Object.entries(cats).map(([k, t]) => `<button type="button" data-genre="${k}" aria-pressed="true">${t}</button>`).join('')}</div></header><ol class="chrono">${chrono.map(([, d, t, x, s, c]) => `<li class="c-${c}" id="${ancre(t)}"><time>${d}</time><div><h2><a href="../articles/${s}.html">${t}</a></h2><p>${x}</p></div></li>`).join('')}</ol></div>` });

const portraits = lignes('portraits');
portraits.forEach(([n, d, r, x]) => indexer(`reperes/portraits.html#${ancre(n)}`, n, r, x, 'Portrait'));
page({ chemin: 'reperes/portraits.html', titre: 'Portraits', section: 'reperes', description: 'Celles et ceux qui ont étudié, interprété ou défendu les rêves, d\'Aristote à aujourd\'hui.',
  corps: `<div class="large"><header class="page-tete"><h1>Portraits</h1><p class="chapo">${portraits.length} personnes, d'Artémidore à aujourd'hui. Le choix est partiel. Il penche vers l'Europe et l'Amérique du Nord, comme les archives et comme la recherche.</p><div class="filtre"><label for="filtre">Filtrer</label><input id="filtre" type="search" data-filtre=".portraits li" autocomplete="off"></div></header><ul class="portraits">${portraits.map(([n, d, r, x, s]) => `<li id="${ancre(n)}"><h2>${n}</h2><p class="role">${r}${d ? `, ${d}` : ''}</p><p>${x}</p><p>${art(s, PAR_SLUG[s].titre)}</p></li>`).join('')}</ul></div>` });

const VERDICTS = { faux: ['R', 'Faux'], exagere: ['D', 'Exagéré'], debattu: ['D', 'Débattu'], nonprouve: ['S', 'Jamais prouvé'] };
const idees = lignes('idees-recues');
const refsIdees = [];
const corpsIdees = idees.map(([a, v, x, s, r = '']) => { const [n, t] = VERDICTS[v]; const c = r ? numeroter(inline(`[${r.split(';').map((k) => `@${k}`).join(';')}]`, '../'), refsIdees) : ''; indexer(`reperes/idees-recues.html#${ancre(a)}`, a, t, x, 'Idée reçue'); return `<li id="${ancre(a)}" class="n-${n}"><h2>« ${a.replace(/\.$/, '')} »</h2><p class="verdict">${lune(n)}${t}</p><p>${x}${c} ${art(s, 'En savoir plus')}</p></li>`; }).join('');
page({ chemin: 'reperes/idees-recues.html', titre: 'Idées reçues', section: 'reperes', description: 'Vingt-huit idées reçues sur les rêves, avec un verdict et des sources.',
  corps: `<div class="large"><header class="page-tete"><h1>Idées reçues</h1><p class="chapo">${idees.length} phrases que tout le monde a entendues, avec un verdict et la source. Vous pouvez aussi vous tester d'abord avec le ${art('outil:quiz', 'questionnaire')}.</p></header><ul class="idees">${corpsIdees}</ul><section class="refs"><h2>Références</h2><ol>${refsIdees.map((k, j) => `<li id="ref-${j + 1}">${reference(k, false)}</li>`).join('')}</ol></section></div>` });

const oeuvres = lignes('oeuvres');
oeuvres.forEach(([c, t, a, , x]) => indexer(`reperes/oeuvres.html#${ancre(c)}`, t, a, x, 'Œuvre'));
page({ chemin: 'reperes/oeuvres.html', titre: 'Œuvres', section: 'reperes', description: 'Livres, tableaux, musiques, films, bandes dessinées et jeux où le rêve compte vraiment.',
  corps: `<div class="large"><header class="page-tete"><h1>Œuvres</h1><p class="chapo">Une sélection, avec ce qu'elle a d'arbitraire. On a gardé les œuvres où le rêve est la matière, et laissé celles où il sert d'excuse.</p></header>${[...new Set(oeuvres.map((o) => o[0]))].map((c) => `<section class="oeuvres"><h2 id="${ancre(c)}">${c}</h2><ul>${oeuvres.filter((o) => o[0] === c).map(([, t, a, d, x]) => `<li><cite>${t}</cite><span>${a}, ${d}</span><p>${x}</p></li>`).join('')}</ul></section>`).join('')}<p>Pour le contexte : ${art('arts-litterature', 'Écrire et peindre le rêve')} et ${art('cinema', 'Le cinéma, machine à rêves')}.</p></div>` });

const genreBib = (r) => (r.type === 'article' ? 'article' : r.type === 'texte ancien' ? 'ancien' : r.type === 'livre' || r.type === 'œuvre' || r.type === 'thèse' ? 'livre' : 'autre');
const cles = Object.keys(BIB).sort((a, b) => plat(BIB[a].auteurs[0]).localeCompare(plat(BIB[b].auteurs[0]), 'fr') || String(BIB[a].annee).localeCompare(String(BIB[b].annee)));
cles.forEach((k) => indexer(`reperes/bibliographie.html#${k}`, BIB[k].titre, court(k), NOTES[k] || BIB[k].revue || BIB[k].edition || '', 'Référence'));
page({ chemin: 'reperes/bibliographie.html', titre: 'Bibliographie', section: 'reperes', description: `${cles.length} références sur les rêves : articles scientifiques, livres, textes anciens, avec des notes de lecture.`,
  corps: `<div class="large"><header class="page-tete"><h1>Bibliographie</h1><p class="chapo">${cles.length} références, citées dans les articles ou utiles pour aller plus loin. Les notes en italique disent pourquoi lire, ou de quoi se méfier.</p><div class="filtre"><label for="filtre">Filtrer</label><input id="filtre" type="search" data-filtre=".biblio li" autocomplete="off"><span role="group" aria-label="Genre">${[['article', 'Articles'], ['livre', 'Livres'], ['ancien', 'Textes anciens'], ['autre', 'Normes et données']].map(([k, t]) => `<button type="button" data-genre="${k}" aria-pressed="true">${t}</button>`).join('')}</span></div></header><ol class="biblio">${cles.map((k) => `<li id="${k}" class="c-${genreBib(BIB[k])}">${reference(k)}${CITES[k] ? `<span class="cite-dans">Cité dans ${CITES[k].map((s) => art(s, PAR_SLUG[s].titre)).join(', ')}</span>` : ''}</li>`).join('')}</ol></div>` });

const parcours = YAML.parse(lire('donnees/parcours.yml'));
page({ chemin: 'reperes/parcours.html', titre: 'Parcours de lecture', section: 'reperes', description: 'Huit chemins à travers l\'encyclopédie des rêves, selon ce que vous cherchez.',
  corps: `<div class="large"><header class="page-tete"><h1>Parcours de lecture</h1><p class="chapo">Huit chemins à travers l'encyclopédie. Chaque étape se lit seule.</p></header><div class="parcours">${parcours.map((p) => `<section id="${ancre(p.titre)}"><header><h2>${p.titre}</h2><p>${p.pour}</p><p class="duree">${p.duree}</p></header><ol>${p.etapes.map((s) => `<li data-partie="${PAR_SLUG[s].partie}">${art(s, PAR_SLUG[s].titre)}</li>`).join('')}</ol></section>`).join('')}</div></div>` });

/* ---------- À propos ---------- */
for (const p of PAGES) {
  const refs = [];
  let c = numeroter(rendre(p.corps, '../'), refs).replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => `<h2 id="${ancre(t)}">${t}</h2>`);
  const h2 = c.indexOf('<h2'), h3 = c.search(/<h3 class="bloc-t">/);
  if (h3 >= 0 && (h2 < 0 || h3 < h2)) c = c.replace(/<h3 class="bloc-t">([\s\S]*?)<\/h3>/, '<h2 class="bloc-t">$1</h2>');
  indexer(`apropos/${p.slug}.html`, p.titre, '', texteBrut(c).slice(0, 3000), 'Page');
  page({ chemin: `apropos/${p.slug}.html`, titre: p.titre, section: p.slug === 'methode' ? 'apropos' : '', description: p.chapo, corps: `<div class="etroit"><header class="page-tete"><h1>${p.titre}</h1><p class="chapo">${p.chapo}</p></header><div class="texte">${c}</div>${refs.length ? `<section class="refs"><h2>Références</h2><ol>${refs.map((k, j) => `<li id="ref-${j + 1}">${reference(k, false)}</li>`).join('')}</ol></section>` : ''}</div>` });
}

/* ---------- Outils ---------- */
OUTILS.LISTE.forEach((o) => {
  indexer(`outils/${o.id}.html`, o.titre, '', o.texte, 'Outil');
  page({ chemin: `outils/${o.id}.html`, titre: o.titre, section: 'outils', description: o.texte, scripts: [`${o.id}.js`], classe: 'outil',
    corps: `<div class="large"><header class="page-tete"><h1>${o.titre}</h1><p class="chapo">${o.texte}</p></header>${inline(o.html({ QUESTIONS, THEORIES, idees, VERDICTS, hypnogramme, lune }), '../')}<noscript><p class="bloc">Cet outil a besoin de JavaScript. Il fonctionne entièrement dans votre navigateur.</p></noscript></div>` });
});
page({ chemin: 'outils/index.html', titre: 'Outils', section: 'outils', description: 'Carnet de rêves privé, atelier du cauchemar, nuit simulée, comparateur de théories, mini-grille, simulateur de rêves prémonitoires, questionnaire.',
  corps: `<div class="large"><header class="page-tete"><h1>Outils</h1><p class="chapo">Ils tournent dans votre navigateur. Rien de ce que vous écrivez ne quitte votre appareil.</p></header><ul class="liste-pages">${OUTILS.LISTE.map((o) => `<li><a href="${o.id}.html"><strong>${o.titre}</strong><span>${o.texte}</span></a></li>`).join('')}</ul></div>` });

/* ---------- Accueil ---------- */
const histo = lignes('reves-historiques');
const VACILLE = [
  ['On dit que', 'les quinze premières secondes de sommeil rendent créatif.', 'Une étude l\'a montré en 2021. Une autre, avec un protocole annoncé d\'avance, trouve l\'effet dans un autre stade.', 'endormissement'],
  ['On dit que', 'le rêve lucide se reconnaît à une onde de 40 hertz.', 'Le signal vient probablement des muscles des yeux.', 'reve-lucide'],
  ['On dit que', 'les événements reviennent en rêve sept jours après.', 'Une équipe a cherché ce retour avec une meilleure méthode. Elle ne l\'a pas trouvé.', 'continuite'],
  ['On dit que', 'les amputés de naissance rêvent d\'un corps complet.', 'Ce sont eux qui en rêvent le moins.', 'corps-et-handicap'],
];
page({
  chemin: 'index.html', titre: 'Rêves', classe: 'accueil', scripts: ['accueil.js'],
  description: 'Encyclopédie critique des rêves : ce que la science établit, ce qui reste débattu, ce que les civilisations en ont fait. Avec un carnet de rêves privé et des outils pratiques.',
  jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Rêves', url: SITE, inLanguage: 'fr', description: 'Encyclopédie critique des rêves.' },
  corps: `<section class="ouverture"><h1>Rêves</h1><p class="devise">Ce que l'on sait, ce que l'on croit, ce que l'on ignore.</p><p class="intro">Une encyclopédie critique, rangée comme une nuit : huit heures, ${ARTICLES.length} articles, du coucher au réveil. Déplacez-vous dans la nuit, puis entrez par l'heure qui vous plaît.</p></section>
<section class="nuit" aria-label="Une nuit de sommeil, de 23 h à 7 h">
<div class="nuit-lecture"><p class="nuit-heure" id="n-heure">3 h 20</p><div><p class="nuit-stade" id="n-stade">Sommeil paradoxal</p><p class="nuit-texte" id="n-texte">Réveillé maintenant, un dormeur raconte quelque chose huit fois sur dix.</p></div></div>
<div class="nuit-plan" id="n-plan"><div class="nuit-hypno">${hypnogramme({ classe: 'grand' })}<div class="curseur" id="n-curseur" role="slider" tabindex="0" aria-label="Heure de la nuit" aria-valuemin="0" aria-valuemax="480" aria-valuenow="260" aria-valuetext="3 h 20, sommeil paradoxal"></div></div>
<canvas id="n-trace" width="1200" height="210" aria-hidden="true"></canvas><p class="nuit-note"><span>Yeux</span><span>Cerveau</span><span>Menton</span><em>Tracés simulés</em></p></div>
<ol class="nuit-parties">${PARTIES.map((p) => `<li data-partie="${p.n}"><a href="encyclopedie.html#partie-${p.n}"><span>${HEURES[p.n - 1]}</span><strong>${p.titre}</strong></a></li>`).join('')}</ol>
</section>
<section class="large sommaire" aria-labelledby="s-t"><h2 id="s-t">Le sommaire de la nuit</h2><div class="sommaire-g">${PARTIES.map((p) => `<section data-partie="${p.n}"><h3><span>${HEURES[p.n - 1]}</span>${p.titre}</h3><p>${p.texte}</p><ul>${ARTICLES.filter((a) => a.partie === p.n).map((a) => `<li><a href="articles/${a.slug}.html">${a.titre}</a></li>`).join('')}</ul></section>`).join('')}</div></section>
<section class="large vacille" aria-labelledby="v-t"><div><h2 id="v-t">Quatre belles histoires qui n'ont pas tenu</h2><p>Ce site est parti de résumés existants et a remonté jusqu'aux études. En route, plusieurs certitudes ont changé d'étiquette. Chaque affirmation importante porte désormais la sienne.</p><p class="etiquettes">${Object.entries(NIVEAUX).map(([k, [, t]]) => `<span>${lune(k)}${t}</span>`).join('')}</p><p><a href="apropos/methode.html">La méthode</a></p></div><ul>${VACILLE.map(([, a, b, s]) => `<li><p class="avant">${a[0].toUpperCase() + a.slice(1)}</p><p>${b} <a href="articles/${s}.html">Lire</a></p></li>`).join('')}</ul></section>
<section class="hasard" aria-labelledby="h-t"><div class="large"><h2 id="h-t">Un rêve, au hasard</h2><blockquote id="h-texte"><p>${histo[5][2]}</p></blockquote><p class="h-source"><span id="h-qui">${histo[5][0]}, ${histo[5][1]}</span> <a id="h-lien" href="articles/${histo[5][3]}.html">L'histoire</a></p><button type="button" id="h-autre">Un autre</button><p class="h-note">Récits résumés d'après les sources.</p></div></section>
<section class="large outils-accueil" aria-labelledby="o-t"><h2 id="o-t">Outils</h2><div class="o-g"><a class="o-carnet" href="outils/carnet.html"><strong>Carnet de rêves</strong><span>Notez, retrouvez, comptez ce qui revient. Le carnet reste sur votre appareil, peut être chiffré, et s'exporte quand vous voulez.</span></a><ul>${OUTILS.LISTE.filter((o) => o.id !== 'carnet').map((o) => `<li><a href="outils/${o.id}.html"><strong>${o.titre}</strong><span>${o.court}</span></a></li>`).join('')}</ul></div></section>
<section class="large chemins" aria-labelledby="c-t"><h2 id="c-t">Par où commencer</h2><ul>${parcours.map((p) => `<li><a href="reperes/parcours.html#${ancre(p.titre)}"><strong>${p.titre}</strong><span>${p.pour}</span><em>${p.duree}</em></a></li>`).join('')}</ul></section>`,
});

page({ chemin: '404.html', titre: 'Page introuvable', description: 'Cette page n\'existe pas.', corps: `<div class="etroit"><header class="page-tete"><h1>Vous rêvez</h1><p class="chapo">Cette page n'existe pas, ou plus. Comme dans un rêve, le décor a changé sans prévenir.</p></header><p><a href="index.html">Revenir au début de la nuit</a>, ou <a href="encyclopedie.html">parcourir l'encyclopédie</a>.</p></div>` });

/* ---------- Fichiers ---------- */
fs.cpSync(path.join(ICI, 'statique'), path.join(RACINE, 'assets'), { recursive: true });
// Les déclarations du thème sombre servent trois fois : préférence du système, choix du visiteur, sections toujours nocturnes.
const css = lire('statique/style.css')
  .replace(/\/\*@sombre\*\/([\s\S]*?)\/\*@fin\*\//, (_, d) => `@media(prefers-color-scheme:dark){:root:not([data-theme=clair]){${d}}}:root[data-theme=sombre],.ouverture,.nuit,.hasard,.accueil .tete{${d}}`)
  .replace(/\/\*@sombre-regles ([\s\S]*?) @\*\//g, (_, r) => `@media(prefers-color-scheme:dark){:root:not([data-theme=clair]) ${r}}:root[data-theme=sombre] ${r}`);
fs.writeFileSync(path.join(RACINE, 'assets/style.css'), css);
fs.writeFileSync(path.join(RACINE, 'assets/index-recherche.json'), JSON.stringify(INDEX));
fs.writeFileSync(path.join(RACINE, 'assets/js/donnees-accueil.js'), `export const SEGMENTS=${JSON.stringify(SEGMENTS)};export const DUREE=${DUREE};export const REVES=${JSON.stringify(histo.map((h) => h.map((c, i) => (i === 3 ? c : typoBrut(c)))))};`);
fs.copyFileSync(path.join(ICI, 'nuit.mjs'), path.join(RACINE, 'assets/js/hypnogramme.js'));
fs.writeFileSync(path.join(RACINE, 'sw.js'), lire('sw.js').replace('__VERSION__', version).replace('__FICHIERS__', JSON.stringify([...['style.css', 'js/site.js', 'js/accueil.js', 'js/carnet.js'].map((f) => `assets/${f}?v=${version}`), ...['js/base.js', 'js/donnees-accueil.js', 'polices/old-standard.woff2', 'polices/literata.woff2', 'polices/literata-italique.woff2', 'polices/archivo.woff2', 'index-recherche.json'].map((f) => `assets/${f}`)])));
fs.writeFileSync(path.join(RACINE, 'manifest.webmanifest'), JSON.stringify({ name: 'Rêves', short_name: 'Rêves', description: 'Encyclopédie critique des rêves et carnet privé.', lang: 'fr', start_url: './index.html', scope: './', display: 'minimal-ui', background_color: '#16161d', theme_color: '#16161d', icons: [{ src: 'assets/icone.svg', sizes: 'any', type: 'image/svg+xml' }, { src: 'assets/icone-512.png', sizes: '512x512', type: 'image/png' }] }, null, 1));
fs.writeFileSync(path.join(RACINE, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(RACINE, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PLAN.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(RACINE, '.nojekyll'), '');
console.log(`${PLAN.length} pages, ${INDEX.length} entrées d'index, ${cles.length} références affichées`);
