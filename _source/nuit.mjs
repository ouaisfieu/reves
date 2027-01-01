// La nuit type qui sert de fil au site : minutes depuis 23 h, stade.
export const SEGMENTS = [
  [0, 'E'], [12, 'N1'], [18, 'N2'], [32, 'N3'], [70, 'N2'], [80, 'P'], [87, 'N2'], [104, 'N3'], [134, 'N2'],
  [162, 'P'], [180, 'E'], [183, 'N1'], [188, 'N2'], [214, 'N3'], [227, 'N2'], [258, 'P'], [283, 'N2'],
  [340, 'P'], [370, 'E'], [374, 'N1'], [380, 'N2'], [430, 'P'], [466, 'N1'], [471, 'E'],
];
export const DUREE = 480;
export const RANG = { E: 0, P: 1, N1: 2, N2: 3, N3: 4 };
export const NOMS = { E: 'Éveil', P: 'Paradoxal', N1: 'N1', N2: 'N2', N3: 'N3' };

// Tracé en marches d'escalier. x : 0 à 480, y : rang × pas.
export function trace(pas = 20, segs = SEGMENTS, duree = DUREE) {
  let d = '';
  segs.forEach(([t, s], i) => {
    const y = RANG[s] * pas;
    d += i ? `H${t}V${y}` : `M${t} ${y}`;
  });
  return d + `H${duree}`;
}
export function episodes(stade, segs = SEGMENTS, duree = DUREE) {
  return segs.map(([t, s], i) => [t, (segs[i + 1]?.[0] ?? duree), s]).filter((e) => e[2] === stade);
}
