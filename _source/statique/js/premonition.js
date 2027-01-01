import { $, $$, el, nb, pct, pluriel } from './base.js';
const lire = () => ({ p: 10 ** -$('#p-proba').value, sem: +$('#p-rappel').value, ans: +$('#p-ans').value, pop: +$('#p-pop').value });
const arrondi = (n) => { if (n < 100) return n; const e = 10 ** (Math.floor(Math.log10(n)) - 1); return Math.round(n / e) * e; };
function grand(n) { const a = arrondi(n); return a >= 1e9 ? `${nb(a / 1e9, 1)} ${a >= 2e9 ? 'milliards' : 'milliard'}` : a >= 1e6 ? `${nb(a / 1e6, 1)} ${a >= 2e6 ? 'millions' : 'million'}` : nb(Math.round(a)); }
function maj() {
  const { p, sem, ans, pop } = lire(), n = sem * 52.18 * ans, P = 1 - (1 - p) ** n, k = P * pop;
  $('#p-proba-v').textContent = `1 sur ${nb(arrondi(1 / p))}`; $('#p-rappel-v').textContent = nb(sem, 1); $('#p-ans-v').textContent = ans; 
  const g = grand(k);
  $('#p-phrase').textContent = k < 1 ? 'Avec ces réglages, le hasard ne produirait sans doute aucune coïncidence dans cette population.' : `Par hasard seulement, ${g}${/mill?i/.test(g) ? ' de' : ''} ${Math.round(k) < 2 ? 'personne aurait' : 'personnes auraient'} au moins un rêve troublant en ${ans > 1 ? `${ans} ans` : 'un an'}. C’est ${pct(P, P < 0.1 ? 1 : 0)} de la population.`;
}
const C = $('#p-grille');
function dessiner(res) {
  const c = C.getContext('2d'), s = getComputedStyle(C), v = (n) => s.getPropertyValue(n); c.clearRect(0, 0, 1000, 400);
  for (let i = 0; i < 1000; i++) { const x = (i % 50) * 20, y = Math.floor(i / 50) * 20; c.fillStyle = res?.[i] ? v('--serie-2') : v('--trait'); c.fillRect(x + 1.5, y + 1.5, 17, 17); }
}
$('#p-go').addEventListener('click', () => {
  const { p, sem, ans } = lire(), n = Math.round(sem * 52.18 * ans), res = [], tem = [], L = Math.log(1 - p);
  // Rang du premier rêve coïncident : tirage direct dans la loi géométrique, équivalent à n tirages successifs.
  for (let i = 0; i < 1000; i++) { const r = Math.floor(Math.log(1 - Math.random()) / L) + 1; res[i] = r <= n ? r : 0; if (res[i]) tem.push([i + 1, r]); }
  dessiner(res); const k = tem.length;
  $('#p-resultat').textContent = k ? `${pluriel(k, 'dormeur')} sur mille ${k > 1 ? 'ont' : 'a'} fait un rêve qui ressemble à un événement du lendemain. Les ${nb(1000 - k)} autres n’ont rien à raconter, et personne ne leur demande rien.` : 'Aucune coïncidence cette fois. Relancez : le résultat change à chaque tirage.';
  $('#p-temoins').replaceChildren(...(k ? [el('p', { textContent: 'Parmi eux, pour qui l’expérience paraîtra inexplicable :' }), ...tem.slice(0, 3).map(([i, r]) => { const a = Math.floor((r - 1) / (sem * 52.18)), m = Math.min(12, Math.floor(((r - 1) % (sem * 52.18)) / (sem * 52.18) * 12) + 1); return el('p', { className: 'p-temoin', textContent: `Le dormeur numéro ${i}, ${ans > 1 ? `l’année ${a + 1}, ` : ''}au mois ${m}. Il avait déjà oublié ${pluriel(r - 1, 'rêve')} sans suite.` }); })] : []));
});
$$('#premonition input,#premonition select').forEach((i) => i.addEventListener('input', maj)); maj(); dessiner();
