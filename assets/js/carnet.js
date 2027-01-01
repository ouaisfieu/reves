import { $, $$, el, plat, nb, pluriel, lire, garder, oublier } from './base.js';
const CLE = 'reves-carnet';
const EMOTIONS = ['Joie', 'Calme', 'Émerveillement', 'Désir', 'Surprise', 'Confusion', 'Peur', 'Angoisse', 'Tristesse', 'Colère', 'Honte', 'Aucune'];
let reves = [], coffre = null; // coffre : { cle, sel } quand le carnet est chiffré et ouvert
const b64 = (u) => { let s = ''; for (const o of new Uint8Array(u)) s += String.fromCharCode(o); return btoa(s); };
const de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ITER = 600000;
async function deriver(phrase, sel, iter = ITER) {
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(phrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: iter }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const avis = (t) => { $('#c-avis').textContent = t; };
async function enregistrer() {
  let v;
  if (coffre) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const d = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, coffre.cle, new TextEncoder().encode(JSON.stringify(reves)));
    v = { v: 1, chiffre: true, iter: ITER, sel: b64(coffre.sel), iv: b64(iv), donnees: b64(d) };
  } else v = { v: 1, reves };
  if (!garder(CLE, v)) { avis('Ce navigateur a refusé l’enregistrement (navigation privée ou mémoire pleine). Copiez votre texte ailleurs, ou exportez le carnet avant de fermer la page.'); return false; }
  navigator.storage?.persist?.().catch(() => {});
  return true;
}
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const belle = (d) => new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const liste = (s) => [...new Set(s.split(/[,;]/).map((x) => x.trim()).filter(Boolean))];

/* Écrire */
$('#r-emotions').append(...EMOTIONS.map((e) => el('label', {}, el('input', { type: 'checkbox', value: e }), el('span', { textContent: e }))));
function vider() { $('#c-form').reset(); $('#r-id').value = ''; $('#r-date').value = aujourdhui(); $('#r-garder').textContent = 'Garder ce rêve'; $('#r-annuler').hidden = true; $('#r-vide').hidden = false; }
function relever() {
  return { id: $('#r-id').value || crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, date: $('#r-date').value, titre: $('#r-titre').value.trim(), texte: $('#r-texte').value.trim(), emotions: $$('#r-emotions input:checked').map((i) => i.value), qui: liste($('#r-qui').value), ou: liste($('#r-ou').value), cauchemar: $('#r-cauchemar').checked, lucide: $('#r-lucide').checked, recurrent: $('#r-recurrent').checked };
}
async function ajouter(r) { const i = reves.findIndex((x) => x.id === r.id); if (i >= 0) reves[i] = r; else reves.push(r); reves.sort((a, b) => b.date.localeCompare(a.date)); const ok = await enregistrer(); afficher(); return ok; }
$('#c-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const r = relever();
  if (!r.texte && !r.titre) { avis('Écrivez au moins quelques mots, ou notez un matin sans rêve.'); $('#r-texte').focus(); return; }
  const neuf = !$('#r-id').value;
  if (await ajouter(r)) { vider(); avis(neuf ? `C’est noté. Le carnet contient ${pluriel(reves.filter((x) => !x.vide).length, 'rêve')}.` : 'Modification enregistrée.'); }
});
$('#r-vide').addEventListener('click', async () => { const date = $('#r-date').value || aujourdhui(); if (reves.some((r) => r.date === date)) { avis('Il y a déjà une note pour ce matin-là.'); return; } if (await ajouter({ id: crypto.randomUUID?.() || String(Date.now()), date, vide: true, titre: '', texte: '', emotions: [], qui: [], ou: [] })) avis('Matin sans rêve noté. C’est utile : vous saurez à quelle fréquence vous vous souvenez.'); });
$('#r-annuler').addEventListener('click', () => { vider(); avis(''); });
function modifier(r) {
  vider(); $('#r-id').value = r.id; for (const k of ['date', 'titre', 'texte']) $(`#r-${k}`).value = r[k] || '';
  $('#r-qui').value = r.qui.join(', '); $('#r-ou').value = r.ou.join(', '); $$('#r-emotions input').forEach((i) => { i.checked = r.emotions.includes(i.value); });
  for (const k of ['cauchemar', 'lucide', 'recurrent']) $(`#r-${k}`).checked = !!r[k];
  $('#r-garder').textContent = 'Enregistrer la modification'; $('#r-annuler').hidden = false; $('#r-vide').hidden = true; onglet('ecrire'); $('#r-texte').focus();
}
addEventListener('beforeunload', (e) => { if ($('#r-texte').value.trim()) e.preventDefault(); });

