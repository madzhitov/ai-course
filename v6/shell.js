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
    if (t) track(t.dataset.track, t.closest('footer') ? 'footer' : 'page');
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
    else if (k === 'group') window.V6.openX('group', '', 'header');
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
    document.querySelectorAll(`.v6h-nav a[data-nav="${nav}"], .v6h-tools a[data-nav="${nav}"], #v6-menu a[data-nav="${nav}"]`).forEach((a) => { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); });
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

/* Логотип в подвале (05.12.2026): анимация «Своя буква» играет, когда подвал появился на экране,
   и повторяется с паузой 4 с, пока подвал виден (07.12). SVG берём один раз и перезапускаем из памяти,
   без новых запросов. Запятая после слова гаснет вместе с буквами. При «меньше движения» не играет. */
(function () {
  var PASS = 3200, PAUSE = 4000;
  function footer() {
    var img = document.querySelector('.v6f-logo'); if (!img || !('IntersectionObserver' in window)) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var lock = img.closest('.v6f-lock'), svg = null, url = null, timer = null, seen = false;
    function play() {
      if (!svg) return;
      var u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      img.src = u; if (url) URL.revokeObjectURL(url); url = u;
      if (lock) { lock.classList.remove('is-run'); void lock.offsetWidth; lock.classList.add('is-run'); }
      timer = setTimeout(function () { if (seen) play(); else timer = null; }, PASS + PAUSE);
    }
    fetch(img.getAttribute('src')).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
      svg = t; if (seen && !timer) play();
    }).catch(function () {});
    new IntersectionObserver(function (en) {
      seen = en[0].isIntersecting;
      if (seen && !timer) play();
    }, { threshold: 0.9 }).observe(img);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', footer); else footer();
})();
