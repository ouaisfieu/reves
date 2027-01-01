// Petites fonctions partagées par les outils.
export const $ = (s, e = document) => e.querySelector(s);
export const $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const el = (t, p = {}, ...enfants) => { const { data, ...r } = p, n = Object.assign(document.createElement(t), r); Object.assign(n.dataset, data); n.append(...enfants.flat().filter((x) => x != null)); return n; };
export const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
export const nb = (n, d = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
export const pct = (x, d = 0) => `${nb(x * 100, d)}\u00a0%`;
export const pluriel = (n, un, des = `${un}s`) => `${nb(n)} ${n >= 2 ? des : un}`;
export const heure = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(x / 60)}\u00a0h${x % 60 ? `\u00a0${String(x % 60).padStart(2, '0')}` : ''}`; };
export const duree = (m) => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h}\u00a0h${r ? `\u00a0${String(r).padStart(2, '0')}` : ''}` : `${r}\u00a0min`; };
export const lire = (k, d = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const oublier = (k) => { try { localStorage.removeItem(k); } catch { /* rien à effacer */ } };
