// La nuit interactive de l'accueil et le rêve au hasard.
import { SEGMENTS, DUREE, REVES } from './donnees-accueil.js';
const $ = (s) => document.querySelector(s);
const STADES = {
  E: ['Éveil', ['Il faut du temps pour s’endormir, et l’on se réveille plusieurs fois par nuit, presque toujours sans s’en souvenir.']],
  N1: ['Endormissement, stade N1', ['Des images brèves, des phrases qui dérapent. Réveillé maintenant, un dormeur raconte quelque chose près de neuf fois sur dix.']],
  N2: ['Sommeil lent léger, stade N2', ['On passe ici près de la moitié de la nuit. Réveillé maintenant, un dormeur raconte quelque chose un peu plus d’une fois sur deux.']],
  N3: ['Sommeil lent profond, stade N3', ['Le corps récupère, le réveil est difficile. Un récit survient environ une fois sur deux, et il est souvent court.']],
  P: ['Sommeil paradoxal', ['Les yeux bougent, les muscles sont paralysés. Réveillé maintenant, un dormeur raconte quelque chose huit fois sur dix.']],
};
const stade = (t) => SEGMENTS.filter(([d]) => d <= t).at(-1)[1];
const heure = (t) => { const m = (23 * 60 + Math.round(t / 5) * 5) % 1440; return `${Math.floor(m / 60)}\u202fh${m % 60 ? `\u202f${String(m % 60).padStart(2, '0')}` : ''}`; };
const plan = $('.nuit-hypno'), cur = $('#n-curseur'), toile = $('#n-trace');
const ici = new Date(), depuis = (ici.getHours() * 60 + ici.getMinutes() - 1380 + 1440) % 1440;
let t = depuis < DUREE ? depuis : 260;
function poser(x) {
  t = Math.max(0, Math.min(DUREE, x)); const s = stade(t);
  cur.style.left = `${t / DUREE * 100}%`; cur.setAttribute('aria-valuenow', Math.round(t)); cur.setAttribute('aria-valuetext', `${heure(t)}, ${STADES[s][0]}`);
  $('#n-heure').textContent = heure(t); $('#n-stade').textContent = STADES[s][0]; $('#n-texte').textContent = STADES[s][1][0];
}
const suivre = (e) => { const r = plan.getBoundingClientRect(); poser((e.clientX - r.left) / r.width * DUREE); dessiner(); };
plan.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) suivre(e); });
plan.addEventListener('pointerdown', suivre);
cur.addEventListener('keydown', (e) => { const p = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key]; if (p) poser(t + p); else if (e.key === 'Home') poser(0); else if (e.key === 'End') poser(DUREE); else return; e.preventDefault(); dessiner(); });

// Trois tracés simulés : mouvements des yeux, activité cérébrale, tonus du menton.
const bruit = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
const lisse = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return bruit(i) * (1 - u) + bruit(i + 1) * u; };
const S = Math.sin;
const EEG = {
  E: (x) => 0.35 * S(x * 62) * (0.6 + 0.4 * S(x * 1.7)) + 0.15 * lisse(x * 90),
  N1: (x) => 0.28 * S(x * 29 + 2 * lisse(x)) + 0.16 * lisse(x * 60),
  N2: (x) => { const m = x % 7; return 0.2 * S(x * 24) + 0.15 * lisse(x * 50) + 0.55 * S(x * 84) * Math.exp(-(((m - 4.6) / 0.5) ** 2)) - 1.1 * Math.exp(-(((m - 1.5) / 0.09) ** 2)) + 0.8 * Math.exp(-(((m - 1.75) / 0.14) ** 2)); },
  N3: (x) => 0.75 * S(x * 7 + lisse(x * 0.7)) + 0.3 * S(x * 4.3) + 0.1 * lisse(x * 50),
  P: (x) => 0.16 * S(x * 33) + 0.2 * lisse(x * 55) + 0.1 * S(x * 71),
};
const YEUX = { E: (x) => 0.5 * lisse(x * 2.6), N1: (x) => 0.7 * S(x * 1.1), N2: (x) => 0.07 * lisse(x * 14), N3: (x) => 0.12 * S(x * 7), P: (x) => { const k = lisse(x * 0.55); return k > -0.1 ? 0.95 * Math.tanh(5 * lisse(x * 2.1)) : 0.06 * lisse(x * 10); } };
const MENTON = { E: 0.5, N1: 0.3, N2: 0.2, N3: 0.15, P: 0.025 };
let phase = 0;
function dessiner() {
  const L = toile.clientWidth, h = toile.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (toile.width !== Math.round(L * dpr)) { toile.width = Math.round(L * dpr); toile.height = Math.round(h * dpr); }
  const c = toile.getContext('2d'), st = getComputedStyle(toile), s = stade(t), b = h / 3;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, h); c.lineWidth = 1; c.lineJoin = 'round';
  c.strokeStyle = st.getPropertyValue('--trait');
  for (let x = -((phase * 70) % 70); x < L; x += 70) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  [YEUX[s], EEG[s], (x) => MENTON[s] * bruit(Math.round(x * 200))].forEach((f, i) => {
    c.beginPath(); c.strokeStyle = st.getPropertyValue(i === 0 && s === 'P' ? '--serie-2' : '--encre'); c.lineWidth = i === 2 ? 0.8 : 1.15;
    for (let x = 0; x <= L; x += 1) { const y = b * (i + 0.5) + f(x / 70 + phase) * b * 0.46; x ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  });
}
const calme = matchMedia('(prefers-reduced-motion: reduce)');
let visible = false, dernier = 0;
function tourner(n) { if (!visible || calme.matches) return; if (n - dernier > 32) { phase += Math.min(0.1, (n - dernier) / 1000) * 0.9; dernier = n; dessiner(); } requestAnimationFrame(tourner); }
new IntersectionObserver(([e]) => { const v = visible; visible = e.isIntersecting; if (visible && !v) { dessiner(); requestAnimationFrame((n) => { dernier = n; tourner(n); }); } }).observe(toile);
addEventListener('resize', dessiner);
poser(t); dessiner();

let der = 5;
$('#h-autre').addEventListener('click', () => {
  let i; do i = Math.floor(Math.random() * REVES.length); while (i === der); der = i;
  const [qui, quand, texte, slug] = REVES[i];
  $('#h-texte p').textContent = texte; $('#h-qui').textContent = `${qui}, ${quand}`; $('#h-lien').href = `articles/${slug}.html`;
});
