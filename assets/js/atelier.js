import { $, $$, lire, garder, oublier } from './base.js';
const CLE = 'reves-atelier', F = $('#a-form');
$('#a-oui').addEventListener('click', () => { F.hidden = false; F.querySelector('h2').scrollIntoView(); $('#a-nom').focus({ preventScroll: true }); });
const champs = ['a-nom', 'a-note', 'a-avant', 'a-apres', 'a-note2'];
const maj = () => {
  $('#a-note-v').textContent = $('#a-note').value; $('#a-note2-v').textContent = $('#a-note2').value; $('#a-trop').hidden = +$('#a-note').value < 8;
  const a = +$('#a-note').value, b = +$('#a-note2').value, j = $$('#a-jours input:checked').length;
  $('#a-bilan').textContent = !j ? '' : b < a ? `De ${a} à ${b}, après ${j} ${j > 1 ? 'jours' : 'jour'} de répétition. Vous pouvez continuer encore, ou passer à un autre cauchemar.` : `Pas de baisse pour l’instant, après ${j} ${j > 1 ? 'jours' : 'jour'} de répétition.`;
  if ($('#a-garder').checked) garder(CLE, { champs: Object.fromEntries(champs.map((c) => [c, $(`#${c}`).value])), jours: $$('#a-jours input').map((i) => i.checked) });
};
F.addEventListener('input', maj); F.addEventListener('submit', (e) => e.preventDefault());
$('#a-garder').addEventListener('change', (e) => { if (!e.target.checked) oublier(CLE); maj(); });
let reste = 600, fin = null, top;
const temps = () => { $('#a-temps').textContent = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}`; };
const arreter = (t) => { clearInterval(top); fin = null; $('#a-go').textContent = t; };
$('#a-go').addEventListener('click', () => {
  if (fin) { arreter('Reprendre'); return; }
  if (!reste) reste = 600; fin = Date.now() + reste * 1000; $('#a-go').textContent = 'Pause';
  top = setInterval(() => { reste = Math.max(0, Math.round((fin - Date.now()) / 1000)); temps(); if (!reste) { arreter('Recommencer'); navigator.vibrate?.(200); $('#a-temps').textContent = 'Terminé'; } }, 250);
});
$('#a-zero').addEventListener('click', () => { arreter('Commencer'); reste = 600; temps(); });
$('#a-imprimer').addEventListener('click', () => print());
let arme; $('#a-effacer').addEventListener('click', (e) => { if (!arme) { arme = true; e.target.textContent = 'Effacer pour de bon ?'; setTimeout(() => { arme = false; e.target.textContent = 'Tout effacer'; }, 4000); return; } oublier(CLE); F.reset(); maj(); arme = false; e.target.textContent = 'Effacé'; });
const s = lire(CLE);
if (s) { champs.forEach((c) => { $(`#${c}`).value = s.champs?.[c] ?? $(`#${c}`).value; }); $$('#a-jours input').forEach((i, n) => { i.checked = !!s.jours?.[n]; }); $('#a-garder').checked = true; F.hidden = false; }
maj();
