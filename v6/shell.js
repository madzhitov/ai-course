/* Шапка и подвал Артефактов (v6/shell/*.html) — одно поведение для приложения и статичных страниц.
   Ссылки с data-app — обычные адреса. В приложении клик перехватывается и открывает раздел без перезагрузки,
   на статичных страницах ссылка просто ведёт в приложение. Правило #2.10 в CLAUDE.md. */
(function () {
  'use strict';
  const isStatic = () => document.body.classList.contains('v6-static');
  const inApp = () => !isStatic() && window.V6;
  const menu = () => document.getElementById('v6-menu');
  const burger = () => document.getElementById('v6-burger');
  function setMenu(open) {
    const m = menu(), b = burger();
    if (m) m.classList.toggle('is-open', open);
    if (b) b.setAttribute('aria-expanded', String(open));
  }
  const track = (name, from) => { if (typeof window.umTrack === 'function') window.umTrack(name, { from }); };
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-track]');
    if (t) track(t.dataset.track, 'footer');
    const a = e.target.closest && e.target.closest('[data-app]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    const k = a.dataset.app;
    if (k === 'menu') {
      e.preventDefault();
      if (inApp() && typeof window.V6.toggleMenu === 'function') window.V6.toggleMenu();
      else setMenu(!(menu() && menu().classList.contains('is-open')));
      return;
    }
    setMenu(false);
    if (k === 'alesha') track('alyosha-open', a.dataset.from || 'header');
    if (!inApp()) return; // статичная страница: обычный переход по адресу
    e.preventDefault();
    if (k === 'home') window.openStaticPage('home');
    else if (k === 'alesha') window.aleshaToggle();
    else if (k === 'search') window.openSearchOverlay();
    else if (k === 'dict') window.V6.openDict();
    else if (k === 'ktools') window.V6.route('knowledge-tools');
    else if (k.startsWith('page:')) window.openStaticPage(k.slice(5));
    else window.V6.open(k);
  });
  // На статичной странице подсветить раздел в шапке по адресу
  function markActive() {
    if (!isStatic()) return;
    const p = location.pathname;
    const nav = /\/pochitat\//.test(p) ? 'reads' : /\/lessons\//.test(p) ? 'paths' : /\/zadaniya\//.test(p) ? 'tasks'
      : /\/(znaniya|slovar|metody|kalkulyatory|tools|instrumenty)\//.test(p) ? 'knowledge' : '';
    if (!nav) return;
    document.querySelectorAll(`.v6h-nav a[data-nav="${nav}"], #v6-menu a[data-nav="${nav}"]`).forEach((a) => { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', markActive); else markActive();
})();

/* Тема (04.12.2026): по умолчанию светлая, кнопка в подвале включает тёмную; выбор хранится в localStorage «art:theme». */
(function () {
  'use strict';
  var KEY = 'art:theme', root = document.documentElement;
  var sys = function () { return 'light'; };  // по умолчанию светлая (решение 04.12), тёмная только по кнопке
  var cur = function () { var t = root.getAttribute('data-theme'); return t === 'dark' || t === 'light' ? t : sys(); };
  var MOON = '<path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/>';
  var SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  // рисунки в линию: тёмные копии лежат в v6/art/dark/ с теми же именами (make_dark_art.py)
  var ART = /(^|\/)v6\/art\/(?!dark\/)([^?#]+\.svg)/, DARKART = /(^|\/)v6\/art\/dark\/([^?#]+\.svg)/;
  function swap(img, dark) {
    var s = img.getAttribute('src'); if (!s) return;
    var n = dark ? s.replace(ART, '$1v6/art/dark/$2') : s.replace(DARKART, '$1v6/art/$2');
    if (n !== s) img.setAttribute('src', n);
  }
  function swapAll(root) {
    var dark = cur() === 'dark', list = (root || document).querySelectorAll ? (root || document).querySelectorAll('img[src*="v6/art/"]') : [];
    for (var i = 0; i < list.length; i++) swap(list[i], dark);
    if (root && root.tagName === 'IMG') swap(root, dark);
  }
  new MutationObserver(function (ms) {
    if (cur() !== 'dark') return;
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var nd = ms[i].addedNodes[j]; if (nd.nodeType === 1) swapAll(nd); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  function paint() {
    swapAll();
    var b = document.getElementById('v6-theme'); if (!b) return;
    var dark = cur() === 'dark', label = dark ? 'Светлая тема' : 'Тёмная тема';
    b.setAttribute('aria-label', label);
    b.querySelector('svg').innerHTML = dark ? SUN : MOON;
    b.querySelector('span').textContent = label;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#v6-theme'); if (!b) return;
    var next = cur() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (_) {}
    paint();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
})();

/* Анимация логотипа «Своя буква» (04.12.2026): крупно в начале «Что это», клик проигрывает заново.
   В шапке не играет: в мелком размере не читается (решение Руслана 04.12). SVG — v6/brand/logo-anim*.svg, исходник — ветка codex/logo-f. */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.v6-logo-stage'); if (!b) return;
  var img = b.querySelector('img'); if (!img) return;
  var dark = document.documentElement.getAttribute('data-theme') === 'dark';
  img.src = img.getAttribute('src').replace(/logo-anim(-dark)?\.svg.*$/, 'logo-anim' + (dark ? '-dark' : '') + '.svg?r=' + Date.now());
});

/* Логотип в подвале и в загрузке (05.12.2026, прототип):
   подвал — анимация играет один раз, когда подвал появился на экране (всегда тёмная версия: подвал тёмный);
   загрузка — слово собирается в «ф» и обратно по кругу, пока раздел грузится. При «меньше движения» SVG сам стоит. */
(function () {
  var base = function (img) { return img.getAttribute('src').replace(/\?.*$/, ''); };
  var play = function (img, file) { img.src = base(img).replace(/logo-anim(-dark)?\.svg$/, file) + '?r=' + Date.now(); };
  function footer() {
    var img = document.querySelector('.v6f-logo'); if (!img || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); play(img, 'logo-anim-dark.svg'); } }, { threshold: 0.9 });
    io.observe(img);
  }
  setInterval(function () {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.querySelectorAll('.v6-load-logo').forEach(function (img) {
      var t = +img.dataset.t || 0; if (Date.now() - t < 3500) return;
      img.dataset.t = Date.now(); play(img, dark ? 'logo-anim-dark.svg' : 'logo-anim.svg');
    });
  }, 250);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', footer); else footer();
})();
