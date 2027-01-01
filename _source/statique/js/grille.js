import { $, $$, el, nb, pct, pluriel, lire, garder } from './base.js';
const CLE = 'reves-grille'; let D = lire(CLE, []);
const LIGNES = [['perso', 'Part de personnages masculins', 67, 48], ['agression', 'Au moins une agression', 47, 44], ['amitie', 'Au moins un geste amical', 38, 42], ['sexualite', 'Contenu sexuel', 12, 4], ['malheur', 'Malheur', 36, 33], ['reussite', 'Réussite', 15, 8], ['echec', 'Échec', 15, 10], ['int', 'Lieu intérieur', 48, 61]];
// Intervalle de Wilson à 95 % pour une proportion.
export function wilson(k, n) { const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, c - m), Math.min(1, c + m)]; }
function mesure(k) {
  if (k === 'perso') return [D.reduce((a, r) => a + r.h, 0), D.reduce((a, r) => a + r.h + r.f, 0)];
  if (k === 'int') return [D.filter((r) => r.lieu === 'int').length, D.filter((r) => r.lieu).length];
  return [D.filter((r) => r[k]).length, D.length];
}
function maj() {
  const S = $('#g-sortie'), f = $('[name=g-norme]:checked').value === 'f';
  $('#g-titre').textContent = D.length ? `${pluriel(D.length, 'rêve codé', 'rêves codés')}, et les normes` : 'Vos rêves et les normes';
  if (!D.length) { S.replaceChildren(el('p', { textContent: 'Codez un premier rêve pour voir apparaître la comparaison. La barre claire montre l’incertitude : elle rétrécira à mesure que vous en ajouterez.' })); return; }
  let ecarts = 0;
  const l = LIGNES.map(([k, nom, h, fe]) => {
    const [a, n] = mesure(k), norme = (f ? fe : h) / 100;
    if (!n) return el('div', { className: 'g-ligne' }, el('strong', { textContent: nom }), el('small', { textContent: 'Rien à compter pour l’instant.' }));
    const [b, c] = wilson(a, n), hors = norme < b || norme > c; if (hors) ecarts++;
    const p = el('div', { className: 'g-p', data: { info: `${nom} : ${pct(a / n)} chez vous (${a} sur ${n}), entre ${pct(b)} et ${pct(c)} en tenant compte du hasard. Norme : ${pct(norme)}` } });
    const m = el('i', { className: 'marge' }), v = el('i', { className: 'pt s1 rond' }), o = el('i', { className: 'norme' }); m.style.cssText = `left:${b * 100}%;width:${(c - b) * 100}%`; v.style.left = `${a / n * 100}%`; o.style.left = `${norme * 100}%`; p.append(m, o, v);
    return el('div', { className: 'g-ligne' }, el('strong', { textContent: nom }), p, el('small', { textContent: `Vous ${pct(a / n)}, norme ${pct(norme)}. ${D.length < 20 ? 'Trop tôt pour comparer.' : hors ? 'L’écart dépasse le hasard attendu.' : 'Compatible avec la norme.'}` }));
  });
  S.replaceChildren(el('ul', { className: 'legende' }, el('li', {}, el('i', { className: 'cle s1 rond' }), 'Vous'), el('li', {}, Object.assign(el('i', { className: 'cle' }), { style: 'background:var(--serie-1c)' }), 'Votre incertitude'), el('li', {}, el('i', { className: 'cle s2' }), 'Norme')), ...l,
    el('p', { className: 'fig-source', textContent: D.length < 20 ? `Encore ${pluriel(20 - D.length, 'rêve')} avant que la comparaison ait un début de sens. Une centaine donne des proportions stables.` : `${ecarts ? 'Avec huit comparaisons, un écart isolé peut encore venir du hasard. ' : ''}Un écart dit que vos récits diffèrent de ceux d’étudiants américains de 1950. Il ne dit pas pourquoi.` }));
}
$('#g-form').addEventListener('submit', (e) => {
  e.preventDefault(); const n = (i) => Math.max(0, Math.min(50, Math.round(+$(i).value) || 0));
  D.push({ h: n('#g-h'), f: n('#g-f'), lieu: $('[name=g-lieu]:checked').value, ...Object.fromEntries($$('[data-g]').map((i) => [i.dataset.g, i.checked])) }); garder(CLE, D); e.target.reset(); maj();
});
$('#g-retirer').addEventListener('click', () => { D.pop(); garder(CLE, D); maj(); });
let arme; $('#g-zero').addEventListener('click', (e) => { if (!arme) { arme = true; e.target.textContent = 'Tout effacer ?'; setTimeout(() => { arme = false; e.target.textContent = 'Recommencer'; }, 4000); return; } D = []; garder(CLE, D); arme = false; e.target.textContent = 'Recommencer'; maj(); });
$$('[name=g-norme]').forEach((i) => i.addEventListener('change', maj)); maj();