/* Relire */
function fiche(r) {
  const tags = [r.cauchemar && 'Cauchemar', r.lucide && 'Lucide', r.recurrent && 'Déjà rêvé', ...r.emotions, ...r.qui, ...r.ou].filter(Boolean).join(', ');
  const sup = el('button', { type: 'button', textContent: 'Supprimer' });
  let arme; sup.addEventListener('click', async () => { if (!arme) { arme = true; sup.textContent = 'Supprimer pour de bon ?'; sup.className = 'danger'; setTimeout(() => { arme = false; sup.textContent = 'Supprimer'; sup.className = ''; }, 4000); return; } reves = reves.filter((x) => x.id !== r.id); await enregistrer(); afficher(); avis('Rêve supprimé.'); });
  return el('li', {}, el('p', { className: 'c-date', textContent: belle(r.date) }), el('h3', { textContent: r.titre || 'Sans titre' }), el('p', { className: 'c-texte', textContent: r.texte }), tags && el('p', { className: 'c-tags', textContent: tags }), el('p', { className: 'boutons' }, el('button', { type: 'button', textContent: 'Modifier', onclick: () => modifier(r) }), sup));
}
function relire() {
  const mots = plat($('#c-q').value).split(/\s+/).filter(Boolean), f = $('#c-filtre').value;
  const pleins = reves.filter((r) => !r.vide), vus = pleins.filter((r) => (!f || r[f]) && mots.every((m) => plat([r.titre, r.texte, belle(r.date), ...r.emotions, ...r.qui, ...r.ou].join(' ')).includes(m)));
  $('#c-compte').textContent = !pleins.length ? 'Le carnet est vide. Le premier rêve peut tenir en trois mots.' : vus.length === pleins.length ? pluriel(pleins.length, 'rêve') : `${pluriel(vus.length, 'rêve')} sur ${pleins.length}`;
  $('#c-liste').replaceChildren(...vus.slice(0, 200).map(fiche));
}
$('#c-q').addEventListener('input', relire); $('#c-filtre').addEventListener('change', relire);

