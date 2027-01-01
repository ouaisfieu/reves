import { trace, episodes, RANG, NOMS } from './nuit.mjs';

const pc = (n, d = 0) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })} %`;
const tableau = (tetes, lignes) => `<details class="fig-donnees"><summary>Voir les données</summary><div class="defile"><table><thead><tr>${tetes.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${lignes.map((l) => `<tr>${l.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div></details>`;
const cadre = (id, titre, sous, corps, source, donnees = '') => `<figure class="fig" id="fig-${id}"><figcaption><strong>${titre}</strong>${sous ? `<span>${sous}</span>` : ''}</figcaption><div class="fig-corps">${corps}</div>${donnees}<p class="fig-source">${source}</p></figure>`;
const legende = (items) => `<ul class="legende">${items.map(([c, t]) => `<li><i class="cle ${c}"></i>${t}</li>`).join('')}</ul>`;

const barres = (lignes, max, { dec = 0, unite = pc } = {}) => `<div class="barres">${lignes.map(([nom, v, info, cls = '']) => `<div class="barre-l ${cls}" tabindex="0" data-info="${info || `${nom} : ${unite(v, dec)}`}"><span class="barre-n">${nom}</span><span class="barre-p"><i style="width:${(v / max) * 100}%"></i><b>${unite(v, dec)}</b></span></div>`).join('')}</div>`;

// Générateur pseudo-aléatoire déterministe : la construction du site doit être reproductible.
function alea(g) { return () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646; }
function onde(graine, n, f) {
  const r = alea(graine); let d = ''; const ph = Array.from({ length: 8 }, () => r() * 6.283);
  for (let i = 0; i <= n; i++) d += `${i ? 'L' : 'M'}${(i * 720 / n).toFixed(1)} ${(30 + f(i / n * 30, r, ph)).toFixed(1)}`;
  return d;
}
const S = Math.sin, bosse = (t, c, l) => Math.exp(-(((t - c) / l) ** 2));
const TRACES = [
  ['Éveil détendu', 'Rythme alpha, régulier', onde(11, 900, (t, r, p) => 7 * S(t * 62 + p[0]) * (0.6 + 0.4 * S(t * 2 + p[1])) + 3 * (r() - 0.5))],
  ['N1', 'Ondes thêta, alpha qui se défait', onde(23, 800, (t, r, p) => 5 * S(t * 30 + p[0]) + 3 * S(t * 41 + p[1]) + 4 * (r() - 0.5))],
  ['N2', 'Complexe K, puis fuseau', onde(37, 1000, (t, r, p) => 4 * S(t * 25 + p[0]) + 3 * S(t * 37 + p[2]) + 3 * (r() - 0.5) - 26 * bosse(t, 10, 0.28) + 20 * bosse(t, 10.8, 0.42) + 11 * S(t * 84) * bosse(t, 20.5, 1.1))],
  ['N3', 'Grandes ondes lentes', onde(41, 700, (t, r, p) => 15 * S(t * 7.2 + p[0]) + 8 * S(t * 4.9 + p[1]) + 3 * S(t * 23 + p[2]) + 2.5 * (r() - 0.5))],
  ['Paradoxal', 'Rapide et peu ample', onde(53, 1000, (t, r, p) => 3 * S(t * 33 + p[0]) + 2.4 * S(t * 71 + p[1]) + 4.5 * (r() - 0.5))],
];

const heures = ['23 h', '0 h', '1 h', '2 h', '3 h', '4 h', '5 h', '6 h', '7 h'];
export function hypnogramme({ classe = '' } = {}) {
  const pas = 20;
  return `<div class="hypno ${classe}"><div class="hypno-y" aria-hidden="true">${['Éveil', 'Paradoxal', 'N1', 'N2', 'N3'].map((n) => `<span>${n}</span>`).join('')}</div><div class="hypno-c"><svg viewBox="0 -4 480 88" preserveAspectRatio="none" role="img" aria-label="Hypnogramme d’une nuit type : le sommeil profond domine avant 2 h, les épisodes de sommeil paradoxal s’allongent jusqu’au matin."><g class="grille">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((h) => `<path d="M${h * 60} -4V84"/>`).join('')}</g><path class="hypno-t" d="${trace(pas)}"/>${episodes('P').map(([a, b]) => `<path class="hypno-p" d="M${a} ${RANG.P * pas}H${b}"/>`).join('')}</svg><div class="hypno-x" aria-hidden="true">${heures.map((h, i) => `<span style="left:${i * 12.5}%">${h}</span>`).join('')}</div></div></div>`;
}

const FIG = {
  hypnogramme: () => cadre('hypnogramme', 'Une nuit type', 'Traits épais : sommeil paradoxal. Le sommeil profond (N3) occupe surtout les premières heures, le sommeil paradoxal les dernières.', hypnogramme(), 'Schéma. Nuit idéalisée d’un adulte, construite d’après les proportions habituelles. Une nuit réelle est plus irrégulière.',
    tableau(['Stade', 'Minutes dans ce schéma', 'Part du sommeil'], (() => { const t = {}; for (const s of ['N1', 'N2', 'N3', 'P']) t[s] = episodes(s).reduce((a, [x, y]) => a + y - x, 0); const tot = Object.values(t).reduce((a, b) => a + b); return Object.entries(t).map(([s, m]) => [s === 'P' ? 'Sommeil paradoxal' : s, m, pc(m / tot * 100)]); })())),

  traces: () => cadre('traces', 'À quoi ressemble chaque stade', 'Trente secondes d’activité cérébrale, comme sur le papier d’un laboratoire.',
    `<div class="traces">${TRACES.map(([n, d, p]) => `<div class="trace-l"><div><strong>${n}</strong><span>${d}</span></div><svg viewBox="0 0 720 60" preserveAspectRatio="none" aria-hidden="true"><path d="${p}"/></svg></div>`).join('')}</div>`, 'Tracés simulés pour montrer les formes caractéristiques. Ce ne sont pas des enregistrements.'),

  'rappel-stades': () => {
    const l = [['N1', 97, 1, 12], ['Paradoxal', 416, 12, 87], ['N2', 485, 68, 308], ['N3', 31, 7, 26]];
    return cadre('rappel-stades', 'Réveillé maintenant, que raconteriez-vous ?', 'Réponses après 1 550 réveils en laboratoire, selon le stade.',
      legende([['c-plein', 'Un récit'], ['c-clair', 'Le souvenir d’avoir rêvé, sans contenu'], ['c-vide', 'Rien']]) + `<div class="empile">${l.map(([n, a, b, c]) => { const t = a + b + c; return `<div class="empile-l"><span class="barre-n">${n}</span><span class="empile-b">${[['c-plein', a, 'un récit'], ['c-clair', b, 'un souvenir sans contenu'], ['c-vide', c, 'rien']].map(([k, v, q]) => `<i class="${k}${v / t < 0.16 ? ' petit' : ''}" tabindex="0" style="flex:${v}" data-info="${n} : ${q}, ${v} réveils sur ${t} (${pc(v / t * 100)})">${v / t > 0.1 ? pc(v / t * 100) : ''}</i>`).join('')}</span></div>`; }).join('')}</div>`,
      'Données : base DREAM, tableau 4 <span class="cite">[@wong2025]</span>. Les jeux de données réunis n’ont pas tous le même protocole, et le stade N3 ne repose que sur 64 réveils.',
      tableau(['Stade', 'Récit', 'Sans contenu', 'Rien', 'Réveils'], l.map(([n, a, b, c]) => [n, a, b, c, a + b + c])));
  },

  neurochimie: () => {
    const l = [['Acétylcholine', 3, 1, 3], ['Noradrénaline', 3, 1, 0], ['Sérotonine', 3, 1, 0], ['Histamine', 3, 1, 0]];
    const q = ['presque nulle', 'faible', 'moyenne', 'forte'];
    return cadre('neurochimie', 'La bascule chimique', 'Activité des neurones qui libèrent quatre messagers, selon l’état.',
      `<div class="defile"><table class="chimie"><thead><tr><th></th><th scope="col">Éveil</th><th scope="col">Sommeil lent</th><th scope="col">Sommeil paradoxal</th></tr></thead><tbody>${l.map(([n, ...v]) => `<tr><th scope="row">${n}</th>${v.map((x) => `<td><i class="pastille n${x}"></i><span>${q[x]}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>`, 'Schéma qualitatif, d’après les enregistrements de neurones chez l’animal résumés par Hobson et ses collègues <span class="cite">[@hobson2000]</span>. La taille du cercle n’est pas une mesure.');
  },

  cerveau: () => cadre('cerveau', 'Trois régions au cœur du débat', 'Cerveau vu de gauche, le front est à gauche.',
    `<div class="cerveau"><svg viewBox="0 0 440 330" role="img" aria-label="Schéma du cerveau : zone chaude à l’arrière, lobe frontal profond à l’avant, tronc cérébral en bas."><defs><pattern id="hach" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" /></pattern></defs>
<path class="c-tronc" d="M246 226c4 22 2 44-8 66-2 6 24 10 32 2 8-22 10-46 10-70z"/>
<path class="c-cervelet" d="M268 226c20-16 74-22 98-4 14 12 6 36-18 46-30 12-66 4-78-16-6-10-8-20-2-26z"/>
<path class="c-pli" d="M278 232c26-10 56-10 82-2M278 244c26-8 54-8 78 0M286 256c20-4 40-4 58 0"/>
<path class="c-cortex" d="M58 168C44 128 62 82 108 56c46-28 122-36 184-16 52 18 90 58 94 108 2 28-8 52-30 64-20 10-44 8-66 10-26 4-44 14-74 18-32 4-66-2-80-18-10-12-6-22-22-26-24-4-48-8-56-28z"/>
<path class="c-zone" d="M262 34c64 8 120 54 124 114 2 28-8 52-30 64-18 9-38 9-58 10 4-30 0-56-14-82-16-32-30-66-22-106z"/>
<path class="c-pli" d="M96 196c44 6 84-8 122-28 24-12 46-20 68-18M206 34c8 32-6 56 2 86 4 18 2 30-4 44M150 44c4 30-12 46-6 74M108 60c10 22 0 40 8 62 6 18 2 36-8 50M84 132c20 2 30-8 46-6M252 46c-6 26 8 44 4 68M300 52c-2 22 18 34 14 58M346 84c-18 12-22 32-12 52M372 128c-20 6-30 18-28 38M130 214c30 6 60 0 88-14M232 190c26-10 48-12 72-6"/>
<circle class="c-front" cx="132" cy="140" r="17"/>
<g class="c-num"><g transform="translate(330 140)"><circle r="13"/><text>1</text></g><g transform="translate(132 140)"><circle r="13"/><text>2</text></g><g transform="translate(262 272)"><circle r="13"/><text>3</text></g></g></svg>
<ol><li><strong>Zone chaude postérieure.</strong> Moins d’ondes lentes juste avant les réveils où le dormeur rapporte une expérience <span class="cite">[@siclari2017]</span>.</li><li><strong>Profondeur du lobe frontal.</strong> Des lésions à cet endroit peuvent supprimer les rêves <span class="cite">[@solms2000]</span>.</li><li><strong>Tronc cérébral.</strong> Il déclenche le sommeil paradoxal. Le rêve n’en dépend pas toujours <span class="cite">[@hobson1977]</span>.</li></ol></div>`, 'Dessin schématique. Les limites des régions sont approximatives.'),

  tetris: () => cadre('tetris', 'Dix-sept joueurs sur vingt-sept', 'Chaque carré est un participant. En couleur, ceux qui ont vu des pièces de Tetris en s’endormant.',
    `<div class="pions" role="img" aria-label="17 participants sur 27">${Array.from({ length: 27 }, (_, i) => `<i class="${i < 17 ? 'c-plein' : 'c-vide'}"></i>`).join('')}</div>`, 'Données : Stickgold et ses collègues <span class="cite">[@stickgold2000]</span>. Cinq des participants étaient amnésiques.'),

  insight: () => cadre('insight', 'Deux études, deux réponses', 'Part des participants qui découvrent une règle cachée, selon ce qu’ils ont fait pendant la pause.',
    `<div class="duo"><div><h3>Paris, 2021</h3><p>Problème de calcul, 103 personnes</p>${barres([['Éveil', 30], ['N1', 83, '', 'fort'], ['N2', 14]], 100)}</div><div><h3>Hambourg, 2025</h3><p>Tâche visuelle, 68 personnes analysées, protocole déposé d’avance</p>${barres([['Éveil', 55.5], ['N1', 63.6], ['N2', 85.7, '', 'fort']], 100)}</div></div>`, 'Données : Lacaux et ses collègues <span class="cite">[@lacaux2021]</span>, Löwe et ses collègues <span class="cite">[@lowe2025]</span>. Dans la seconde étude, seule la différence entre N2 et éveil est statistiquement nette.'),

  themes: () => {
    const l = [['Être poursuivi', 81.5], ['Vivre une scène sexuelle', 76.5], ['Tomber', 73.8], ['L’école, les professeurs', 67.1], ['Arriver trop tard', 59.5], ['Une personne vivante est morte', 54.1], ['Essayer sans cesse', 53.5], ['Voler', 48.3], ['Sentir une présence', 48.3], ['Échouer à un examen', 45.0]];
    return cadre('themes', 'Les dix rêves les plus partagés', 'Part des étudiants qui ont fait ce rêve au moins une fois dans leur vie.', barres(l, 100), 'Données : 1 181 étudiants canadiens <span class="cite">[@nielsen2003]</span>. Une liste était proposée : ce qui n’y figurait pas n’a pas pu être coché.', tableau(['Thème', 'Au moins une fois'], l.map(([n, v]) => [n, pc(v, 1)])));
  },

  normes: () => {
    const l = [['Agression', 47, 44], ['Amitié', 38, 42], ['Sexualité', 12, 4], ['Malheur, accident', 36, 33], ['Réussite', 15, 8], ['Échec', 15, 10], ['Lieu intérieur', 48, 61], ['Lieu familier', 62, 79], ['Personnages connus du rêveur', 45, 58], ['Émotions négatives', 80, 80]];
    return cadre('normes', 'Les normes de Hall et Van de Castle', 'Pour les six premières lignes, part des rêves où le thème apparaît au moins une fois. Pour les suivantes, part des lieux, des personnages ou des émotions codés.',
      legende([['s1 rond', 'Hommes'], ['s2 losange', 'Femmes']]) + `<div class="points">${l.map(([n, h, f]) => `<div class="points-l" tabindex="0" data-info="${n} : hommes ${pc(h)}, femmes ${pc(f)}"><span class="barre-n">${n}</span><span class="points-p"><i class="lien" style="left:${Math.min(h, f)}%;width:${Math.abs(h - f)}%"></i><i class="pt s1 rond${h === f ? ' egal' : ''}" style="left:${h}%"></i><i class="pt s2 losange" style="left:${f}%"></i></span></div>`).join('')}<div class="points-axe" aria-hidden="true"><span></span><span class="points-p">${[0, 25, 50, 75, 100].map((x) => `<em style="left:${x}%">${x} %</em>`).join('')}</span></div></div>`,
      'Données : 500 rêves d’étudiants et 491 d’étudiantes, États-Unis, recueillis vers 1950 <span class="cite">[@normesucsc]</span>.', tableau(['Catégorie', 'Hommes', 'Femmes'], l.map(([n, h, f]) => [n, pc(h), pc(f)])));
  },

  sens: () => {
    const l = [['Ouïe', 86, 64], ['Toucher', 70, 45], ['Odorat', 30, 15], ['Goût', 18, 7]];
    return cadre('sens', 'Rêver sans voir', 'Part des participants ayant signalé cette sensation dans au moins un rêve, sur quatre semaines.',
      legende([['s1 rond', 'Personnes aveugles, de naissance ou non (25)'], ['s2 losange', 'Personnes voyantes (25)']]) + `<div class="points">${l.map(([n, a, v]) => `<div class="points-l" tabindex="0" data-info="${n} : personnes aveugles ${pc(a)}, voyantes ${pc(v)}"><span class="barre-n">${n}</span><span class="points-p"><i class="lien" style="left:${Math.min(a, v)}%;width:${Math.abs(a - v)}%"></i><i class="pt s1 rond" style="left:${a}%"></i><i class="pt s2 losange" style="left:${v}%"></i></span></div>`).join('')}<div class="points-axe" aria-hidden="true"><span></span><span class="points-p">${[0, 25, 50, 75, 100].map((x) => `<em style="left:${x}%">${x} %</em>`).join('')}</span></div></div>`,
      'Données : Meaidi et ses collègues <span class="cite">[@meaidi2014]</span>, pourcentages arrondis.', tableau(['Sens', 'Personnes aveugles', 'Personnes voyantes'], l.map(([n, h, f]) => [n, pc(h), pc(f)])));
  },

  'rappel-age': () => cadre('rappel-age', 'Se souvenir d’au moins un rêve par semaine', 'Part des répondants, par âge.', barres([['18 à 34 ans', 58.5], ['35 à 64 ans', 46.5], ['65 ans et plus', 47.6]], 100), 'Données : enquête internationale de 2019 <span class="cite">[@bolstad2026]</span>. Ce sont des souvenirs déclarés, pas des rêves comptés.'),

  conversion: () => {
    const l = [[0, 0], [2, 10.6], [3, 17.9], [5, 31.3], [8, 51.4], [10, 60.2], [12, 73.5]];
    const x = (a) => a / 12 * 100;
    return cadre('conversion', 'Après un diagnostic de TCSP isolé', 'Part des patients ayant développé une maladie neurodégénérative, selon les années de suivi.',
      `<div class="courbe"><div class="courbe-y" aria-hidden="true">${[100, 75, 50, 25, 0].map((y) => `<span style="top:${100 - y}%">${y} %</span>`).join('')}</div><div class="courbe-c"><svg viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true"><g class="grille">${[0, 25, 50, 75, 100].map((y) => `<path d="M0 ${y}H120"/>`).join('')}</g><path class="aire" d="M${l.map(([a, v]) => `${a * 10} ${100 - v}`).join('L')}V100H0Z"/><path class="ligne" d="M${l.map(([a, v]) => `${a * 10} ${100 - v}`).join('L')}"/></svg>${l.slice(1).map(([a, v]) => `<i class="point" tabindex="0" style="left:${x(a)}%;top:${100 - v}%" data-info="Après ${a} ans : ${pc(v, 1)}">${[2, 5, 12].includes(a) ? `<b>${pc(v, 0)}</b>` : ''}</i>`).join('')}<div class="courbe-x" aria-hidden="true">${[0, 2, 4, 6, 8, 10, 12].map((a) => `<span style="left:${x(a)}%">${a}${a === 12 ? ' ans' : ''}</span>`).join('')}</div></div></div>`,
      'Données : 1 280 patients de 24 centres, 66 ans en moyenne, 82,5 % d’hommes <span class="cite">[@postuma2019]</span>. Le suivi long ne concerne qu’une petite partie d’entre eux.', tableau(['Années de suivi', 'Patients ayant converti'], l.slice(1).map(([a, v]) => [a, pc(v, 1)])));
  },

  galantamine: () => cadre('galantamine', 'Galantamine et rêves lucides', 'Part des participants ayant eu un rêve lucide la nuit du test.', barres([['Placebo', 14], ['4 mg', 27], ['8 mg', 42]], 100), 'Données : 121 participants entraînés, trois nuits chacun, double aveugle <span class="cite">[@laberge2018]</span>. Médicament avec effets indésirables et interactions.'),

  konkoly: () => {
    const l = [['c-plein', 29, 'Réponse correcte'], ['s2', 5, 'Réponse fausse'], ['c-clair', 28, 'Réponse ambiguë'], ['c-vide', 96, 'Pas de réponse']];
    return cadre('konkoly', '158 questions posées à des rêveurs', 'Chaque carré est une question posée pendant un rêve lucide signalé.',
      legende(l.map(([c, n, t]) => [c, `${t} : ${n}`])) + `<div class="pions pions-158" role="img" aria-label="29 réponses correctes, 5 fausses, 28 ambiguës, 96 sans réponse">${l.map(([c, n]) => `<i class="${c}"></i>`.repeat(n)).join('')}</div>`, 'Données : Konkoly et ses collègues <span class="cite">[@konkoly2021]</span>. Nombres recalculés d’après les pourcentages publiés.', tableau(['Résultat', 'Questions', 'Part'], l.map(([, n, t]) => [t, n, pc(n / 158 * 100, 1)])));
  },
};
export const nomsFigures = Object.keys(FIG);
export function figure(nom) { if (!FIG[nom]) throw new Error(`Figure inconnue : ${nom}`); return FIG[nom](); }
