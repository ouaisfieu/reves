import { $, $$ } from './base.js';
const T = $('.th-table'), a = $('#th-a'), b = $('#th-b'), tout = $('#th-tout'); $('#th-form').hidden = false;
const maj = () => { const on = tout.getAttribute('aria-pressed') === 'true', choix = new Set([a.value, b.value]); T.classList.toggle('deux', !on); $$('[data-th]', T).forEach((c) => c.classList.toggle('cache', !on && !choix.has(c.dataset.th))); };
const param = new URLSearchParams(location.hash.slice(1)); if (param.get('a')) a.value = param.get('a'); if (param.get('b')) b.value = param.get('b');
[a, b].forEach((s) => s.addEventListener('change', () => { tout.setAttribute('aria-pressed', 'false'); maj(); history.replaceState(null, '', `#a=${a.value}&b=${b.value}`); }));
tout.addEventListener('click', () => { tout.setAttribute('aria-pressed', tout.getAttribute('aria-pressed') !== 'true'); maj(); }); maj();
