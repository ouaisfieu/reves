import { $, el } from './base.js';
const TOUT = JSON.parse($('#q-donnees').textContent), J = $('#q-jeu'), REP = [['v', 'Vrai'], ['f', 'Faux'], ['d', 'Ça se discute']];
const melanger = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let serie, i, score;
function nouveau() { const g = (c, n) => melanger(TOUT.filter((q) => q[1] === c)).slice(0, n); serie = melanger([...g('v', 3), ...g('f', 4), ...g('d', 3)]); i = 0; score = []; question(); }
function question() {
  const [phrase] = serie[i], b = REP.map(([k, t]) => el('button', { type: 'button', textContent: t, onclick: () => repondre(k) }));
  J.replaceChildren(el('p', { className: 'q-num', textContent: `Phrase ${i + 1} sur ${serie.length}` }), el('h2', { className: 'q-phrase', textContent: phrase, tabIndex: -1 }), el('p', { className: 'boutons' }, b));
  if (i) $('.q-phrase').focus({ preventScroll: true });
}
function repondre(k) {
  const [, c, verdict, texte, slug] = serie[i], ok = k === c; score.push(ok);
  J.querySelectorAll('.boutons button').forEach((b, n) => { b.disabled = true; b.setAttribute('aria-pressed', REP[n][0] === k); });
  const suite = el('button', { type: 'button', className: 'principal', textContent: i + 1 < serie.length ? 'Phrase suivante' : 'Voir le bilan', onclick: () => { i++; i < serie.length ? question() : bilan(); } });
  J.append(el('div', { className: 'q-rep', role: 'status' }, el('h2', { textContent: `${ok ? 'Oui' : 'Non'}. ${verdict}.` }), el('p', { textContent: texte }), el('p', {}, el('a', { href: `../articles/${slug}.html`, textContent: 'Lire l’article' })), el('p', { className: 'boutons' }, suite))); suite.focus();
}
function bilan() {
  const n = score.filter(Boolean).length;
  J.replaceChildren(el('h2', { className: 'q-phrase', textContent: `${n} sur ${serie.length}`, tabIndex: -1 }), el('p', { textContent: n > 7 ? 'Vous distinguez bien ce qui est établi de ce qui se répète.' : n > 4 ? 'Pas mal : beaucoup de ces phrases circulent jusque dans des livres sérieux.' : 'C’est plutôt bon signe pour la suite : il vous reste de belles surprises à lire.' }),
    el('ol', { className: 'q-bilan' }, serie.map(([p, , v, , s], k) => el('li', {}, el('strong', { textContent: score[k] ? 'Oui' : 'Non' }), el('span', {}, `${p} `, el('a', { href: `../articles/${s}.html`, textContent: v }))))), el('p', { className: 'boutons' }, el('button', { type: 'button', className: 'principal', textContent: 'Dix autres phrases', onclick: nouveau }))); $('.q-phrase').focus({ preventScroll: true }); scrollTo(0, 0);
}
nouveau();
