/* Яндекс Метрика для artfcts.ru (08.12.2026). С 16.12.2026 единственный счётчик сайта.
 * Cookies: Метрика запускается только после «Принять» в окне согласия (как на birdtold.ru);
 * выбор хранится в браузере 12 месяцев, «Настройки cookies» в подвале открывают окно снова.
 * Приватность: в адресах экранов лежат коды и ключи групп (#group-<код>, #group-t.<код>.<ключ>),
 * в параметрах поиска — запросы. Поэтому:
 *  - Метрика не пишет адрес сама (defer, trackHash выключен), просмотр шлём сами: путь + только метки utm и yclid + имя экрана;
 *  - без Вебвизора, карты кликов и внешних ссылок (в ссылках на чат-боты может лежать текст запроса);
 *  - любое событие сайта (имя через дефис), параметры только короткие идентификаторы, поля с текстом (question, answer, comment, code, key, url, q) отрезаются;
 *  - Метрика при запуске сама шлёт полный адрес страницы (проверено 08.12), а в запрос цели — текущий адрес.
 *    Поэтому запускаем её только на безопасном адресе (не экран группы, в адресе только метки utm, yclid, ysclid, erid
 *    и фильтры каталога), а на экранах группы цели не шлём. Пришёл по ссылке группы — Метрика стартует на следующем экране. */
(function () {
  var ID = 114954358; // счётчик «Артефакты» (artfcts.ru), создан 08.12.2026; 0 — Метрика выключена
  if (!ID || location.hostname !== 'artfcts.ru') return;

  // экраны приложения: то же сокращение, что у события Umami «view» в v6.js
  function screen(hash) {
    var r = String(hash || '').replace(/^#/, '').split('?')[0];
    if (!r) return '';
    if (/^group/.test(r)) return 'group';
    if (/^(term|glossary)-/.test(r)) return 'term';
    return r.replace(/[^a-z0-9.-]/gi, '').slice(0, 60);
  }
  var base = location.origin + location.pathname, last = '';
  function url(r) { return base + location.search + (r && r !== 'home' ? '#' + r : ''); }

  var ALLOW = /^(utm_(source|medium|campaign|content|term)|yclid|ysclid|erid)$/;
  function safe() {
    if (/^#group/.test(location.hash)) return false;
    var hq = location.hash.split('?')[1] || '';
    return hq.split('&').every(function (p) { return !p || /^(for|set)=[\w.,-]*$/.test(p); }) &&
      location.search.replace(/^\?/, '').split('&').every(function (p) { return !p || ALLOW.test(p.split('=')[0]); });
  }
  var on = false;
  function start() {
    if (on || !safe()) return;
    on = true; // safe(): в location.search только разрешённые метки
    (function (m, e, t, r, i, k, a) { m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); }; m[i].l = 1 * new Date(); k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a); })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    ym(ID, 'init', { defer: true, trackHash: false, webvisor: false, clickmap: false, trackLinks: false, accurateTrackBounce: false, ecommerce: false });
    // первый просмотр: с UTM (по ним Метрика считает источник визита), referer — только внешний сайт
    last = url(screen(location.hash));
    ym(ID, 'hit', last, { title: document.title, referer: document.referrer && document.referrer.indexOf(location.origin) !== 0 ? document.referrer : '' });
  }

  // ===== Согласие на cookies =====
  var KEY = 'art:cookies', DAYS = 365, box = null;
  function choice() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && Date.now() - c.at < DAYS * 864e5 ? c.v : null; } catch (e) { return null; }
  }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify({ v: v, at: Date.now() })); } catch (e) {} }
  function hide() { if (box) box.remove(); box = null; }
  function show() {
    if (box || !document.body) return;
    box = document.createElement('div');
    box.className = 'v6-cookie';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Согласие на cookies');
    box.innerHTML = '<p>Мы используем cookies и Яндекс Метрику, чтобы видеть, какие задания открывают и откуда приходят. Ваши тексты и экран не записываются. Если откажетесь, сайт работает так же. <a href="/privacy/#статистика-посещений">Подробнее</a></p>' +
      '<div class="v6-btns"><button type="button" class="v6b is-accent is-sm" data-c="yes">Принять</button><button type="button" class="v6b is-soft is-sm" data-c="no">Отклонить</button></div>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-c]');
      if (!b) return;
      var v = b.getAttribute('data-c');
      save(v); hide();
      if (v === 'yes') start(); else if (on) location.reload(); // счётчик уже работал на этой странице — перезагрузить без него
    });
    document.body.appendChild(box);
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-cookie-settings]');
    if (el) { e.preventDefault(); show(); }
  });
  var c = choice();
  if (c === 'yes') start();
  else if (!c) { if (document.body) show(); else document.addEventListener('DOMContentLoaded', show); }

  // События в Метрику (16.12.2026, Umami и GoatCounter сняты): любое событие сайта, кроме просмотров (их считает ymView).
  // Параметры — только короткие значения [\w.-] и без полей со свободным текстом или кодами групп:
  // в политике данных обещано, что тексты, коды и ключи групп в Метрику не уходят.
  var DROP = { url: 1, question: 1, q: 1, answer: 1, comment: 1, code: 1, key: 1 };
  window.ymView = function (hash) {
    if (!on) { if (choice() === 'yes') start(); return; }
    var u = url(screen(hash));
    if (u === last) return;
    ym(ID, 'hit', u, { title: document.title, referer: last });
    last = u;
  };
  window.ymGoal = function (name, data) {
    if (!on || !safe() || name === 'view' || !/^[a-z][a-z0-9-]{1,40}$/.test(String(name))) return;
    var p = {};
    if (data && typeof data === 'object') Object.keys(data).forEach(function (k) {
      var v = data[k];
      if (!DROP[k] && /^[a-z]\w{0,20}$/i.test(k) && v != null && /^[\w.-]{1,60}$/.test(String(v))) p[k] = String(v);
    });
    ym(ID, 'reachGoal', name, p);
  };
})();
