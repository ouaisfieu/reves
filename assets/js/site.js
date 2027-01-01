// Comportements communs : thème, recherche, notes volantes, infobulles, filtres. Aucune dépendance.
(() => {
  const D = document, H = D.documentElement, racine = H.dataset.racine || '';
  const $ = (s, e = D) => e.querySelector(s), $$ = (s, e = D) => [...e.querySelectorAll(s)];
  const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’]/g, "'").toLowerCase();
  const el = (t, p = {}, ...e) => { const n = Object.assign(D.createElement(t), p); n.append(...e); return n; };

  /* Thème */
  $('[data-theme-bascule]')?.addEventListener('click', () => {
    const sombre = H.dataset.theme ? H.dataset.theme === 'sombre' : matchMedia('(prefers-color-scheme: dark)').matches;
    H.dataset.theme = sombre ? 'clair' : 'sombre';
    try { localStorage.setItem('reves-theme', H.dataset.theme); } catch { /* stockage refusé : le choix vaut pour cette page */ }
  });

  /* Recherche */
  const dlg = $('#recherche'), champ = $('#q'), sortie = $('#resultats');
  let index, chargement;
  const charger = () => (chargement ??= fetch(`${racine}assets/index-recherche.json`).then((r) => r.json()).then((j) => { index = j.map((e) => ({ ...e, pt: plat(e.t), ps: plat(e.s), px: plat(e.x) })); }).catch(() => { chargement = null; sortie.replaceChildren(el('p', { textContent: 'La recherche n’a pas pu se charger. Vérifiez la connexion, puis réessayez.' })); }));
  const ouvrir = () => { dlg.showModal(); champ.select(); charger().then(chercher); };
  $$('[data-recherche]').forEach((b) => b.addEventListener('click', ouvrir));
  D.addEventListener('keydown', (e) => {
    if ((e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) && !dlg.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(D.activeElement?.tagName)) { e.preventDefault(); ouvrir(); }
  });
  function surligner(texte, mots) {
    const p = plat(texte), f = D.createDocumentFragment();
    if (p.length !== texte.length) { f.append(texte); return f; }
    let i = 0;
    while (i < texte.length) {
      let m = -1, l = 0;
      for (const w of mots) { const k = p.indexOf(w, i); if (k >= 0 && (m < 0 || k < m)) { m = k; l = w.length; } }
      if (m < 0) break;
      f.append(texte.slice(i, m), el('mark', { textContent: texte.slice(m, m + l) })); i = m + l;
    }
    f.append(texte.slice(i)); return f;
  }
  function chercher() {
    if (!index) return;
    const mots = plat(champ.value).split(/[^\p{L}\p{N}]+/u).filter((m) => m.length > 1);
    if (!mots.length) { sortie.replaceChildren(el('p', { textContent: 'Essayez « poursuite », « Artémidore », « bêtabloquant » ou « Inception ».' })); return; }
    const res = [];
    for (const e of index) {
      let n = 0;
      for (const m of mots) {
        const t = e.pt.indexOf(m), s = e.ps.indexOf(m), x = e.px.indexOf(m);
        if (t < 0 && s < 0 && x < 0) { n = 0; break; }
        n += (t === 0 ? 60 : t > 0 ? 40 : 0) + (s >= 0 ? 22 : 0) + (x >= 0 ? 6 + Math.min(6, e.px.split(m).length - 1) : 0);
      }
      if (n) res.push([n * (e.g === 'Référence' ? 0.35 : e.g === 'Article' && !e.s ? 1.25 : 1), e]);
    }
    res.sort((a, b) => b[0] - a[0]);
    const vus = {}, garde = res.filter(([, e]) => (vus[e.u.split('#')[0]] = (vus[e.u.split('#')[0]] || 0) + 1) <= 3).slice(0, 24);
    sortie.replaceChildren(el('p', { textContent: garde.length ? `${res.length} passage${res.length > 1 ? 's' : ''}${res.length > garde.length ? `, les ${garde.length} plus proches` : ''}` : 'Rien trouvé. Essayez un mot plus court ou un synonyme.' }), ...garde.map(([, e]) => {
      const d = Math.max(0, e.px.indexOf(mots[0]) - 60), i = d && e.x.indexOf(' ', d) + 1, ext = (i ? '…' : '') + e.x.slice(i, i + 190) + (e.x.length > i + 190 ? '…' : '');
      const a = el('a', { href: racine + e.u }), t = el('strong'), x = el('span');
      t.append(surligner(e.s && e.g === 'Article' ? e.s : e.t, mots)); x.append(surligner(ext, mots));
      a.append(t, el('em', { textContent: e.s && e.g === 'Article' ? e.t : e.g }), x);
      a.addEventListener('click', () => dlg.close()); return a;
    }));
  }
  champ?.addEventListener('input', chercher);
  dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  $('form', dlg || D)?.addEventListener('submit', (e) => { if (e.submitter) return; e.preventDefault(); $('a', sortie)?.click(); });
  dlg?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); dlg.close(); return; }
    if (e.key === 'Enter' && D.activeElement === champ) { e.preventDefault(); $('a', sortie)?.click(); }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const l = [champ, ...$$('a', sortie)], i = l.indexOf(D.activeElement); e.preventDefault();
    l[Math.min(l.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });

  /* Références en note volante : le lien reste un vrai lien vers la liste */
  let note, appel;
  const fermer = () => { note?.remove(); note = null; appel?.removeAttribute('aria-describedby'); };
  D.addEventListener('click', (e) => {
    const a = e.target.closest('.appel a');
    if (!a) { if (note && !note.contains(e.target)) fermer(); return; }
    const cible = $(a.hash); if (!cible || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); const deja = appel === a && note; fermer(); if (deja) return;
    appel = a; note = el('div', { className: 'note-volante', id: 'note-volante' }); note.innerHTML = cible.innerHTML;
    note.append(' ', el('a', { href: a.hash, textContent: 'Voir la liste', onclick: () => setTimeout(fermer) }));
    a.setAttribute('aria-describedby', 'note-volante'); D.body.append(note);
    const r = a.getBoundingClientRect(), l = note.offsetWidth, h = note.offsetHeight;
    note.style.left = `${Math.max(16, Math.min(innerWidth - l - 16, r.left - l / 2)) + scrollX}px`;
    note.style.top = `${(r.bottom + h + 12 > innerHeight && r.top > h + 12 ? r.top - h - 8 : r.bottom + 8) + scrollY}px`;
  });
  D.addEventListener('keydown', (e) => { if (e.key === 'Escape' && note) { const a = appel; fermer(); a.focus(); } });

  /* Infobulles des figures */
  let bulle;
  const montrer = (c, x, y) => {
    bulle ??= D.body.appendChild(el('div', { className: 'infobulle', role: 'status' }));
    bulle.hidden = false; bulle.textContent = c.dataset.info;
    const l = bulle.offsetWidth, h = bulle.offsetHeight;
    bulle.style.left = `${Math.max(8, Math.min(innerWidth - l - 8, x - l / 2))}px`; bulle.style.top = `${y - h - 14 < 4 ? y + 18 : y - h - 14}px`;
  };
  D.addEventListener('pointermove', (e) => { const c = e.target.closest?.('[data-info]'); if (c) montrer(c, e.clientX, e.clientY); else if (bulle) bulle.hidden = true; });
  D.addEventListener('focusin', (e) => { const c = e.target.closest?.('[data-info]'); if (c && c.matches(':focus-visible')) { const r = c.getBoundingClientRect(); montrer(c, r.left + r.width / 2, r.top); } });
  D.addEventListener('focusout', () => { if (bulle) bulle.hidden = true; });
  addEventListener('scroll', () => { if (bulle) bulle.hidden = true; }, { passive: true });

  /* Filtres des listes */
  const filtre = $('[data-filtre]'), genres = $$('[data-genre]');
  const filtrer = () => {
    const mots = plat(filtre?.value || '').split(/\s+/).filter(Boolean), actifs = new Set(genres.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => `c-${b.dataset.genre}`));
    $$(filtre?.dataset.filtre || '.chrono li').forEach((l) => { const t = (l.dataset.plat ??= plat(l.textContent)); l.hidden = !(mots.every((m) => t.includes(m)) && (!genres.length || actifs.has(l.className))); });
    $$('.gloss-l,.ency section').forEach((s) => { s.hidden = !$('div:not([hidden]),li:not([hidden])', s); });
  };
  filtre?.addEventListener('input', filtrer);
  genres.forEach((b) => b.addEventListener('click', () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); filtrer(); }));
  const az = $('[data-tri-az]');
  az?.addEventListener('click', () => {
    const ency = $('.ency'), on = az.getAttribute('aria-pressed') !== 'true'; az.setAttribute('aria-pressed', on);
    const cle = (l) => plat($('strong', l).textContent).replace(/^(le |la |les |l'|un |une |des )/, '');
    const tous = $$('li', ency); tous.forEach((l, i) => (l.dataset.rang ??= i));
    if (on) { ency.classList.add('az'); const ol = $('ol', ency); tous.sort((a, b) => cle(a).localeCompare(cle(b), 'fr')).forEach((l) => ol.append(l)); }
    else { ency.classList.remove('az'); tous.sort((a, b) => a.dataset.rang - b.dataset.rang).forEach((l) => $(`#partie-${l.dataset.partie} ol`).append(l)); }
    filtrer();
  });

  /* Sommaire de l'article : section en cours */
  const liens = $$('.art-rail li a');
  if (liens.length && 'IntersectionObserver' in window) {
    const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) liens.forEach((l) => (l.hash === `#${e.target.id}` ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'))); }), { rootMargin: '0px 0px -70% 0px' });
    $$('.texte h2[id]').forEach((h) => o.observe(h));
  }

  /* Lecture hors connexion */
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(`${racine}sw.js`, { scope: racine || './' }).catch(() => {});
})();