/* Ce qui revient */
const VIDES = new Set(`a afin ah ai aie ainsi alors apres assez au aucun aucune aujourd auquel aussi autour autre autres aux avait avaient avais avant avec avoir ayant beaucoup bien bon bonne ca car ce ceci cela celle celles celui cependant certain certaine certaines certains ces cet cette ceux chaque chez ci comme comment contre d dans de debout debut deja demande depuis derriere des dessous dessus deux devant devient dire dis dit doit dois donc dont du elle elles en encore enfin ensuite entre es est et etaient etais etait etant ete etre eu eux fait faire fais faut fin finalement fois font grand grande hui hors ici il ils impression j je jusqu jusque juste l la la-bas le les leur leurs lors lui m ma maintenant mais malgre me meme memes mes mieux moi moins mon monde n ne ni non nos notre nous on ont ou oui par parce parfois parle parmi part pas passe pendant petit petite peu peut peux plein plus plusieurs plutot pour pourquoi pourtant pouvoir premier presque pris puis quand quatre que quel quelle quelque quelques quelqu qui quoi reve revé rien s sa sais sait sans se semble sera ses seulement si sien soi soit son sont sous souvent suis sur t ta tandis tant te tellement tes toi ton toujours tous tout toute toutes tres trois trop trouve tu un une va vais vas vers veut veux vient viens voici voila vois voir voit vos votre vous vraiment y`.split(/\s+/));
function compter(ls) { const m = new Map(); ls.forEach((l) => new Set(l.map((x) => x.toLowerCase())).forEach((x) => m.set(x, (m.get(x) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')); }
function barres(titre, rangs, total, note) {
  if (!rangs.length) return null;
  const max = rangs[0][1];
  return el('section', {}, el('h2', { textContent: titre }), el('div', { className: 'barres' }, rangs.map(([n, v]) => { const i = el('i'); i.style.width = `${v / max * 100}%`; return el('div', { className: 'barre-l', data: { info: `${n} : ${pluriel(v, 'rêve')} sur ${total}` } }, el('button', { type: 'button', className: 'barre-n lien-mot', textContent: n, onclick: () => { $('#c-q').value = n; $('#c-filtre').value = ''; relire(); onglet('relire'); } }), el('span', { className: 'barre-p' }, i, el('b', { textContent: nb(v) }))); })), note && el('p', { className: 'fig-source', textContent: note }));
}
function stats() {
  const P = reves.filter((r) => !r.vide), S = $('#c-stats');
  if (P.length < 3) { S.replaceChildren(el('p', { textContent: `Revenez quand le carnet contiendra au moins trois rêves. Il en contient ${P.length || 'zéro'}. À partir d’une vingtaine, les répétitions commencent à dire quelque chose.` })); return; }
  const jours = new Map(); reves.forEach((r) => { const j = jours.get(r.date) || { n: 0, c: false, v: false }; if (r.vide) j.v = true; else j.n++; j.c ||= !!r.cauchemar; jours.set(r.date, j); });
  const matins = jours.size, avec = [...jours.values()].filter((j) => j.n).length, vides = matins - avec;
  const chiffre = (n, t) => el('p', {}, el('b', { textContent: n }), el('span', { textContent: t }));
  const cal = el('div', { className: 'calendrier', role: 'img', ariaLabel: `Calendrier des six derniers mois : ${avec} matins avec rêve` });
  const fin = new Date(`${aujourdhui()}T12:00`), d = new Date(fin); d.setDate(d.getDate() - 181); while (d.getDay() !== 1) d.setDate(d.getDate() - 1);
  for (; d <= fin; d.setDate(d.getDate() + 1)) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, j = jours.get(k); cal.append(el('i', { className: j?.c ? 'dc' : j?.n > 1 ? 'd2' : j?.n ? 'd1' : '', data: { info: `${belle(k)} : ${j?.n ? pluriel(j.n, 'rêve') + (j.c ? ', dont un cauchemar' : '') : j?.v ? 'matin sans rêve' : 'rien de noté'}` } })); }
  const mots = compter(P.map((r) => (r.texte + ' ' + r.titre).toLowerCase().split(/[^\p{L}]+/u).filter((m) => m.length > 3 && !VIDES.has(plat(m))))).filter(([, n]) => n > 1).slice(0, 15);
  S.replaceChildren(...[
    el('div', { className: 'chiffres' }, chiffre(nb(P.length), 'rêves'), chiffre(nb(avec), vides ? `matins avec rêve, sur ${matins} notés` : 'matins avec rêve'), chiffre(nb(P.filter((r) => r.cauchemar).length), 'cauchemars'), chiffre(nb(P.filter((r) => r.lucide).length), 'rêves lucides')),
    P.length < 20 && el('p', { className: 'avis', textContent: 'Moins de vingt rêves : ce qui suit décrit votre carnet, pas encore vos rêves.' }),
    el('section', {}, el('h2', { textContent: 'Six mois' }), cal, el('ul', { className: 'legende' }, [['d1', 'Un rêve'], ['d2', 'Plusieurs'], ['dc', 'Un cauchemar']].map(([c, t]) => el('li', {}, Object.assign(el('i', { className: 'cle' }), { style: `background:var(--${{ d1: 'serie-1c', d2: 'serie-1', dc: 'serie-2' }[c]})` }), t)))),
    barres('Émotions', compter(P.map((r) => r.emotions)).map(([n, v]) => [n[0].toUpperCase() + n.slice(1), v]), P.length), barres('Personnes', compter(P.map((r) => r.qui)).slice(0, 12), P.length), barres('Lieux', compter(P.map((r) => r.ou)).slice(0, 12), P.length),
    barres('Mots présents dans plusieurs rêves', mots, P.length, 'Un mot est compté une fois par rêve. Une répétition montre ce qui vous occupe, pas un message. Choisissez un mot pour relire les rêves concernés.'),
    P.filter((r) => r.cauchemar).length >= 4 && el('p', {}, 'Des cauchemars répétés se traitent. Voir ', el('a', { href: '../articles/traiter-les-cauchemars.html', textContent: 'Traiter les cauchemars' }), ' et ', el('a', { href: 'atelier.html', textContent: 'l’atelier' }), '.'),
  ].filter(Boolean));
}

/* Sauvegarder et protéger */
function telecharger(nom, type, texte) { const u = URL.createObjectURL(new Blob([texte], { type })), a = el('a', { href: u, download: nom }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); avis(coffre ? 'Copie créée. Attention : ce fichier n’est pas chiffré.' : 'Copie créée.'); }
$('#x-json').addEventListener('click', () => telecharger(`carnet-de-reves-${aujourdhui()}.json`, 'application/json', JSON.stringify({ format: 'carnet-de-reves', version: 1, reves }, null, 1)));
$('#x-md').addEventListener('click', () => telecharger(`carnet-de-reves-${aujourdhui()}.md`, 'text/markdown', `# Carnet de rêves\n\n${reves.filter((r) => !r.vide).map((r) => `## ${belle(r.date)}${r.titre ? ` : ${r.titre}` : ''}\n\n${r.texte}\n\n${[...r.emotions, ...r.qui, ...r.ou, r.cauchemar && 'cauchemar', r.lucide && 'lucide', r.recurrent && 'déjà rêvé'].filter(Boolean).join(', ')}`.trim()).join('\n\n')}\n`));
$('#x-csv').addEventListener('click', () => { const c = (x) => { const s = String(x ?? ''); return `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; }; telecharger(`carnet-de-reves-${aujourdhui()}.csv`, 'text/csv', `\ufeffdate;titre;texte;emotions;personnes;lieux;cauchemar;lucide;recurrent;matin sans reve\n${reves.map((r) => [r.date, r.titre, r.texte, r.emotions.join(', '), r.qui.join(', '), r.ou.join(', '), ...['cauchemar', 'lucide', 'recurrent', 'vide'].map((k) => (r[k] ? 1 : 0))].map(c).join(';')).join('\n')}\n`); });
const chaines = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string').map((s) => s.slice(0, 200)) : []);
$('#x-import').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return; e.target.value = '';
  try {
    const j = JSON.parse(await f.text()); if (!Array.isArray(j.reves)) throw 0;
    const ids = new Set(reves.map((r) => r.id)), sig = new Set(reves.map((r) => r.date + r.texte)); let n = 0;
    for (const r of j.reves) { if (!/^\d{4}-\d\d-\d\d$/.test(r.date) || ids.has(r.id) || sig.has(r.date + (r.texte || ''))) continue; reves.push({ id: String(r.id || crypto.randomUUID()), date: r.date, titre: String(r.titre || ''), texte: String(r.texte || ''), emotions: chaines(r.emotions), qui: chaines(r.qui), ou: chaines(r.ou), cauchemar: !!r.cauchemar, lucide: !!r.lucide, recurrent: !!r.recurrent, ...(r.vide && { vide: true }) }); n++; }
    reves.sort((a, b) => b.date.localeCompare(a.date)); if (await enregistrer()) avis(n ? `${pluriel(n, 'note reprise', 'notes reprises')}.` : 'Rien de nouveau dans ce fichier.'); afficher();
  } catch { avis('Ce fichier n’est pas une copie complète du carnet. Choisissez le fichier terminé par .json.'); }
});
function etatCoffre() { $('#s-etat').textContent = coffre ? 'Le carnet est chiffré sur cet appareil. La phrase est demandée à chaque ouverture.' : 'Le carnet n’est pas chiffré : toute personne qui utilise ce navigateur peut le lire.'; $('#s-retirer').hidden = $('#s-fermer').hidden = !coffre; $('#s-form button').textContent = coffre ? 'Changer la phrase' : 'Chiffrer le carnet'; }
$('#s-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const p = $('#s-cle').value;
  if (!globalThis.crypto?.subtle) { avis('Ce navigateur ne permet pas le chiffrement sur cette page.'); return; }
  if (p.length < 8) { avis('La phrase doit compter au moins huit caractères.'); return; }
  const sel = crypto.getRandomValues(new Uint8Array(16)), ancien = coffre; coffre = { cle: await deriver(p, sel), sel };
  if (await enregistrer()) { $('#s-cle').value = ''; avis('Carnet chiffré. Notez la phrase secrète en lieu sûr.'); } else coffre = ancien; etatCoffre();
});
$('#s-retirer').addEventListener('click', async () => { coffre = null; await enregistrer(); etatCoffre(); avis('Protection retirée.'); });
$('#s-fermer').addEventListener('click', () => { vider(); reves = []; coffre = null; $('#c-app').hidden = true; $('#c-liste').replaceChildren(); $('#c-stats').replaceChildren(); $('#c-verrou').hidden = false; $('#c-cle').focus(); });
$('#e-mot').addEventListener('input', (e) => { $('#e-tout').disabled = plat(e.target.value.trim()) !== 'effacer'; });
$('#e-tout').addEventListener('click', () => { oublier(CLE); reves = []; coffre = null; $('#e-mot').value = ''; $('#e-tout').disabled = true; etatCoffre(); afficher(); avis('Carnet effacé de cet appareil.'); });

/* Onglets */
const onglets = $$('[role=tab]');
function onglet(nom) { onglets.forEach((t) => { const on = t.id === `t-${nom}`; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(`#${t.getAttribute('aria-controls')}`).hidden = !on; }); }
onglets.forEach((t, i) => { t.addEventListener('click', () => { onglet(t.id.slice(2)); avis(''); }); t.addEventListener('keydown', (e) => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!p) return; const n = onglets[(i + p + onglets.length) % onglets.length]; n.focus(); n.click(); }); });

function afficher() { relire(); stats(); }
function ouvrir() { $('#c-verrou').hidden = true; $('#c-app').hidden = false; vider(); etatCoffre(); afficher(); }
$('#c-ouvrir').addEventListener('submit', async (e) => {
  e.preventDefault(); const s = lire(CLE), err = $('#c-cle-err'); err.textContent = '';
  try { const sel = de64(s.sel), cle = await deriver($('#c-cle').value, sel, s.iter); reves = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(s.iv) }, cle, de64(s.donnees)))); coffre = { cle, sel }; $('#c-cle').value = ''; ouvrir(); } catch { err.textContent = 'Ce n’est pas la bonne phrase. Vérifiez les majuscules et les espaces.'; $('#c-cle').select(); }
});
const s = lire(CLE); $('#carnet').hidden = false;
if (s?.chiffre) $('#c-verrou').hidden = false; else { reves = s?.reves || []; ouvrir(); }
