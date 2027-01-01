// Modèle pédagogique d'une nuit. Les durées par cycle sont des ordres de grandeur, pas des mesures.
import { trace, episodes, RANG } from './hypnogramme.js';
import { $, el, heure, duree, pct } from './base.js';
export function nuit(coucher, lever, age) {
  const fin = lever - coucher, segs = [[0, 'E']], vieux = Math.max(0, age - 20);
  let t = 10 + vieux * 0.15, c = 0;
  const pousser = (s, d) => { if (d >= 1 && t < fin) { segs.push([Math.round(t), s]); t += d; } };
  const N3 = [44, 30, 13, 4, 0, 0], P = [7, 17, 23, 28, 33, 35], eveil = vieux > 40 ? 9 : vieux > 20 ? 4 : 2;
  while (t < fin) {
    const h = (coucher + t) % 1440, matin = 0.72 + 0.5 * Math.exp(-((((h > 900 ? h - 1440 : h) - 330) / 150) ** 2));
    const n3 = (N3[c] ?? 0) * Math.max(0.2, 1 - vieux * 0.0125), p = (P[c] ?? 35) * matin * (1 - vieux * 0.001), cycle = 92 - (c ? 2 : 0);
    pousser('N1', 5 + vieux * 0.04); const n2 = Math.max(14, cycle - n3 - p - 5 - (c ? eveil : 0));
    pousser('N2', n2 * (c ? 0.45 : 0.25)); pousser('N3', n3); pousser('N2', n2 * (c ? 0.55 : 0.75)); pousser('P', p); pousser('E', c ? eveil * (1 + c * 0.35) : 0); c++;
  }
  return { segs, fin };
}
export function bilan(segs, fin) { const r = { E: 0, P: 0, N1: 0, N2: 0, N3: 0 }; segs.forEach(([t, s], i) => { const a = Math.min(fin, t), b = Math.min(fin, segs[i + 1]?.[0] ?? fin); r[s] += Math.max(0, b - a); }); r.total = r.P + r.N1 + r.N2 + r.N3; return r; }
function dessin(segs, lever, complet, coucher) {
  const pas = 20, hs = []; for (let h = Math.ceil(coucher / 60) * 60; h <= coucher + complet; h += 60) hs.push(h);
  const P = (classe, ...[a, b]) => episodes('P', segs, complet).map(([x, y]) => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x).map(([x, y]) => `<path class="hypno-p ${classe}" d="M${x} ${RANG.P * pas}H${y}"/>`).join('');
  const T = (classe, a, b) => `<svg x="${a}" y="-4" width="${Math.max(0.1, b - a)}" height="88" viewBox="${a} -4 ${Math.max(0.1, b - a)} 88" preserveAspectRatio="none"><path class="hypno-t ${classe}" d="${trace(pas, segs, complet)}"/>${P(classe, a, b)}</svg>`;
  return `<div class="hypno"><div class="hypno-y" aria-hidden="true">${['Éveil', 'Paradoxal', 'N1', 'N2', 'N3'].map((n) => `<span>${n}</span>`).join('')}</div><div class="hypno-c"><svg viewBox="0 -4 ${complet} 88" preserveAspectRatio="none" role="img" aria-label="Hypnogramme simulé"><g class="grille">${hs.map((h) => `<path d="M${h - coucher} -4V84"/>`).join('')}</g>${T('', 0, lever)}${complet > lever ? `${T('hors', lever, complet)}<path class="hypno-lever" d="M${lever} -4V84"/>` : ''}</svg><div class="hypno-x" aria-hidden="true">${hs.map((h) => `<span style="left:${(h - coucher) / complet * 100}%">${heure(h)}</span>`).join('')}</div></div></div>`;
}
const maj = () => {
  const c = +$('#n-coucher').value, l = +$('#n-lever').value, age = +$('#n-age').value;
  $('#n-coucher-v').textContent = heure(c); $('#n-lever-v').textContent = heure(l); $('#n-age-v').textContent = `${age} ans`;
  const repere = Math.max(l - c, 480), { segs } = nuit(c, c + repere, age), court = bilan(segs, l - c), long = bilan(segs, repere);
  $('#n-svg').innerHTML = dessin(segs, l - c, repere, c);
  const perdu = long.total - court.total, pp = long.P - court.P;
  $('#n-phrase').textContent = l - c < 120 ? 'À ce rythme, ce n’est plus une nuit, c’est une sieste.' : perdu > 10 ? `Par rapport à huit heures au lit, vous perdez ${pct(perdu / long.total)} du sommeil, mais ${pct(pp / long.P)} du sommeil paradoxal.` : `Environ ${duree(court.total)} de sommeil, dont ${duree(court.P)} de sommeil paradoxal, surtout après ${heure(c + (l - c) / 2)}.`;
  const noms = [['P', 'Sommeil paradoxal'], ['N1', 'N1'], ['N2', 'N2'], ['N3', 'N3, sommeil profond'], ['E', 'Éveil']], max = Math.max(...noms.map(([k]) => long[k]));
  $('#n-barres').replaceChildren(el('div', { className: 'barres' }, noms.map(([k, n]) => { const i = el('i'); i.style.width = `${court[k] / max * 100}%`; return el('div', { className: 'barre-l', data: { info: `${n} : ${duree(court[k])}${k === 'E' ? '' : `, ${pct(court[k] / court.total)} du sommeil`}` } }, el('span', { className: 'barre-n', textContent: n }), el('span', { className: 'barre-p' }, i, el('b', { textContent: duree(court[k]) }))); })));
};
if (globalThis.document) { document.querySelectorAll('#nuit input').forEach((i) => i.addEventListener('input', maj)); maj(); }
