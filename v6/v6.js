/* Артефакты v6 · этап 1а — каркас, главная A–F, роли, задачи, Пути, Знания.
   Бриф и данные: v6-brief/ (родительский репозиторий). Данные сайта — site/v6/data/*.json.
   Подхватывает функции index.html (LESSONS, findLesson, isCompleted, resumeLesson, openLesson,
   aleshaToggle, umTrack, CHANGELOG …) только в момент вызова. V6.install() зовётся из index.html
   после основного скрипта и до разбора адреса. */
(function () {
  'use strict';
  const KEY = { brandStage: 'v6-brand-stage', role: 'v6-role', channels: 'v6-channels', last: 'v6-last-visit', activity: 'v6-last-activity', units: 'v6-units', notes: 'v6-notes', dates: 'v6-done-dates', tgOffer: 'v6-tg-offer', checks: 'v6-checks', tryHome: 'v6-try', tryVar: 'v6-try-var' };
  const jget = (k) => { try { return JSON.parse(ls.get(k) || '{}') || {}; } catch (_) { return {}; } };
  const jset = (k, v) => ls.set(k, JSON.stringify(v));
  const LONG_AWAY_DAYS = 21;
  // ?v=<хеш> из собственного src (ставит stamp_assets.sh): тот же ключ сбрасывает кеш данных
  const VQ = ((document.currentScript && document.currentScript.src.match(/[?&]v=([0-9a-f]+)/)) || [])[1];
  // на проде (DATA_JS из index.html) — сжимаемые копии *.json.js, см. split_lessons.js
  const dataUrl = (f) => 'v6/data/' + f + (typeof DATA_JS !== 'undefined' && DATA_JS ? '.js' : '') + (VQ ? '?v=' + VQ : '');
  const CHEV = '<svg class="v6-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* приватный режим */ } },
  };
  const e = (s) => esc(s == null ? '' : s);
  const track = (n, d) => { try { umTrack(n, d || {}); } catch (_) {} };
  const lessonArg = (id) => /^\d+$/.test(String(id)) ? String(id) : `'${id}'`;
  const lessonOf = (id) => findLesson(/^\d+$/.test(String(id)) ? Number(id) : String(id));
  const done = (id) => isCompleted(/^\d+$/.test(String(id)) ? Number(id) : String(id));
  const mins = (id) => { const l = lessonOf(id); return l && l.duration ? `${l.duration} мин` : ''; };
  // порядок уроков роли: сначала без кода (данные roles.json идут по номерам, не по смыслу)
  const RANK = { e: 0, i: 1, c: 2, p: 4 };
  const rank = (id) => /^\d+$/.test(String(id)) ? 3 : (RANK[String(id)[0]] ?? 5);
  const byNoCode = (ids) => [...ids].sort((a, b) => rank(a) - rank(b));
  const lessonProgress = () => Object.keys(progress || {}).some((k) => progress[k] === true);
  const anyProgress = () => lessonProgress() || Object.keys(jget(KEY.units)).length > 0 || jget(KEY.activity).kind === 'lesson';

  // строка списка как в макете: номер · название · справа счётчик/статус; кликается вся строка
  function rowList(items) {
    return `<div class="v6-list">${items.map((it) => {
      const inner = `<span class="n">${e(it.n)}</span><span class="t">${e(it.t)}</span><span class="c">${e(it.c || '')}</span>`;
      return it.on ? `<a class="v6-li${it.now ? ' is-now' : ''}${it.done ? ' is-done' : ''}" href="#" onclick="${it.on}; return false;">${inner}</a>`
        : `<span class="v6-li is-off">${inner}</span>`;
    }).join('')}</div>`;
  }
  const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  // иллюстрации в мире Алёши (SVG, линия, 04.12.2026; исходники — ветка claude/alesha-concepts). WebP — только не перерисованный резерв
  const ART_WEBP = new Set(['icon-znaniya', 'role-product']);
  const artSrc = (name) => `v6/art/${name}.${ART_WEBP.has(name) ? 'webp' : 'svg'}`;
  const art = (name, cls) => `<div class="v6-art${cls ? ' ' + cls : ''}" aria-hidden="true"><img src="${artSrc(name)}" alt="" loading="lazy"></div>`;

  // ---------- данные ----------
  let D = null, loading = null;
  function load() {
    if (D) return Promise.resolve(D);
    if (typeof fetch !== 'function') return Promise.reject(new Error('no fetch'));
    if (!loading) {
      const get = (f) => fetch(dataUrl(f + '.json')).then((r) => r.ok ? r.json() : Promise.reject(new Error(f + ' ' + r.status)));
      loading = Promise.all(['roles', 'paths', 'tasks', 'units', 'resources', 'frameworks', 'material-dates', 'koloda'].map(get)).then(([roles, paths, tasks, units, resources, frameworks, dates, koloda]) => {
        const allTasks = {};
        tasks.groups.forEach((g) => (g.directions || []).forEach((d) => (d.tasks || []).forEach((t) => {
          allTasks[t.id] = Object.assign({ group: g.id, direction: d }, t);
        })));
        const unitTask = (ref) => (units.units.find((u) => u.id === ref) || {}).task;
        paths.rolePaths.forEach((rp) => (rp.stages || []).forEach((st) => {
          st.tasks = [...new Set((st.steps || []).filter((x) => x.kind === 'unit').map((x) => unitTask(x.ref)).filter(Boolean))];
        }));
        D = { koloda, materialDates: dates.pages, roles: roles.roles, paths, groups: tasks.groups, units: units.units, tasks: allTasks, resources: resources.resources, fw: frameworks.cards, fwMerged: frameworks.merged || {} };
        return D;
      }).catch((err) => { loading = null; throw err; });
    }
    return loading;
  }
  const role = (id) => D.roles.find((r) => r.id === id);
  // У группы «ИИ-практика» своей роли нет: её задания живут в роли «Для себя»
  // группа задания → страница аудитории (26.11): рабочие группы ведут в «Для работы»
  const groupRole = (g) => ({ seller: 'work', marketing: 'work', product: 'work', teacher: 'teacher', student: 'student', self: 'self', ai: 'self', pro: 'work' }[g] || '');
  const unitsOf = (taskId) => D.units.filter((u) => u.task === taskId);
  // задача «сделана» в 1а = пройден урок-основа хотя бы одного способа (юниты появятся на этапе 2)
  const taskDone = (taskId) => unitsOf(taskId).some((u) => (jget(KEY.units)[u.id] || {}).result === 'yes' || (u.fromLesson && done(u.fromLesson)));
  const taskReady = (taskId) => unitsOf(taskId).some((u) => u.status === 'from-lesson' || u.status === 'ready');
  const taskMins = (taskId) => { const u = unitsOf(taskId).find((x) => x.minutes); return u ? `${u.minutes} мин` : ''; };

  const unitById = (id) => D.units.find((u) => u.id === id);
  const stepDone = (st) => { const u = st.kind === 'unit' && unitById(st.ref); return !!(u && ((jget(KEY.units)[u.id] || {}).result === 'yes' || (u.fromLesson && done(u.fromLesson)))); };
  const stepGo = (st) => {
    if (st.kind === 'page' && st.ref === 'neyroseti-bez-vpn') return "location.href='/tools/neyroseti-bez-vpn/'";
    const u = st.kind === 'unit' && unitById(st.ref);
    if (hasSteps(u)) return `V6.openUnit('${u.id}','path')`;
    if (u && u.fromLesson && lessonOf(u.fromLesson) && lessonOf(u.fromLesson).content) return `V6.openTask('${u.task}','seller-path')`;
    if (st.kind === 'framework' && fwById(st.ref)) return `V6.openFw('${st.ref}','path')`;
    return null;
  };

  // ---------- фреймворки (v6-brief/frameworks: каталог 79 карточек, полные — full: true) ----------
  const fwById = (id) => D.fw.find((c) => c.id === id) || D.fw.find((c) => c.id === (D.fwMerged || {})[id]); // слитые карточки (15.12) открывают ту, куда их влили
  const EXEC = ['промпт', 'инструмент', 'калькулятор', 'шаблон', 'чек-лист'];
  const GROUP_T = { 'E-commerce и селлер (авторский блок)': 'E-commerce и селлер', 'ИИ-практика: четыре книги': 'ИИ-практика' };
  const AI_ROLES = ['creator', 'self', 'specialist'];
  const fwSort = (a, b) => (!!b.full - !!a.full) || ((a.firstWaveOrder || 99) - (b.firstWaveOrder || 99)) || a.title.localeCompare(b.title, 'ru');
  const roleName = (id) => id === 'all' ? 'Все роли' : ((role(id) || {}).title || id);
  // словарь «для кого» в справочнике (26.11): те же слова, что в колоде и каталоге
  const FW_FOR = { seller: 'Продажи онлайн', marketing: 'Маркетинг', product: 'Продукт и проекты', project: 'Продукт и проекты', owner: 'Для работы', all: 'Для всех' };
  const fwFor = (rs) => [...new Set((rs || []).map((r) => FW_FOR[r] || roleName(r)))];
  const fwMatch = (c, r) => !r || (c.roles || []).includes(r) || (c.roles || []).includes('all') || (r === 'product' && (c.roles || []).includes('project'));
  // сначала методы из задач самой роли (у продакта — product.*, а не маркетинговые из первой волны)
  const fwOfRole = (rid) => {
    const grp = (role(rid) || {}).taskGroup;
    const own = (c) => (grp && c.task && c.task.startsWith(grp + '.') ? 0 : 1);
    return D.fw.filter((c) => (c.roles || []).includes(rid) || (AI_ROLES.includes(rid) && (c.roles || []).includes('all'))).sort((a, b) => own(a) - own(b) || fwSort(a, b));
  };
  const fwOfTask = (t) => D.fw.filter((c) => c.task === t.id || c.task === t.direction.id || (c.tasks || []).includes(t.id) || (c.alsoIn || []).includes(t.direction.id)).sort(fwSort);
  const fwTags = (c) => `<span class="v6-tags">${c.label ? `<span class="v6t${c.label === 'авторский' ? '' : ' is-grey'}">${e(c.label)}</span>` : ''}${EXEC.includes(c.executorHint) || (c.executor && c.executor.kind) ? `<span class="v6t is-grey">${e(c.executor ? { calculator: 'калькулятор', prompt: 'промпт' }[c.executor.kind] || c.executorHint : c.executorHint)}</span>` : ''}</span>`;
  function fwTile(c, from) {
    const req = (c.requires || []).map(fwById).filter(Boolean)[0];
    return `<a class="v6-fw" href="#fw-${e(c.id)}" onclick="V6.openFw('${e(c.id)}','${from}'); return false;">${fwTags(c)}<span class="v6-fw-t">${e(c.title)}</span><span class="v6-fw-p">${e(c.solves)}</span>
      <span class="v6-fw-m"><span>${fwFor(c.roles).map(e).join(' · ')}</span>${req ? `<span class="s">сначала: ${e(req.title)}</span>` : ''}${c.full ? '' : '<span class="s">карточка пишется</span>'}</span></a>`;
  }
  const fwGrid = (cards, from) => `<div class="v6-fwgrid">${cards.map((c) => fwTile(c, from)).join('')}</div>`;
  function methodsBlock(rid, title) {
    const cards = fwOfRole(rid);
    if (!cards.length) return '';
    return `<section class="v6-sec"><div class="v6-sec-head is-split"><h2 class="v6-h2">${title || 'Методы роли'}</h2><a class="v6-more" href="#knowledge" onclick="V6.openKnowledge('${AI_ROLES.includes(rid) ? 'all' : rid}'); return false;">Все методы роли · ${cards.length} →</a></div>${fwGrid(cards.slice(0, 4), 'role')}</section>`;
  }
  const pn = (n, a, b, c) => n + ' ' + plural(n, a, b, c);
  const plural = (n, a, b, c) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c; };
  const RES_KIND = { template: 'шаблон', checklist: 'чек-лист', calculator: 'калькулятор', tool: 'инструмент', 'prompt-set': 'промпты' };
  const STEP_KIND = { unit: 'задание', framework: 'метод', page: 'страница' };

  // ---------- каркас ----------
  function setPage(on, active) {
    document.body.classList.toggle('v6', on);
    document.querySelectorAll('.v6h-nav a').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === active));
    closeMenu();
  }
  // Правило (Руслан, 24.11): вкладки, фильтры и режимы внутри одной страницы не сбрасывают прокрутку.
  // Наверх — только при переходе на другую страницу. go() решает, та же ли это страница.
  let keepScroll = false, lastRender = null;
  function shell(html) {
    const el = document.getElementById('lesson-content');
    const y = window.scrollY, keep = keepScroll;
    keepScroll = false;
    // держим высоту, пока содержимое догружается, иначе браузер обрежет прокрутку на короткой заглушке
    if (keep) el.style.minHeight = el.offsetHeight + 'px';
    el.innerHTML = `<div class="v6-page">${html}</div>`;
    if (!keep) { el.style.minHeight = ''; window.scrollTo({ top: 0 }); return el; }
    window.scrollTo({ top: y });
    requestAnimationFrame(() => requestAnimationFrame(() => { window.scrollTo({ top: y }); el.style.minHeight = ''; }));
    return el;
  }
  function fail(slotId) {
    const s = document.getElementById(slotId);
    if (s) s.innerHTML = '<p class="v6-lead">Не удалось загрузить данные. Обновите страницу.</p>';
  }
  function go(hash, render, active) {
    currentLessonId = null;
    try { aleshaHide(); } catch (_) {}
    try { closeSidebar(); } catch (_) {}
    setPage(true, active);
    // страница не перезагружается: ссылка шапки или меню остаётся в фокусе и рисует рамку — снимаем
    const fa = document.activeElement;
    if (fa && fa.closest && fa.closest('.v6h, #v6-menu')) fa.blur();
    // новый экран — новая запись истории, чтобы «Назад» возвращал на предыдущий экран сайта (ревью Codex 05.12); тот же адрес — без записи
    // тот же экран с параметрами (#tasks?for=…) — адрес не трогаем: фильтры каталога живут в нём (07.12)
    if (location.hash.split('?')[0] !== '#' + hash) history.pushState(null, '', '#' + hash); else history.replaceState(null, '', location.hash);
    keepScroll = render === lastRender; lastRender = render;
    render();
    view(hash);
  }
  // Umami режет адрес после «#» (data-exclude-hash: в #group-t.<код>.<ключ> лежит ключ преподавателя),
  // поэтому экран приложения шлём событием «view»: только имя экрана, без поиска, кодов и ключей (07.12)
  let lastView = '';
  function view(hash) {
    let r = String(hash || 'home').split('?')[0];
    if (/^group/.test(r)) r = 'group'; else if (/^(term|glossary)-/.test(r)) r = 'term'; else r = r.replace(/[^a-z0-9.-]/gi, '').slice(0, 60);
    if (r === lastView) return; lastView = r;
    track('view', { r });
    try { if (typeof window.ymView === 'function') window.ymView(r); } catch (_) {}
  }
  function toggleMenu() {
    if (!document.body.classList.contains('v6') && typeof toggleSidebar === 'function') { toggleSidebar(); return; }
    const m = document.getElementById('v6-menu'), b = document.getElementById('v6-burger');
    const open = !m.classList.contains('is-open');
    m.classList.toggle('is-open', open);
    b.setAttribute('aria-expanded', open);
  }
  function closeMenu() {
    const m = document.getElementById('v6-menu'), b = document.getElementById('v6-burger');
    if (m) m.classList.remove('is-open');
    if (b) b.setAttribute('aria-expanded', 'false');
  }

  function footer() {
    const f = document.getElementById('site-footer');
    if (!f || f.querySelector('.v6f-in')) return; // подвал уже в разметке из v6/shell/footer.html
    f.className = 'site-footer v6 v6f';
    const a = (on, t) => `<li><a onclick="${on}; return false;" href="#">${t}</a></li>`;
    f.innerHTML = `<div class="v6f-in">
        <div><svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 895 740" class="v6f-mark" aria-hidden="true" focusable="false"><g transform="translate(0 700) scale(1 -1)" fill="currentColor"><path d="M7.2 0 L319.3 700 L479.5 700 L792.1 0 L622.9 0 L366.1 617.6 L430.4 617.6 L173.6 0 Z"/><path d="M163.9 149.8 L206.4 272.7 L855 272.7 L800 149.8 Z"/></g></svg>
<div class="v6f-word">артефакты,<br>а не сертификаты.</div></div>
        <div><p class="v6f-h">Платформа</p><ul>${a("V6.open('tasks')", 'Решения')}${a("V6.open('paths')", 'Обучение')}${a("V6.open('knowledge')", 'Справочник')}${a("V6.ktab('tools')", 'Инструменты')}</ul></div>
        <div><p class="v6f-h">О проекте</p><ul>${a("openStaticPage('about')", 'Что это')}${a("openStaticPage('howto')", 'Как заниматься')}${a("openStaticPage('changelog')", 'Что нового')}${a("openStaticPage('resources')", 'Источники')}</ul></div>
        <div><p class="v6f-h">Помощь</p><ul>${a("openStaticPage('faq')", 'Частые вопросы')}${a('V6.openDict()', 'Словарь')}<li><a href="/tools/neyroseti-bez-vpn/">Нейросети без VPN</a></li></ul></div>
      </div>
      <div class="v6f-bottom"><span>Собирает <a href="https://madzhitov.ru" target="_blank" rel="noopener">Руслан Маджитов</a> · <a href="https://t.me/artefakty_ai" target="_blank" rel="noopener" onclick="umTrack('tg-click', { from: 'footer' })">@artefakty_ai</a> · <a href="/privacy/">Политика данных</a></span>
      <a href="#companies" onclick="V6.open('companies'); return false;">Для бизнеса →</a></div>`;
  }

  // ---------- подбор задачи (поиск, без вызова модели) ----------
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9 ]+/g, ' '); }
  function stems(s) {
    const words = norm(s).split(/\s+/).filter((w) => w.length > 2);
    const meaningful = words.filter((w) => !['хочу', 'нужно', 'нужен', 'сделать', 'написать', 'составить', 'помоги', 'пожалуйста', 'как', 'для', 'мне', 'мой', 'мои'].includes(w));
    return (meaningful.length ? meaningful : words).map((w) => {
      const stem = w.length > 4 ? w.replace(/(иями|ами|ями|ого|ему|ому|ыми|ими|ий|ый|ой|ая|яя|ое|ее|ые|ие|ов|ев|ам|ям|ах|ях|ом|ем|ы|и|а|я|у|ю|е|ь)$/, '') : w;
      return stem.length >= 3 ? stem : w;
    });
  }
  function searchScore(title, query) {
    const words = stems(title);
    return query.reduce((n, q) => n + (words.some((w) => w === q || (q.length >= 5 && w.startsWith(q))) ? 1 : 0), 0);
  }
  function taskSearchButton(t) {
    const units = unitsOf(t.id).filter((u) => hasSteps(u) && !u.review);
    const action = units.length === 1 ? `V6.openUnit('${e(units[0].id)}','search')` : `V6.openTask('${e(t.id)}','search')`;
    return `<button type="button" onclick="${action}"><span>${e(t.title)}</span><span class="v6-meta">${units.length === 1 ? units[0].minutes + ' мин' : 'задача'}</span></button>`;
  }
  function ask(formEl) {
    const input = formEl.querySelector('input');
    const q = input.value.trim();
    const out = formEl.parentNode.querySelector('.v6-results');
    if (!q) { input.focus(); return false; }
    if (!D) { load().then(() => ask(formEl)); return false; } // главная рисует форму до загрузки данных
    track('task-ask', { length: q.length });
    const qs = stems(q);
    const score = (title) => searchScore(title, qs);
    const items = [];
    Object.values(D.tasks).forEach((t) => { if (taskReady(t.id)) items.push({ s: score(t.title) + 0.5, html: taskSearchButton(t) }); });
    [...LESSONS, ...TRACK_LESSONS].filter((l) => l.content).forEach((l) => items.push({ s: score(l.title), html: `<button type="button" onclick="openLesson(${lessonArg(l.id)})"><span>${e(l.title)}</span><span class="v6-meta">урок ${e(l.id)}</span></button>` }));
    const hits = items.filter((x) => x.s >= 1).sort((a, b) => b.s - a.s).slice(0, 6);
    out.hidden = false;
    out.innerHTML = hits.length ? hits.map((x) => x.html).join('')
      : `<p>По этому запросу пока ничего нет. Можно начать с одной из частых задач:</p>${['u-seller-reviews', 'u-seller-description', 'u-unit-economics-channels'].map((id) => { const u = unitById(id); return `<button type="button" onclick="V6.openUnit('${e(id)}','search-empty')"><span>${e(u.title)}</span><span class="v6-meta">${u.minutes} мин</span></button>`; }).join('')}<button type="button" onclick="aleshaToggle()"><span>Спросить Алёшу</span>${CHEV}</button>`;
    track('search', { results: hits.length ? '1+' : '0' });
    return false;
  }


const ROLE_ART = new Set(['creator', 'marketing', 'owner', 'product', 'project', 'self', 'seller', 'specialist', 'student', 'teacher']); // есть role-<id> (svg или резервный webp)
  const roleThumb = (id) => { const n = 'role-' + id; return ROLE_ART.has(id) ? `<span class="v6-role-thumb" aria-hidden="true"><img src="${artSrc(n)}" alt="" loading="lazy"></span>` : '<span class="v6-role-thumb is-empty" aria-hidden="true"></span>'; };

  // ---------- состояния главной (ia/states.md) ----------
  let prevVisit = null;
  function homeState() {
    const any = anyProgress();
    const r = ls.get(KEY.role);
    const away = prevVisit ? (Date.now() - new Date(prevVisit).getTime()) / 864e5 : 0;
    const startDone = [1, 2, 3, 4, 5].every((n) => done(n));
    const beyond = LESSONS.some((l) => l.id > 5 && done(l.id)) || TRACK_LESSONS.some((l) => done(l.id));
    if (any && away > LONG_AWAY_DAYS) return 'E';
    if (r) return 'D';
    if (startDone && !beyond) return 'C';
    if (any) return 'B';
    return 'A';
  }

  function resume(lessonsOnly) {
    if (!lessonsOnly && D) {
      const last = jget(KEY.activity);
      const lesson = last.kind === 'lesson' && lessonOf(last.id);
      if (lesson && lesson.content) return { ...lesson, active: true };
      const entries = Object.entries(jget(KEY.units)).filter(([id]) => hasSteps(unitById(id)))
        .sort((a, b) => (Date.parse(b[1].updatedAt || b[1].date) || 0) - (Date.parse(a[1].updatedAt || a[1].date) || 0));
      const active = entries.find(([, st]) => st.result !== 'yes');
      const u = active ? unitById(active[0]) : entries.length ? nextUnit(unitById(entries[0][0])) : null;
      if (u) return { ...u, unit: true, active: !!active, step: active ? Math.min((active[1].step || 0) + 1, u.steps.length) : 1 };
    }
    const l = resumeLesson();
    return l || lessonOf(1);
  }
  const resumeAction = (r, from) => r.unit ? `V6.openUnit('${e(r.id)}','${from}')` : `openLesson(${lessonArg(r.id)})`;
  const resumeLabel = (l) => typeof l.id === 'number' ? `Урок ${l.id}. ${l.title}` : l.title;

  function nextSellerTask() {
    const stages = (D.paths.rolePaths.find((p) => p.role === 'seller') || { stages: [] }).stages;
    for (const st of stages) for (const id of st.tasks) if (!taskDone(id) && taskReady(id)) return D.tasks[id];
    return null;
  }






  const askForm = (id) => `<form class="v6-ask" onsubmit="return V6.ask(this)" role="search">
      <label for="${id}">Опишите задачу</label>
      <input id="${id}" type="text" placeholder="Опишите задачу своими словами" autocomplete="off">
      <button class="v6b" type="submit">Подобрать</button>
    </form><div class="v6-results" hidden aria-live="polite"></div>`;
  // ---------- главная: «Кто это собирает» (тексты из CONTENT.md ТЗ) ----------
  // ---------- Главная: «Как это выглядит на деле» и сообщество (04.12.2026) ----------
  // Примеры — учебные, из шагов заданий (v6/data/home-examples.json, у файла своя честная пометка note).
  // Сообщество — только то, что есть: канал и приглашение показать свой результат. Без выдуманных отзывов и чисел.
  function examplesBlock(X) {
    if (!X || !(X.tabs || []).length) return '';
    const tab = (t) => {
      const u = unitById(t.unit);
      const res = t.type === 'bars'
        ? `<div class="v6x-bars">${t.rows.map((r) => `<div class="v6x-bar${r.negative ? ' is-neg' : ''}"><span class="v6x-bn">${e(r.name)}</span><span class="v6x-bt"><i style="width:${Math.max(4, Math.min(100, r.pct))}%"></i></span><b>${e(r.value)}</b></div>`).join('')}</div>${t.calc ? `<p class="v6x-calc">${e(t.calc)}</p>` : ''}`
        : `<div class="v6x-doc"><b>${e(t.name || '')}</b>${t.role ? `<span class="v6-meta">${e(t.role)}</span>` : ''}<ul>${(t.points || []).map((x) => `<li>${e(x)}</li>`).join('')}</ul>${t.note ? `<p class="v6x-calc">${e(t.note)}</p>` : ''}</div>`;
      return `<div class="v6x-pane" role="tabpanel" id="v6x-${e(t.id)}" aria-labelledby="v6x-t-${e(t.id)}"${t === X.tabs[0] ? '' : ' hidden'}>
        <div class="v6x-in"><p class="v6x-take">${e(t.take || '')}</p>
          <p class="v6x-h">На входе</p><ul class="v6x-list">${(t.input || []).map((x) => `<li>${e(x)}</li>`).join('')}</ul>
          ${t.process ? `<p class="v6x-h">Что делали</p><p class="v6x-p">${e(t.process)}</p>` : ''}
          ${u ? `<button type="button" class="v6g-go" onclick="V6.openUnit('${e(u.id)}','home-example')">Сделать на своих данных <i aria-hidden="true">→</i></button>` : ''}</div>
        <div class="v6x-out"><span class="v6x-tag">Результат${u ? ` · ${u.minutes} ${plural(u.minutes, 'минута', 'минуты', 'минут')}` : ''}</span>${res}${t.alesha ? `<p class="v6x-al"><img src="v6/art/alesha/sticker.svg" alt="" width="40" height="40"><span>${e(t.alesha)}</span></p>` : ''}</div></div>`;
    };
    return `<section class="v6-sec v6x" id="v6-examples"><div class="v6-sec-head"><h2 class="v6-h2">Как это выглядит на деле</h2><p>Что человек приносит, что делает за 15–30 минут и что получает на выходе.</p></div>
      <div class="v6x-tabs" role="tablist">${X.tabs.map((t, i) => `<button type="button" role="tab" class="v6-pill" id="v6x-t-${e(t.id)}" aria-controls="v6x-${e(t.id)}" aria-selected="${!i}" aria-pressed="${!i}" data-x="${e(t.id)}">${e(t.label)}</button>`).join('')}</div>
      <div class="v6x-panel">${X.tabs.map(tab).join('')}</div>
      <p class="v6-meta v6x-note">${e(X.note || '')}</p></section>`;
  }
  function communityBlock() {
    return `<section class="v6-sec v6-comm"><div class="v6-comm-t"><h2 class="v6-h2">Делитесь сделанным</h2>
        <p>В канале «Артефакты, а не сертификаты» выходят новые задания, рабочие запросы и разборы. Сделали задание — покажите результат через форму в конце задания: с вашего согласия расскажем о нём в канале, без вашего контакта.</p>
        <div class="v6-btns"><a class="v6g-go" href="https://t.me/artefakty_ai" target="_blank" rel="noopener" data-track="tg-click">Канал в Telegram <i aria-hidden="true">→</i></a><button type="button" class="v6b is-soft" onclick="V6.open('tasks')">Выбрать задание</button></div></div>
      <img class="v6-comm-art" src="v6/art/alesha/show.svg" alt="" width="120" height="132" loading="lazy"></section>`;
  }

  function authorBlock() {
    return `<section class="v6-sec v6-author"><img class="v6-author-img" src="v6/art/author.svg" alt="Руслан Маджитов, рисунок в линию" loading="lazy" width="520" height="520">
      <div class="v6-author-t"><h2 class="v6-h2">Кто это собирает</h2>
        <p>Меня зовут <a href="https://madzhitov.ru" target="_blank" rel="noopener">Руслан Маджитов</a>. Предприниматель и руководитель в ритейле и e-commerce, больше двадцати лет запускаю бизнесы, развиваю продажи и собираю команды, последние годы вместе с ИИ. Артефакты: то, что я сам делаю каждую неделю, разложенное по шагам так, чтобы получилось и у вас.</p>
        <h3>Почему бесплатно</h3>
        <p>Опытом стоит делиться, а раскладывая его по шагам для других, мы и сами понимаем его лучше. Поэтому задания, уроки, диагностика, Тетрадь и Группа бесплатны. Платная — большая работа внутри компании: обучение команды и внедрение под ключ. <a href="#about" onclick="openStaticPage('about'); return false;">Подробнее</a></p>
        <p><a href="https://t.me/artefakty_ai" target="_blank" rel="noopener">Канал Артефактов: @artefakty_ai</a></p></div></section>`;
  }

  // ---------- главная «Спокойная гавань» (03.12.2026, DESIGN.md раздел 0) ----------
  // Блоки по одному: обещание и живое окно → «С чего мне начать» → решения → Путь → кто собирает.
  // Первый экран есть и в index.html (#v6-prehero): меняете homeHero() — поменяйте и там (тест в qa/stage2-flow).
  const BRUSH = '<svg class="v6g-brush" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M3 15 C 40 9, 120 6, 200 7 C 250 8, 285 9, 298 6 C 290 13, 250 16, 200 16 C 130 16, 50 18, 6 20 C 1 20, 0 17, 3 15 Z"/></svg>';
  function homeHero() {
    return `<div class="v6c v6g-home" id="v6-home"><div id="v6-strip"></div><section class="v6g-hero"><div class="v6g-hero-t"><p class="v6g-eyebrow">Без регистрации и смс · без VPN · по-русски</p><h1 class="v6g-d">Место, где можно <span class="v6g-mark">спокойно${BRUSH}</span> изучать и обучать</h1><p class="v6g-lead">ИИ, маркетинг, продажи. Готовые решения на 20 минут, Путь шаг за шагом, Тетрадь для себя и Группа, чтобы учить других.</p><div class="v6-btns v6g-btns"><a class="v6g-go" href="#try" data-g-go="try">Попробовать сейчас <i aria-hidden="true">→</i></a><a class="v6b is-soft" href="#start" data-g-go="start">С чего мне начать · 3 минуты</a></div><button type="button" class="v6g-what" data-g-what aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M10 8l6 4-6 4z"/></svg>Что тут можно сделать · 30 секунд</button><div class="v6g-facts"><span><b id="v6-pre-n">104 решения</b> по шагам</span><span><b id="v6-pre-l">122 урока</b> на Пути</span><span><b>0 ₽</b> и без регистрации</span></div></div><div class="v6g-win" id="try"><button type="button" class="v6g-peek" data-app="alesha" data-from="home-peek" aria-label="Спросить Алёшу"><img src="v6/art/alesha/peek.svg" alt="" width="120" height="120"></button><div id="v6g-try" class="v6g-try"></div></div></section><div id="v6-home-rest"></div></div>`;
  }
  // живое окно: шаг задания с промптом, места [в скобках] становятся полями
  // Живое окно (05.12, ревью Codex): вкладки «Ваш запрос» / «Что получится» (учебный пример до и после),
  // после копирования — куда вставить, проверка своими глазами и «Письмо готово» → следующий шаг задания.
  // Поля помнятся в этом браузере (KEY.tryHome) и переходят в полное задание (inputs шагов с input).
  // Ротация (11.12.2026): home.try — контроль «Трудное письмо», home.tries — другие варианты.
  // Вариант выпадает случайно и закрепляется в браузере (KEY.tryVar); ?try=<id> — посмотреть нужный.
  // Номер варианта (поле v) идёт во все события home-try-*, показ окна — home-try-view.
  function tryPick() {
    const hm = D.koloda.home || {}; if (!hm.try) return null;
    const all = [{ id: 'letter', ...hm.try }, ...(hm.tries || []).map((t) => ({ services: hm.try.services, ...t }))].filter((t) => unitById(t.unit));
    const q = (location.search.match(/[?&]try=([\w-]+)/) || [])[1]; const by = (id) => all.find((t) => t.id === id);
    if (q && by(q)) return by(q);
    let id = localStorage.getItem(KEY.tryVar);
    if (!by(id)) { const sv = jget(KEY.tryHome); const mid = all.find((t) => t.unit === sv.unit && Array.isArray(sv.v));
      id = (mid || all[Math.floor(Math.random() * all.length)]).id; try { localStorage.setItem(KEY.tryVar, id); } catch (_) {} }
    return by(id);
  }
  function tryWin(box) {
    const H = tryPick(); const u = H && unitById(H.unit); if (!u || !box) return;
    const vid = H.id; const tv = (o) => ({ unit: u.id, v: vid, ...o });
    const st = (u.steps || []).find((x) => x.prompt && /\[[^\]]+\]/.test(x.prompt)); if (!st) return;
    const parts = st.prompt.split(/(\[[^\]]+\])/);
    const label0 = (i) => { const before = parts[i - 1] || ''; const line = before.split('\n').pop().replace(/[:\s]+$/, '').trim(); return line || before.trim().split('\n').filter(Boolean).pop().replace(/[:\s]+$/, '') || parts[i].slice(1, -1); };
    const holes = parts.map((p, i) => (/^\[[^\]]+\]$/.test(p) ? i : -1)).filter((i) => i >= 0);
    const label = (i) => (H.labels || [])[holes.indexOf(i)] || label0(i);
    const saved = jget(KEY.tryHome); const mine = saved.unit === u.id && Array.isArray(saved.v) ? saved.v : [];
    const val = (n) => (typeof mine[n] === 'string' ? mine[n] : (H.values || [])[n] || '');
    const X = H.example; const svc = H.services || [];
    const mins = `${u.minutes} ${plural(u.minutes, 'минута', 'минуты', 'минут')}`;
    const fields = holes.map((i, n) => { const long = /черновик|вставьте|о человеке/i.test(parts[i]); const id = 'v6g-f' + n; return `<label class="v6g-l" for="${id}">${e(label(i))}</label>${long ? `<textarea id="${id}" rows="2" data-hole="${i}" data-n="${n}">${e(val(n))}</textarea>` : `<input id="${id}" data-hole="${i}" data-n="${n}" value="${e(val(n))}">`}`; }).join('');
    const ex = X ? `<div class="v6g-pane" data-pane="ex" aria-hidden="true"><p class="v6g-exk">${e(X.kicker || 'Учебный пример: черновик из окна и письмо, которое из него собрал чат-ИИ')}</p>
        <div class="v6g-ba"><div class="v6g-before"><span class="v6g-bal">${e(X.beforeLabel || 'Ваш черновик')}</span><p>${e(X.before)}</p></div>
        <div class="v6g-after"><span class="v6g-bal">Что пришло из чата</span><p>${e(X.after).replace(e(X.mark), `<mark>${e(X.mark)}</mark>`).replace(/\n/g, '<br>')}</p></div></div>
        <div class="v6g-note"><img src="v6/art/alesha/sticker.svg" alt="" width="44" height="44"><p><b>Алёша:</b> ${e(X.note)}</p></div></div>` : '';
    box.innerHTML = `<div class="v6g-wtop"><h3 class="v6g-wh">${e(u.title)}</h3><span class="v6t">${mins}</span></div><p class="v6g-wmeta">${e(u.result)}</p>
      ${X ? `<div class="v6g-tabs" role="group" aria-label="Что показать"><button type="button" class="v6-pill" data-tab="mine" aria-pressed="true">Ваш запрос</button><button type="button" class="v6-pill" data-tab="ex" aria-pressed="false">Что получится</button></div>` : ''}
      <div class="v6g-panes"><div class="v6g-pane" data-pane="mine">${fields}
        <div class="v6g-prompt" id="v6g-prompt" aria-live="polite"></div><p class="v6g-saved">Поля сохраняются только в этом браузере</p>
        <div class="v6g-flow" id="v6g-flow"></div></div>${ex}</div>`;
    const flow = box.querySelector('#v6g-flow');
    const values = () => [...box.querySelectorAll('[data-hole]')].map((f) => f.value);
    const draw = () => { box.querySelector('#v6g-prompt').innerHTML = parts.map((p, i) => { if (!holes.includes(i)) return e(p); const f = box.querySelector(`[data-hole="${i}"]`); return `<mark>${e(f && f.value.trim() ? f.value : p)}</mark>`; }).join(''); };
    box.querySelectorAll('[data-hole]').forEach((f) => f.addEventListener('input', () => { draw(); jset(KEY.tryHome, { unit: u.id, v: values() }); }));
    draw();
    // в полное задание: черновик — в поле черновика, остальное — в «три вопроса»; примеры из окна не переносим
    const toUnit = (step) => {
      const s = unitState(u.id); const v = values(); const def = H.values || [];
      const di = u.steps.findIndex((x) => x.inputKey === 'draft'); const si = u.steps.findIndex((x) => x.input != null && !x.inputKey);
      const own = (n) => v[n].trim() && v[n].trim() !== (def[n] || '').trim();
      if (H.into) { holes.forEach((i, n) => { const k = H.into[n]; if (k != null && own(n)) s.inputs[k] = v[n].trim(); }); if (step != null) s.step = Math.max(s.step || 0, step); unitSave(u.id, s); return; }
      holes.forEach((i, n) => { if (/черновик/i.test(parts[i]) && di >= 0 && own(n)) s.inputs[di] = v[n].trim(); });
      const sit = holes.map((i, n) => (!/черновик/i.test(parts[i]) && own(n) ? `${label(i)}: ${v[n].trim()}` : '')).filter(Boolean).join('\n');
      if (sit && si >= 0) s.inputs[si] = sit;
      if (step != null) s.step = Math.max(s.step || 0, step);
      unitSave(u.id, s);
    };
    const openAll = (step) => { toUnit(step); V6.openUnit(u.id, 'home-try'); };
    const tools = `Подойдут: ${e((H.tools || u.tools || []).slice(0, 2).join(", "))}`;
    let copied = false, away = false;
    const stage = (n) => {
      if (n === 0) flow.innerHTML = `<div class="v6g-wfoot"><button type="button" class="v6b is-accent is-sm" data-f="copy">Скопировать запрос</button><span class="v6-meta" id="v6g-done">${tools}</span><a class="v6-link" href="#unit-${e(u.id)}" data-f="all">Все шаги</a></div>`;
      if (n === 1) flow.innerHTML = `<div class="v6g-step"><p class="v6g-sh"><b>Скопировано.</b> Вставьте запрос в чат и отправьте:</p><div class="v6-btns">${svc.map((s) => `<a class="v6b is-soft is-sm" href="${e(s.url)}" target="_blank" rel="noopener" data-f="svc" data-s="${e(s.name)}">${e(s.name)} ↗</a>`).join('')}</div>
          <p class="v6g-sh2"><button type="button" class="v6-link" data-f="back">Ответ пришёл, проверить</button> · <button type="button" class="v6-link" data-f="copy">Скопировать ещё раз</button></p></div>`;
      if (n === 2) flow.innerHTML = `<div class="v6g-step"><p class="v6g-sh"><b>Проверьте ответ своими глазами.</b> ИИ мог ошибиться, решаете вы.</p>
          ${(H.check || []).map((c, j) => `<label class="v6g-chk"><input type="checkbox" data-c="${j}"> ${e(c)}</label>`).join('')}
          <div class="v6g-wfoot"><button type="button" class="v6b is-accent is-sm" data-f="done">${e(H.doneLabel || 'Письмо готово')}</button><a class="v6-link" href="#unit-${e(u.id)}" data-f="all">Не то вышло: разбор в полном задании</a></div></div>`;
      if (n === 3) flow.innerHTML = `<div class="v6g-step is-done"><p class="v6g-sh"><b>${e(H.doneText || 'Готово, письмо у вас.')}</b> Это и есть первое «я\u00a0смог».</p>
          <a class="v6g-go is-sm" href="#unit-${e(u.id)}" data-f="next">${e(H.nextLabel || 'Следующий шаг')} <i aria-hidden="true">→</i></a></div>`;
      // фокус на заголовок нового шага (без рамки при мыши), а не на первую кнопку: скринридер прочтёт, что сменилось
      const sh = n && flow.querySelector('.v6g-sh'); if (sh) { sh.tabIndex = -1; sh.focus({ preventScroll: true }); }
    };
    stage(0); track('home-try-view', tv());
    const copy = () => { const t = box.querySelector('#v6g-prompt').textContent;
      const ok = () => { if (!copied) { copied = true; track('home-try-copy', tv()); } jset(KEY.tryHome, { unit: u.id, v: values() }); stage(1); };
      const bad = () => { const m = flow.querySelector('#v6g-done, .v6g-sh'); if (m) m.textContent = 'Не получилось скопировать: выделите текст запроса вручную'; };
      try { navigator.clipboard.writeText(t).then(ok, bad); } catch (_) { bad(); } };
    flow.addEventListener('click', (ev) => { const b = ev.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f;
      if (f === 'copy') copy();
      if (f === 'svc') { away = true; track('home-try-svc', tv({ s: b.dataset.s })); }
      if (f === 'back') stage(2);
      if (f === 'done') { toUnit(H.nextStep); track('home-try-done', tv()); stage(3); }
      if (f === 'all' || f === 'next') { ev.preventDefault(); openAll(f === 'next' ? H.nextStep : null); } });
    // вернулся из чата — сразу проверка (вкладка снова видна после ухода по ссылке сервиса)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && away && flow.isConnected && flow.querySelector('[data-f="back"]')) { away = false; stage(2); } });
    if (X) box.querySelector('.v6g-tabs').addEventListener('click', (ev) => { const b = ev.target.closest('[data-tab]'); if (!b) return;
      box.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      box.querySelectorAll('.v6g-pane').forEach((p) => { const on = p.dataset.pane === b.dataset.tab; p.classList.toggle('is-off', !on); p.setAttribute('aria-hidden', String(!on)); p.inert = !on; });
      if (b.dataset.tab === 'ex') track('home-try-example', tv()); });
    if (X) { const exP = box.querySelector('[data-pane="ex"]'); exP.classList.add('is-off'); exP.inert = true; }
  }
  // «Что тут можно сделать» (11.12.2026): окно на 30 секунд, пять карточек с листанием, в конце «Попробовать».
  // Нативный <dialog>: фокус внутри, Esc закрывает. События: home-what-open, home-what-step (n), home-what-try.
  function whatTour() {
    let dlg = document.getElementById('v6-what');
    const K = D.koloda; const nU = D.units.filter((u) => hasSteps(u) && !u.review).length;
    const nL = [...LESSONS, ...TRACK_LESSONS].filter((l) => l.content).length;
    const verbs = K.verbs.slice(0, 6).map((x) => `<span class="v6w-chip">${e(x.title)}</span>`).join('');
    const S = [
      ['Выберите, что нужно сделать', `${nU} ${plural(nU, 'готовое решение', 'готовых решения', 'готовых решений')} на 10–60 минут: письмо, расчёт, план, картинка. Ищите по действию.`, `<div class="v6w-chips">${verbs}</div>`],
      ['Впишите свои данные', 'Запрос для ИИ уже написан. Вы дополняете его своими фактами, и он становится вашим.', '<div class="v6w-field"><span class="v6w-fl">Кому</span><span class="v6w-in">клиенту, который не платит второй месяц</span></div><p class="v6w-prompt">Помоги дописать письмо. Кому: <mark>клиенту, который не платит второй месяц</mark>. Сохрани мои факты…</p>'],
      ['Отправьте в чат-ИИ', 'Скопируйте запрос и вставьте в ГигаЧат или Алису. Работает из России, без VPN и без регистрации у нас.', '<div class="v6w-copy"><span class="v6b is-accent is-sm" aria-hidden="true">Скопировать запрос</span><span class="v6w-svc">Алиса AI</span><span class="v6w-svc">ГигаЧат</span></div>'],
      ['Проверьте своими глазами', 'ИИ может ошибиться. У каждого решения короткий список, по которому видно, годится ли ответ.', '<ul class="v6w-chk"><li>Просьба и срок понятны с первой фразы</li><li>Факты ваши, модель ничего не добавила</li><li>Так вы сказали бы вслух</li></ul>'],
      ['А ещё тут можно', 'Учиться по шагам, складывать результаты в одно место и учить других.', `<ul class="v6w-more"><li><b>Путь</b>${nL} ${plural(nL, 'урок', 'урока', 'уроков')} от первого запроса до своих агентов</li><li><b>Тетрадь</b>ваши задания и записи в этом браузере</li><li><b>Группа</b>учить класс или команду по одной ссылке</li></ul>`],
    ];
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'v6-what'; dlg.className = 'v6w'; dlg.setAttribute('aria-labelledby', 'v6w-h');
      dlg.innerHTML = `<div class="v6w-top"><span class="v6-meta" id="v6w-n"></span><button type="button" class="v6w-x" data-w="x" aria-label="Закрыть">×</button></div>
        <div class="v6w-stage">${S.map((x, i) => `<section class="v6w-s" data-i="${i}" aria-hidden="true"><h2 class="v6w-h" ${i ? '' : 'id="v6w-h"'}>${e(x[0])}</h2><p class="v6w-t">${e(x[1])}</p><div class="v6w-pic">${x[2]}</div></section>`).join('')}</div>
        <div class="v6w-foot"><div class="v6w-dots" role="group" aria-label="Карточки">${S.map((_, i) => `<button type="button" data-w="${i}" aria-label="Карточка ${i + 1}"></button>`).join('')}</div>
        <div class="v6-btns"><button type="button" class="v6b is-soft is-sm" data-w="prev">Назад</button><button type="button" class="v6b is-accent is-sm" data-w="next">Дальше</button></div></div>`;
      document.body.appendChild(dlg);
      let cur = 0;
      const show = (i) => { cur = Math.max(0, Math.min(S.length - 1, i));
        dlg.querySelectorAll('.v6w-s').forEach((x, j) => { const on = j === cur; x.classList.toggle('is-on', on); x.setAttribute('aria-hidden', String(!on)); });
        dlg.querySelectorAll('.v6w-dots button').forEach((b, j) => b.setAttribute('aria-current', String(j === cur)));
        dlg.querySelector('#v6w-n').textContent = `${cur + 1} из ${S.length}`;
        dlg.querySelector('[data-w="prev"]').disabled = cur === 0;
        const nx = dlg.querySelector('[data-w="next"]'); nx.textContent = cur === S.length - 1 ? 'Попробовать сейчас' : 'Дальше';
        track('home-what-step', { n: cur + 1 }); };
      dlg.v6show = show;
      const shut = () => { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); };
      dlg.addEventListener('click', (ev) => { if (ev.target === dlg) return shut(); const b = ev.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w;
        if (w === 'x') shut();
        else if (w === 'prev') show(cur - 1);
        else if (w === 'next') { if (cur < S.length - 1) show(cur + 1); else { track('home-what-try', {}); shut(); const t = document.querySelector('#try [data-hole], #try'); const win = document.getElementById('try');
          if (win) scrollTo({ top: scrollY + win.getBoundingClientRect().top - 110, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (t && t.focus) setTimeout(() => t.focus({ preventScroll: true }), 400); } }
        else show(+w); });
      dlg.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowRight') dlg.v6show(+dlg.querySelector('[aria-current="true"]').dataset.w + 1); if (ev.key === 'ArrowLeft') dlg.v6show(+dlg.querySelector('[aria-current="true"]').dataset.w - 1); });
    }
    track('home-what-open', {}); dlg.v6show(0);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  // «С чего мне начать» (05.12, ревью Codex): по одному вопросу, сначала задача, потом где пригодится, потом опыт.
  // Подбор учитывает уровень решения; если подходящего нет, честно говорит, почему предлагает другое.
  function startBlock() {
    const K = D.koloda, S = (K.home || {}).start || {}; const A = {}; K.audiences.forEach((a) => { A[a.id] = a; });
    const why = (S.why || []).filter((id) => A[id]); const exp = S.exp || []; const WL = S.whyLabels || {};
    const V = {}; K.verbs.forEach((v) => { V[v.id] = v; });
    const LV = { 'с нуля': 0, 'с основами': 1, 'уверенный': 2, 'продвинутый': 3 };
    const Q = [
      { k: 'verb', t: 'Что хочется сделать на этой неделе?', o: [...K.verbs.map((v) => [v.id, v.title]), ['any', 'Пока не знаю']] },
      { k: 'why', t: 'Где это пригодится?', o: why.map((id) => [id, WL[id] || A[id].tab]) },
      { k: 'exp', t: 'Пробовали уже чат-ИИ?', o: exp.map((x) => [x[0], x[1]]) },
    ];
    const st = { verb: null, why: null, exp: null }; let cur = 0;
    const title = (k, v) => ((Q.find((q) => q.k === k).o.find((o) => o[0] === v) || [])[1] || '');
    const pick = () => {
      const a = A[st.why]; const first = unitById(a.first); const where = (WL[st.why] || a.tab).toLowerCase();
      if (st.verb === 'any') return { u: first };
      const vt = `«${V[st.verb].title}»`; const top = { '0': 0, '1': 1, '2': 3 }[st.exp];
      const pool = D.units.filter((x) => hasSteps(x) && !x.review && K.units[x.id] === st.verb && D.tasks[x.task] && a.groups.includes(D.tasks[x.task].group));
      const fit = pool.filter((x) => (LV[x.level] || 0) <= top).sort((x, y) => (st.exp === '2' ? (LV[y.level] || 0) - (LV[x.level] || 0) : 0) || x.minutes - y.minutes);
      if (fit.length) return { u: fit[0] };
      if (pool.length) { const hard = pool.sort((x, y) => (LV[x.level] || 0) - (LV[y.level] || 0) || x.minutes - y.minutes)[0];
        return { u: first, note: `Решения ${vt} ${where} рассчитаны на тех, кто уже работает с ИИ. Начните с этого, а к «${hard.title}» вернётесь позже.` }; }
      return { u: first, note: `Готового решения ${vt} ${where} пока нет. Начните с этого: на нём видно, как ИИ работает с вашей мыслью.` };
    };
    const card = () => {
      if (cur < Q.length) return `<div class="v6g-res is-wait"><img class="v6g-stk" src="v6/art/alesha/sticker.svg" alt="" width="64" height="64"><span class="v6g-k">Ваш старт</span><p class="v6g-wmeta">Появится здесь после трёх ответов.</p></div>`;
      const { u, note } = pick(); const ex = exp.find((x) => x[0] === st.exp) || exp[0] || []; const l = lessonOf(ex[2] || '1');
      return `<div class="v6g-res"><img class="v6g-stk" src="v6/art/alesha/sticker.svg" alt="" width="64" height="64"><span class="v6g-k">Ваш старт</span><h3 class="v6g-rh" tabindex="-1">${e(u.title)}</h3><p class="v6g-wmeta">${u.minutes} ${plural(u.minutes, 'минута', 'минуты', 'минут')} · ${e(u.result)}</p>
        ${note ? `<p class="v6g-why">${e(note)}</p>` : ''}
        <ol><li>Сегодня: сделать это решение, первое «я\u00a0смог».</li>${l ? `<li>Потом: урок ${e(String(l.id))}, «${e(l.title)}».</li>` : ''}<li>Тетрадь запомнит, где вы остановились.</li></ol>
        <div class="v6-btns"><button type="button" class="v6g-go" onclick="V6.openUnit('${e(u.id)}','home-start')">Начать <i aria-hidden="true">→</i></button>${l ? `<button type="button" class="v6-link" onclick="openLesson(${lessonArg(l.id)})">или сначала урок ${e(String(l.id))}</button>` : ''}</div></div>`;
    };
    const html = () => `<div class="v6g-qs">${Q.map((q, n) => n < cur
        ? `<div class="v6g-qdone"><span class="v6-meta">${e(q.t)}</span><b>${e(title(q.k, st[q.k]))}</b><button type="button" class="v6-link" data-g-edit="${n}">изменить</button></div>`
        : n === cur ? `<div class="v6g-q"><p class="v6g-qn">Вопрос ${n + 1} из ${Q.length}</p><p class="v6g-qt" tabindex="-1">${e(q.t)}</p><div class="v6g-opts">${q.o.map((o) => `<button type="button" class="v6-pill" data-g-q="${q.k}" data-v="${e(o[0])}" aria-pressed="${st[q.k] === o[0]}">${e(o[1])}</button>`).join('')}</div></div>` : '').join('')}</div>
      <div aria-live="polite">${card()}</div>`;
    const wrap = document.createElement('section'); wrap.className = 'v6-sec v6g-sec'; wrap.id = 'start';
    wrap.innerHTML = `<h2 class="v6g-h2">С чего мне начать</h2><p class="v6g-sub">Три вопроса, честно и без оценок. На выходе ваше первое решение и ваш шаг на Пути.</p><div class="v6g-quiz"></div>`;
    const q = wrap.querySelector('.v6g-quiz'); q.innerHTML = html();
    // перерисовка снимает нажатую кнопку — фокус ставим предсказуемо: на следующий вопрос или на итог
    const focus = () => { const t = q.querySelector(cur < Q.length ? '.v6g-qt' : '.v6g-rh'); if (t) t.focus({ preventScroll: true }); };
    q.addEventListener('click', (ev) => {
      const ed = ev.target.closest('[data-g-edit]'); if (ed) { cur = Number(ed.dataset.gEdit); q.innerHTML = html(); focus(); return; }
      const b = ev.target.closest('[data-g-q]'); if (!b) return; st[b.dataset.gQ] = b.dataset.v;
      cur = Q.findIndex((x) => st[x.k] == null); if (cur < 0) cur = Q.length;
      q.innerHTML = html(); focus(); track('home-start-q', { q: b.dataset.gQ, v: b.dataset.v });
      if (cur === Q.length) track('home-start-result', { u: pick().u.id });
    });
    return wrap;
  }
  // решения пастелью: первое задание каждой аудитории
  function solutionsBlock() {
    const K = D.koloda; const S = (K.home || {}).start || {}; const tints = ['--p1', '--p2', '--p3', '--p4'];
    const n = D.units.filter((u) => hasSteps(u) && !u.review).length;
    const cards = (S.why || []).map((id, i) => { const a = K.audiences.find((x) => x.id === id); const u = a && unitById(a.first); if (!u) return '';
      return `<a class="v6g-card" style="background:var(${tints[i % 4]})" href="#unit-${e(u.id)}" onclick="V6.openUnit('${e(u.id)}','home-cards'); return false;"><span class="v6g-for">${e(a.tab)}</span><h3 class="v6g-ch">${e(u.title)}</h3><span class="v6g-cr">${e(u.result)}</span><span class="v6g-crow"><span class="v6t is-white">${u.minutes} ${plural(u.minutes, 'минута', 'минуты', 'минут')}</span><i aria-hidden="true">→</i></span></a>`; }).join('');
    return `<section class="v6-sec v6g-sec"><div class="v6-sec-head"><div><h2 class="v6g-h2">Решения под вашу задачу</h2><p class="v6g-sub">На каждой готовая вещь, время и сервис без VPN. Внутри шаги, запрос для ИИ и проверка результата.</p></div><a class="v6-link" href="#tasks" onclick="V6.open('tasks'); return false;">Все ${n} ${plural(n, 'решение', 'решения', 'решений')} →</a></div><div class="v6g-cards">${cards}</div></section>`;
  }
  // «Что нового» (07.12): три последние записи CHANGELOG за 30 дней; в «Спокойной гавани» 03.12 блок потерялся
  function newsBlock() {
    const all = typeof CHANGELOG !== 'undefined' ? CHANGELOG : [];
    const fresh = all.filter((c) => (Date.now() - new Date(c.date).getTime()) / 864e5 <= 30).slice(0, 3);
    if (!fresh.length) return '';
    const go = (c) => c.link ? `href="${e(c.link)}"` : `href="#changelog" onclick="openStaticPage('changelog'); return false;"`;
    const cards = fresh.map((c) => `<a class="v6g-card v6g-news" ${go(c)} data-track="news-home"><span class="v6g-for">${e(fmtDateRu(c.date))}</span><h3 class="v6g-ch">${e(stripEmoji(c.title))}</h3>${(c.items || [])[0] ? `<span class="v6g-cr">${e(c.items[0].length > 150 ? c.items[0].slice(0, c.items[0].lastIndexOf(' ', 147)) + '…' : c.items[0])}</span>` : ''}</a>`).join('');
    return `<section class="v6-sec v6g-sec"><div class="v6-sec-head"><div><h2 class="v6g-h2">Что нового</h2><p class="v6g-sub">Обновлено ${e(fmtDateRu(fresh[0].date))}. Новые задания, разделы и правки на сайте.</p></div><a class="v6-link" href="#changelog" onclick="openStaticPage('changelog'); return false;">Все изменения →</a></div><div class="v6g-cards v6g-news-row">${cards}</div></section>`;
  }
  // 09.12: «Два инструмента» — Тетрадь (для себя) и Группа (для тех, кто учит); превью — разметкой, без данных
  function toolsBlock() {
    return `<section class="v6-sec v6g-sec" id="tools"><div class="v6-sec-head"><div><h2 class="v6g-h2">Учиться самому и учить других</h2><p class="v6g-sub">Два инструмента под рукой. Без регистрации и смс: всё, что не нужно серверу, остаётся в вашем браузере.</p></div></div>
      <div class="v6g-tools">
        <article class="v6g-tool"><div class="v6g-tool-h"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/></svg><b>Тетрадь</b><span class="v6t">для себя</span></div>
          <p>Пройденные уроки, сделанные задания и ваши заметки в одном месте. Хранится в браузере, скачивается файлом и переносится на другое устройство.</p>
          <ul class="v6g-mini" aria-hidden="true"><li><span>Метод «Как поставить задачу ИИ»</span><span class="is-ok">пройден</span></li><li><span>Ответ на отзыв покупателя</span><span class="is-ok">получилось</span></li><li><span>Заметка: «проверить цифры в таблице»</span><span>заметка</span></li></ul>
          <div class="v6-btns"><a class="v6b is-soft" href="#notebook" onclick="V6.open('notebook'); return false;">Открыть тетрадь</a></div></article>
        <article class="v6g-tool"><div class="v6g-tool-h"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5"/></svg><b>Группа</b><span class="v6t">для тех, кто учит</span></div>
          <p>Соберите группу из заданий, студенты сдают работы по ссылке, Алёша проверяет по критериям. Вы видите всё в одной таблице: зачесть, поправить балл или вернуть с комментарием.</p>
          <ul class="v6g-mini" aria-hidden="true"><li><span>Маша К. · План курсовой</span><span class="is-ok">9 из 10</span></li><li><span>Тимур А. · План курсовой</span><span>вернули</span></li><li><span>Лена С. · Тренажёр к защите</span><span class="is-part">6 из 8</span></li></ul>
          <div class="v6-btns"><a class="v6b" href="#group-demo" onclick="V6.openX('group','demo','home'); return false;">Посмотреть пример</a><a class="v6b is-soft" href="#group-new" onclick="V6.openX('group','new','home'); return false;">Создать группу</a></div></article>
      </div></section>`;
  }
  // карта Пути: база и уровни, «вы здесь» — первый незаконченный отрезок
  function pathBlock() {
    const P = D.paths.main; const segs = [{ k: '★', t: P.commonStart.title, ids: P.commonStart.lessons, s: 'для всех' }].concat(P.levels.map((l) => ({ k: String(l.n), t: l.title, ids: l.lessons, s: '' })));
    const now = Math.max(0, segs.findIndex((g) => !g.ids.every((id) => done(id))));
    return `<section class="v6-sec v6g-sec"><div class="v6g-path"><img class="v6g-sit" src="v6/art/alesha/sit.svg" alt="" width="120" height="160"><h2 class="v6g-h2">Путь: вас ведут шаг за шагом</h2><p class="v6g-sub">От первых запросов до своих инструментов. Видно, где вы сейчас и что дальше.</p>
      <ol class="v6g-trail">${segs.map((g, i) => `<li class="${i === now ? 'is-now' : ''}${i < now ? ' is-done' : ''}"><span class="v6g-dot">${i < now ? '✓' : g.k}</span><b>${e(g.t)}</b><span>${g.ids.length} ${plural(g.ids.length, 'урок', 'урока', 'уроков')}${g.s ? ', ' + g.s : ''}</span>${i === now ? '<span class="v6g-here">Вы здесь</span>' : ''}</li>`).join('')}</ol>
      <div class="v6-btns"><button type="button" class="v6g-go" onclick="V6.openMainPath('home')">Открыть Путь <i aria-hidden="true">→</i></button></div></div></section>`;
  }
  function home() {
    setPage(true, null);
    // Первый заход: первый экран уже нарисован из HTML (#v6-prehero в index.html, та же разметка, что homeHero()).
    // Не пересоздаём его: иначе браузер засчитает заголовок как новую, позднюю отрисовку (LCP на телефоне).
    const pre = document.getElementById('v6-prehero');
    let el;
    if (pre && pre.parentNode && pre.parentNode.id === 'lesson-content') {
      el = pre.parentNode;
      [...el.children].forEach((n) => { if (n !== pre) n.remove(); });
      pre.removeAttribute('id');
      document.documentElement.classList.remove('not-home'); // неизвестный адрес (#что-то) тоже открывает главную
    } else el = shell(homeHero());
    el.querySelectorAll('[data-g-go]').forEach((a) => { a.onclick = (ev) => { const t = document.getElementById(a.dataset.gGo); if (!t) return; ev.preventDefault(); const win = t.querySelector('.v6g-win') || t, r = win.getBoundingClientRect(); const off = 96 + ((t.querySelector('.v6g-peek, .v6g-al') || {}).offsetHeight || 0); if (r.top < off || r.top > innerHeight * 0.5) scrollTo({ top: scrollY + r.top - off, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      // «Попробовать сейчас»: окно часто уже на экране — ставим курсор в первое поле и коротко подсвечиваем окно, чтобы было видно, куда смотреть
      const f = t.querySelector('input, textarea'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 350);
      const w = t.querySelector('.v6g-win') || t; w.classList.remove('is-ping'); void w.offsetWidth; w.classList.add('is-ping'); setTimeout(() => w.classList.remove('is-ping'), 1400);
      track('home-go', { to: a.dataset.gGo }); }; });
    load().then(() => {
      const nReady = D.units.filter((u) => hasSteps(u) && !u.review).length;
      const nL = [...LESSONS, ...TRACK_LESSONS].filter((l) => l.content).length;
      const set = (id, v) => { const x = document.getElementById(id); if (x) x.textContent = v; };
      set('v6-pre-n', `${nReady} ${plural(nReady, 'решение', 'решения', 'решений')}`); set('v6-pre-l', `${nL} ${plural(nL, 'урок', 'урока', 'уроков')}`);
      const st = homeState();
      track('home-state', { state: st });
      const r = resume();
      // тонкая полоса «где вы остановились» — только у тех, кто уже начинал
      let strip = '';
      const bar = (label, title, btn) => `<div class="v6-resume"><span class="v6-resume-t"><span class="v6-meta">${label}</span><b>${title}</b></span><span class="v6-btns">${btn}</span></div>`;
      if (r.unit) strip = bar(r.active ? `Продолжить · шаг ${r.step} из ${r.steps.length}` : 'Следующее задание', e(r.title), `<button class="v6b is-accent is-sm" onclick="${resumeAction(r, 'home-resume')}">${r.active ? 'Продолжить задание' : 'Начать'}</button>`);
      else if (r.active || st === 'B' || st === 'E' || st === 'C' || st === 'D') strip = bar('С возвращением · где вы остановились', e(resumeLabel(r)), `<button class="v6b is-accent is-sm" onclick="openLesson(${lessonArg(r.id)})">Продолжить урок</button>`);
      const box = (id) => document.getElementById(id);
      if (!box('v6-home-rest')) return;
      box('v6-strip').innerHTML = strip;
      tryWin(box('v6g-try'));
      document.querySelectorAll('[data-g-what]').forEach((x) => { x.onclick = whatTour; });
      const rest = box('v6-home-rest'); rest.innerHTML = '';
      rest.appendChild(startBlock());
      rest.insertAdjacentHTML('beforeend', solutionsBlock() + pathBlock() + toolsBlock() + newsBlock() + '<div id="v6-examples-slot"></div>' + communityBlock() + authorBlock());
      fetch(dataUrl('home-examples.json')).then((x) => x.ok ? x.json() : null).then((X) => {
        const slot = document.getElementById('v6-examples-slot'); if (!slot) return;
        slot.outerHTML = examplesBlock(X);
        const sec = document.getElementById('v6-examples'); if (!sec) return;
        sec.addEventListener('click', (ev) => { const b = ev.target.closest('[data-x]'); if (!b) return;
          sec.querySelectorAll('[data-x]').forEach((x) => { const on = x === b; x.setAttribute('aria-selected', on); x.setAttribute('aria-pressed', on); });
          sec.querySelectorAll('.v6x-pane').forEach((p) => { p.hidden = p.id !== 'v6x-' + b.dataset.x; });
          track('home-example', { tab: b.dataset.x }); });
      }).catch(() => { const slot = document.getElementById('v6-examples-slot'); if (slot) slot.remove(); });
    }).catch(() => fail('v6-home'));
    return el;
  }

  // ---------- роли ----------
  function chooseRole(id, from) {
    ls.set(KEY.role, id);
    track('role-select', { role: id, from: from || 'roles' });
    openRole(id, from);
  }
  function fork(choice) {
    track('fork-choose', { choice });
    if (choice === 'creator') { ls.set(KEY.role, 'creator'); openLesson(6); }
    else if (choice === 'seller') chooseRole('seller', 'fork');
    else open('roles');
  }
  function rolesPage() {
    shell('<div class="v6c" id="v6-roles"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    load().then(() => {
      document.getElementById('v6-roles').innerHTML = `<div class="v6-sechero"><div><h1 class="v6-d">Кто вы?</h1>
          <p class="v6-lead">Выберите роль — покажем задачи и путь под неё. Сменить можно в любой момент.</p></div>${art('icon-roli', 'v6-icon-art')}</div>
        <div class="v6-grid2" style="margin-top:40px">${D.roles.filter((r) => !r.alias).map((r) => `<button type="button" class="v6-role-row has-thumb" onclick="V6.chooseRole('${r.id}','roles')">${roleThumb(r.id)}<span><b>${e(r.title)} ${r.isNew ? '<span class="v6t is-sm">новое</span>' : r.state === 'growing' ? '<span class="v6t is-sm is-grey">роль растёт</span>' : ''}</b><small>${e(r.description)}</small></span>${CHEV}</button>`).join('')}</div>`;
    }).catch(() => fail('v6-roles'));
  }
  function mapBlock() {
    const g = D.groups.find((x) => x.id === 'seller');
    return `<section class="v6-sec"><div class="v6-sec-head is-split"><h2 class="v6-h2">Карта задач</h2><p>Восемь направлений по P&amp;L. Готовые задачи кликабельны, будущие помечены «скоро».</p></div>
      <div class="v6-dirs">${g.directions.map((d, i) => `<div class="v6-dir"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${e(d.title)}</h3>${d.description ? `<p>${e(d.description)}</p>` : ''}
        <div class="v6-dir-rows">${d.tasks.map((t) => t.status === 'soon' ? `<span class="v6-dr is-soon"><span>${e(t.title)}</span><span class="m">скоро</span></span>`
          : `<a class="v6-dr" href="#" onclick="V6.openTask('${e(t.id)}','role'); return false;"><span>${taskDone(t.id) ? '✓ ' : ''}${e(t.title)}</span><span class="m${taskReady(t.id) ? '' : ' is-wip'}">${taskReady(t.id) ? taskMins(t.id) : 'скоро'}</span></a>`).join('')}</div></div>`).join('')}</div></section>`;
  }
  // Страница «Для работы» (26.11): направления — продажи онлайн, маркетинг, продукт и проекты; в каждом задания, путь и методы
  const WORK_SUBS = [['seller', 'Продажи онлайн'], ['marketing', 'Маркетинг'], ['product', 'Продукт и проекты']];
  function openWork(subId, from) {
    go('role-work', () => {
      shell('<div class="v6c" id="v6-role"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        const r = role('work'), mine = ls.get(KEY.role);
        const sp = D.paths.rolePaths.find((x) => x.role === 'seller');
        const pathOf = { seller: sp && [sp.title, "V6.openSellerPath('work')"], marketing: [DATA_PATHS.marketing.title, "V6.openMarketingPath('work')"], product: [DATA_PATHS.product.title, "V6.openProductPath('work')"] };
        const row = (u) => `<a class="v6-dr" href="#unit-${e(u.id)}" onclick="V6.openUnit('${e(u.id)}','work'); return false;"><span>${unitState(u.id).result === 'yes' ? '✓ ' : ''}${e(u.title)}${u.review ? ' <span class="v6-meta">· черновик</span>' : ''}</span><span class="m">${u.minutes} мин</span></a>`;
        const unitsOf = (g) => D.units.filter((u) => hasSteps(u) && D.tasks[u.task] && D.tasks[u.task].group === g).sort((a, b) => (!!a.review - !!b.review) || a.minutes - b.minutes);
        const secs = WORK_SUBS.map(([g, t]) => {
          const us = unitsOf(g), p = pathOf[g], isMine = mine === g || (g === 'product' && mine === 'project');
          return `<section class="v6-sec" id="work-${g}"><div class="v6-sec-head is-split"><div><h2 class="v6-h2">${t}${isMine ? ' <span class="v6t is-grey">ваше</span>' : ''}</h2><p>${us.length} ${plural(us.length, 'задание', 'задания', 'заданий')} на ваших данных</p></div>
            <span class="v6-btns">${p ? `<button class="v6b is-soft" onclick="${p[1]}">${e(p[0])}</button>` : ''}<button class="v6b is-soft" onclick="V6.openKnowledge('${g}')">Методы</button>${isMine ? '' : `<button class="v6b is-soft" onclick="V6.chooseRole('${g}','work')">Это про меня</button>`}</span></div>
            <div class="v6-dir">${us.slice(0, 5).map(row).join('')}</div>${us.length > 5 ? `<p style="margin-top:12px"><a class="v6-link" href="#tasks" onclick="if (window.Koloda) Koloda.catFor('work','${g}'); V6.open('tasks'); return false;">Все ${us.length} ${plural(us.length, 'задание', 'задания', 'заданий')}: ${t.toLowerCase()}</a></p>` : ''}</section>`;
        }).join('');
        const common = unitsOf('ai');
        document.getElementById('v6-role').innerHTML = `<div class="v6-role-hero"><div><span class="v6t">Для работы</span><h1 class="v6-d" style="margin-top:20px !important">${e(r.title)}</h1>
            <p class="v6-lead">${e(r.description)}: задания на ваших данных, пути и методы.</p>
            <p class="v6-btns" style="margin-top:20px">${WORK_SUBS.map(([g, t]) => `<a class="v6b is-soft" href="#work-${g}" onclick="document.getElementById('work-${g}').scrollIntoView({behavior:'smooth'}); return false;">${t}</a>`).join('')}</p></div>${art('role-specialist', 'v6-phero-art')}</div>
          ${secs}
          <section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">Для всех профессий</h2><p>Письма, решения, проверка ответов ИИ: пригодится в любой работе.</p></div></div><div class="v6-dir">${common.map(row).join('')}</div></section>
          ${methodsBlock(subId || 'owner', 'Методы для работы')}`;
        const at = subId && document.getElementById('work-' + subId);
        if (at && at.scrollIntoView) at.scrollIntoView();
      }).catch(() => fail('v6-role'));
    }, 'roles');
  }
  function openRole(id, from) {
    // старые роли: адреса и выбор «Это про меня» ведут на аудитории; таблица постоянная, чтобы работала до загрузки данных
    const ALIAS = { seller: 'work', marketing: 'work', product: 'work', project: 'work', owner: 'work', specialist: 'work', creator: 'main' };
    if (ALIAS[id] === 'main') { openMainPath(from); return; }
    if (id === 'work' || ALIAS[id] === 'work') { openWork(id === 'work' ? null : (id === 'project' ? 'product' : (WORK_SUBS.some((x) => x[0] === id) ? id : null)), from); return; }
    go('role-' + id, () => {
      shell('<div class="v6c" id="v6-role"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        const r = role(id);
        if (!r) { document.getElementById('v6-role').innerHTML = '<h1 class="v6-d" style="padding-top:56px">Такой роли нет</h1>'; return; }
        const mine = ls.get(KEY.role) === id;
        const pick = mine ? '<p class="v6-meta" style="margin-top:20px">Это ваша роль · <button class="v6-quiet" onclick="V6.open(\'roles\')">сменить</button></p>'
          : `<p style="margin-top:24px"><button class="v6b" onclick="V6.chooseRole('${r.id}','role')">Это про меня</button></p>`;
        let body = '';
        if (r.id === 'seller') {
          const ch = JSON.parse(ls.get(KEY.channels) || '[]');
          const chans = ['Wildberries', 'Ozon', 'Яндекс Маркет', 'Свой сайт', 'Соцсети и Telegram'];
          const t = nextSellerTask();
          const sp = D.paths.rolePaths.find((p) => p.role === 'seller');
          const tu = t && D.units.find((u) => u.task === t.id);
          body = `<section class="v6-phero v6-rhero"><div class="v6-phero-text"><span class="v6-eyebrow">Роль · новое</span><h1 class="v6-d">${e(r.title)}</h1>
              <p class="v6-phero-lead">Маркетплейсы и свои каналы. Задачи разложены так, как через бизнес проходят деньги.</p>
              <fieldset class="v6-chan"><legend>Где продаёте</legend><div class="v6-check">${chans.map((c) => `<label><input type="checkbox" value="${e(c)}" ${ch.includes(c) ? 'checked' : ''} onchange="V6.channels(this)">${e(c)}</label>`).join('')}</div></fieldset>${pick}</div>
              ${art('role-seller', 'v6-phero-art')}</section>
            ${t ? `<a class="v6-next v6-dark" href="#" onclick="V6.openTask('${e(t.id)}','role'); return false;"><span class="v6-next-in"><span class="v6-next-l">Следующая задача для вашего магазина</span><span class="v6-next-t">${e(t.title)}</span>${tu && tu.result ? `<span class="v6-next-p">${e(tu.result)}. ≈ ${tu.minutes} минут.</span>` : ''}</span><span class="v6b is-accent v6-btn-xl">Начать</span></a>` : ''}
            ${mapBlock()}
            ${methodsBlock('seller')}
            <section class="v6-sec"><a class="v6-rolepath v6-rolepath-lg" href="#path-seller" onclick="V6.openSellerPath('role'); return false;">${art('seller-path')}<span class="v6-rolepath-in"><span class="v6-pcard-label">Путь роли</span><span class="v6-rolepath-t">${e(sp.title)}</span><span class="v6-rolepath-p">Три этапа: ${sp.stages.map((st) => st.title.toLowerCase()).join(', ')}.</span>
              <span class="v6-tags">${sp.stages.map((st) => `<span class="v6t is-grey">${e(st.title)}</span>`).join('')}</span><span><span class="v6b is-soft v6-btn-lg">Открыть путь</span></span></span></a></section>
            <section class="v6-sec"><div class="v6-doorbox"><span>Для команд: обучим менеджеров маркетплейсов или внедрим ИИ под ключ.</span><a class="v6b is-soft v6-btn-lg" href="#companies" onclick="umTrack('agency-door', { from: 'role-seller' }); V6.open(\'companies\'); return false;">Для бизнеса</a></div></section>`;
        } else {
          const ls_ = byNoCode(r.lessons || []).map(lessonOf).filter(Boolean);
          const routes = (typeof ROUTES !== 'undefined' ? ROUTES : []).filter((x) => (r.legacyRoutes || []).includes(x.id));
          const group = r.taskGroup ? D.groups.find((g) => g.id === r.taskGroup) : null;
          const aiGroup = ['self', 'teacher', 'student'].includes(r.id) ? D.groups.find((g) => g.id === 'ai') : null;
          const ready = ls_.filter((l) => l.content);
          const roleGroups = [group, aiGroup].filter(Boolean).map((g) => g.id);
          const roleReady = D.units.filter((u) => hasSteps(u) && !u.review && roleGroups.includes(D.tasks[u.task].group) && (r.id !== 'project' || /prioritize|manage/.test(D.tasks[u.task].direction.id)));
          // черновики роли (review: true): готовых нет, но открыть уже можно — говорим честно, а не «появятся»
          // свои задания на проверке показываем всегда и первыми: общие «для всех» не должны их прятать (26.11)
          const roleDrafts = D.units.filter((u) => hasSteps(u) && u.review && group && D.tasks[u.task].group === group.id);
          const draftBlock = roleDrafts.length ? `<section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">Задания на проверке</h2><p>${roleDrafts.length} ${plural(roleDrafts.length, 'задание', 'задания', 'заданий')} с пометкой «черновик»: их уже можно открыть и пройти, мы проверяем их на живых примерах.</p></div></div><div class="v6-dir">${roleDrafts.map((u) => `<a class="v6-dr" href="#unit-${e(u.id)}" onclick="V6.openUnit('${e(u.id)}','role'); return false;"><span>${unitState(u.id).result === 'yes' ? '✓ ' : ''}${e(u.title)}</span><span class="m">${u.minutes} мин</span></a>`).join('')}</div></section>` : '';
          const taskBlock = roleReady.length ? `<section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">${roleReady.some((u) => group && D.tasks[u.task].group === group.id) ? 'Готовые задания' : 'Пригодится всем'}</h2><p>Готово ${roleReady.length} ${plural(roleReady.length, 'задание', 'задания', 'заданий')}, начать можно сразу.</p></div></div><div class="v6-dir">${roleReady.map((u, i) => `${D.tasks[u.task].group === 'ai' && (i === 0 || D.tasks[roleReady[i - 1].task].group !== 'ai') ? '<h3>ИИ-практика</h3>' : ''}<a class="v6-dr" href="#unit-${e(u.id)}" onclick="V6.openUnit('${e(u.id)}','role'); return false;"><span>${unitState(u.id).result === 'yes' ? '✓ ' : ''}${e(u.title)}</span><span class="m">${u.minutes} мин</span></a>`).join('')}</div></section>` : '';
          body = `<div class="v6-role-hero"><div><span class="v6t ${r.state === 'growing' ? 'is-grey' : ''}">${roleReady.length ? 'Готовые задания' : roleDrafts.length ? 'Задания на проверке' : r.state === 'growing' ? 'Роль растёт' : 'Роль'}</span><h1 class="v6-d" style="margin-top:20px !important">${e(r.title)}</h1>
              <p class="v6-lead">${e(r.description)}.</p>${pick}</div>${ART_WEBP.has('role-' + r.id) ? art('role-' + r.id, 'v6-phero-art') : ''}</div>
            ${draftBlock}${taskBlock}
            ${r.state === 'growing' && !roleReady.length && !roleDrafts.length ? `<section class="v6-sec" style="margin-top:56px"><div class="v6-card"><h3 class="v6-h3">Что уже есть и что будет</h3><p class="v6-lead" style="font-size:18px">Сейчас для этой роли ${ready.length} ${pluralUrok(ready.length)}${routes.length ? ` и ${routes.length === 1 ? 'готовый маршрут' : 'готовые маршруты'}` : ''}. Задачи и короткие задания появятся — роль растёт.</p></div></section>` : ''}
            ${routes.length ? `<section class="v6-sec"><div class="v6-sec-head"><h2 class="v6-h2">Готовые маршруты</h2></div><div class="v6-grid2">${routes.map((x) => `<div class="v6-task"><h3>${e(stripEmoji(x.title))}</h3><p>${e(x.description || '')}</p><span class="v6-meta">${e(x.meta || '')}</span><button class="v6b is-soft is-sm" onclick="${x.lessons && x.lessons.length ? `openLesson(${lessonArg(x.lessons[0])})` : `openSection('${e(x.section || 'main')}')`}">Начать маршрут</button></div>`).join('')}</div></section>` : ''}
            ${r.id === 'creator' ? `<section class="v6-sec"><div class="v6-dark v6-dark-row"><div><span class="v6-meta">Путь роли</span><h2 class="v6-h2" style="margin-top:12px !important">${e(D.paths.main.title)}</h2><p style="margin-top:12px">Общий старт из пяти уроков, потом четыре уровня. Каждый замыкается Вехой.</p></div><button class="v6b is-accent" onclick="V6.open('paths')">Открыть путь</button></div></section>`
              : !ls_.length ? '' : `<section class="v6-sec"><div class="v6-sec-head"><h2 class="v6-h2">Уроки роли</h2></div><div class="v6-card"><ul class="v6-steps">${ls_.map((l) => l.content ? `<li class="${done(l.id) ? 'is-done' : ''}"><a onclick="openLesson(${lessonArg(l.id)})"><span class="dot">${done(l.id) ? '✓' : ''}</span><span>${e(l.title)}</span><span class="v6-meta">${l.duration ? l.duration + ' мин' : ''}</span></a></li>` : `<li><span class="row"><span class="dot"></span><span class="v6-meta">${e(l.title)}</span><span class="v6-meta">пишется</span></span></li>`).join('')}</ul></div></section>`}
            ${DATA_PATHS[r.taskGroup] ? (() => { const x = dataPath(r.taskGroup); return `<section class="v6-sec"><a class="v6-next v6-dark" href="#path-${x.key}" onclick="V6.${x.key === 'product' ? 'openProductPath' : 'openMarketingPath'}('role'); return false;"><span class="v6-next-in"><span class="v6-next-l">Путь роли${x.readyN ? '' : ' · скоро'}</span><span class="v6-next-t">${e(x.title)}</span><span class="v6-next-p">${r.id === 'project' ? 'Для проджекта главное — этапы «Приоритизация» и «Управление работой».' : x.stages.map((s_, i) => i ? s_.title.toLowerCase() : s_.title).join(', ') + '.'}</span></span><span class="v6b is-accent v6-btn-xl">Открыть путь</span></a></section>`; })() : ''}
            ${r.id === 'owner' ? `<section class="v6-sec"><a class="v6-next v6-dark" href="#brand-stages" onclick="V6.open('brand-stages'); return false;"><span class="v6-next-in"><span class="v6-next-l">Стадии бренда · диагностика за 3 минуты</span><span class="v6-next-t">На какой стадии ваш бренд и что делать первым</span></span>${CHEV}</a></section>` : ''}
            ${methodsBlock(r.id, AI_ROLES.includes(r.id) ? 'Методы работы с ИИ' : 'Методы роли')}`;
        }
        document.getElementById('v6-role').innerHTML = body;
      }).catch(() => fail('v6-role'));
    }, 'roles');
  }
  function channels(cb) {
    const ch = new Set(JSON.parse(ls.get(KEY.channels) || '[]'));
    cb.checked ? ch.add(cb.value) : ch.delete(cb.value);
    ls.set(KEY.channels, JSON.stringify([...ch]));
  }

  // ---------- задачи ----------
  function tasksPage() {
    shell('<div class="v6c" id="v6-tasks"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    load().then(() => {
      document.getElementById('v6-tasks').innerHTML = `<div class="v6-sechero"><div><h1 class="v6-d">Решения</h1><p class="v6-lead">${(() => { const n = D.units.filter((u) => (u.steps || []).length).length; return `${n} ${plural(n, 'задание', 'задания', 'заданий')}`; })()} по шагам на ваших данных, с готовым запросом для ИИ и проверкой. Выберите подборку, фильтр или опишите задачу.</p>${askForm('v6-ask-t')}</div>${art('icon-zadachi', 'v6-icon-art')}</div>
        <section class="v6-sec" id="kd-cat"></section>`;
      if (window.Koloda) Koloda.catalog(D, document.getElementById('kd-cat'), document.getElementById('v6-ask-t'));
      const search = new URLSearchParams(location.search);
      const field = document.getElementById('v6-ask-t');
      if (search.has('q') && search.get('q').trim()) { field.value = search.get('q').slice(0, 500); field.dispatchEvent(new Event('input')); ask(field.form); }
      else if (search.has('search')) field.focus();
    }).catch(() => fail('v6-tasks'));
  }
  function openTask(id, from) {
    go('task-' + id, () => {
      shell('<div class="v6c" id="v6-task"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        const t = D.tasks[id];
        const box = document.getElementById('v6-task');
        if (!t) { box.innerHTML = '<h1 class="v6-d" style="padding-top:56px">Такой задачи нет</h1><p><button class="v6-link" onclick="V6.open(\'tasks\')">Все задачи →</button></p>'; return; }
        track('task-open', { task: id, from: from || 'link' });
        const us = unitsOf(id);
        const result = (us.find((u) => u.result) || {}).result;
        const neigh = (t.direction.tasks || []).filter((x) => x.id !== id);
        const door = (us.find((u) => u.agencyDoor) || {}).agencyDoor;
        const needs = [...new Set(us.flatMap((u) => u.needs || []))];
        const way = (u, i) => {
          const meta = [u.minutes ? `≈ ${u.minutes} мин` : '', u.level || '', ...(u.tools || []), u.noVpn ? 'без VPN' : ''].filter(Boolean);
          const ready = hasSteps(u) || (u.fromLesson && lessonOf(u.fromLesson) && lessonOf(u.fromLesson).content);
          const label = us.length > 1 ? ({ 'уверенный': 'Уверенный', 'продвинутый': 'Продвинутый' }[u.level] || 'Простой') : 'Способ';
          return `<article class="v6-way2${ready ? '' : ' is-soon'}"><span class="v6-pcard-label">${label}${ready ? '' : ' · скоро'}</span><h3>${e(u.title)}</h3>
            <p>${hasSteps(u) ? `${u.steps.length} ${plural(u.steps.length, 'шаг', 'шага', 'шагов')}${u.fromLesson && lessonOf(u.fromLesson) ? ` · подробнее в уроке <a href="#lesson-${e(u.fromLesson)}" onclick="openLesson(${lessonArg(u.fromLesson)}); return false;">«${e(lessonOf(u.fromLesson).title.split(':')[0])}»</a>` : ''}` : ready ? `По уроку ${e(u.fromLesson)}: ${e(lessonOf(u.fromLesson).title)}` : 'Этот способ готовится.'}</p>
            ${meta.length ? `<div class="v6-tags">${meta.map((m) => `<span class="v6t">${e(m)}</span>`).join('')}</div>` : ''}
            ${ready ? `<span><button class="v6b v6-btn-lg ${i ? 'is-soft' : ''}" onclick="${hasSteps(u) ? `V6.openUnit('${e(u.id)}','task')` : `openLesson(${lessonArg(u.fromLesson)})`}">${(unitState(u.id).result === 'yes') ? 'Открыть ещё раз' : 'Начать'}</button></span>` : ''}</article>`;
        };
        // Крошки по группе задачи: раньше здесь всегда стоял «Продаю онлайн», и у задач продакта и маркетолога путь был неверный.
        const roleLabel = { seller: 'Продажи онлайн', product: 'Продукт и проекты', marketing: 'Маркетинг', self: 'Для себя' }[t.group];
        const back = roleLabel ? `V6.chooseRole('${e(t.group)}','task')` : `V6.open('tasks')`;
        box.innerHTML = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="${back}">${e(roleLabel || 'Задачи')}</a><span>/</span><a onclick="${back}">${e(t.direction.title)}</a><span>/</span><span>Задача</span></nav>
          <section class="v6-phero v6-thero"><div class="v6-phero-text"><h1 class="v6-d">${e(t.title)}</h1>
            ${result ? `<div class="v6-gets"><span class="v6-pcard-label">Что получите</span><span>${e(result)}</span></div>` : `<div class="v6-gets"><span class="v6-pcard-label">Что получите</span><span>${t.status === 'soon' ? 'Задача готовится: скоро здесь появятся способы её решить.' : 'Описание результата появится вместе со способом.'}</span></div>`}</div>
            ${art('task', 'v6-phero-art v6-sp-art')}</section>
          <section class="v6-tsec"><h2 class="v6-h2">Выберите способ</h2>
            ${us.length ? `<div class="v6-ways2">${us.map(way).join('')}</div>` : t.method && fwById(t.method) ? `<div class="v6-ways2"><article class="v6-way2"><span class="v6-pcard-label">Метод</span><h3>${e(fwById(t.method).title)}</h3><p>${e(fwById(t.method).solves || '')} Короткое задание по шагам пишется, а метод уже рабочий: шаги, готовый запрос и проверка.</p><span><button class="v6b v6-btn-lg" onclick="V6.openFw('${e(t.method)}','task')">Открыть метод</button></span></article></div>` : '<div class="v6-ways2"><article class="v6-way2 is-soon"><span class="v6-pcard-label">скоро</span><h3>Способы появятся</h3><p>Для этой задачи пока нет готового задания.</p></article></div>'}</section>
          ${(() => { const fs = fwOfTask(t); return fs.length ? `<section class="v6-tsec"><div class="v6-sec-head is-split"><h2 class="v6-h2">Методы этой задачи</h2><p>Каким методом думать о задаче. У каждого — калькулятор, промпт или инструмент.</p></div>${fwGrid(fs.slice(0, 6), 'task')}</section>` : ''; })()}
          <section class="v6-tsec v6-tbottom"><div class="v6-tmain">${needs.length ? `<div class="v6-needs"><h3>Что понадобится</h3>${needs.map((n) => `<div><span class="v6-needs-dot"></span>${e(n)}</div>`).join('')}</div>` : ''}</div>
            <aside class="v6-side"><button class="v6-note" onclick="umTrack('alyosha-open', { from: 'task' }); aleshaToggle()"><span class="v6-ava">А</span><span>Застряли или не знаете, с чего начать? Спросите, подскажу.</span></button>
              ${neigh.length ? `<div class="v6-neigh"><span class="v6-meta">Соседние задачи</span>${neigh.map((x) => x.status === 'soon' ? `<span class="v6-neigh-i is-soon"><span>${e(x.title)}</span><span class="m">скоро</span></span>` : `<a class="v6-neigh-i" href="#" onclick="V6.openTask('${e(x.id)}','task'); return false;"><span>${e(x.title)}</span><span class="m">${taskMins(x.id) || (taskReady(x.id) ? '' : 'скоро')}</span></a>`).join('')}</div>` : ''}
              ${door ? `<div class="v6-tdoor"><span>${e(door)}</span><a href="#companies" onclick="umTrack('agency-door', { from: 'task' }); V6.open(\'companies\'); return false;">Как обучить команду</a></div>` : ''}
            </aside></section>`;
      }).catch(() => fail('v6-task'));
    }, 'tasks');
  }

  // ---------- Карта главного Пути (DESIGN.md 0.4 «Карта Пути», 04.12.2026) ----------
  // Панель r28: пунктирная тропа, кружки уровней, текущий залит --accent-fill с ореолом и подписью «Вы здесь».
  // Текущий — уровень, где урок, на котором человек остановился; не начинал — База. Алёша сидит на углу, клик — чат.
  function pathMap(m, r) {
    const id = r && r.id != null ? String(r.id) : null;
    const stops = [{ n: '★', t: m.commonStart.title || 'База ИИ', s: pn(m.commonStart.lessons.length, 'урок', 'урока', 'уроков') + ', для всех', ls: m.commonStart.lessons }]
      .concat(m.levels.map((l) => ({ n: String(l.n), t: l.title, s: pn(l.lessons.length, 'урок', 'урока', 'уроков') + (l.milestone ? ' · Веха' : ''), ls: l.lessons })));
    let now = id ? stops.findIndex((x) => x.ls.includes(id)) : 0;
    if (now < 0) now = 0;
    return `<section class="v6-psec"><div class="v6-pmap">
      <button type="button" class="v6-pmap-sit" onclick="umTrack('alyosha-open', { from: 'path-map' }); aleshaToggle()" aria-label="Спросить Алёшу"><img src="v6/art/alesha/sit.svg" alt="" width="120" height="160"></button>
      <h2 class="v6-psec-h">Главный путь: вас ведут шаг за шагом</h2>
      <p class="v6-pmap-sub">От первых запросов до своих инструментов. Видно, где вы сейчас и что дальше, а в конце уровня — вещь, собранная своими руками.</p>
      <ol class="v6-pmap-trail">${stops.map((x, i) => `<li class="v6-pmap-st${i === now ? ' is-now' : i < now ? ' is-done' : ''}"><a href="#path-main" onclick="V6.openMainPath('paths'); return false;"><span class="v6-pmap-dot" aria-hidden="true">${x.n}</span><b>${e(x.t)}</b><span>${e(x.s)}</span>${i === now ? '<span class="v6-pmap-here">Вы здесь</span>' : ''}</a></li>`).join('')}</ol>
    </div></section>`;
  }

  // ---------- Пути: все пути равны, у каждого своя страница ----------
  function pathsPage() {
    shell('<div class="v6c" id="v6-paths"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    load().then(() => {
      const r = resume(true);
      const m = D.paths.main;
      const sp = D.paths.rolePaths.find((p) => p.role === 'seller');
      const pp = dataPath('product'), mp = dataPath('marketing');
      const mine = ls.get(KEY.role);
      const started = lessonProgress();
      const trailWhere = { 'level-1': 'ответвляется после уровня 1', 'common-start': 'сразу после общего старта', 'level-2': 'рядом с уровнем 2' };
      const trailArt = { projects: 'trail-projects', everyday: 'trail-everyday', industry: 'trail-industry', claude: 'trail-claude', vibe: 'trail-vibe' };
      const card = (o) => `<a class="v6-pathc" href="#${o.hash}" onclick="${o.on}; return false;">${art(o.art)}<span class="v6-pathc-in"><span class="v6-pcard-label">${o.label}${o.mine ? ' · <b>ваш</b>' : ''}</span><span class="v6-pathc-t">${e(o.title)}</span><span class="v6-pathc-p">${e(o.text)}</span>
        <span class="v6-tags">${o.chips.map((c, i) => `<span class="v6t${i || !o.accentFirst ? ' is-grey' : ''}">${e(c)}</span>`).join('')}</span><span class="v6-pathc-go">Открыть путь ${CHEV}</span></span></a>`;
      document.getElementById('v6-paths').innerHTML = `<section class="v6-phero"><div class="v6-phero-text"><span class="v6-eyebrow">Обучение · пути</span><h1 class="v6-d">Всё, что идёт по порядку</h1><p class="v6-phero-lead">Путь — порядок шагов к результату. Главный ведёт к своим ИИ-приложениям, пути ролей — к результату в работе. Выберите тот, что про вас; пройденное засчитывается везде.</p></div>${art('paths-hero', 'v6-phero-art')}</section>
        ${pathMap(m, started ? r : null)}
        <section class="v6-psec"><div class="v6-pathgrid">
          ${card({ hash: 'path-main', on: "V6.openMainPath('paths')", art: 'main-path', label: 'Для всех', title: m.title, text: `Основы из ${m.commonStart.lessons.length} уроков и уровни: от первых промптов к своим приложениям.`, chips: [started ? (typeof r.id === 'number' ? 'вы на уроке ' + r.id : 'начат') : 'с нуля', `${m.levels.length} ${plural(m.levels.length, 'уровень', 'уровня', 'уровней')}`, pn(m.levels.filter((l) => l.milestone).length, 'Веха', 'Вехи', 'Вех')], accentFirst: started, mine: mine === 'creator' })}
          ${card({ hash: 'path-seller', on: "V6.openSellerPath('paths')", art: 'seller-path', label: 'Продажи онлайн', title: sp.title, text: `Три этапа по деньгам: ${sp.stages.map((x) => x.promise).join(', ')}.`, chips: [pn(sp.stages.length, 'этап', 'этапа', 'этапов'), pn(sp.stages.filter((x) => x.milestone).length, 'Веха', 'Вехи', 'Вех'), pn(D.resources.length, 'полезная вещь', 'полезные вещи', 'полезных вещей')], mine: mine === 'seller' })}
          ${[[pp, 'V6.openProductPath', mine === 'product' || mine === 'project'], [mp, 'V6.openMarketingPath', mine === 'marketing']].map(([x, fn, isMine]) => card({ hash: 'path-' + x.key, on: `${fn}('paths')`, art: x.art, label: x.label, title: x.title, text: `${x.stages.map((s_, i) => i ? s_.title.toLowerCase() : s_.title).join(', ')}.`, chips: [x.readyN ? '' : 'скоро', `${x.stages.length} ${plural(x.stages.length, 'этап', 'этапа', 'этапов')}`, pn(x.stages.filter((s_) => s_.milestone).length, 'Веха', 'Вехи', 'Вех'), pn(x.fwCount, 'метод', 'метода', 'методов')].filter(Boolean), accentFirst: !x.readyN, mine: isMine })).join('')}
        </div></section>
        <section class="v6-psec"><a class="v6-next v6-dark" href="#brand-stages" onclick="V6.open('brand-stages'); return false;"><span class="v6-next-in"><span class="v6-next-l">Стадии бренда · диагностика за 3 минуты</span><span class="v6-next-t">На какой стадии ваш бренд и что делать первым</span></span>${CHEV}</a></section>
        <section class="v6-psec"><div class="v6-sec-head"><h2 class="v6-psec-h">Мини-курсы</h2><p>Короткие ветки рядом с путями. Пройденное засчитывается и в пути, и в роли.</p></div>
          <div class="v6-trails">${D.paths.trails.map((t) => `<a class="v6-trail" href="#" onclick="openSection('${e(t.id)}'); return false;">${art(trailArt[t.id] || 'trail-projects')}<span class="v6-trail-in"><span class="v6-trail-w">${t.branchAfter ? trailWhere[t.branchAfter] || '' : 'шесть проектов · можно без опыта'}</span><span class="v6-trail-t">${e(t.title)}</span></span></a>`).join('')}</div></section>`;
    }).catch(() => fail('v6-paths'));
  }

  // ---------- главный путь (Path.dc.html: уровни и главы) ----------
  // «Вам подойдёт, если» и «Что обычно останавливает» (10.12): данные путей в paths.json → fit, у «Для бизнеса» — CO_FIT ниже
  function fitBlock(fit, id) {
    if (!fit) return '';
    const li = (a) => a.map((x) => `<li>${e(x)}</li>`).join('');
    return `<section class="v6-psec v6-fit" id="${id}"><div class="v6-grid2"><div class="v6-task"><h3>Подойдёт, если</h3><ul class="v6-fit-l">${li(fit.yes)}</ul></div><div class="v6-task"><h3>Не подойдёт, если</h3><ul class="v6-fit-l">${li(fit.no)}</ul></div></div>
      <h2 class="v6-psec-h v6-fit-h">Что обычно останавливает</h2><div class="v6-fitq">${fit.faq.map(([q, a]) => `<details ontoggle="if (this.open) V6.coTrack('fit-faq', '${id}')"><summary><b>${e(q)}</b><span class="v6-more-cue" aria-hidden="true">Ответ</span></summary><p>${e(a)}</p></details>`).join('')}</div></section>`;
  }
  function openMainPath(from) {
    go('path-main', () => {
      shell('<div class="v6c" id="v6-pm"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        track('path-open', { path: 'main', from: from || 'link' });
        const r = resume(true);
      const lArg = lessonArg(r.id);
      const m = D.paths.main;
      const cnt = (ids) => `${ids.filter(done).length}/${ids.length}`;
      const isHere = (ids) => ids.map(String).includes(String(r.id));
      const quizLink = (n) => (typeof QUIZZES !== 'undefined' && QUIZZES[n]) ? `<a class="v6-quiz" href="#" onclick="openQuiz(${n}); return false;">Проверка уровня →</a>` : '';
      const head = (label, here) => `<div class="v6-chap-head"><span class="v6-meta">${label}</span>${here ? '<span class="v6t is-sm">вы здесь</span>' : ''}</div>`;
      const foot = (veha, n) => `<div class="v6-chap-foot"><span><span class="v6-meta">Веха · </span>${e(veha)}</span>${quizLink(n)}</div>`;
      const firstOpen = (ids) => ids.find((id) => !done(id) && lessonOf(id) && lessonOf(id).content) || ids[0];
      const startRows = () => rowList(m.commonStart.lessons.map((id) => { const l = lessonOf(id); const now = String(r.id) === String(id) && !done(id);
        return { n: id, t: shortLessonLabel(l.title), c: done(id) ? 'пройден' : now ? 'сейчас' : (l.duration ? l.duration + ' мин' : ''), on: `openLesson(${lessonArg(id)})`, now, done: done(id) }; }));
      const level = (lv) => {
        const rows = rowList(lv.chapters.map((ch, i) => { const ready = ch.lessons.some((id) => lessonOf(id) && lessonOf(id).content); const now = isHere(ch.lessons);
          return { n: ROMAN[i], t: ch.title, c: !ready ? 'пишется' : now ? 'сейчас' : cnt(ch.lessons), on: ready ? `openLesson(${lessonArg(firstOpen(ch.lessons))})` : null, now }; }));
        return `<div class="v6-card v6-chapter">${head('Уровень ' + lv.n, isHere(lv.lessons))}<h3 class="v6-h3">${e(lv.title)}</h3><p class="v6-chap-desc">${e(lv.description || '')}</p>${rows}
          ${lv.note ? `<p class="v6-meta" style="margin:0">${e(lv.note.charAt(0).toUpperCase() + lv.note.slice(1))}</p>` : ''}${foot(lv.milestone ? lv.milestone.title : 'появится вместе с уроками', lv.n)}</div>`;
      };
      // схема пути: рельс «общий старт → уровни» с вехами и тропинками; отдельный мир — в конце, единственный обведённый блок
      const scheme = () => {
        const br = (key) => D.paths.trails.filter((t) => t.branchAfter === key);
        const tl = (t) => `<a href="#" onclick="openSection('${e(t.id)}'); return false;">${e(t.title)}</a>`;
        const st = (ids) => { const ready = ids.filter((id) => lessonOf(id) && lessonOf(id).content); return isHere(ids) ? 'is-now' : ready.length && ready.every(done) ? 'is-done' : ''; };
        const node = (k, title, meta, ids, key) => { const s = st(ids), tr = br(key);
          return `<li class="v6-rail-n ${s}"><span class="v6-rail-d" aria-hidden="true">${s === 'is-done' ? '✓' : ''}</span><span class="v6-meta">${k}${s === 'is-now' ? ' · вы здесь' : ''}</span><b>${e(title)}</b><span class="v6-rail-m">${meta}</span>${tr.length ? `<span class="v6-rail-br">тропинки: ${tr.map(tl).join(', ')}</span>` : ''}</li>`; };
        const world = D.paths.trails.filter((t) => !t.branchAfter);
        return `<ol class="v6-rail" aria-label="Схема главного пути">${node('Основы', m.commonStart.title, 'для всех ролей', m.commonStart.lessons, 'common-start')}${m.levels.map((lv) => node('Уровень ' + lv.n, lv.title, lv.milestone ? 'веха: ' + e(lv.milestone.title) : 'пишется', lv.lessons, 'level-' + lv.n)).join('')}${world.map((t) => `<li class="v6-rail-n is-world"><span class="v6-rail-d" aria-hidden="true"></span><span class="v6-meta">Отдельный мир</span><b>${tl(t)}</b><span class="v6-rail-m">открыт всем, свои правила</span></li>`).join('')}</ol>`;
      };
      const trailWhere = { 'level-1': 'ответвляется после уровня 1', 'common-start': 'сразу после общего старта', 'level-2': 'рядом с уровнем 2' };
      const sp = D.paths.rolePaths.find((p) => p.role === 'seller');
      const trailArt = { projects: 'trail-projects', everyday: 'trail-everyday', industry: 'trail-industry', claude: 'trail-claude', vibe: 'trail-vibe' };
      const hereLabel = typeof r.id === 'number' ? 'урок ' + r.id : r.title;
        document.getElementById('v6-pm').innerHTML = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('paths')">Обучение</a><span>/</span><span>${e(m.title)}</span></nav>
          <section class="v6-phero" style="padding-top:24px;padding-bottom:56px"><div class="v6-phero-text"><span class="v6-eyebrow">Главный путь · для всех</span><h1 class="v6-d">${e(m.title)}</h1><p class="v6-phero-lead">От первых промптов к своим ИИ-приложениям. Общий старт из пяти уроков, потом четыре уровня. Каждый замыкается Вехой: вещью, собранной своими руками.</p></div>${art('main-path', 'v6-phero-art v6-sp-art')}</section>
          <section class="v6-psec"><div class="v6-pmain"><div class="v6-pmain-text"><span class="v6-pcard-label">${lessonProgress() ? 'Вы здесь, ' + e(hereLabel) : 'Начните с общего старта'}</span><h2 class="v6-pmain-h">${lessonProgress() ? 'Продолжить' : 'Первый урок'}</h2><p>${e(r.title || '')}</p>
              <span class="v6-btns"><button class="v6b v6-btn-lg" onclick="openLesson(${lArg})">${lessonProgress() ? 'Продолжить ' + (typeof r.id === 'number' ? 'урок ' + r.id : 'урок') : 'Начать'}</button><button class="v6b is-soft v6-btn-lg" onclick="openSection('main')">Все уроки</button></span></div>
              <div class="v6-scheme">${scheme()}</div></div>
            <div class="v6-pgrid">
              <article class="v6-card v6-chapter">${head('Основы · для всех', isHere(m.commonStart.lessons))}<h3 class="v6-h3">${e(m.commonStart.title)}</h3><p class="v6-chap-desc">${e(m.commonStart.description)}</p>${startRows()}${foot('после урока 5 — развилка', 1)}</article>
              ${m.levels.map(level).join('')}
            </div></section>
          ${fitBlock(m.fit, 'fit-main')}
          ${methodsBlock('creator', 'Методы работы с ИИ')}`;
      }).catch(() => fail('v6-pm'));
    }, 'paths');
  }

  // ---------- пути продакта и маркетолога: каркас из данных (tasks.json · группа роли + фреймворки) ----------
  // этапы = направления задач роли; шаги = задачи; «методы этапа» = карточки с task или alsoIn этого направления
  const DATA_PATHS = {
    product: { group: 'product', title: 'Путь продакта', label: 'Продукт и проекты', role: 'product', lessonRoles: ['product', 'project'], art: 'product-path',
      both: /prioritize|manage/, note: 'Проджект идёт по этапам «Приоритизация» и «Управление работой».' },
    marketing: { group: 'marketing', title: 'Путь маркетолога', label: 'Маркетинг', role: 'marketing', lessonRoles: ['marketing'], art: 'marketing-path',
      note: 'В этапы встроены методы из e-commerce: ДРР и ROMI, маржинальный доход по каналам, ассортиментная матрица, репутация и отзывы.' },
  };
  function dataPath(key) {
    const cfg = DATA_PATHS[key];
    const g = D.groups.find((x) => x.id === cfg.group);
    const stages = g.directions.map((d, i) => ({ n: i + 1, id: d.id, title: d.title, tasks: d.tasks || [],
      fws: D.fw.filter((c) => c.task === d.id || (c.alsoIn || []).includes(d.id)).sort(fwSort) }));
    // «скоро» только там, где пока нечего открыть (Руслан 30.11: «скоро» на рабочих этапах путает)
    const readyN = stages.reduce((n, st) => n + st.tasks.filter((t) => taskReady(t.id)).length, 0);
    const dp = (D.paths.dataPaths || {})[key] || {};
    stages.forEach((st) => { st.milestone = (dp.milestones || {})[st.id] || null; });
    return Object.assign({ key, stages, readyN, dp, fwCount: stages.reduce((n, st) => n + st.fws.length, 0) }, cfg);
  }
  function openDataPath(key, from) {
    go('path-' + key, () => {
      shell('<div class="v6c" id="v6-pp"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        track('path-open', { path: key, from: from || 'link' });
        const pp = dataPath(key);
        const sp = D.paths.rolePaths.find((p) => p.role === 'seller');
        const lessons = [...new Set(pp.lessonRoles.flatMap((r) => role(r).lessons || []))].filter((id) => lessonOf(id));
        const stage = (st) => `<section class="v6-stage"><div class="v6-stage-head"><div><span class="v6-pcard-label">Этап ${st.n}${st.tasks.some((t) => taskReady(t.id) || t.method) ? '' : ' · скоро'}${pp.both && pp.both.test(st.id) ? ' · и для проджекта' : ''}</span><h2 class="v6-pmain-h">${e(st.title)}</h2></div><span class="v6-pcard-label">${st.tasks.length} ${plural(st.tasks.length, 'задача', 'задачи', 'задач')}${(() => { const r = st.tasks.filter((t) => taskReady(t.id)).length; return r && r < st.tasks.length ? `, готово ${r}` : ''; })()} · ${st.fws.length} ${plural(st.fws.length, 'метод', 'метода', 'методов')}</span></div>
          <div class="v6-steps-list">${st.tasks.map((t) => `<div class="v6-step"><span class="v6-dotc${taskDone(t.id) ? ' is-done' : ''}">${taskDone(t.id) ? '✓' : ''}</span><div class="v6-step-b"><span class="v6-step-tags"><span class="v6t is-sm">задача</span><span class="v6-step-s">${taskReady(t.id) ? (() => { const su = unitsOf(t.id).find(hasSteps); if (su) return `задание · ${su.steps.length} ${plural(su.steps.length, 'шаг', 'шага', 'шагов')}${su.review ? ' · черновик' : ''}`; const l = lessonOf((unitsOf(t.id).find((u) => u.fromLesson) || {}).fromLesson); return l ? `по уроку «${e(l.title.split(':')[0])}»` : 'по уроку'; })() : t.method && fwById(t.method) ? `метод «${e(fwById(t.method).title)}»` : 'способ решения скоро'}</span></span>${!taskReady(t.id) && t.method && fwById(t.method) ? `<a class="v6-step-t" href="#fw-${e(t.method)}" onclick="V6.openFw('${e(t.method)}','${key}-path'); return false;">${e(t.title)}</a>` : `<a class="v6-step-t" href="#task-${e(t.id)}" onclick="V6.openTask('${e(t.id)}','${key}-path'); return false;">${e(t.title)}</a>`}</div><span class="v6-step-m"></span></div>`).join('')}</div>
          ${st.fws.length ? `<div class="v6-stage-fw"><span class="v6-pcard-label">Методы этапа</span><span class="v6-rchips">${st.fws.map((c) => `<a class="v6-rchip" href="#fw-${e(c.id)}" onclick="V6.openFw('${e(c.id)}','${key}-path'); return false;">${e(c.title)}</a>`).join('')}</span></div>` : ''}
          ${st.milestone ? `<div class="v6-mile"><div class="v6-mile-l"><span class="v6-mile-e">Веха этапа ${st.n} · Алёша проверит по критериям</span><span class="v6-mile-t">${e(st.milestone.title)}</span><span class="v6-mile-g">${e(st.milestone.gives || '')}</span><span><a class="v6-mile-b" href="#veha-${key}-${st.n}" onclick="V6.openVeha(${st.n},'path','${key}'); return false;">Собрать и показать Алёше</a></span></div><div class="v6-mile-r">${st.milestone.rubric.map((c) => `<span><span class="v6-mile-dot">${c.must ? '●' : '○'}</span>${e(c.criterion)}</span>`).join('')}</div></div>` : ''}</section>`;
        document.getElementById('v6-pp').innerHTML = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('paths')">Обучение</a><span>/</span><a onclick="V6.openRole('${pp.role}','${key}-path')">${e(role(pp.role).title)}</a><span>/</span><span>${e(pp.title)}</span></nav>
          <section class="v6-phero" style="padding-top:24px;padding-bottom:56px"><div class="v6-phero-text"><span class="v6-eyebrow">Путь роли · ${e(pp.label)}</span><h1 class="v6-d">${e(pp.title)}</h1>
            <p class="v6-phero-lead">${pp.stages.length} ${plural(pp.stages.length, 'этап', 'этапа', 'этапов')} в том порядке, в каком идёт работа: ${pp.stages.map((x) => x.title.toLowerCase()).join(', ')}. </p>${pp.dp.lead ? `<p class="v6-phero-lead">${e(pp.dp.lead)}</p>` : ''}
            <span class="v6-tags">${pp.readyN ? '' : '<span class="v6t is-sm">скоро</span>'}<span class="v6t is-sm is-grey">${pp.stages.length} ${plural(pp.stages.length, 'этап', 'этапа', 'этапов')}</span><span class="v6t is-sm is-grey">${pn(pp.stages.filter((x) => x.milestone).length, 'Веха', 'Вехи', 'Вех')}</span><span class="v6t is-sm is-grey">${pn(pp.fwCount, 'метод', 'метода', 'методов')}</span></span></div>${art(pp.art, 'v6-phero-art v6-sp-art')}</section>
          <div class="v6-sp-body">
            <section class="v6-prep"><span class="v6-prep-h">Подготовка · ${(sp.prep || []).reduce((n, x) => n + (x.minutes || 0), 0)} минут</span><div class="v6-prep-g">${(sp.prep || []).map((x) => { const go = stepGo(x); const inner = `<span class="v6-prep-l"><span class="v6-dotc"></span><span class="v6-prep-t">${e(x.title)}</span></span><span class="v6-prep-m">${e(STEP_KIND[x.kind] || x.kind)} · ${x.minutes} мин</span>`;
              return go ? `<a class="v6-prep-i" href="#" onclick="${go}; return false;">${inner}</a>` : `<span class="v6-prep-i">${inner}</span>`; }).join('')}</div></section>
            ${lessons.length ? `<section class="v6-prep"><span class="v6-prep-h">Уже можно пройти · уроки роли</span>${rowList(byNoCode(lessons).map((id, i) => { const l = lessonOf(id); return { n: String(i + 1), t: l.title, c: done(id) ? 'пройден' : l.content ? mins(id) : 'пишется', on: l.content ? `openLesson(${lessonArg(id)})` : null, done: done(id) }; }))}</section>` : ''}
            ${(() => { const us = (pp.dp.start || []).map(unitById).filter(Boolean); return us.length ? `<section class="v6-psec v6-sp-start"><h2 class="v6-psec-h">С чего начать сегодня</h2>
              <div class="v6-grid3" style="margin-top:24px">${us.map((u) => `<div class="v6-task"><span class="v6-meta">${u.minutes} мин · ${e(u.level || 'с нуля')}</span><h3>${e(u.title)}</h3><p>${e(u.result || '')}</p><a class="v6b is-soft is-sm" href="#unit-${e(u.id)}" onclick="V6.openUnit('${e(u.id)}','${key}-start'); return false;">Начать</a></div>`).join('')}</div></section>` : ''; })()}
            ${fitBlock(pp.dp.fit, 'fit-' + key)}
            ${pp.stages.map(stage).join('')}
            <p class="v6-sp-note">${e(pp.note)} Задачи, для которых короткое задание ещё пишется, ведут в карточку метода: там шаги, готовый запрос и проверка.</p>
            <a class="v6-learn-s is-ready" style="margin-top:16px" href="navyki/#${key}"><span><b>Весь путь для ИИ-агента</b><span class="v6-meta">набор для Claude Code и Codex: этапы, задания с запросами, метрики и проверки</span></span><span class="v6-meta">открыть →</span></a>
          </div>`;
      }).catch(() => fail('v6-pp'));
    }, 'paths');
  }
  const openProductPath = (from) => openDataPath('product', from);
  const openMarketingPath = (from) => openDataPath('marketing', from);

  // ---------- путь продавца (SellerPath.dc.html; ресурсы и Вехи без действия до этапа 2) ----------
  function openSellerPath(from) {
    go('path-seller', () => {
      shell('<div class="v6c" id="v6-sp"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        track('path-open', { path: 'seller', from: from || 'link' });
        const sp = D.paths.rolePaths.find((p) => p.role === 'seller');
        const all = sp.stages.flatMap((st) => st.steps);
        const cur = all.find((x) => !x.optional && !stepDone(x) && stepGo(x));
        const curStage = sp.stages.find((st) => st.steps.includes(cur)) || sp.stages[0];
        const res = (id) => D.resources.find((r) => r.id === id);
        const chip = (r) => resReady(r) || /^framework:/.test(r.link || '') ? `<a class="v6-rchip" href="#res-${e(r.id)}" onclick="V6.openRes('${e(r.id)}','path'); return false;"><span>${e(RES_KIND[r.kind] || r.kind)}</span>${e(r.title)}</a>` : `<span class="v6-rchip"><span>${e(RES_KIND[r.kind] || r.kind)}</span>${e(r.title)}</span>`;
        const step = (x) => {
          const go = stepGo(x), isDone = stepDone(x), isCur = x === cur;
          const title = go ? `<a class="v6-step-t" href="#" onclick="${go}; return false;">${e(x.title)}</a>` : `<span class="v6-step-t">${e(x.title)}</span>`;
          const rs = (x.resources || []).map(res).filter(Boolean);
          return `<div class="v6-step${isCur ? ' is-now' : ''}"><span class="v6-dotc${isDone ? ' is-done' : isCur ? ' is-now' : ''}">${isDone ? '✓' : ''}</span>
            <div class="v6-step-b"><span class="v6-step-tags"><span class="v6t is-sm">${e(STEP_KIND[x.kind] || x.kind)}</span>${x.optional ? '<span class="v6-step-s">по желанию</span>' : ''}${!go && !isDone ? '<span class="v6-step-s">скоро</span>' : ''}${go && x.kind === 'framework' && !(fwById(x.ref) || {}).full ? '<span class="v6-step-s">карточка пишется</span>' : ''}</span>${title}${rs.length ? `<span class="v6-rchips">${rs.map(chip).join('')}</span>` : ''}</div>
            <span class="v6-step-m">${x.minutes ? x.minutes + ' мин' : ''}</span></div>`;
        };
        const door = (st) => { const d = st.milestone && st.milestone.agencyDoor; return d ? `<div class="v6-mdoor"><span>${e(d)}</span><a href="#companies" onclick="umTrack('agency-door', { from: 'seller-path' }); V6.open(\'companies\'); return false;">Как обучить команду</a></div>` : ''; };
        const stage = (st) => {
          const req = st.steps.filter((x) => !x.optional).length, opt = st.steps.length - req;
          const label = st === curStage ? 'вы здесь' : st.steps.every(stepDone) ? 'пройден' : 'дальше';
          const m = st.milestone;
          return `<section class="v6-stage"><div class="v6-stage-head"><div><span class="v6-pcard-label">Этап ${st.n} · ${label}</span><h2 class="v6-pmain-h">${e(st.title)} <span class="v6-stage-pr">— ${e(st.promise)}</span></h2></div><span class="v6-pcard-label">${req} ${plural(req, 'шаг', 'шага', 'шагов')}${opt ? ` · ${opt} по желанию` : ''}</span></div>
            <div class="v6-steps-list">${st.steps.map(step).join('')}</div>
            ${m ? `<div class="v6-mile"><div class="v6-mile-l"><span class="v6-mile-e">Веха этапа ${st.n} · Алёша проверит по критериям</span><span class="v6-mile-t">${e(m.title)}</span><span class="v6-mile-g">${e(m.gives || '')}</span><span><a class="v6-mile-b" href="#veha-seller-${st.n}" onclick="V6.openVeha(${st.n},'path'); return false;">Собрать ${e(m.title.charAt(0).toLowerCase() + m.title.slice(1))}</a>${(jget(KEY.checks)['veha:seller-' + st.n] || {}).verdict ? ` <span class="v6-mile-soon">Алёша · ${e(jget(KEY.checks)['veha:seller-' + st.n].verdict)}</span>` : ''}</span></div>
              <div class="v6-mile-r">${(m.rubric || []).map((c) => `<span><span class="v6-mile-dot">${c.must ? '●' : '○'}</span>${e(c.criterion)}</span>`).join('')}</div>${door(st)}</div>` : ''}</section>`;
        };
        const groups = [['Шаблоны', ['template']], ['Чек-листы', ['checklist']], ['Калькуляторы', ['calculator']], ['Инструменты', ['tool']], ['Промпты', ['prompt-set']]]
          .map(([t, kinds]) => [t, D.resources.filter((r) => kinds.includes(r.kind) && (r.roles || []).includes('seller'))]).filter(([, rs]) => rs.length);
        document.getElementById('v6-sp').innerHTML = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('paths')">Обучение</a><span>/</span><a onclick="V6.openRole('seller','seller-path')">Продажи онлайн</a><span>/</span><span>${e(sp.title)}</span></nav>
          <section class="v6-phero" style="padding-top:24px;padding-bottom:56px"><div class="v6-phero-text"><span class="v6-eyebrow">Для работы · Продажи онлайн</span><h1 class="v6-d">${e(sp.title)}</h1>
            <p class="v6-phero-lead">${e(sp.lead || '')} Три этапа по деньгам: ${sp.stages.map((x) => x.promise).join(', ')}.</p>
            <a class="v6-link" href="#brand-stages" onclick="V6.open('brand-stages'); return false;">На какой стадии ваш бренд? Диагностика за 3 минуты →</a>
            <span class="v6-tags"><span class="v6t is-sm">этап ${curStage.n} из ${sp.stages.length}</span><span class="v6t is-sm is-grey">${pn(sp.stages.filter((x) => x.milestone).length, 'Веха', 'Вехи', 'Вех')}</span><span class="v6t is-sm is-grey">${pn(D.resources.length, 'полезная вещь', 'полезные вещи', 'полезных вещей')}</span></span></div>${art('seller-path', 'v6-phero-art v6-sp-art')}</section>
          <div class="v6-sp-body">
            <section class="v6-prep"><span class="v6-prep-h">Подготовка · ${(sp.prep || []).reduce((n, x) => n + (x.minutes || 0), 0)} минут</span><div class="v6-prep-g">${(sp.prep || []).map((x) => { const go = stepGo(x); const inner = `<span class="v6-prep-l"><span class="v6-dotc">${''}</span><span class="v6-prep-t">${e(x.title)}</span></span><span class="v6-prep-m">${e(STEP_KIND[x.kind] || x.kind)} · ${x.minutes} мин${go ? '' : ' · скоро'}</span>`;
              return go ? `<a class="v6-prep-i" href="#" onclick="${go}; return false;">${inner}</a>` : `<span class="v6-prep-i">${inner}</span>`; }).join('')}</div></section>
            ${(() => { const us = (sp.start || []).map(unitById).filter(Boolean); return us.length ? `<section class="v6-psec v6-sp-start"><h2 class="v6-psec-h">С чего начать сегодня</h2>
              <div class="v6-grid3" style="margin-top:24px">${us.map((u) => `<div class="v6-task"><span class="v6-meta">${u.minutes} мин · ${e(u.level || 'с нуля')}</span><h3>${e(u.title)}</h3><p>${e(u.result || '')}</p><a class="v6b is-soft is-sm" href="#unit-${e(u.id)}" onclick="V6.openUnit('${e(u.id)}','seller-start'); return false;">Начать</a></div>`).join('')}</div></section>` : ''; })()}
            ${fitBlock(sp.fit, 'fit-seller')}
            ${sp.stages.map(stage).join('')}
            ${sp.author ? `<section class="v6-psec"><div class="v6-card v6-sp-who"><h2 class="v6-psec-h">Кто собрал</h2><p>${e(sp.author)}</p><a class="v6-link" href="https://madzhitov.ru" target="_blank" rel="noopener">Подробнее о Руслане →</a></div></section>` : ''}
            ${sp.bridge ? `<section class="v6-psec"><div class="v6-card v6-sp-who"><h2 class="v6-psec-h">${e(sp.bridge.title)}</h2><p>${e(sp.bridge.text)}</p><span class="v6-btns">${sp.bridge.links.map((l, i) => /^#/.test(l.href) ? `<a class="v6b is-soft is-sm" href="${e(l.href)}" onclick="V6.open('${e(l.href.slice(1))}'); return false;">${e(l.label)}</a>` : `<a class="v6b ${i ? 'is-soft' : 'is-accent'} is-sm" href="${e(l.href)}" target="_blank" rel="noopener" onclick="umTrack('bird-door', { from: 'seller-path' })">${e(l.label)} ↗</a>`).join('')}</span></div></section>` : ''}
            <section class="v6-kit"><div class="v6-sec-head"><h2 class="v6-psec-h">Набор продавца</h2><p>Пришли не учиться, а забрать таблицу? Всё полезное из пути — здесь, без порядка.</p></div>
              <div class="v6-kit-g">${groups.map(([t, rs]) => `<div class="v6-kit-c"><span class="v6-kit-h"><span>${e(t)}</span><span class="v6-meta">${rs.length}</span></span><div class="v6-kit-l">${rs.map((r) => { const fw = /^framework:/.test(r.link || '') && fwById(r.link.slice(10)); const ok = resReady(r) || fw; const inner = `<span class="v6-kit-t">${e(r.title)}</span><span class="v6-kit-g2">${e(r.gives || '')}</span>${ok ? '<span class="v6-kit-s is-go">открыть →</span>' : '<span class="v6-kit-s">скоро</span>'}`;
                return resReady(r) ? `<a class="v6-kit-i" href="#res-${e(r.id)}" onclick="V6.openRes('${e(r.id)}','kit'); return false;">${inner}</a>` : fw ? `<a class="v6-kit-i" href="#fw-${e(fw.id)}" onclick="V6.openFw('${e(fw.id)}','kit'); return false;">${inner}</a>` : `<span class="v6-kit-i">${inner}</span>`; }).join('')}</div></div>`).join('')}</div>
              ${sp.note ? `<p class="v6-sp-note">${e(sp.note)}</p>` : ''}<a class="v6-learn-s is-ready" style="margin-top:16px" href="navyki/#seller"><span><b>Весь путь для ИИ-агента</b><span class="v6-meta">набор для Claude Code и Codex: этапы, задания с запросами, метрики и проверки</span></span><span class="v6-meta">открыть →</span></a></section>
          </div>`;
      }).catch(() => fail('v6-sp'));
    }, 'paths');
  }

  // ---------- Знания (Knowledge.dc.html): вкладки «Фреймворки · Словарь мира · Уроки», поиск, фильтры ----------
  // словарь — data/dictionary.json (слит из старого глоссария и 48 стартовых терминов); если файла нет — старый GLOSSARY
  let DICT = null, dictLoading = null;
  function loadDict() {
    if (DICT) return Promise.resolve(DICT);
    if (!dictLoading) {
      const legacy = () => ({
        areas: (typeof GLOSSARY_CATEGORIES !== 'undefined' ? GLOSSARY_CATEGORIES : []).map((c) => ({ id: c.id, title: c.title })),
        terms: (typeof GLOSSARY !== 'undefined' ? GLOSSARY : []).map((t) => ({ id: t.id, term: t.term, en: null, aliases: t.aliases || [], area: t.category, short: t.short, cards: [], lessons: t.lessons || [] })),
      });
      dictLoading = (typeof fetch === 'function' ? fetch(dataUrl('dictionary.json')).then((r) => (r.ok ? r.json() : Promise.reject())) : Promise.reject())
        .catch(legacy).then((d) => { DICT = d; return d; });
    }
    return dictLoading;
  }
  const termById = (id) => DICT && DICT.terms.find((t) => t.id === id);

  const KF = { role: '', label: '', task: '', ind: '' };
  let KT = 'fw', KQ = '', KTERM = '';
  const has = (s, q) => String(s || '').toLowerCase().includes(q);
  const IND = [['marketplaces', 'Маркетплейсы'], ['ecommerce', 'E-commerce'], ['services', 'Услуги'], ['b2b', 'B2B']];
  function fwList() {
    const box = document.getElementById('v6-fwlist');
    if (!box) return;
    const q = KQ.toLowerCase();
    const cards = D.fw.filter((c) => fwMatch(c, KF.role) && (!KF.label || c.label === KF.label)
      && (!KF.task || [c.task, ...(c.tasks || [])].some((t) => t && String(t).startsWith(KF.task + '.')))
      && (!KF.ind || !(c.industries || []).length || (c.industries || []).some((i) => i === KF.ind || i === 'any'))
      && (!q || has(c.title, q) || has(c.solves, q))).sort(fwSort);
    if (!cards.length) { box.innerHTML = '<p class="v6-lead">Под эти фильтры карточек нет.</p>'; return; }
    if (KF.role || q) { box.innerHTML = `<div class="v6-fwhead"><span class="v6-fwhead-t">${KF.role ? e(FW_FOR[KF.role] || roleName(KF.role)) + ' · в порядке изучения' : 'Найдено'}</span><span class="v6-meta">${cards.length} ${plural(cards.length, 'карточка', 'карточки', 'карточек')}</span></div>${fwGrid(cards, 'knowledge')}`; return; }
    const groups = [...new Set(D.fw.map((c) => c.group))];
    box.innerHTML = groups.map((g) => { const cs = cards.filter((c) => c.group === g); return cs.length ? `<div class="v6-fwhead"><span class="v6-fwhead-t">${e(GROUP_T[g] || g)}</span><span class="v6-meta">${cs.length}</span></div>${fwGrid(cs, 'knowledge')}` : ''; }).join('');
  }
  function kf(k, v) {
    KF[k] = v;
    document.querySelectorAll(`[data-kf="${k}"]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    if (k === 'area') { dictList(); return; }
    fwList();
  }
  function ksearch(v) { KQ = v.trim(); if (KT === 'fw') fwList(); else if (KT === 'dict') dictList(); else if (KT === 'tools') toolList(); else lessonList(); }
  function ktab(t) { KT = t; KTERM = ''; go(t === 'dict' ? 'dictionary' : t === 'lessons' ? 'knowledge-lessons' : t === 'tools' ? 'knowledge-tools' : 'knowledge', knowledgePage, t === 'lessons' ? 'paths' : 'knowledge'); }
  function openKnowledge(rid) { KF.role = rid || ''; KF.label = ''; KT = 'fw'; open('knowledge'); }
  function openDict(termId) { KT = 'dict'; KTERM = termId || ''; KF.area = ''; go(termId ? 'term-' + termId : 'dictionary', knowledgePage, 'knowledge'); }

  // строка термина: название, оригинал, определение, где работает (карточки, уроки)
  function termRow(t) {
    const cards = (t.cards || []).map(fwById).filter(Boolean);
    const ls = (t.lessons || []).map(lessonOf).filter((l) => l && l.content).slice(0, 3);
    return `<article class="v6-termrow${t.id === KTERM ? ' is-now' : ''}" id="term-${e(t.id)}"><h3>${e(t.term)}${t.en ? ` <span class="v6-term-en">${e(t.en)}</span>` : ''}</h3><p>${e(t.short)}</p>
      ${cards.length || ls.length ? `<span class="v6-tags">${cards.map((c) => `<a class="v6t is-grey" href="#fw-${e(c.id)}" onclick="V6.openFw('${e(c.id)}','term'); return false;">метод · ${e(c.title)}</a>`).join('')}${ls.map((l) => `<a class="v6t is-grey" href="#lesson-${e(l.id)}" onclick="openLesson(${lessonArg(l.id)}); return false;">урок · ${e(shortLessonLabel(l.title))}</a>`).join('')}</span>` : ''}</article>`;
  }
  function dictList() {
    const box = document.getElementById('v6-dictlist');
    if (!box || !DICT) return;
    const q = KQ.toLowerCase();
    const terms = DICT.terms.filter((t) => (!KF.area || t.area === KF.area) && (!q || [t.term, t.en, t.short, ...(t.aliases || [])].some((x) => has(x, q))));
    if (!terms.length) { box.innerHTML = '<p class="v6-lead">Такого термина пока нет. Спросите Алёшу: он объяснит и подскажет, где об этом урок.</p>'; return; }
    box.innerHTML = DICT.areas.map((a) => { const ts = terms.filter((t) => t.area === a.id); return ts.length ? `<section class="v6-dictarea"><div class="v6-fwhead"><h2 class="v6-fwhead-t">${e(a.title)}</h2><span class="v6-meta">${ts.length}</span></div><div class="v6-termgrid">${ts.map(termRow).join('')}</div></section>` : ''; }).join('');
    if (KTERM) { const el = document.getElementById('term-' + KTERM); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 50); }
  }
  function lessonList() {
    const box = document.getElementById('v6-lessonlist');
    if (!box) return;
    const q = KQ.toLowerCase();
    const row = (id, i) => { const l = lessonOf(id); if (!l || (q && !has(l.title, q))) return null;
      return { n: typeof l.id === 'number' ? String(l.id) : String(i + 1), t: l.title, c: l.content ? (done(l.id) ? 'пройден ✓' : mins(l.id)) : 'пишется', done: done(l.id), on: l.content ? `openLesson(${lessonArg(l.id)})` : null }; };
    const m = D.paths.main;
    const groups = [{ t: 'Главный путь · ' + m.commonStart.title, ids: m.commonStart.lessons }, ...m.levels.map((lv) => ({ t: `Главный путь · уровень ${lv.n} · ${lv.title}`, ids: lv.lessons })),
      ...(typeof TRACKS !== 'undefined' ? TRACKS : []).map((tr) => ({ t: 'Мини-курс · ' + tr.title, ids: TRACK_LESSONS.filter((x) => x.track === tr.id).map((x) => x.id) }))];
    const html = groups.map((g) => { const rows = g.ids.map(row).filter(Boolean); return rows.length ? `<details class="v6-lgroup"${q ? ' open' : ''}><summary><span class="v6-fwhead-t">${e(g.t)}</span><span class="v6-meta">${rows.length} ${pluralUrok(rows.length)}</span></summary>${rowList(rows)}</details>` : ''; }).join('');
    box.innerHTML = html || '<p class="v6-lead">Уроков с таким названием нет.</p>';
  }

  // ---------- термин в тексте урока (components.md: пунктир акцентом, тёмная подсказка 360px) ----------
  // первое упоминание каждого термина, не больше 15 на урок; не в коде, ссылках, заголовках и собственном глоссарии урока
  const TERM_MAX = 15;
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let termIndex = null;
  function termNames(t) {
    const out = new Set();
    const add = (s) => { s = String(s || '').trim(); if (s.length >= 3) out.add(s); };
    String(t.term).split(/\s+\/\s+/).forEach((p) => { const m = p.match(/^(.*?)\s*\((.+)\)$/); if (m) { add(m[1]); add(m[2]); } else add(p); });
    (t.aliases || []).forEach(add);
    return [...out];
  }
  function buildTermIndex() {
    const names = [];
    DICT.terms.filter((t) => t.highlight !== false).forEach((t) => termNames(t).forEach((n, i) => names.push([n, t.id, i])));
    // одно написание у двух терминов: выигрывает тот, у кого это название, а не синоним
    const map = new Map();
    [...names].sort((a, b) => a[2] - b[2]).forEach(([n, id]) => { if (!map.has(n.toLowerCase())) map.set(n.toLowerCase(), id); });
    names.sort((a, b) => b[0].length - a[0].length);   // длинные раньше: «контекстное окно» до «контекст»
    // кириллица — с окончанием до трёх букв (токены, промптов); латиница и аббревиатуры — целиком
    const parts = names.map(([n]) => (/[а-яё]$/i.test(n) ? escRe(n) + '[а-яё]{0,3}' : escRe(n)));
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(${parts.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
    termIndex = { re, find: (s) => { const low = s.toLowerCase(); for (const [k, id] of map) if (low === k || (low.startsWith(k) && /[а-яё]$/.test(k) && low.length - k.length <= 3)) return id; return null; } };
  }
  function termify(view) {
    if (!DICT || !view || view.dataset.terms) return;
    view.dataset.terms = '1';
    if (!termIndex) buildTermIndex();
    const seen = new Set();
    const skip = (n) => n.parentElement && n.parentElement.closest('a, code, pre, h1, h2, h3, h4, button, dl, .v6-term, .lesson-time-meta, .v6-lcrumbs, .v6-ltags, script, style, textarea');
    const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim().length > 2 && !skip(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (seen.size >= TERM_MAX) break;
      let cur = node;
      for (let guard = 0; guard < 5 && cur; guard++) {
        const m = cur.nodeValue.match(termIndex.re); if (!m) break;
        const id = termIndex.find(m[1]);
        const at = m.index + m[0].indexOf(m[1]);
        if (!id || seen.has(id)) { cur = cur.splitText(at + m[1].length); continue; }
        seen.add(id);
        const word = cur.splitText(at); const rest = word.splitText(m[1].length);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'v6-term'; b.dataset.term = id; b.textContent = word.nodeValue;
        word.replaceWith(b); cur = rest;
        if (seen.size >= TERM_MAX) break;
      }
    }
  }
  function termTip(btn) {
    const t = termById(btn.dataset.term); if (!t) return;
    let tip = document.getElementById('v6-termtip');
    if (!tip) { tip = document.createElement('div'); tip.id = 'v6-termtip'; tip.className = 'v6-termtip'; tip.setAttribute('role', 'tooltip'); tip.setAttribute('aria-live', 'polite'); document.body.appendChild(tip); }
    const cards = (t.cards || []).map(fwById).filter(Boolean).slice(0, 3);
    tip.innerHTML = `<b>${e(t.term)}</b>${t.en ? `<span class="v6-termtip-en">${e(t.en)}</span>` : ''}<p>${e(t.short)}</p>${cards.length ? `<span class="v6-termtip-w">Где работает: ${cards.map((c) => `<a href="#fw-${e(c.id)}" onclick="V6.openFw('${e(c.id)}','term'); return false;">${e(c.title)}</a>`).join(', ')}</span>` : ''}<a class="v6-termtip-go" href="#term-${e(t.id)}" onclick="V6.openDict('${e(t.id)}'); return false;">В словарь →</a>`;
    tip.hidden = false;
    const r = btn.getBoundingClientRect(), w = Math.min(360, innerWidth - 32);
    tip.style.width = w + 'px';
    tip.style.left = Math.max(16, Math.min(r.left, innerWidth - w - 16)) + 'px';
    const below = r.bottom + 10 + tip.offsetHeight < innerHeight - 90;
    tip.style.top = (below ? r.bottom + 10 : Math.max(90, r.top - tip.offsetHeight - 10)) + 'px';
    tip.dataset.for = t.id;
    if (tip.dataset.tracked !== t.id) { tip.dataset.tracked = t.id; track('term-open', { term: t.id }); }
  }
  function termHide() { const tip = document.getElementById('v6-termtip'); if (tip) tip.hidden = true; }
  let termTimer = null;
  function termEvents() {
    const isTerm = (x) => x && x.closest && x.closest('.v6-term');
    const inTip = (x) => x && x.closest && x.closest('#v6-termtip');
    document.addEventListener('mouseover', (ev) => { const b = isTerm(ev.target); if (b) { clearTimeout(termTimer); termTip(b); } else if (inTip(ev.target)) clearTimeout(termTimer); });
    document.addEventListener('mouseout', (ev) => { if (isTerm(ev.target) || inTip(ev.target)) { clearTimeout(termTimer); termTimer = setTimeout(termHide, 250); } });
    document.addEventListener('focusin', (ev) => { const b = isTerm(ev.target); if (b) termTip(b); });
    document.addEventListener('click', (ev) => { const b = isTerm(ev.target); if (b) { ev.preventDefault(); termTip(b); } else if (!inTip(ev.target)) termHide(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') termHide(); });
    window.addEventListener('scroll', termHide, { passive: true });
  }

  // ---------- Инструменты: таблицы, калькуляторы, чек-листы из набора продавца + калькуляторы методов + сервисы ИИ ----------
  const RES_FMT = { 'google-sheets': 'таблица Excel, скачать', docx: 'документ Word, скачать', pdf: 'на сайте, можно распечатать', web: 'на сайте' };
  function toolItems() {
    const roleTag = (rs) => (rs || []).map((r) => (r === 'all' ? 'для всех' : 'для роли «' + roleName(r) + '»')).join(', ');
    const unitOf = (r) => (r.units || []).map(unitById).filter(Boolean)[0];
    const res = D.resources.filter((r) => !/^framework:/.test(r.link || ''));
    const fwCalc = D.fw.filter((c) => (c.executor || {}).kind === 'calculator');
    const R = (r) => ({ title: r.title, gives: r.gives || '', meta: RES_FMT[r.format] || '', role: roleTag(r.roles), unit: unitOf(r), on: `V6.openRes('${e(r.id)}','tools')`, hash: 'res-' + e(r.id) });
    return [
      { id: 'calc', title: 'Калькуляторы', items: [...res.filter((r) => r.kind === 'calculator').map(R), ...fwCalc.map((c) => ({ title: c.title, gives: c.solves || '', meta: 'калькулятор в карточке метода', role: roleTag(c.roles), on: `V6.openFw('${e(c.id)}','tools')`, hash: 'fw-' + e(c.id) }))] },
      { id: 'tables', title: 'Таблицы и шаблоны', items: res.filter((r) => r.kind === 'template').map(R) },
      { id: 'checklists', title: 'Чек-листы', items: res.filter((r) => r.kind === 'checklist').map(R) },
      { id: 'web', title: 'Инструменты на сайте и промпты', items: res.filter((r) => r.kind === 'tool' || r.kind === 'prompt-set').map(R) },
      { id: 'ai', title: 'Сервисы ИИ', items: [{ title: 'Нейросети без VPN', gives: 'Живой список: какие нейросети работают из России, что бесплатно и для каких задач', meta: 'на сайте, обновляется', role: 'для всех', href: '/tools/neyroseti-bez-vpn/' }] }
    ];
  }
  const toolCount = () => toolItems().reduce((n, g) => n + g.items.length, 0);
  function toolList() {
    const box = document.getElementById('v6-toollist');
    if (!box) return;
    const q = norm(KQ || '');
    const card = (x) => {
      const inner = `<span class="v6-meta">${e(x.meta)}</span><b>${e(x.title)}</b><p>${e(x.gives)}</p><small>${e(x.role)}${x.unit ? ` · к заданию «${e(x.unit.title)}»` : ''}</small>`;
      return x.href ? `<a class="v6-tool" href="${x.href}">${inner}</a>` : `<a class="v6-tool" href="#${x.hash}" onclick="${x.on}; return false;">${inner}</a>`;
    };
    const groups = toolItems().map((g) => ({ ...g, items: g.items.filter((x) => !q || norm(x.title + ' ' + x.gives).includes(q)) })).filter((g) => g.items.length);
    box.innerHTML = groups.length ? groups.map((g) => `<section class="v6-toolg"><h3 class="v6-h3">${e(g.title)} <span class="v6-meta">${g.items.length}</span></h3><div class="v6-tools">${g.items.map(card).join('')}</div></section>`).join('') : '<p class="v6-meta">Ничего не нашлось. Попробуйте другое слово.</p>';
  }
  function knowledgePage() {
    shell('<div class="v6c" id="v6-kn"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    Promise.all([load(), loadDict()]).then(() => {
      const start = fwById('four-part-request');
      const roles = ['seller', 'marketing', 'product'];
      const pill = (k, v, t) => `<button type="button" class="v6-pill" data-kf="${k}" data-v="${v}" aria-pressed="${(KF[k] || '') === v}" onclick="V6.kf('${k}','${v}')">${t}</button>`;
      const dirs = D.groups.flatMap((g) => (g.directions || []).filter((d) => D.fw.some((c) => [c.task, ...(c.tasks || [])].some((t) => t && String(t).startsWith(d.id + '.')))).map((d) => [d.id, `${g.title} · ${d.title}`]));
      const tab = (t, title, n) => `<button type="button" role="tab" class="v6-ktab" aria-selected="${KT === t}" onclick="V6.ktab('${t}')">${title}<span class="v6-meta">${n}</span></button>`;
      const nLessons = LESSONS.filter((l) => l.content).length + TRACK_LESSONS.filter((l) => l.content).length;
      let body = '';
      if (KT === 'fw') {
        const preview = DICT.terms.filter((t) => (t.cards || []).length).slice(0, 6);
        body = `<div class="v6-kfilters"><div class="v6-kf"><span class="v6-meta">Для какой работы</span><div class="v6-pills">${pill('role', '', 'Все')}${roles.map((r) => pill('role', r, e(FW_FOR[r]))).join('')}</div></div>
            <div class="v6-kf"><label class="v6-meta" for="v6-kf-task">Задача</label><select id="v6-kf-task" class="v6-select" onchange="V6.kf('task', this.value)"><option value="">Все задачи</option>${dirs.map(([id, t]) => `<option value="${e(id)}"${KF.task === id ? ' selected' : ''}>${e(t)}</option>`).join('')}</select></div>
            <div class="v6-kf"><span class="v6-meta">Отрасль</span><div class="v6-pills">${pill('ind', '', 'Любая')}${IND.map(([v, t]) => pill('ind', v, t)).join('')}</div></div>
            <div class="v6-kf"><span class="v6-meta">Метка</span><div class="v6-pills">${pill('label', '', 'Все')}${['база', 'тренд', 'авторский'].map((l) => pill('label', l, l)).join('')}</div></div></div>
          ${start ? `<a class="v6-next v6-dark" style="margin:32px 0 0" href="#fw-${start.id}" onclick="V6.openFw('${start.id}','knowledge'); return false;"><span class="v6-next-in"><span class="v6-next-l">Начните с этого · для всех</span><span class="v6-next-t">${e(start.title)}</span><span class="v6-next-p">Без него не работает ни один промпт в заданиях. Пять минут, и первый ответ ИИ становится рабочим.</span></span><span class="v6b is-accent v6-btn-xl">Открыть</span></a>` : ''}
          <a class="v6-learn-s is-ready" style="margin-top:12px" href="#brand-stages" onclick="V6.open('brand-stages'); return false;"><span><b>Стадии бренда</b><span class="v6-meta">метод для бренда: пять стадий, ловушки, первые дела и диагностика</span></span><span class="v6-meta">открыть →</span></a>
          <a class="v6-learn-s is-ready" style="margin-top:12px" href="navyki/"><span><b>Навык для ИИ-агентов</b><span class="v6-meta">все ${D.fw.filter((x) => x.full).length} полных методов одной установкой для Claude Code и Codex</span></span><span class="v6-meta">открыть →</span></a>
          <div id="v6-fwlist"></div>
          ${preview.length ? `<section class="v6-psec"><div class="v6-sec-head"><div><h2 class="v6-psec-h">Словарь</h2><p class="v6-meta">${DICT.terms.length} ${plural(DICT.terms.length, 'термин', 'термина', 'терминов')}${DICT.terms.some((t) => t.en) ? ' · с английским оригиналом' : ''}</p></div><button class="v6-link" onclick="V6.ktab('dict')">Весь словарь →</button></div><div class="v6-termgrid">${preview.map(termRow).join('')}</div></section>` : ''}`;
      } else if (KT === 'dict') {
        body = `<div class="v6-kf"><span class="v6-meta">Область</span><div class="v6-pills">${pill('area', '', 'Все')}${DICT.areas.filter((a) => DICT.terms.some((t) => t.area === a.id)).map((a) => pill('area', a.id, e(a.title))).join('')}</div></div><div id="v6-dictlist"></div>`;
      } else if (KT === 'tools') {
        body = `<p class="v6-tools-lead">Таблицы с формулами, калькуляторы и чек-листы, которые можно забрать и пользоваться. У каждой вещи видно, к какому заданию она относится. <a href="kalkulyatory/">Все калькуляторы на отдельных страницах</a>. Методы для ИИ-агентов: <a href="navyki/">навык «Артефакты»</a>.</p><div id="v6-toollist"></div>`;
      } else {
        body = `<p class="v6-meta" style="margin:0 0 8px">Все уроки по главному пути и мини-курсам. Отметка «пройден» хранится в этом браузере.</p><div id="v6-lessonlist"></div>`;
      }
      document.getElementById('v6-kn').innerHTML = `<section class="v6-phero"><div class="v6-phero-text">${KT === 'lessons' ? '<span class="v6-eyebrow">Обучение</span><h1 class="v6-d">Все уроки</h1><p class="v6-phero-lead">Уроки главного пути и мини-курсов. Отметка «пройден» хранится в этом браузере.</p>' : '<span class="v6-eyebrow">Справочник</span><h1 class="v6-d">Справочник</h1><p class="v6-phero-lead">Методы, термины, инструменты и проверенные сервисы. Открывают точечно, когда нужно разобраться.</p>'}</div>${art('knowledge', 'v6-phero-art')}</section>
        <section class="v6-psec"><form class="v6-ksearch" role="search" onsubmit="return false"><label class="v6-sr" for="v6-kq">${KT === 'lessons' ? 'Поиск по урокам' : 'Поиск по справочнику'}</label><input id="v6-kq" type="search" placeholder="${KT === 'lessons' ? 'Поиск по урокам' : 'Поиск: метод, термин, инструмент'}" value="${e(KQ)}" oninput="V6.ksearch(this.value)"></form>
          ${KT === 'lessons' ? '' : `<div class="v6-ktabs" role="tablist" aria-label="Разделы справочника">${tab('fw', 'Методы', D.fw.length)}${tab('dict', 'Словарь', DICT.terms.length)}${tab('tools', 'Инструменты', toolCount())}</div>`}
          <div class="v6-kbody">${body}</div></section>
        <section class="v6-psec"><a class="v6-learn-s is-ready" href="/pochitat/"><span><b>Почитать</b><span class="v6-meta">лонгриды: ИИ-сетап, ИИ и закон, что умеет кабинет маркетплейса, что изменилось за месяц</span></span><span class="v6-meta">открыть полку →</span></a>
          <p class="v6-roleline"><span>Ещё:</span><a href="#resources" onclick="openStaticPage('resources'); return false;">Источники уроков</a><a href="/tools/neyroseti-bez-vpn/">Нейросети без VPN</a></p></section>
        <section class="v6-psec" style="padding-top:0">${xDoor('setup', 'Мой ИИ-сетап за 5 минут', 'три вопроса, два сервиса и три первых задания', 'knowledge')}${xDoor('fake', 'Найди выдумку', 'пять ответов ИИ, в каждом одна ошибка: найдите её', 'knowledge')}</section>`;
      if (KT === 'fw') fwList(); else if (KT === 'dict') dictList(); else if (KT === 'tools') toolList(); else lessonList();
    }).catch(() => fail('v6-kn'));
  }

  // ---------- Почитать: полка лонгридов (v6/data/reads.json; сами тексты — статические страницы) ----------
  let READS = null;
  function loadReads() {
    if (READS) return Promise.resolve(READS);
    if (typeof fetch !== 'function') return Promise.reject(new Error('no fetch'));
    return fetch(dataUrl('reads.json')).then((r) => r.ok ? r.json() : Promise.reject(new Error('reads ' + r.status)))
      .then((d) => (READS = (d.reads || []).filter((x) => x && x.id && x.title)));
  }
  const READ_KIND = { series: 'Серия', guide: 'Гайд', review: 'Обзор', digest: 'Дайджест' };
  // обложка: cover из данных, иначе пластилиновая картинка по смыслу текста или по формату
  const READ_KIND_ART = { series: 'trail-vibe', guide: 'knowledge', review: 'fw-card', digest: 'task' };
  const readCover = (r) => r.cover ? (/[/.]/.test(r.cover) ? r.cover : artSrc(r.cover)) : artSrc(READ_KIND_ART[r.kind] || 'lesson');
  const readLive = (r) => !!r.url;
  const readNewest = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));
  function readCard(r, from) {
    const soon = !readLive(r);
    const label = r.kind === 'series' ? e(r.series || 'Серия') + (r.order ? ' · №' + e(r.order) : '') : e(READ_KIND[r.kind] || 'Текст');
    const meta = [r.minutes ? pn(r.minutes, 'минута', 'минуты', 'минут') + ' чтения' : '', soon ? 'скоро' : r.checked ? 'проверено ' + fmtDateRu(r.checked) : ''].filter(Boolean);
    const inner = `<span class="v6-readc-img"><img src="${e(readCover(r))}" alt="" loading="lazy"></span><span class="v6-readc-in"><span class="v6-pcard-label">${label}</span><span class="v6-readc-t">${e(r.title)}</span>${r.lead && !soon ? `<span class="v6-readc-p">${e(r.lead)}</span>` : ''}<span class="v6-readc-m">${meta.map(e).join(' · ')}</span></span>`;
    return soon ? `<div class="v6-readc is-soon">${inner}</div>`
      : `<a class="v6-readc" href="${e(r.url)}" onclick="try { umTrack('read-open', { id: '${e(r.id)}', from: '${from}' }); } catch (_) {}">${inner}</a>`;
  }

  // ---------- карточка фреймворка (CardSku.dc.html, CardPrompt.dc.html) ----------
  let fwCur = null;
  const rub = (n) => Math.round(n).toLocaleString('ru-RU') + ' ₽';
  // выражение карточки (executor.expr): только id полей, числа и + - * / ( )
  function evalExpr(expr, v) {
    const ids = Object.keys(v);
    const names = expr.match(/[A-Za-z_]\w*/g) || [];
    if (!/^[\w\s+\-*\/().]+$/.test(expr) || names.some((n) => !ids.includes(n))) return NaN;
    try { return Function(...ids, `return (${expr});`)(...ids.map((k) => v[k])); } catch (_) { return NaN; }
  }
  // блок результата калькулятора: несколько результатов (executor.results) или один; формулы отдельным заметным списком
  // Калькуляторы на отдельных страницах (для ссылки «поделиться»). Тот же список в build_pages.js (CALC_SLUG).
  const CALC_PAGE = { 'unit-economics-sku': 'yunit-ekonomika-tovara', 'drr-romi': 'drr-romi', 'r-ads-threshold': 'porog-reklamy', 'contribution-margin-channels': 'marzhinalnyy-dohod-kanala', 'ltv-cac': 'ltv-cac', 'stock-turnover': 'oborachivaemost-zapasov', rice: 'rice' };
  const calcPage = (id) => (CALC_PAGE[id] ? `<p class="v6-meta v6-noprint v6-calc-page">Ссылка, чтобы поделиться: <a href="kalkulyatory/${CALC_PAGE[id]}.html">калькулятор на отдельной странице</a></p>` : '');
  function calcOut(ex) {
    const fx = (list) => list.length ? `<div class="v6-calc-fx"><span class="v6-meta">${list.length > 1 ? 'Формулы' : 'Формула'}</span><ul>${list.map((t) => `<li>${e(t)}</li>`).join('')}</ul></div>` : '';
    if ((ex.results || []).length) return `<div class="v6-calc-out"><div class="v6-calc-res">${ex.results.map((r, i) => `<div class="v6-calc-r${i === 0 ? ' is-main' : ''}"><span>${e(r.label)}</span><b class="v6-calc-v" data-r="${i}"></b></div>`).join('')}</div>${fx(ex.results.map((r) => r.formula).filter(Boolean))}</div>`;
    return `<div class="v6-calc-out"><div class="v6-calc-top"><span>${e(ex.expr ? (ex.result || {}).label || 'Результат' : 'Остаётся с одной продажи')}</span><span class="v6-calc-n"></span></div>${ex.expr ? '' : '<div class="v6-calc-bar"></div><div class="v6-calc-leg"></div>'}${fx(ex.formula ? [ex.formula] : [])}</div>`;
  }
  function calc() {
    const c = fwCur, box = document.getElementById('v6-calc');
    if (!c || !box) return;
    const v = {}; c.executor.inputs.forEach((i) => { v[i.id] = parseFloat(String((box.querySelector(`[data-in="${i.id}"]`) || {}).value || '0').replace(/\s/g, '').replace(',', '.')) || 0; });
    if ((c.executor.results || []).length) {
      c.executor.results.forEach((res, i) => { const r = evalExpr(res.expr, v), el = box.querySelector(`[data-r="${i}"]`); if (el) el.textContent = Number.isFinite(r) ? `${r.toLocaleString('ru-RU', { maximumFractionDigits: res.digits ?? 1 })}${res.unit ? ' ' + res.unit : ''}` : '—'; });
      return;
    }
    if (c.executor.expr) {
      const r = evalExpr(c.executor.expr, v), res = c.executor.result || {};
      box.querySelector('.v6-calc-n').textContent = Number.isFinite(r) ? `${r.toLocaleString('ru-RU', { maximumFractionDigits: res.digits ?? 1 })}${res.unit ? ' ' + res.unit : ''}` : '—';
      return;
    }
    const price = v[c.executor.inputs[0].id];
    const parts = c.executor.inputs.slice(1).map((i) => ({ t: i.label, n: i.kind === 'percent' ? price * v[i.id] / 100 : v[i.id] }));
    const left = price - parts.reduce((n, x) => n + x.n, 0);
    const share = price ? Math.round(left / price * 100) : 0;
    box.querySelector('.v6-calc-n').innerHTML = `${rub(left)} <span>· ${share}%</span>`;
    box.querySelector('.v6-calc-bar').innerHTML = parts.map((x) => `<span style="flex:${Math.max(x.n, 0)}" title="${e(x.t)}"></span>`).join('') + `<span class="is-left" style="flex:${Math.max(left, 0)}" title="Остаётся"></span>`;
    box.querySelector('.v6-calc-leg').innerHTML = parts.map((x) => `<span><i></i>${e(x.t)} ${rub(x.n)}</span>`).join('') + `<span><i class="is-left"></i>Остаётся ${rub(left)}</span>`;
  }
  function copyPrompt(btn) {
    const t = document.getElementById('v6-prompt').innerText;
    const ok = () => { btn.textContent = 'Скопировано'; setTimeout(() => { btn.textContent = 'Скопировать'; }, 1600); };
    try { navigator.clipboard.writeText(t).then(ok, () => {}); } catch (_) {}
  }
  // печать карточки на A4 (этап 4): печатная вёрстка в v6.css (@media print), QR — на итоговый адрес карточки
  const SITE_URL = 'https://artfcts.ru';
  let qrLib = null;
  function fwPrint() {
    const c = fwCur, box = document.getElementById('v6-fwp');
    if (!c || !box) return;
    track('fw-print', { fw: c.id });
    const url = `${SITE_URL}/#fw-${c.id}`;
    const put = (svg) => {
      let q = box.querySelector('.v6-fwprint-qr');
      if (!q) { q = document.createElement('div'); q.className = 'v6-fwprint-qr'; box.appendChild(q); }
      const src = (c.sources || []).filter((u) => /^https?:\/\//.test(u)).map((u) => u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]);
      q.innerHTML = `${svg || ''}<div><b>Карточка онлайн</b><span>${e([{ calculator: 'Калькулятор', prompt: 'Заготовка запроса' }[(c.executor || {}).kind], c.gate ? 'проверка вашего примера по критериям' : ''].filter(Boolean).join(' и ') || 'Шаги, пример и ошибки')}</span><span class="v6-fwprint-url">${e(url.replace(/^https:\/\//, ''))}</span>${src.length ? `<span class="v6-fwprint-src">Источники: ${e([...new Set(src)].join(', '))}${c.checked && c.checked.date ? ` · сверено ${e(c.checked.date.split('-').reverse().join('.'))}` : ''}</span>` : ''}</div>`;
      setTimeout(() => window.print(), 50);
    };
    if (!qrLib) {
      qrLib = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
    }
    qrLib.then(() => { const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); put(qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true })); })
      .catch(() => { qrLib = null; put(''); });
  }
  function openFw(id, from) {
    go('fw-' + id, () => {
      shell('<div class="v6c" id="v6-fwp"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        const c = fwById(id);
        const box = document.getElementById('v6-fwp');
        if (!c) { box.innerHTML = '<h1 class="v6-d" style="padding-top:56px">Такой карточки нет</h1><p><a class="v6-more" onclick="V6.open(\'knowledge\')">Все фреймворки →</a></p>'; return; }
        track('fw-open', { fw: id, from: from || 'link' });
        fwCur = c;
        const req = (c.requires || []).map(fwById).filter(Boolean);
        const fwLink = (x) => `<a href="#fw-${e(x.id)}" onclick="V6.openFw('${e(x.id)}','fw'); return false;">${e(x.title)}</a>`;
        const dots = (items, cls) => items.map((t) => `<div class="v6-dotrow"><span class="v6-dot ${cls || ''}"></span><span>${e(t.charAt(0).toUpperCase() + t.slice(1))}</span></div>`).join('');
        const tasks = [...new Set([...(c.tasks || []), c.task].filter(Boolean))].map((t) => D.tasks[t]).filter(Boolean);
        const lessons = (c.lessons || []).filter((l) => lessonOf(l));
        const near = D.fw.filter((x) => x.id !== c.id && x.task && x.task === c.task).sort(fwSort).slice(0, 3);
        const hero = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('knowledge')">Справочник</a><span>/</span><a onclick="V6.open('knowledge')">Методы</a><span>/</span><span>${e(c.title)}</span></nav>
          <section class="v6-phero v6-thero"><div class="v6-phero-text"><span class="v6-tags">${c.label ? `<span class="v6t${c.label === 'авторский' ? '' : ' is-grey'}">${e(c.label)}</span>` : ''}${fwFor(c.roles).map((r) => `<span class="v6t is-grey">${e(r)}</span>`).join('')}${c.source && c.source.author ? `<span class="v6t is-grey">${e(c.source.author)}</span>` : ''}</span>
            <h1 class="v6-d">${e(c.title)}</h1><p class="v6-phero-lead">${e(c.solves)}.</p>${req.length ? `<span class="v6-fw-req">Сначала: ${req.map(fwLink).join(', ')}</span>` : ''}${c.full ? `<span class="v6-btns v6-noprint" style="margin-top:20px"><button class="v6b is-soft" onclick="V6.fwPrint()">Распечатать на A4</button></span>` : ''}</div>${art('fw-card', 'v6-phero-art v6-sp-art')}</section>`;
        let body = '';
        if (c.full) {
          const ex = c.executor || {};
          const exec = ex.kind === 'calculator' && ex.inputs && ex.inputs.length > 0 ? `<section class="v6-exec" aria-label="Калькулятор"><div class="v6-exec-h"><h2>Посчитайте свой случай</h2><span class="v6t">калькулятор</span></div>
              <div id="v6-calc"><div class="v6-calc-in">${ex.inputs.map((i) => `<label>${e(i.label)}<span><input type="text" inputmode="decimal" data-in="${e(i.id)}" value="" placeholder="0" oninput="V6.calc()"><i>${e(i.unit || '')}</i></span></label>`).join('')}</div>
              ${calcOut(ex)}</div>${calcPage(c.id)}</section>`
            : ex.kind === 'prompt' ? `<section class="v6-exec" aria-label="Готовый запрос"><div class="v6-exec-h"><h2>Заготовка запроса</h2><span class="v6t">готовый запрос${ex.noVpn ? ' · без VPN' : ''}</span></div><pre class="v6-prompt" id="v6-prompt">${e(ex.prompt || '')}</pre><span><button class="v6b v6-btn-lg" onclick="V6.copyPrompt(this)">Скопировать</button></span></section>` : '';
          const g = c.gate;
          body = `<div class="v6-fwbody">
            <div class="v6-fw2"><section class="v6-box"><h2>Когда применять</h2>${dots((c.when || {}).use || [], 'is-acc')}</section><section class="v6-box"><h2>Когда не надо</h2>${dots((c.when || {}).avoid || [], 'is-mute')}</section></div>
            <section class="v6-box"><h2>Шаги</h2><div class="v6-fwsteps">${(c.steps || []).map((x, i) => `<div><span class="n">${i + 1}</span><span><b>${e(x.title)}</b><span>${e(x.text)}</span></span></div>`).join('')}</div></section>
            ${exec}
            <div class="v6-fw2">${c.example ? `<section class="v6-box"><h2>Пример</h2><span><span class="v6t is-grey">${c.example.illustrative ? 'условный пример · ' : ''}${e(c.example.industry || '')}</span></span><p class="v6-fw-ex">${e(c.example.text)}</p></section>` : ''}${(c.mistakes || []).length ? `<section class="v6-box"><h2>Частые ошибки</h2>${dots(c.mistakes, 'is-ink')}</section>` : ''}</div>
            ${g ? `<section class="v6-gate"><div class="v6-gate-l"><span class="v6-gate-e"><span class="v6-ava">А</span>Практика · Алёша проверит ваш пример по критериям</span><span class="v6-gate-t">${e(g.task)}</span>${rubricBox('gate:' + c.id, `Практика: ${c.title}`, g.task, g.rubric || [])}<span class="v6-gate-n">Результат попадёт в тетрадь.</span></div>
              <div class="v6-gate-r"><span class="v6-gate-rh">Критерии</span>${(g.rubric || []).map((x) => `<span><span class="v6-mile-dot">${x.must ? '●' : '○'}</span><span>${e(x.criterion)}${x.must ? '' : ' <i>· по желанию</i>'}</span></span>`).join('')}</div></section>` : ''}
          </div>`;
        } else {
          body = `<div class="v6-fwbody"><section class="v6-box v6-fwsoon"><h2>Карточка пишется</h2><p>Здесь появятся шаги, пример, частые ошибки, калькулятор или готовый запрос${c.executorHint && EXEC.includes(c.executorHint) ? ` (${e(c.executorHint)})` : ''} и практика с проверкой. Пока то, что известно.</p>
            <div class="v6-links">${c.source && c.source.author ? `<div><span>Источник</span><span>${e(c.source.author)}${c.source.book ? ', ' + e(c.source.book) : ''}</span></div>` : ''}<div><span>Раздел</span><span>${e(GROUP_T[c.group] || c.group)}</span></div>${c.label ? `<div><span>Метка</span><span>${e(c.label)}</span></div>` : ''}</div></section></div>`;
        }
        const links = [
          req.length ? ['Сначала', req.map(fwLink).join(', ')] : null,
          (c.related || []).map(fwById).filter(Boolean).length ? ['Рядом', (c.related || []).map(fwById).filter(Boolean).map(fwLink).join(', ')] : null,
          tasks.length ? ['Задачи', tasks.map((t) => `<a href="#task-${e(t.id)}" onclick="V6.openTask('${e(t.id)}','fw'); return false;">${e(t.title)}</a>`).join(', ')] : null,
          c.full ? ['ИИ-агентам', `<a href="navyki/">Метод есть в навыке «Артефакты» для Claude Code и Codex</a>`] : null, // 10.12: навык виден из карточки
          lessons.length ? ['Уроки', lessons.map((l) => `<a href="#lesson-${e(l)}" onclick="openLesson(${lessonArg(l)}); return false;">${e(lessonOf(l).title)}</a>`).join(', ')] : null,
          (c.sources || []).filter((u) => /^https?:\/\//.test(u)).length ? ['Источники', c.sources.filter((u) => /^https?:\/\//.test(u)).map((u) => `<a href="${e(u)}" target="_blank" rel="noopener">${e(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join(', ') + (c.checked && c.checked.date ? ` <span class="v6-meta">· сверено ${e(c.checked.date.split('-').reverse().join('.'))}</span>` : '')] : null,
        ].filter(Boolean);
        box.innerHTML = hero + body + `<div class="v6-fwbody">
          ${links.length ? `<section class="v6-box v6-fwlinks"><h2>Связи</h2><div class="v6-links">${links.map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join('')}</div></section>` : ''}
          ${!c.full && near.length ? `<section class="v6-tsec" style="padding-bottom:0"><h2 class="v6-h2">Рядом в этом направлении</h2>${fwGrid(near, 'fw')}</section>` : ''}
          ${c.agencyDoor ? `<div class="v6-doorbox"><span>${e(c.agencyDoor)}</span><a class="v6b is-soft v6-btn-lg" href="#companies" onclick="umTrack('agency-door', { from: 'fw' }); V6.open(\'companies\'); return false;">Узнать</a></div>` : ''}
        </div>`;
        if (c.full && c.executor && c.executor.defaults) {
          document.querySelectorAll('#v6-calc [data-in]').forEach((el) => { const d = c.executor.defaults[el.dataset.in]; if (d != null) el.value = String(d).replace('.', ','); });
        } else if (c.full && c.executor && c.executor.kind === 'calculator' && c.executor.inputs && c.example) {
          // подставить числа из примера карточки, если они там есть по порядку полей
          // «комиссия 25% — 500 ₽»: рубли сразу после процента — пересчёт, а не отдельное поле
          const nums = []; let prev = '';
          for (const mm of c.example.text.matchAll(/(\d[\d\s]*?)\s?(₽|%)/g)) { if (!(prev === '%' && mm[2] === '₽')) nums.push(mm[1].replace(/\s/g, '')); prev = mm[2]; }
          const inp = [...document.querySelectorAll('#v6-calc [data-in]')];
          if (nums.length >= inp.length) inp.forEach((el, i) => { el.value = nums[i]; });
        }
        if (document.getElementById('v6-calc')) calc();
      }).catch(() => fail('v6-fwp'));
    }, 'knowledge');
  }

  // ---------- обёртка урока (Lesson.dc.html, design/screens.md → Урок): текст урока не меняем ----------
  // renderLesson из index.html собирает .lesson-view как раньше; здесь его узел (с обработчиками) переезжает в каркас v6
  const lessonArgOf = (l) => (typeof l.id === 'number' ? String(l.id) : `'${l.id}'`);
  function lessonGroup(L) {
    if (typeof L.id === 'number') {
      const m = D.paths.main;
      if (m.commonStart.lessons.map(String).includes(String(L.id))) return { label: 'Главный путь', title: m.commonStart.title, ids: m.commonStart.lessons, foot: 'после урока 5 — развилка' };
      const lv = m.levels.find((x) => x.lessons.map(String).includes(String(L.id)));
      if (lv) return { label: `Главный путь · уровень ${lv.n}`, title: lv.title, ids: lv.lessons, foot: lv.milestone ? `Веха уровня: ${lv.milestone.title}` : '' };
      return { label: 'Главный путь', title: 'Уроки', ids: LESSONS.filter((x) => x.phase === L.phase).map((x) => x.id), foot: '' };
    }
    const t = (D.paths.trails || []).find((x) => x.id === L.track);
    return { label: 'Мини-курс', title: t ? t.title : 'Мини-курс', ids: TRACK_LESSONS.filter((x) => x.track === L.track).map((x) => x.id), foot: '' };
  }
  function lessonDone(id, next) {
    if (!done(id)) { const d = jget(KEY.dates); d[id] = new Date().toISOString(); jset(KEY.dates, d); toggleCompleted(/^\d+$/.test(String(id)) ? Number(id) : id); }
    if (next != null && next !== '') openLesson(/^\d+$/.test(String(next)) ? Number(next) : next);
  }
  function lessonNote(el, id) { const n = jget(KEY.notes); if (el.value.trim()) n[id] = { text: el.value, date: new Date().toISOString() }; else delete n[id]; jset(KEY.notes, n); }
  function lessonWrap(id) {
    const box = document.getElementById('lesson-content');
    const view = box && box.querySelector('.lesson-view');
    const L = findLesson(id);
    if (!view || !L) return;
    jset(KEY.activity, { kind: 'lesson', id: L.id });
    load().then(() => {
      if (box.querySelector('.v6-lesson') || !box.contains(view)) return;
      setPage(true, 'paths');
      const g = lessonGroup(L);
      const ids = g.ids.map((x) => (/^\d+$/.test(String(x)) ? Number(x) : x));
      const pos = ids.findIndex((x) => String(x) === String(L.id));
      const doneN = ids.filter(done).length;
      // соседи — как в старой навигации урока
      let prev, next;
      if (typeof L.id === 'number') { prev = LESSONS.find((l) => l.id === L.id - 1); next = LESSONS.find((l) => l.id === L.id + 1); }
      else { const tl = TRACK_LESSONS.filter((l) => l.track === L.track); const i = tl.findIndex((l) => l.id === L.id); prev = tl[i - 1]; next = tl[i + 1]; }
      const isDone = done(L.id);
      // из старой разметки: крошка, мета времени, действия, содержание
      view.querySelectorAll('.lcrumb, .lesson-actions').forEach((x) => x.remove());
      const meta = view.querySelector('.lesson-time-meta');
      const tags = meta ? [...meta.querySelectorAll('span:not(.dot)')].map((x) => x.textContent.trim()).filter(Boolean) : [];
      const modified = D.materialDates[`/lessons/${L.id}.html`]?.modified;
      if (modified) tags.push('Материал обновлён ' + modified.split('-').reverse().join('.'));
      if (meta) meta.outerHTML = `<div class="v6-ltags">${tags.map((t, i) => `<span class="v6t${/обновлено/.test(t) ? '' : ' is-grey'}">${e(t)}</span>`).join('')}</div>`;
      const toc = view.querySelector('details.lesson-toc');
      const h1 = view.querySelector('h1');
      const crumbs = `<nav class="v6-crumbs v6-lcrumbs" aria-label="Где вы"><a onclick="V6.open('paths')">Обучение</a><span>/</span><a onclick="${typeof L.id === 'number' ? "V6.openMainPath('lesson')" : `openSection('${e(L.track)}')`}">${e(g.title)}</a><span>/</span><span>${typeof L.id === 'number' ? 'Урок ' + L.id : 'Урок ' + (pos + 1)}</span></nav>`;
      if (h1) h1.insertAdjacentHTML('beforebegin', crumbs); else view.insertAdjacentHTML('afterbegin', crumbs);
      // урок ещё пишется (LessonDraft.dc.html): вместо старой заглушки — пометка, последний готовый, как узнать о выходе
      if (!L.content) {
        view.querySelectorAll('.lesson-meta, .draft-notice, .v6-ltags').forEach((x) => x.remove());
        const ready = ids.slice(0, Math.max(pos, 0)).map(findLesson).filter((l) => l && l.content).pop();
        const draft = `<div class="v6-ltags"><span class="v6t">пишется</span></div>
          <div class="v6-draft"><div class="v6-draft-art" aria-hidden="true"><img src="${artSrc('lesson')}" alt="" loading="lazy"></div><p>Этот урок ещё пишется. Он появится здесь же, по этому адресу.</p>
            ${ready ? `<div class="v6-draft-row"><span class="v6-meta">Последний готовый</span><a class="v6-draft-l" href="#lesson-${e(ready.id)}" onclick="openLesson(${lessonArgOf(ready)}); return false;">${e(resumeLabel(ready))}</a></div>` : ''}
            <div class="v6-draft-row"><span class="v6-meta">Узнать о выходе</span><span class="v6-btns"><button class="v6b is-soft" onclick="openStaticPage('changelog')">Что нового</button><a class="v6b is-soft" href="https://t.me/artefakty_ai" target="_blank" rel="noopener" onclick="umTrack('tg-click', { from: 'draft' })">Канал @artefakty_ai</a></span></div></div>`;
        const hh = view.querySelector('h1');
        if (hh) hh.insertAdjacentHTML('afterend', draft); else view.insertAdjacentHTML('beforeend', draft);
      }
      const step = (x, i) => { const l = findLesson(x); if (!l) return ''; const cur = String(x) === String(L.id), dn = done(x);
        const inner = `<span class="v6-dotc${dn ? ' is-done' : cur ? ' is-now' : ''}">${dn ? '✓' : ''}</span><span>${typeof x === 'number' ? x + '. ' : (i + 1) + '. '}${e(shortLessonLabel(l.title))}${l.content ? '' : ' <i>пишется</i>'}</span>`;
        return l.content && !cur ? `<a class="v6-lstep" href="#lesson-${e(x)}" onclick="openLesson(${lessonArgOf(l)}); return false;">${inner}</a>` : `<span class="v6-lstep${cur ? ' is-now' : ' is-off'}"${cur ? ' aria-current="step"' : ''}>${inner}</span>`; };
      const dots = ids.length <= 14 ? `<span class="v6-ldots" aria-hidden="true">${ids.map((x) => `<i class="${done(x) ? 'is-done' : String(x) === String(L.id) ? 'is-now' : ''}"></i>`).join('')}</span>` : '';
      const nextBtn = !L.content ? (next ? `<button class="v6b v6-btn-lg" onclick="openLesson(${lessonArgOf(next)})">Дальше</button>` : '') : next ? (isDone ? `<button class="v6b v6-btn-lg" onclick="openLesson(${lessonArgOf(next)})">Дальше</button>` : `<button class="v6b v6-btn-lg" onclick="V6.lessonDone(${lessonArgOf(L)}, ${lessonArgOf(next)})">Урок пройден, дальше</button>`)
        : (isDone ? '<span class="v6t">Урок пройден ✓</span>' : `<button class="v6b v6-btn-lg" onclick="V6.lessonDone(${lessonArgOf(L)})">Урок пройден</button>`);
      const wrap = document.createElement('div');
      wrap.className = 'v6-page v6-lesson';
      wrap.innerHTML = `<div class="v6-lprog" aria-hidden="true"><i style="width:${ids.length ? Math.round(doneN / ids.length * 100) : 0}%"></i></div>
        <div class="v6c v6-lgrid">
          <aside class="v6-lside" aria-label="${e(g.title)}"><span class="v6-lside-l">${e(g.label)}</span><span class="v6-lside-t">${e(g.title)}</span><nav class="v6-lsteps">${ids.map(step).join('')}</nav>${g.foot ? `<span class="v6-lside-f">${e(g.foot)}</span>` : ''}</aside>
          <article class="v6-lsheet"></article>
          <aside class="v6-lright">
            <div class="v6-ltoc-slot"></div>
            <button class="v6-note" onclick="umTrack('alyosha-open', { from: 'lesson' }); aleshaToggle()"><span class="v6-ava">А</span><span>Застряли? Алёша объяснит на вашем примере</span></button>
            <button type="button" class="v6-lnote-btn v6-lnote-m" onclick="const p=document.getElementById('v6-lnote-pop'); p.hidden=!p.hidden; if (!p.hidden) document.getElementById('v6-ln').focus();">Заметка к уроку</button>
          </aside>
        </div>
        <div class="v6-lbar"><div class="v6-lnote-pop" id="v6-lnote-pop" hidden><div class="v6c"><label class="v6-lnote-h" for="v6-ln"><b>Заметка к уроку</b><span class="v6-meta">сохраняется в «Тетради» в этом браузере</span></label><textarea id="v6-ln" placeholder="Мысль, пример из работы, вопрос" oninput="V6.lessonNote(this, '${e(L.id)}')"></textarea></div></div>
          <div class="v6c v6-lbar-in"><span class="v6-lbar-l">${pos >= 0 ? `Урок ${pos + 1} из ${ids.length}` : e(g.title)} ${dots}<button type="button" class="v6-lnote-btn" aria-controls="v6-lnote-pop" aria-expanded="false" onclick="const p=document.getElementById('v6-lnote-pop'); p.hidden=!p.hidden; this.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) document.getElementById('v6-ln').focus();">Заметка</button></span>
          <span class="v6-lbar-r">${prev ? `<button class="v6b is-soft v6-btn-lg" onclick="openLesson(${lessonArgOf(prev)})">Назад</button>` : ''}${nextBtn}</span></div></div>`;
      wrap.querySelector('.v6-lsheet').appendChild(view);
      if (toc) { toc.open = true; toc.classList.add('v6-ltoc'); wrap.querySelector('.v6-ltoc-slot').appendChild(toc); }
      wrap.querySelector('#v6-ln').value = (jget(KEY.notes)[L.id] || {}).text || ls.get('v6-note-' + L.id) || '';
      const first = box.querySelector('.v6-first');
      box.innerHTML = '';
      box.appendChild(wrap);
      if (first) wrap.insertBefore(first, wrap.querySelector('.v6-lgrid'));
      const cur = wrap.querySelector('.v6-lstep.is-now');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
      loadDict().then(() => termify(view)).catch(() => {});
    }).catch(() => {});
  }

  // ---------- юнит (Unit.dc.html; data/units.json → template) ----------
  // состояние в браузере: v6-units = { id: { step, inputs: {i: текст}, checks: {i: [bool]}, result: yes|almost|no, date, note } }
  const unitState = (id) => jget(KEY.units)[id] || { step: 0, inputs: {}, checks: {} };
  const unitSave = (id, st) => { const all = jget(KEY.units); st.updatedAt = new Date().toISOString(); all[id] = st; jset(KEY.units, all); jset(KEY.activity, { kind: 'unit', id }); };
  const hasSteps = (u) => u && Array.isArray(u.steps) && u.steps.length > 0;
  function nextUnit(u) {
    const candidates = D.units.filter((v) => v.id !== u.id && hasSteps(v) && !v.review);
    const current = D.tasks[u.task];
    const pending = (v) => unitState(v.id).result !== 'yes';
    return candidates.find((v) => v.id === u.next && pending(v))
      || candidates.find((v) => v.task === u.task && pending(v))
      || candidates.find((v) => D.tasks[v.task].direction.id === current.direction.id && pending(v))
      || candidates.find((v) => D.tasks[v.task].group === current.group && pending(v))
      || candidates.find((v) => v.id === u.next) || candidates[0];
  }
  function unitPrompt(u, step, st) {
    const values = {};
    u.steps.forEach((s, i) => { if (s.inputKey && typeof st.inputs[i] === 'string' && st.inputs[i].trim()) values[s.inputKey] = st.inputs[i].trim(); });
    const bindings = step.bindings || {};
    // Один проход: текст пользователя, похожий на метку, повторно не подставляется.
    return (step.prompt || '').replace(/\[[^\[\]\n]+\]/g, (slot) => values[bindings[slot]] || slot);
  }
  function resultDoor(u) {
    const group = D.tasks[u.task].group;
    if (u.id === 'u-study-catch-ai' || u.id === 'u-ai-answer-check') return xDoor('fake', 'Найди выдумку', 'потренируйтесь ещё: пять ответов ИИ, в каждом одна ошибка', 'unit-' + u.id);
    if (u.autoReport) return `<div class="v6-tdoor"><span>Этот отчёт может приходить сам к утру понедельника.</span><a href="https://birdtold.ru/demo" target="_blank" rel="noopener" onclick="umTrack('bird-door', { from: 'unit-yes', unit: '${e(u.id)}' })">Посмотреть пример: «Птичка напела» ↗</a></div>`;
    if (group === 'seller' || group === 'marketing') return `<div class="v6-tdoor"><span>Хотите, чтобы так умел весь отдел?</span><a href="#companies" onclick="umTrack('agency-door', { from: 'unit-yes', unit: '${e(u.id)}' }); V6.open('companies'); return false;">Как внедрить в работу команды →</a></div>`;
    return '';
  }
  function askAlesha(title, question) {
    try { initAlesha({ id: 'v6', title }); } catch (_) {}
    const w = document.getElementById('alesha-widget'); if (w && !w.classList.contains('is-open')) w.classList.add('is-open');
    track('alyosha-open', { from: 'unit' });
    if (question) { try { aleshaAsk(question); } catch (_) {} }
  }
  function unitInput(id, i, el) {
    const st = unitState(id); st.inputs[i] = el.value; unitSave(id, st);
    const u = unitById(id), pre = document.getElementById('v6-up-' + i);
    if (pre) pre.textContent = unitPrompt(u, u.steps[i], st);
  }
  function unitCheck(id, i, j, el) { const st = unitState(id); (st.checks[i] = st.checks[i] || [])[j] = el.checked; unitSave(id, st); }
  function unitGo(id, step) { const st = unitState(id); if (step > (st.step || 0)) track('unit-step', { unit: id, step: step + 1 }); st.step = step; unitSave(id, st); renderUnit(id); unitScrollToStep(); }
  // Правило (Руслан, 27.11): «Готово, дальше» и «Назад» не бросают наверх страницы, а ставят к карточке шага.
  function unitScrollToStep() {
    const g = document.querySelector('#v6-unit .v6-ugrid'); if (!g) return;
    const h = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header')) || 72;
    const top = g.getBoundingClientRect().top + window.scrollY - h - 16;
    window.scrollTo({ top: Math.max(0, top) });
  }
  function unitResult(id, r) {
    const st = unitState(id);
    if (st.result === r) { renderUnit(id); return; }
    st.result = r; st.date = new Date().toISOString(); unitSave(id, st);
    track('unit-result', { unit: id, result: r });
    renderUnit(id);
  }
  function unitNote(id, el) { const st = unitState(id); st.note = el.value; unitSave(id, st); }
  function unitHelp(id) {
    const u = unitById(id), st = unitState(id); const s = u.steps[Math.min(st.step, u.steps.length - 1)];
    askAlesha(u.title, `Делаю задачу «${u.title}», шаг «${s.title}». Не получается. Помоги разобраться: что проверить и как поправить?`);
  }
  function tgOfferBox() {
    const yes = Object.values(jget(KEY.units)).filter((x) => x.result === 'yes').length;
    const dec = ls.get(KEY.tgOffer);
    if (yes < 2 || (dec && Date.now() - new Date(dec).getTime() < 21 * 864e5)) return '';
    return `<div class="v6-tgoffer"><b>Уже ${yes} ${plural(yes, 'задача сделана', 'задачи сделаны', 'задач сделано')}.</b> Тетрадь живёт только в этом браузере. Скачайте её файлом, чтобы не потерять.
      <span><button class="v6b is-sm" onclick="V6.open('notebook')">Открыть тетрадь</button> <button class="v6-quiet" onclick="V6.tgLater(this)">Не сейчас</button></span></div>`;
  }
  // «Показать результат»: форма → alesha-vercel/api/show → почта автора (и Telegram, если настроен)
  const SHOW_API = (typeof ALESHA_API === 'string' ? ALESHA_API : '/api/alesha').replace(/\/alesha$/, '/show');
  function showForm(id, btn) {
    const box = document.getElementById('v6-show'); if (!box) return;
    if (box.innerHTML) { box.innerHTML = ''; return; }
    track('artifact-submit-click', { from: 'unit', unit: id });
    const st = unitState(id);
    box.innerHTML = `<form class="v6-showf" onsubmit="V6.showSend('${e(id)}', this); return false;">
        <label><span class="v6-meta">Что получилось</span><textarea name="text" rows="4" maxlength="4000" placeholder="Коротко: что сделали и что вышло">${e(st.note || '')}</textarea></label>
        <label><span class="v6-meta">Ссылка на результат, если есть</span><input type="url" name="link" maxlength="500" placeholder="https://"></label>
        <label><span class="v6-meta">Почта или Telegram, чтобы автор мог ответить</span><input type="text" name="contact" maxlength="200" required autocomplete="email" placeholder="name@mail.ru или @name"></label>
        <label class="v6-showf-ok"><input type="checkbox" name="publish"><span>Можно рассказать о результате в канале @artefakty_ai, без вашего контакта</span></label>
        <label class="v6-showf-ok"><input type="checkbox" name="consent" required><span>Согласен на обработку контакта и текста по <a href="privacy/" target="_blank" rel="noopener">политике обработки данных</a></span></label>
        <label class="v6-showf-hp" aria-hidden="true">Не заполняйте<input type="text" name="hp" tabindex="-1" autocomplete="off"></label>
        <span class="v6-btns"><button class="v6b" type="submit">Отправить</button><a class="v6-quiet" href="https://t.me/madzhitov" target="_blank" rel="noopener">или написать в Telegram</a></span>
        <p class="v6-meta v6-showf-msg" role="status">Контакт нужен только для ответа.</p></form>`;
    const ta = box.querySelector('textarea'); if (ta) ta.focus();
  }
  function showSend(id, f) {
    const u = unitById(id), msg = f.querySelector('.v6-showf-msg'), b = f.querySelector('button[type=submit]');
    const body = { unit: id, unitTitle: u ? u.title : '', text: f.text.value, link: f.link.value, contact: f.contact.value, publish: f.publish.checked, consent: f.consent.checked, hp: f.hp.value };
    b.disabled = true; msg.textContent = 'Отправляю…';
    fetch(SHOW_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (ok) { track('artifact-submit', { from: 'unit', unit: id }); f.outerHTML = '<p class="v6-tgoffer"><b>Отправлено.</b> Автор ответит на ваш контакт.</p>'; return; }
        b.disabled = false;
        msg.textContent = j.error && !/^[a-z-]+$/.test(j.error) ? j.error : 'Не получилось отправить. Напишите в Telegram @madzhitov или попробуйте позже.';
      })
      .catch(() => { b.disabled = false; msg.textContent = 'Нет связи. Попробуйте позже или напишите в Telegram @madzhitov.'; });
  }
  // Открытка «Сделано с ИИ»: скрипты грузятся только по клику
  const loadJs = (src) => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const t = document.createElement('script'); t.src = src; t.onload = ok; t.onerror = no; document.head.appendChild(t); });
  function postcard(id) {
    const box = document.getElementById('v6-pc'), u = unitById(id); if (!box || !u) return;
    if (box.innerHTML) { box.innerHTML = ''; return; }
    track('postcard-open', { unit: id });
    box.innerHTML = '<p class="v6-meta">Рисую открытку…</p>';
    const base = (document.querySelector('script[src*="v6/v6.js"]') || {}).src || '/v6/v6.js';
    const dir = base.replace(/v6\.js.*$/, '');
    loadJs(dir + 'vendor/qrcode.js').then(() => loadJs(dir + 'postcard.js')).then(() => window.V6Postcard.make(u, box, track))
      .catch(() => { box.innerHTML = '<p class="v6-meta">Не загрузилось. Проверьте связь и нажмите ещё раз.</p>'; });
  }
  function tgLater(btn) { ls.set(KEY.tgOffer, new Date().toISOString()); const b = btn.closest('.v6-tgoffer'); if (b) b.remove(); }
  function renderUnit(id) {
    const box = document.getElementById('v6-unit'); if (!box) return;
    const u = unitById(id), t = D.tasks[u.task];
    const st = unitState(id), n = u.steps.length, i = Math.min(st.step || 0, n - 1), s = u.steps[i];
    const fin = st.step >= n;
    const fws = (u.basedOn || []).map(fwById).filter(Boolean);
    const kit = D.resources.filter((r) => resReady(r) && ((r.units || []).includes(u.id) || (u.resources || []).includes(r.id)));
    const stepsNav = u.steps.map((x, k) => { const dn = fin || k < i, cur = !fin && k === i;
      return `<a class="v6-lstep${cur ? ' is-now' : ''}" href="#" onclick="V6.unitGo('${e(id)}', ${k}); return false;"><span class="v6-dotc${dn ? ' is-done' : cur ? ' is-now' : ''}">${dn ? '✓' : ''}</span><span>${e(x.title)}</span></a>`; }).join('');
    const prompt = s.prompt ? `<div class="v6-uprompt"><div class="v6-uprompt-h"><span class="v6-pcard-label">Промпт</span><button class="v6b is-sm is-soft" onclick="V6.copyText('v6-up-${i}', this)">Скопировать</button></div><pre id="v6-up-${i}">${e(unitPrompt(u, s, st))}</pre></div>` : '';
    const input = s.input != null || s.inputKey ? `<label class="v6-uinput"><span class="v6-meta">${e(s.inputKey ? s.inputLabel || 'Данные для промпта' : 'Заметка для себя')}</span><textarea rows="3" maxlength="16000" placeholder="${e(s.input || '')}" oninput="V6.unitInput('${e(id)}', ${i}, this)">${e(st.inputs[i] || '')}</textarea><span class="v6-meta">${s.inputKey ? 'Подставится в промпт задания.' : 'В промпт не подставляется.'} Сохраняется только в этом браузере.</span></label>` : '';
    const checks = s.checklist ? `<div class="v6-uchecks">${s.checklist.map((c, j) => `<label><input type="checkbox" ${(st.checks[i] || [])[j] ? 'checked' : ''} onchange="V6.unitCheck('${e(id)}', ${i}, ${j}, this)"><span>${e(c)}</span></label>`).join('')}</div>` : '';
    const card = fin ? (() => {
      if (st.result === 'yes') {
        const next = nextUnit(u);
        return `<div class="v6-ucard"><span class="v6-pcard-label">Готово · записано в тетрадь</span><h2 class="v6-ucard-t">Следующее по этой теме</h2><p><b>${e(next.title)}</b> · ≈ ${next.minutes} мин</p>
          ${u.repeat ? '<p class="v6-meta">Повторите это задание через неделю на новых данных.</p>' : ''}
          <span class="v6-btns"><button class="v6b v6-btn-lg" onclick="V6.openUnit('${e(next.id)}','unit-yes')">Начать следующее задание</button><button class="v6b is-soft v6-btn-lg" onclick="V6.postcard('${e(id)}')">Открытка «Сделано с ИИ»</button><a class="v6b is-soft v6-btn-lg" href="https://t.me/artefakty_ai" target="_blank" rel="noopener" onclick="umTrack('tg-click', { from: 'unit-yes', unit: '${e(id)}' })">Новые задания и разборы в канале ↗</a><button class="v6b is-soft v6-btn-lg" onclick="V6.showForm('${e(id)}', this)">Поделиться результатом</button></span><div id="v6-pc"></div><div id="v6-show"></div>
          <label class="v6-lnote"><span class="v6-lnote-h"><b>Что вышло</b><span class="v6-meta">в тетрадь</span></span><textarea placeholder="Что получилось, что поправили, что пригодится в следующий раз" oninput="V6.unitNote('${e(id)}', this)">${e(st.note || '')}</textarea></label>
          <p class="v6-meta">Результат увидит только автор. В канале расскажем, только если вы отметите это в форме.</p>
          <button class="v6-link" onclick="V6.open('notebook')">Открыть тетрадь</button>${resultDoor(u)}${tgOfferBox()}</div>`;
      }
      if (st.result === 'almost') return `<div class="v6-ucard"><span class="v6-pcard-label">Почти</span><h2 class="v6-ucard-t">Частые причины</h2><ul class="v6-ualmost">${(u.almost || []).map((a) => `<li>${e(a)}</li>`).join('')}</ul>
          <span class="v6-btns"><button class="v6b v6-btn-lg" onclick="V6.unitGo('${e(id)}', 0)">Ещё раз</button><button class="v6b is-soft v6-btn-lg" onclick="V6.unitHelp('${e(id)}')">Спросить Алёшу</button><button class="v6b is-soft v6-btn-lg" onclick="V6.unitResult('${e(id)}','yes')">Теперь получилось</button></span></div>`;
      return `<div class="v6-ucard"><span class="v6-pcard-label">Шаг ${n} из ${n} пройден</span><h2 class="v6-ucard-t">Получилось?</h2><p>${e(u.result || '')}</p>
          <span class="v6-btns"><button class="v6b v6-btn-lg" onclick="V6.unitResult('${e(id)}','yes')">Да</button><button class="v6b is-soft v6-btn-lg" onclick="V6.unitResult('${e(id)}','almost')">Почти</button><button class="v6b is-soft v6-btn-lg" onclick="V6.unitResult('${e(id)}','no'); V6.unitHelp('${e(id)}')">Нет, помогите</button></span></div>`;
    })() : `<div class="v6-ucard is-live"><div class="v6-ucard-top"><span class="v6-pcard-label">Шаг ${i + 1} из ${n}</span>${u.minutes ? `<span class="v6-ucard-min">${u.minutes} ${plural(u.minutes, 'минута', 'минуты', 'минут')}</span>` : ''}</div><div class="v6-ubars" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'is-done' : k === i ? 'is-now' : ''}"></i>`).join('')}</div><h2 class="v6-ucard-t">${e(s.title)}</h2><p>${e(s.text || '')}</p>${input}${prompt}${checks}
        <button class="v6-note" onclick="V6.unitHelp('${e(id)}')"><span class="v6-ava">А</span><span>Застряли на этом шаге? Спросите Алёшу.</span></button></div>`;
    box.innerHTML = `<nav class="v6-crumbs" aria-label="Где вы">${groupRole(t.group) ? `<a onclick="V6.openRole('${e(groupRole(t.group))}','unit')">${e(role(groupRole(t.group)).title)}</a>` : `<a onclick="V6.open('tasks')">${e((D.groups.find((g) => g.id === t.group) || {}).title || 'Решения')}</a>`}<span>/</span><a onclick="V6.openTask('${e(t.id)}','unit')">${e(t.title)}</a><span>/</span><span>Задание</span></nav>
      <section class="v6-uhead">${u.review ? '<span class="v6-eyebrow">Черновик на согласовании</span>' : ''}<h1 class="v6-d">${e(u.title)}</h1><p class="v6-phero-lead">${e(u.result || '')}</p>
        <span class="v6-tags">${[u.minutes ? '≈ ' + u.minutes + ' мин' : '', u.level || '', ...(u.tools || []), u.noVpn ? 'без VPN' : ''].filter(Boolean).map((x) => `<span class="v6t is-grey">${e(x)}</span>`).join('')}${(u.needs || []).length ? `<span class="v6t">понадобится: ${e(u.needs.join(', '))}</span>` : ''}</span>
        ${u.builtin ? `<p class="v6-ubuiltin"><b>Встроенный ИИ кабинета.</b> ${e(u.builtin)} <a href="/pochitat/obzory/kabinet-ai.html">Что уже умеет кабинет</a></p>` : ''}</section>
      <div class="v6-ugrid"><aside class="v6-lside"><span class="v6-lside-t">Шаги</span><nav class="v6-lsteps">${stepsNav}</nav>
          ${fws.length ? `<span class="v6-lside-l" style="padding-top:16px">Опирается на</span>${fws.map((c) => `<a class="v6-lstep" href="#fw-${e(c.id)}" onclick="V6.openFw('${e(c.id)}','unit'); return false;"><span>${e(c.title)}</span></a>`).join('')}` : ''}
          ${u.fromLesson && lessonOf(u.fromLesson) && lessonOf(u.fromLesson).content ? `<span class="v6-lside-l" style="padding-top:16px">Почему это работает</span><a class="v6-lstep" href="#lesson-${e(u.fromLesson)}" onclick="openLesson(${lessonArg(u.fromLesson)}); return false;"><span>Урок: ${e(lessonOf(u.fromLesson).title.split(':')[0])}</span></a>` : ''}
          ${kit.length ? `<span class="v6-lside-l" style="padding-top:16px">Инструменты к заданию</span>${kit.map((r) => `<a class="v6-lstep" href="#res-${e(r.id)}" onclick="V6.openRes('${e(r.id)}','unit'); return false;"><span>${e(r.title)}</span></a>`).join('')}` : ''}</aside>
        <div>${card}</div></div>
      ${fin ? '' : `<div class="v6-lbar"><div class="v6c v6-lbar-in"><span class="v6-lbar-l">Шаг ${i + 1} из ${n}</span><span class="v6-lbar-r">${i > 0 ? `<button class="v6b is-soft v6-btn-lg" onclick="V6.unitGo('${e(id)}', ${i - 1})">Назад</button>` : ''}<button class="v6b v6-btn-lg" onclick="V6.unitGo('${e(id)}', ${i + 1})">${i + 1 < n ? 'Готово, дальше' : 'Готово'}</button></span></div></div>`}`;
  }
  function openUnit(id, from) {
    go('unit-' + id, () => {
      shell('<div class="v6c" id="v6-unit"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        const u = unitById(id);
        if (!hasSteps(u)) { const b = document.getElementById('v6-unit'); b.innerHTML = '<h1 class="v6-d" style="padding-top:56px">Задание готовится</h1>'; return; }
        const st = unitState(id);
        if (!st.startedAt) st.startedAt = new Date().toISOString();
        unitSave(id, st);
        track('unit-open', { unit: id, from: from || 'link' });
        renderUnit(id);
      }).catch(() => fail('v6-unit'));
    }, 'tasks');
  }
  function copyText(elId, btn) {
    const t = (document.getElementById(elId) || {}).innerText || '';
    try { navigator.clipboard.writeText(t).then(() => { btn.textContent = 'Скопировано'; setTimeout(() => { btn.textContent = 'Скопировать'; }, 1600); }); } catch (_) {}
  }

  // ---------- тетрадь (Notebook.dc.html) — вместо «Моего пути», только в этом браузере ----------
  const NB = { q: '', f: 'all' };
  function notebookEntries() {
    const out = [];
    const dates = jget(KEY.dates), notes = jget(KEY.notes);
    Object.keys(progress || {}).filter((k) => progress[k] === true).forEach((k) => { const l = lessonOf(k); if (!l) return;
      const note = (notes[k] || {}).text || ls.get('v6-note-' + k) || '';
      out.push({ type: 'lesson', id: k, title: l.title, label: /^\d+$/.test(k) ? 'Урок ' + k : 'Урок', date: dates[k] || (notes[k] || {}).date || null, text: note, open: `openLesson(${lessonArg(k)})` }); });
    Object.keys(notes).filter((k) => !(progress || {})[k]).forEach((k) => { const l = lessonOf(k); if (!l) return;
      out.push({ type: 'note', id: k, title: l.title, label: 'Заметка к уроку', date: notes[k].date, text: notes[k].text, open: `openLesson(${lessonArg(k)})` }); });
    const units = jget(KEY.units);
    Object.keys(units).filter((k) => units[k].result).forEach((k) => { const u = D && unitById(k); if (!u) return;
      out.push({ type: 'unit', id: k, title: u.title, label: { yes: 'Задание · получилось', almost: 'Задание · почти', no: 'Задание · нужна помощь' }[units[k].result], date: units[k].date, text: units[k].note || '', open: `V6.openUnit('${k}','notebook')` }); });
    const checks = jget(KEY.checks);
    Object.keys(checks).forEach((k) => { const c = checks[k]; const [kind, ref] = k.split(':');
      out.push({ type: 'check', id: k, title: (c.title || '').replace(/^(Веха|Калитка|Практика): /, ''), label: (kind === 'veha' ? 'Веха' : 'Проверка') + (c.verdict ? ` · Алёша: ${c.verdict}` : ' · без проверки'), date: c.date, text: c.text || '', reply: c.reply || '',
        open: kind === 'veha' ? `V6.openVeha(${ref.split('-').pop()},'notebook','${ref.split('-')[0]}')` : `V6.openFw('${ref}','notebook')` }); });
    return out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }
  function nbList() {
    const box = document.getElementById('v6-nblist'); if (!box) return;
    const q = NB.q.trim().toLowerCase();
    const all = notebookEntries();
    const list = all.filter((x) => (NB.f === 'all' || (NB.f === 'lesson' ? (x.type === 'lesson' || x.type === 'note') : NB.f === 'unit' ? x.type === 'unit' : NB.f === 'alesha' ? !!x.reply : x.type === NB.f)) && (!q || (x.title + ' ' + x.text).toLowerCase().includes(q)));
    const day = (d) => { if (!d) return 'Без даты'; const x = new Date(d), t = new Date(); const diff = Math.floor((new Date(t.toDateString()) - new Date(x.toDateString())) / 864e5); return diff === 0 ? 'Сегодня' : diff === 1 ? 'Вчера' : x.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
    if (!all.length) { box.innerHTML = `<div class="v6-nbempty"><h2 class="v6-ucard-t">Тетрадь пока пуста</h2><p>Сюда попадают пройденные уроки, сделанные задачи и ваши заметки к урокам.</p><button class="v6b v6-btn-lg" onclick="V6.open('home')">Выбрать задание</button></div>`; return; }
    if (!list.length) { box.innerHTML = `<p class="v6-lead">Ничего не нашлось. <button class="v6-quiet" onclick="V6.askAlesha('Тетрадь', '${e(NB.q).replace(/'/g, '')}')">Спросить Алёшу</button></p>`; return; }
    let last = '';
    box.innerHTML = list.map((x) => { const d = day(x.date), head = d !== last ? `<span class="v6-nbday">${e(d)}</span>` : ''; last = d;
      return `${head}<article class="v6-nbitem"><span class="v6-pcard-label">${e(x.label)}</span><a class="v6-nbitem-t" href="#" onclick="${x.open}; return false;">${e(x.title)}</a>${x.text ? `<p>${e(x.text.length > 400 ? x.text.slice(0, 400) + '…' : x.text)}</p>` : ''}${x.reply ? `<div class="v6-nbreply"><span class="v6-ava">А</span><span>${aleshaMarkdown(x.reply.length > 500 ? x.reply.slice(0, 500) + '…' : x.reply)}</span></div>` : ''}
        ${x.text ? `<button class="v6-quiet" onclick="V6.askAlesha(${JSON.stringify(x.title).replace(/"/g, '&quot;')}, ${JSON.stringify('Моя заметка к «' + x.title + '»: ' + x.text + '\nСверь, правильно ли я понял, и подскажи, что улучшить.').replace(/"/g, '&quot;')})">Показать Алёше</button>` : ''}</article>`; }).join('');
  }
  function nbFilter(f, el) { NB.f = f; document.querySelectorAll('[data-nbf]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.nbf === f))); nbList(); }
  function nbSearch(el) { NB.q = el.value; nbList(); }
  const NB_KEYS = () => [STORAGE_KEY, KEY.tryHome, KEY.units, KEY.notes, KEY.dates, KEY.checks, KEY.role, KEY.channels];
  function nbExport() {
    const data = { app: 'artefakty', version: 1, date: new Date().toISOString(), keys: {} };
    NB_KEYS().forEach((k) => { const v = ls.get(k); if (v != null) data.keys[k] = v; });
    Object.keys(localStorage).filter((k) => k.startsWith('v6-note-')).forEach((k) => { data.keys[k] = ls.get(k); });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = `artefakty-tetrad-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    track('notebook-export', {});
  }
  function nbImport(input) {
    const f = input.files && input.files[0]; if (!f) return;
    f.text().then((t) => {
      const data = JSON.parse(t);
      if (!data || data.app !== 'artefakty' || !data.keys) throw new Error('bad');
      if (!confirm('Загрузить тетрадь из файла? Текущие записи в этом браузере заменятся записями из файла.')) return;
      Object.entries(data.keys).forEach(([k, v]) => { if (NB_KEYS().includes(k) || k.startsWith('v6-note-')) ls.set(k, v); });
      track('notebook-import', {});
      location.reload();
    }).catch(() => alert('Это не файл тетради «Артефактов».'));
  }
  function nbReset() {
    if (!confirm('Очистить тетрадь в этом браузере? Сотрутся пройденные уроки, сделанные задания и заметки. Отменить нельзя — сначала можно скачать файл.')) return;
    NB_KEYS().forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
    Object.keys(localStorage).filter((k) => k.startsWith('v6-note-')).forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
    track('notebook-reset', {});
    location.reload();
  }
  function notebookPage() {
    shell('<div class="v6c" id="v6-nb"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    load().then(() => {
      const r = resume();
      const pill = (f, t) => `<button type="button" class="v6-pill" data-nbf="${f}" aria-pressed="${NB.f === f}" onclick="V6.nbFilter('${f}', this)">${t}</button>`;
      document.getElementById('v6-nb').innerHTML = `<section class="v6-sechero"><div><h1 class="v6-d">Тетрадь</h1><p class="v6-lead">История вашего обучения: пройденные уроки, сделанные задания и заметки.</p></div><div class="v6-art v6-sec-art" aria-hidden="true"><img src="${artSrc('notebook')}" alt=""></div></section>
        <div class="v6-nbgrid"><div><div class="v6-kfilters" style="margin:32px 0 24px"><label class="v6-nbsearch"><span class="v6-sr">Поиск по тетради</span><input type="search" placeholder="Поиск по заметкам" value="${e(NB.q)}" oninput="V6.nbSearch(this)"></label><div class="v6-pills">${pill('all', 'Всё')}${pill('lesson', 'Уроки')}${pill('unit', 'Задачи')}${pill('check', 'Вехи и проверки')}${pill('alesha', 'С ответом Алёши')}</div></div><div id="v6-nblist"></div></div>
          <aside class="v6-side" style="padding-top:32px">${xDoor('setup', 'Мой ИИ-сетап за 5 минут', 'два сервиса, запасной и три первых задания', 'notebook')}${r && r.id != null ? `<div class="v6-neigh"><span class="v6-meta">Продолжить</span><a class="v6-neigh-i" href="#" onclick="${resumeAction(r, 'notebook')}; return false;"><span>${e(r.title || '')}</span><span class="m">→</span></a></div>` : ''}
            <div class="v6-tdoor"><b>Тетрадь только в этом браузере</b><span>Очистка браузера сотрёт записи. Скачайте файл, чтобы не потерять, а на другом устройстве загрузите его обратно.</span>
              <span class="v6-btns"><button class="v6b is-white is-sm" onclick="V6.nbExport()">Скачать как файл</button><label class="v6b is-sm v6-nbload">Загрузить из файла<input type="file" accept="application/json,.json" onchange="V6.nbImport(this)" hidden></label></span>
              <button class="v6-quiet v6-nbreset" onclick="V6.nbReset()">Очистить всё</button></div></aside></div>`;
      nbList();
    }).catch(() => fail('v6-nb'));
  }

  // ---------- сверка по рубрике (Вехи, калитка карточки): Алёша через тот же /api/alesha, результат — в тетрадь ----------
  // v6-checks = { 'veha:seller-1' | 'gate:<fw>': { title, text, verdict: 'зачтено'|'почти'|null, reply, date } }
  const RUBRICS = {};
  function rubricBox(key, title, task, rubric) {
    RUBRICS[key] = { title, task, rubric };
    const prev = jget(KEY.checks)[key] || {};
    return `<div class="v6-rub" data-key="${e(key)}"><label class="v6-sr" for="rub-${e(key)}">Ваша работа</label>
      <textarea id="rub-${e(key)}" class="v6-rub-in" placeholder="Вставьте свой документ, таблицу или ссылку и пару слов о том, что сделали">${e(prev.text || '')}</textarea>
      <span class="v6-btns"><button class="v6b is-accent v6-btn-lg" onclick="V6.rubricRun('${e(key)}', this)">Показать Алёше</button><button class="v6b is-soft v6-btn-lg" onclick="V6.rubricSave('${e(key)}')">Только в тетрадь</button></span>
      <div class="v6-rub-out" aria-live="polite">${prev.verdict ? rubricOut(prev, key) : prev.text ? '<span class="v6-meta">Сохранено в тетрадь без проверки.</span>' : ''}</div></div>`;
  }
  // Проверка по рубрике с баллами: alesha-vercel /api/check. За критерий 0, 1 или 2; итог и «зачтено» считает сервер.
  const CHECK_API = (typeof ALESHA_API === 'string' ? ALESHA_API : '/api/alesha').replace(/\/alesha$/, '/check');
  function rubricOut(c, key) {
    const date = `<span class="v6-meta">Записано в тетрадь${c.date ? ' · ' + new Date(c.date).toLocaleDateString('ru-RU') : ''}</span>`;
    if (!Array.isArray(c.crit)) return `<span class="v6t${c.verdict === 'зачтено' ? '' : ' is-grey'}">Алёша · ${e(c.verdict)}</span><div class="v6-rub-reply">${aleshaMarkdown(c.reply || '')}</div>${date}`;
    const rub = (RUBRICS[key] || {}).rubric || [];
    return `<span class="v6t${c.verdict === 'зачтено' ? '' : ' is-grey'}">Алёша · ${e(c.verdict)} · ${c.total} из ${c.max} ${plural(c.max, 'балла', 'баллов', 'баллов')}</span>
      ${c.summary ? `<p class="v6-rub-reply">${e(c.summary)}</p>` : ''}
      <ol class="v6-rcrit">${c.crit.map((x, i) => `<li><span class="v6-rdots" role="img" aria-label="${x.score} из 2"><i${x.score > 0 ? ' class="on"' : ''}></i><i${x.score > 1 ? ' class="on"' : ''}></i></span>
        <div><b>${e((rub[i] || {}).criterion || 'Критерий ' + (i + 1))}</b>${(rub[i] || {}).must === false ? ' <span class="v6-meta">по желанию</span>' : ''}
        ${x.quote ? `<q>${e(x.quote)}</q>` : ''}${x.tip ? `<span>${e(x.tip)}</span>` : ''}</div></li>`).join('')}</ol>${date}`;
  }
  function rubricStore(key, patch) { const all = jget(KEY.checks); all[key] = Object.assign({ title: (RUBRICS[key] || {}).title }, all[key] || {}, patch, { date: new Date().toISOString() }); jset(KEY.checks, all); return all[key]; }
  function rubricSave(key) {
    const box = document.querySelector(`.v6-rub[data-key="${key}"]`); const text = box.querySelector('textarea').value.trim();
    if (!text) { box.querySelector('textarea').focus(); return; }
    rubricStore(key, { text });
    box.querySelector('.v6-rub-out').innerHTML = '<span class="v6-meta">Сохранено в тетрадь без проверки.</span>';
  }
  async function rubricRun(key, btn) {
    const r = RUBRICS[key], box = document.querySelector(`.v6-rub[data-key="${key}"]`), out = box.querySelector('.v6-rub-out');
    const text = box.querySelector('textarea').value.trim();
    if (!text) { box.querySelector('textarea').focus(); return; }
    rubricStore(key, { text });
    btn.disabled = true; out.innerHTML = '<span class="v6-meta">Алёша проверяет по критериям, это до полуминуты…</span>';
    try {
      const res = await fetch(CHECK_API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: r.title, task: r.task, rubric: r.rubric.map((c) => ({ criterion: c.criterion, must: c.must !== false })), work: text.slice(0, 6000) }) });
      if (!res.ok) throw new Error(res.status === 429 ? 'limit' : 'http');
      const d = await res.json();
      if (!d.ok || !Array.isArray(d.criteria)) throw new Error('http');
      const c = rubricStore(key, { verdict: d.passed ? 'зачтено' : 'почти', total: d.total, max: d.max, summary: d.summary || '',
        crit: d.criteria.map((x) => ({ score: x.score, quote: x.quote || '', tip: x.tip || '' })), reply: '' });
      out.innerHTML = rubricOut(c, key);
      track('rubric-check', { key, verdict: c.verdict, score: c.total + '/' + c.max });
    } catch (err) {
      out.innerHTML = `<span class="v6-meta">${err.message === 'limit' ? 'Алёша на сегодня устал: лимит проверок в час. Работа сохранена в тетрадь, покажите позже.' : 'Алёша сейчас не смог проверить. Работа сохранена в тетрадь, покажите позже.'}</span>`;
    } finally { btn.disabled = false; }
  }
  // Веха пути: #veha-<путь>-<n>. Путь продавца (seller) из rolePaths, продакт и маркетолог (11.12.2026) из dataPaths.
  // Проверка у всех одна: rubricBox → alesha-vercel /api/check; ключ в тетради veha:<путь>-<n>.
  const VEHA_PATHS = ['seller', 'product', 'marketing'];
  function openVeha(n, from, path) {
    const pk = VEHA_PATHS.includes(path) ? path : 'seller';
    go('veha-' + pk + '-' + n, () => {
      shell('<div class="v6c" id="v6-veha"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        let sp, st, crumbs, todo;
        if (pk === 'seller') {
          sp = D.paths.rolePaths.find((p) => p.role === 'seller'); st = sp.stages.find((x) => String(x.n) === String(n));
          crumbs = `<a onclick="V6.open('paths')">Обучение</a><span>/</span><a onclick="V6.openSellerPath('veha')">${e(sp.title)}</a>`;
          todo = st && `Соберите документ по шагам этапа: ${st.steps.filter((x) => !x.optional).map((x) => x.title).join(', ')}.`;
        } else {
          sp = dataPath(pk); st = sp.stages.find((x) => String(x.n) === String(n));
          crumbs = `<a onclick="V6.open('paths')">Обучение</a><span>/</span><a onclick="V6.openRole('${sp.role}','veha')">${e(role(sp.role).title)}</a><span>/</span><a onclick="V6.open${pk === 'product' ? 'Product' : 'Marketing'}Path('veha')">${e(sp.title)}</a>`;
          todo = st && `Соберите документ по задачам этапа: ${st.tasks.map((t) => t.title.charAt(0).toLowerCase() + t.title.slice(1)).join(', ')}.`;
        }
        if (!st || !st.milestone) { document.getElementById('v6-veha').innerHTML = '<h1 class="v6-d" style="padding-top:56px">Такой Вехи нет</h1>'; return; }
        const m = st.milestone; track('veha-open', { stage: n, path: pk, from: from || 'link' });
        document.getElementById('v6-veha').innerHTML = `<nav class="v6-crumbs" aria-label="Где вы">${crumbs}<span>/</span><span>Веха этапа ${e(n)}</span></nav>
          <section class="v6-uhead"><span class="v6-eyebrow">Веха этапа ${e(n)} · ${e(st.title)}</span><h1 class="v6-d">${e(m.title)}</h1><p class="v6-phero-lead">${e(m.gives || '')}</p></section>
          <div class="v6-ugrid"><aside class="v6-lside"><span class="v6-lside-t">Критерии</span>${(m.rubric || []).map((c) => `<span class="v6-lstep"><span class="v6-mile-dot">${c.must ? '●' : '○'}</span><span>${e(c.criterion)}${c.must ? '' : ' <i>по желанию</i>'}</span></span>`).join('')}<span class="v6-lside-f">● обязательно · ○ по желанию</span></aside>
            <div class="v6-ucard"><span class="v6-pcard-label">Соберите и покажите</span><h2 class="v6-ucard-t">${e(m.title)}</h2><p>${e(todo)} Вставьте его сюда, и Алёша проверит по критериям.</p>
              ${rubricBox('veha:' + pk + '-' + n, `Веха: ${m.title}`, m.gives || m.title, m.rubric || [])}
              ${m.agencyDoor ? `<p class="v6-meta">${e(m.agencyDoor)} · <a href="#companies" onclick="umTrack('agency-door', { from: 'veha' }); V6.open(\'companies\'); return false;">Узнать</a></p>` : ''}</div></div>`;
      }).catch(() => fail('v6-veha'));
    }, 'paths');
  }

  // ---------- полезные вещи (resources.json + content): чек-лист, калькулятор, инструмент, промпты, шаблон-файл ----------
  const resById = (id) => (D.resources || []).find((r) => r.id === id);
  const resReady = (r) => !!(r && r.content);
  function resCheck(id, key, el) { const st = jget('v6-res-' + id); st[key] = el.checked; jset('v6-res-' + id, st); }
  function funnel() {
    const box = document.getElementById('v6-funnel'); if (!box) return;
    const r = resById('r-funnel-tool'), c = r.content;
    const val = (p, id) => { const el = box.querySelector(`[data-p="${p}"][data-in="${id}"]`); const v = parseFloat(String(el && el.value || '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
    const rows = c.conversions.map((cv) => {
      const at = (p) => { const v = {}; c.inputs.forEach((i) => { v[i.id] = val(p, i.id); }); return Object.values(v).some((x) => x == null) && cv.expr.match(/[a-z_]+/g).some((k) => v[k] == null || v[k] === 0) ? null : evalExpr(cv.expr, v); };
      const now = at(0), prev = at(1); const ch = now != null && prev ? (now / prev - 1) * 100 : null;
      return { cv, now, prev, ch };
    });
    const worst = rows.filter((x) => x.ch != null && x.ch < 0).sort((a, b) => a.ch - b.ch)[0];
    const fmt = (x, d = 1) => (x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('ru-RU', { maximumFractionDigits: d }));
    box.querySelector('.v6-funnel-out').innerHTML = `<div class="v6-restable"><table><tr><th>Переход</th><th>${e(c.periods[0])}</th><th>${e(c.periods[1])}</th><th>Изменение</th></tr>${rows.map((x) => `<tr class="${x === worst ? 'is-min' : ''}"><td>${e(x.cv.label)}</td><td>${fmt(x.now)}%</td><td>${fmt(x.prev)}%</td><td>${x.ch == null ? '—' : (x.ch > 0 ? '+' : '') + fmt(x.ch, 0) + '%'}</td></tr>`).join('')}</table></div>
      ${worst ? `<div class="v6-tgoffer"><b>Самый большой провал: ${e(worst.cv.label)} (${fmt(worst.ch, 0)}%).</b>${worst.cv.reads ? `<span>${e(worst.cv.reads)}</span>` : ''}${worst.cv.fixWhere ? `<span>Где чинить: ${e(worst.cv.fixWhere)}</span>` : ''}</div>` : '<p class="v6-meta" style="margin:0">Падений по сравнению с прошлым периодом нет.</p>'}`;
  }
  function openRes(id, from) {
    go('res-' + id, () => {
      shell('<div class="v6c" id="v6-res"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      load().then(() => {
        const r = resById(id), box = document.getElementById('v6-res');
        if (!r) { box.innerHTML = '<h1 class="v6-d" style="padding-top:56px">Такой вещи нет</h1>'; return; }
        const fwLink = !resReady(r) && /^framework:/.test(r.link || '') && fwById(r.link.slice(10));
        if (fwLink) { openFw(fwLink.id, from || 'res'); return; }
        track('res-open', { res: id, from: from || 'link' });
        const c = r.content || {};
        const fws = (r.basedOn || []).map(fwById).filter(Boolean);
        const crumbsTo = !['path', 'res', 'kit'].includes(from) ? `<a onclick="V6.open('knowledge')">Справочник</a><span>/</span><a onclick="V6.ktab('tools')">Инструменты</a>` : `<a onclick="V6.openSellerPath('res')">От селлера к бренду</a><span>/</span><a onclick="V6.openSellerPath('res')">Набор продавца</a>`;
        const head = `<nav class="v6-crumbs" aria-label="Где вы">${crumbsTo}<span>/</span><span>${e(r.title)}</span></nav>
          <section class="v6-uhead"><span class="v6-eyebrow">${e(RES_KIND[r.kind] || r.kind)}</span><h1 class="v6-d">${e(r.title)}</h1><p class="v6-phero-lead">${e(c.intro || r.gives || '')}</p>
            ${fws.length ? `<span class="v6-tags">${fws.map((f) => `<a class="v6t is-grey" href="#fw-${e(f.id)}" onclick="V6.openFw('${e(f.id)}','res'); return false;">метод · ${e(f.title)}</a>`).join('')}</span>` : ''}</section>`;
        if (!resReady(r)) { box.innerHTML = head + '<div class="v6-ucard"><h2 class="v6-ucard-t">Скоро</h2><p>Эта вещь готовится.</p></div>'; return; }
        const howto = (c.howto || []).length ? `<div class="v6-box"><h2>Как пользоваться</h2><div class="v6-fwsteps">${c.howto.map((h, i) => `<div><span class="n">${i + 1}</span><span><span>${e(h)}</span></span></div>`).join('')}</div></div>` : '';
        let main = '';
        if (r.kind === 'checklist') {
          const st = jget('v6-res-' + id);
          main = `<div class="v6-box v6-reslist">${(c.groups || []).map((g, gi) => `<h2>${e(g.title)}</h2><div class="v6-uchecks">${g.items.map((it, ii) => `<label><input type="checkbox" ${st[gi + '-' + ii] ? 'checked' : ''} onchange="V6.resCheck('${e(id)}','${gi}-${ii}',this)"><span>${e(it)}</span></label>`).join('')}</div>`).join('')}
            <span class="v6-btns v6-noprint"><button class="v6b is-soft v6-btn-lg" onclick="window.print()">Распечатать</button></span></div>`;
        } else if (r.kind === 'calculator' && c.executor) {
          const ex = c.executor;
          main = `<section class="v6-exec"><div class="v6-exec-h"><h2>Посчитайте свой случай</h2><span class="v6t">калькулятор</span></div>
            <div id="v6-calc"><div class="v6-calc-in">${ex.inputs.map((i) => `<label>${e(i.label)}<span><input type="text" inputmode="decimal" data-in="${e(i.id)}" value="" placeholder="0" oninput="V6.calc()"><i>${e(i.unit || '')}</i></span></label>`).join('')}</div>
            ${calcOut(ex)}</div>${calcPage(id)}</section>
            ${c.example ? `<div class="v6-box"><h2>Пример</h2><p class="v6-fw-ex">${e(c.example)}</p></div>` : ''}`;
        } else if (id === 'r-funnel-tool' && c.inputs) {
          const pp = c.periods || ['Сейчас', 'Прошлый период'];
          main = `<section class="v6-exec" id="v6-funnel"><div class="v6-exec-h"><h2>Вставьте числа за два периода</h2><span class="v6t">инструмент · считается в браузере</span></div>
            <div class="v6-funnel-in"><span></span>${pp.map((p) => `<b>${e(p)}</b>`).join('')}${c.inputs.map((i) => `<span>${e(i.label)}</span>${pp.map((p, pi) => `<input type="text" inputmode="numeric" aria-label="${e(i.label)}, ${e(p)}" data-p="${pi}" data-in="${e(i.id)}" value="${e(((c.defaults || {})[p] || {})[i.id] ?? '')}" oninput="V6.funnel()">`).join('')}`).join('')}</div>
            <div class="v6-calc-out v6-funnel-out"></div>${c.biggestDrop ? `<p class="v6-meta" style="margin:0">${e(c.biggestDrop)}</p>` : ''}</section>
            ${(c.cautions || []).length ? `<div class="v6-box"><h2>Осторожно</h2>${c.cautions.map((x) => `<div class="v6-dotrow"><span class="v6-dot is-ink"></span><span>${e(x)}</span></div>`).join('')}</div>` : ''}
            ${c.example ? `<div class="v6-box"><h2>Пример</h2><p class="v6-fw-ex">${e(c.example)}</p></div>` : ''}`;
        } else if ((r.kind === 'tool' || r.kind === 'prompt-set') && (c.prompt || c.prompts)) {
          const ps = c.prompts || [{ title: 'Промпт', when: '', prompt: c.prompt }];
          main = ps.map((pp, i) => `<section class="v6-exec"><div class="v6-exec-h"><h2>${e(pp.title)}</h2><button class="v6b is-sm is-soft" onclick="V6.copyText('v6-rp-${i}', this)">Скопировать</button></div>${pp.when ? `<p class="v6-meta" style="margin:0">${e(pp.when)}</p>` : ''}<pre class="v6-prompt" id="v6-rp-${i}">${e(pp.prompt)}</pre></section>`).join('') +
            ((c.columns || []).length ? `<div class="v6-box"><h2>Что получится</h2><div class="v6-restable"><table><tr>${c.columns.map((x) => `<th>${e(x.title || x)}</th>`).join('')}</tr></table></div></div>` : '');
        } else if (r.kind === 'template') {
          const file = r.file;
          main = (c.sheets || []).map((sh) => `<div class="v6-box"><h2>${e(sh.name)}</h2><div class="v6-restable"><table><tr>${sh.columns.map((x) => `<th>${e(x.title)}</th>`).join('')}</tr>${(sh.rows || []).slice(0, 3).map((row) => `<tr>${row.map((v, i) => `<td>${v == null ? `<i>${sh.columns[i].kind === 'formula' ? 'формула' : ''}</i>` : e(v)}</td>`).join('')}</tr>`).join('')}</table></div>${(sh.notes || []).map((n) => `<p class="v6-meta">${e(n)}</p>`).join('')}</div>`).join('') +
            (c.doc ? `<div class="v6-box">${c.doc.sections.map((sec) => `<h2>${e(sec.title)}</h2><p>${e(sec.hint || '')}</p>${sec.example ? `<p class="v6-fw-ex">${e(sec.example)}</p>` : ''}`).join('')}</div>` : '') +
            (file ? `<div class="v6-doorbox"><span>${file.endsWith('.docx') ? 'Документ Word: откроется в Word, Google Документах и «Мой Офис».' : 'Таблица Excel с готовыми формулами: откроется в Excel, Google Таблицах и «Мой Офис».'}</span><a class="v6b v6-btn-lg" href="v6/files/${e(file)}" download onclick="umTrack('res-download', { res: '${e(id)}' })">Скачать файл</a></div>` : '');
        }
        box.innerHTML = head + `<div class="v6-fwbody">${main}${howto}</div>`;
        if (r.kind === 'calculator' && c.executor) { fwCur = { executor: c.executor, full: true }; document.querySelectorAll('#v6-calc [data-in]').forEach((el) => { const d = (c.executor.defaults || {})[el.dataset.in]; if (d != null) el.value = String(d).replace('.', ','); }); calc(); }
        if (id === 'r-funnel-tool') funnel();
      }).catch(() => fail('v6-res'));
    }, 'paths');
  }

  // ---------- маршрутизация ----------
  // ---------- Для компаний (Companies.dc.html). Заявки пока ведём на сайт агентства (решение Руслана 05.10), форма — позже ----------
  // ---------- Для компаний (этап 5 ТЗ 2026-11: g2–g5, g7, g8). Связь — Telegram с готовой первой фразой ----------
  const TG_URL = 'https://t.me/madzhitov';
  const CO_PHRASE = 'Здравствуйте, Руслан! Пишу с Артефактов. Интересует: ___ (обучение команды, дашборды и отчёты, финмодель и юнит-экономика, разбор бренда). Компания и задача: ___.';
  // блок «написать в Telegram»: фраза текстом, кнопка «Скопировать», ссылка на чат
  function tgBox(id, phrase, from, dark) {
    return `<div class="v6-co-tg${dark ? ' is-dark' : ''}"><span class="v6-meta">Первая фраза, можно скопировать</span><p class="v6-co-phrase" id="${id}">${e(phrase)}</p>
      <span class="v6-btns"><a class="v6b is-accent${dark ? '' : ' is-sm'}" href="${TG_URL}" target="_blank" rel="noopener" onclick="umTrack('agency-door', { from: 'companies-${from}' })">Написать в Telegram ↗</a><button type="button" class="v6b is-soft${dark ? '' : ' is-sm'}" onclick="V6.copyText('${id}', this); V6.coTrack('co-copy', '${from}')">Скопировать</button></span></div>`;
  }
  function coTrack(n, from) { track(n, { from }); }
  // ---------- «Как согласовать пилот» (09.12): то, что спрашивают бухгалтерия, безопасность и руководитель. Условия подтвердил Руслан 09.12: ИП, договор, счёт и акт, ЭДО, NDA, отчёт с замером ----------
  const CO_LETTER = 'Прошу согласовать пилот обучения команды работе с ИИ на 4 недели. Ведёт Руслан Маджитов с командой (Артефакты, artfcts.ru). Группа: ___ человек из отдела ___. Формат: старт на 90 минут, три встречи по 60 минут, чат группы между встречами. Учимся на наших рабочих задачах и обезличенных данных, исполнитель подписывает NDA. Результат: три процесса отдела делаются с ИИ, замер часов до и после, отчёт руководителю. Документы: договор, счёт и акт от ИП, закрывающие через ЭДО. Стоимость: ___.';
  const CO_BUY = [
    ['docs', 'Документы и оплата', `<ul class="v6-cobuy-l"><li>Работаем как ИП: договор, счёт и акт.</li><li>Оплата по счёту с расчётного счёта компании.</li><li>Закрывающие документы отправляем через ЭДО.</li><li>Стоимость и состав группы фиксируем в договоре до старта.</li></ul>`],
    ['data', 'Данные и безопасность', `<ul class="v6-cobuy-l"><li>До старта подписываем NDA компании.</li><li>Учимся на ваших задачах и обезличенных выгрузках: имена, телефоны и реквизиты клиентов заменяем до занятий.</li><li>Сайт Артефактов не хранит ваши данные. Тетрадь каждого участника выгружается файлом руководителю.</li><li>На старте разбираем, что можно отправлять в нейросети, а что нельзя.</li></ul>`],
    ['report', 'Отчёт руководителю', `<ul class="v6-cobuy-l"><li>Часы на рутинные задачи отдела до и после пилота, по замеру недели 0.</li><li>Кто из группы сдал какие Вехи.</li><li>Три процесса отдела, которые теперь делаются с ИИ, с описанием, как именно.</li><li>Тетради участников файлами.</li></ul>`],
    ['letter', 'Письмо руководителю', null],
    ['no', 'Чего не обещаем', `<ul class="v6-cobuy-l"><li>Рост продаж в процентах: мы считаем сэкономленные часы, а не выручку.</li><li>Замену сотрудников ИИ: учим тех, кто есть, делать работу быстрее.</li><li>Документ об образовании.</li><li>Работу в сервисах, которые из России недоступны.</li></ul>`],
  ];
  const CO_FIT = {
    yes: ['Отдел маркетплейсов или маркетинга из 3–6 человек тратит часы на рутину: отчёты, карточки, ответы, сводки', 'Хотите, чтобы ИИ в отделе использовали по общим правилам, а не каждый как умеет', 'Руководству нужны цифры: сколько часов вернули'],
    no: ['Нужна лекция о трендах без работы на своих задачах', 'Нужно обучить сразу сотни людей: пилот рассчитан на группу из 3–6 человек'],
    faq: [['Сотрудникам некогда учиться', 'Встречи по часу, задания на их же рабочих задачах: работа делается во время учёбы.'], ['Наши данные уйдут наружу', 'До старта подписываем NDA, учимся на обезличенных выгрузках. Подробно во вкладке «Данные и безопасность» выше.'], ['А если не сработает?', 'Часы на рутину замеряем до старта и в конце. Результат виден в цифрах, а не в отзывах.'], ['Как оплатить', 'По счёту от ИП, закрывающие документы через ЭДО. Готовое письмо руководителю есть во вкладке выше.']],
  };
  function coBuyTab(id) {
    document.querySelectorAll('#co-buy [role="tab"]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === id)));
    document.querySelectorAll('#co-buy [role="tabpanel"]').forEach((x) => { x.hidden = x.dataset.t !== id; });
    track('co-buy-tab', { tab: id });
  }
  function buyBlock() {
    const letter = `<span class="v6-meta" style="display:block">Готовый текст служебной записки. Впишите отдел, число людей и стоимость.</span><div class="v6-co-tg"><p class="v6-co-phrase" id="co-letter">${e(CO_LETTER)}</p><span class="v6-btns"><button type="button" class="v6b is-soft is-sm" onclick="V6.copyText('co-letter', this); V6.coTrack('co-copy', 'letter')">Скопировать</button></span></div>`;
    return `<section class="v6-psec" id="co-buy"><div class="v6-sec-head"><div><h2 class="v6-psec-h">Как согласовать пилот внутри компании</h2><p class="v6-meta">То, что обычно спрашивают бухгалтерия, безопасность и руководитель.</p></div></div>
      <div class="v6-ktabs" role="tablist" aria-label="Условия пилота">${CO_BUY.map(([id, t], i) => `<button type="button" role="tab" class="v6-ktab" data-t="${id}" id="co-buy-t-${id}" aria-controls="co-buy-p-${id}" aria-selected="${i === 0}" onclick="V6.coBuyTab('${id}')">${t}</button>`).join('')}</div>
      ${CO_BUY.map(([id, , html], i) => `<div class="v6-cobuy-p" role="tabpanel" data-t="${id}" id="co-buy-p-${id}" aria-labelledby="co-buy-t-${id}"${i ? ' hidden' : ''}>${html === null ? letter : html}</div>`).join('')}</section>`;
  }
  function companiesPage() {
    shell('<div class="v6c" id="v6-co"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    Promise.all([load(), loadBS()]).then(() => {
      const l3 = lessonOf(3);
      const sp = (D.paths.rolePaths || []).find((x) => x.id === 'seller');
      const vehi = sp ? sp.stages.map((st) => st.milestone && st.milestone.title).filter(Boolean) : [];
      const talk = `<a class="v6b is-accent v6-btn-lg" href="#co-talk" onclick="document.getElementById('co-talk').scrollIntoView({ behavior: 'smooth' }); return false;">Обсудить задачу</a>`;
      document.getElementById('v6-co').innerHTML = `<section class="v6-phero"><div class="v6-phero-text"><span class="v6-eyebrow">Для бизнеса</span><h1 class="v6-d">ИИ в работе компании</h1>
          <p class="v6-phero-lead">Обучим команду работать с ИИ на своих данных или сделаем под ключ: дашборды и отчёты, финмодель и юнит-экономику, разбор бренда. Ведёт Руслан Маджитов с командой.</p>
          <span class="v6-btns" style="margin-top:20px">${talk}<a class="v6b is-text v6-btn-lg" href="#co-audit" onclick="V6.open('co-audit'); return false;">Посчитать часы отдела · 10 минут →</a></span></div>${art('icon-kompanii', 'v6-phero-art')}</section>
        ${leaksBlock()}
        <section class="v6-psec"><h2 class="v6-psec-h">Что делаем</h2>
          <div class="v6-grid2" style="margin-top:28px">
            <div class="v6-task"><span class="v6-meta">Цена по запросу</span><h3>Обучение команды</h3><p>Группа из 3–6 человек за 4 недели осваивает рабочие процессы с ИИ на своих данных. Замер часов до и после.</p><a class="v6b is-soft is-sm" href="#co-pilot" onclick="document.getElementById('co-pilot').scrollIntoView({ behavior: 'smooth' }); return false;">Как устроено</a></div>
            <div class="v6-task"><span class="v6-meta">Цена по запросу</span><h3>Дашборды и отчёты</h3><p>Дашборд или регулярный отчёт под ваши процессы и данные, под ключ. Пример — сервис «Птичка напела».</p><a class="v6b is-soft is-sm" href="https://birdtold.ru/demo" target="_blank" rel="noopener" onclick="umTrack('bird-door', { from: 'companies-services' })">Посмотреть пример ↗</a></div>
            <div class="v6-task"><span class="v6-meta">Цена по запросу</span><h3>Финмодель и юнит-экономика</h3><p>Финмодель, P&amp;L и юнит-экономика товаров и каналов на ваших данных: видно, что приносит деньги, а что их съедает.</p><a class="v6b is-soft is-sm" href="#unit-u-seller-pnl" onclick="V6.openUnit('u-seller-pnl','companies'); return false;">Сначала сами: P&amp;L магазина</a></div>
            <div class="v6-task"><span class="v6-meta">Цена по запросу</span><h3>Разбор бренда</h3><p>Стадия бренда, слабые места и план на 90 дней. От снимка видимости до сопровождения.</p><a class="v6b is-soft is-sm" href="#co-system" onclick="const d=document.querySelector('#co-system details'); if (d) d.open = true; document.getElementById('co-system').scrollIntoView({ behavior: 'smooth' }); return false;">Пакеты разбора</a></div>
          </div></section>
        <section class="v6-psec" id="co-cases"><div class="v6-sec-head"><div><h2 class="v6-psec-h">Из практики</h2><p class="v6-meta">Без названий компаний.</p></div></div>
          <div class="v6-grid2" style="margin-top:28px">
            <div class="v6-task"><span class="v6-meta">Дашборды и отчёты</span><h3>Кто на самом деле покупает</h3><p>Бренд женской одежды, сайт и офлайн-магазины. 40 779 карточек клиентов оказались 12 505 реальными покупателями. 446 выкупов на 19,2 млн ₽ за год отчёт показывал нулём. Нашли 393 ценных покупателя под риском ухода: на них 53,8 млн ₽ выручки.</p></div>
            <div class="v6-task"><span class="v6-meta">Дашборды и отчёты</span><h3>Ежедневный отчёт собирается сам</h3><p>Отчёт собирается из CRM и учётной системы и утром приходит владельцу в Telegram. Сверка с бухгалтерией за месяц сошлась до рубля. Подготовка отчёта: было 3 часа, стало 3 минуты.</p></div>
            <div class="v6-task"><span class="v6-meta">Финмодель и юнит-экономика</span><h3>P&amp;L маркетплейса и неликвид</h3><p>P&amp;L маркетплейса за полгода и прогноз в двух сценариях. Одна категория давала 46% заказов, но выкупалась вдвое хуже среднего. Пересобрали список неликвида: сумма за хранение сократилась в пять раз.</p></div>
            <div class="v6-task"><span class="v6-meta">Финмодель и юнит-экономика</span><h3>P&amp;L к встрече с аудитором и выход на новые рынки</h3><p>Фэшн-проект. P&amp;L за 10 месяцев и план на квартал в трёх сценариях; расхождение в методике нашли до встречи с аудитором. Финмодель запуска на 36 месяцев и пилот на четырёх рынках.</p></div>
          </div></section>
        <section class="v6-psec" id="co-pilot"><div class="v6-sec-head"><div><h2 class="v6-psec-h">Обучение команды: пилот на 4 недели</h2><p class="v6-meta">Сейчас — для отделов маркетплейсов и маркетинга. Ведёт Руслан Маджитов с командой.</p></div></div>
          <ol class="v6-copk">
            <li class="v6-copk-i"><span class="v6-copk-n">0</span><div class="v6-copk-b"><b>Замер рутины</b><p>Отмечаем задачи отдела и часы на каждую. Отсюда видно, где ИИ вернёт больше всего времени, и с чем сравнивать в конце.</p></div><div class="v6-copk-m"><span class="v6-meta">неделя 0</span><a class="v6b is-soft is-sm" href="#co-audit" onclick="V6.open('co-audit'); return false;">Начать сами</a></div></li>
            ${(vehi.length === 3 ? vehi : ['первая Веха', 'вторая Веха', 'третья Веха']).map((v, i) => `<li class="v6-copk-i"><span class="v6-copk-n">${i + 1}</span><div class="v6-copk-b"><b>Веха «${e(v)}»</b><p>${e(sp && sp.stages[i] ? 'Этап «' + sp.stages[i].title + '» пути «' + sp.title + '», на ваших товарах и данных.' : 'Этап пути продавца на ваших товарах.')}</p></div><div class="v6-copk-m"><span class="v6-meta">неделя ${i + 1}</span></div></li>`).join('')}
          </ol>
          <div class="v6-facts">
            <div><span class="v6-meta">Формат</span><p>Старт на 90 минут, три встречи по 60 минут, чат группы между встречами.</p></div>
            <div><span class="v6-meta">Данные</span><p>Сайт не хранит ваши данные. Тетрадь каждого участника выгружается файлом руководителю.</p></div>
            <div><span class="v6-meta">Результат</span><p>70% группы сдали три Вехи. Три процесса отдела делаются с ИИ, экономия времени подтверждена замером.</p></div>
          </div>
          <p class="v6-meta" style="margin-top:16px">Стоимость — по запросу: зависит от состава группы и задач.</p></section>
        ${buyBlock()}
        ${fitBlock(CO_FIT, 'fit-co')}
        <section class="v6-psec"><a class="v6-learn-s is-ready" style="margin-top:16px" href="navyki/#team"><span><b>ИИ-практика для команды как навык</b><span class="v6-meta">набор для Claude Code и Codex: как ставить задачу ИИ, проверять ответ и считать вернувшиеся часы</span></span><span class="v6-meta">открыть →</span></a></section>
        <section class="v6-sec v6-author"><img class="v6-author-img" src="v6/art/author.svg" alt="Руслан Маджитов, рисунок в линию" loading="lazy" width="520" height="520">
          <div class="v6-author-t"><h2 class="v6-h2">Кто ведёт</h2>
            <p>Руслан Маджитов. 25 лет в e-commerce и ритейле: CMO и e-commerce-директор. Работал с Mixit, HomeMe, Ангстремом, СберЕаптекой. Задания Артефактов — то, что он сам делает каждую неделю, разложенное по шагам.</p></div></section>
        <section class="v6-psec"><h2 class="v6-psec-h">Для каких отделов</h2>
          <div class="v6-grid2" style="margin-top:28px">${[['Маркетплейсы и e-commerce', 'seller'], ['Маркетинг', 'marketing']].map(([t, r]) => `<button type="button" class="v6-role-row has-thumb" onclick="V6.openRole('${r}','companies')">${roleThumb(r)}<span><b>${e(t)}</b><small>роль «${e(roleName(r))}»</small></span>${CHEV}</button>`).join('')}</div>
          <p class="v6-meta" style="margin-top:16px">Скоро: продукт, проекты, HR, финансы и юристы, руководство. Пока их задания можно проходить самостоятельно в <a href="#tasks" onclick="V6.open('tasks'); return false;">Решениях</a>.</p></section>
        <section class="v6-psec"><div class="v6-grid2">
          <div class="v6-task"><span class="v6-meta">Бесплатно</span><h3>Своими силами</h3><p>Отправьте команде ссылку на «Решения». Каждый проходит задания сам и уносит результат. Без регистрации.</p><button class="v6b is-soft is-sm" onclick="V6.open('tasks')">Открыть решения</button></div>
          <div class="v6-task"><span class="v6-meta">Когда учиться некогда</span><h3>Внедрение под ключ</h3><p>Отчёты и автоматизации под ваши процессы делает Руслан Маджитов с командой. Пример — сервис «Птичка напела».</p><a class="v6b is-soft is-sm" href="https://birdtold.ru/demo" target="_blank" rel="noopener" onclick="umTrack('bird-door', { from: 'companies' })">Посмотреть пример ↗</a></div>
        </div></section>
        <section class="v6-psec" id="co-system"><details class="v6-co-more"><summary><h3 class="v6-h3">Если нужен разбор бренда, а не обучение</h3><span class="v6-meta">${e(BS.packages.lead)}</span></summary>
          <ol class="v6-copk" style="margin-top:20px">
            <li class="v6-copk-i is-free"><span class="v6-copk-n">0</span><div class="v6-copk-b"><b>Диагностика стадии</b><p>Пять стадий бренда, 13 вопросов, три самых слабых места и первые дела. Сами, за 3 минуты.</p></div><div class="v6-copk-m"><span class="v6-meta">бесплатно</span><a class="v6b is-soft is-sm" href="#brand-stages" onclick="V6.open('brand-stages'); return false;">Пройти</a></div></li>
            ${BS.packages.items.map((x, n) => `<li class="v6-copk-i"><span class="v6-copk-n">${n + 1}</span><div class="v6-copk-b"><b>${e(x.name)}</b><p>${e(x.text)}</p><p class="v6-copk-r">${e(x.result)}</p></div><div class="v6-copk-m"><span class="v6-meta">${e(x.time)}</span><small>${e(x.data)}</small><a class="v6b is-sm" href="${TG_URL}" target="_blank" rel="noopener" onclick="umTrack('agency-door', { from: 'companies-system-${e(x.id)}' })">Обсудить ↗</a></div></li>`).join('')}
          </ol></details></section>
        <section class="v6-psec"><div class="v6-card v6-co-safe"><span class="v6-meta">Безопасность</span><h3 class="v6-h3">Правила использования ИИ в компании</h3>
          <p>Что можно отправлять в модели, а что нельзя, какие инструменты разрешить и как проверять ответы.</p>
          <span class="v6-co-safe-l">${l3 && l3.content ? `<a class="v6-link" href="#lesson-3" onclick="openLesson(3); return false;">Урок для сотрудников · бесплатно →</a>` : ''}<span class="v6-meta">Правила под вашу компанию — в пилоте</span></span></div></section>
        <section class="v6-sec" id="co-talk"><div class="v6-dark v6-companies has-art"><div class="v6-co-art" aria-hidden="true"><img src="${artSrc('companies')}" alt="" loading="lazy"></div><div><span class="v6-meta">Обсудить задачу</span><h2 class="v6-h2" style="margin-top:16px !important">Напишите Руслану в Telegram</h2></div>
          <div><p>Расскажите о компании и задаче. Ответим и предложим формат и сроки.</p>${tgBox('co-phrase', CO_PHRASE, 'bottom', true)}</div></div></section>`;
    }).catch(() => fail('v6-co'));
  }
  // ---------- Услуга «Где сайт теряет деньги» и образец разбора (вектор 2 плана 27.11). Бренд «Сонный лён» и цифры вымышлены ----------
  const LEAKS_UNIT = 'u-seller-site-leaks';
  const LEAKS_PHRASE = 'Здравствуйте, Руслан! Пишу с Артефактов. Интересует разбор «Где сайт теряет деньги». Сайт: ___. Что продаём и кому: ___.';
  const LEAKS_PARTS = [
    ['Воронка и оформление заказа', 'Где покупатель уходит между карточкой и оплатой, особенно с телефона.'],
    ['Карточки товаров', 'Отвечают ли они на вопросы о размере, составе, уходе, доставке и возврате.'],
    ['Цены против конкурентов', 'Снимок цен ваших ходовых товаров и тех же у конкурентов. Собирает наш Парсер цен.'],
    ['Видимость бренда в ответах ИИ', 'Называют ли вас Алиса AI, ГигаЧат и DeepSeek, когда покупатель просит совета. Проверяет наш GEO-сервис.'],
    ['Стадия бренда', 'Что чинить сейчас, а до чего бизнес ещё не дорос. По методу Системы Стейдж.'],
  ];
  function leaksSelfLink(from) {
    const u = unitById(LEAKS_UNIT);
    return u ? `<a class="v6b is-text is-sm" href="#unit-${LEAKS_UNIT}" onclick="V6.openUnit('${LEAKS_UNIT}','${from}'); return false;">Самопроверка сами · ${u.minutes} мин →</a>` : '';
  }
  function leaksBlock() {
    return `<section class="v6-psec" id="co-leaks"><div class="v6-card v6-leaks"><div><span class="v6-meta">Разбор · цена по запросу</span><h2 class="v6-h2" style="margin-top:10px !important">Где сайт теряет деньги</h2>
        <p>Разбираем ваш сайт или интернет-магазин и пишем выводы. У каждой находки статус «подтверждено» или «проверить на ваших данных», первый шаг и кто его делает. В конце план на 30 дней.</p>
        <ol class="v6-leaks-l">${LEAKS_PARTS.map(([t, x]) => `<li><b>${e(t)}</b><span>${e(x)}</span></li>`).join('')}</ol>
        <span class="v6-btns" style="margin-top:20px"><a class="v6b is-soft is-sm" href="#companies-sample" onclick="V6.open('companies-sample'); return false;">Образец разбора</a>${leaksSelfLink('companies')}</span></div>
      <div><p class="v6-meta">Ведёт Руслан Маджитов с командой. Срок и стоимость зависят от размера сайта и числа каналов.</p>${tgBox('co-leaks-phrase', LEAKS_PHRASE, 'leaks')}</div></div></section>`;
  }
  const SMP = {
    facts: [['Что продают', 'Постельное бельё и пледы из льна'], ['Каналы', 'Свой сайт и Ozon'], ['Сайт за месяц', '38 000 визитов, 72% с телефона'], ['Заказы с сайта', 'около 300 в месяц, средний чек 7 900 ₽']],
    summary: [
      ['Оформление заказа на телефоне', 'Обязательная регистрация и 11 полей. С телефона покупают 0,5% посетителей, с компьютера 1,6%. Если мобильная конверсия дойдёт до 0,8%, это около 80 заказов и 650 тыс. ₽ выручки в месяц.', 'ok', 'Проблема видна на сайте. Оценка денег: 27 360 мобильных визитов × (0,8% − 0,5%) × 7 900 ₽.'],
      ['Цена без объяснения', 'Три из пяти ходовых комплектов дороже двух главных конкурентов на 18–25%, а карточка не говорит, за что доплата.', 'ok', 'Цены сняты 25.11. Сколько заказов теряется из-за цены, покажет тест на двух карточках.'],
      ['Ответы ИИ советуют других', 'На 9 вопросов покупателя в трёх ИИ-сервисах бренд назван один раз, двух конкурентов назвали 6 раз.', 'check', 'Ответы меняются от раза к разу. Нужен повторный замер через неделю.'],
    ],
    blocks: [
      { t: 'Воронка и оформление заказа', src: 'Яндекс Метрика за 3 месяца, Вебвизор, проход покупки с телефона', rows: [
        ['ok', 'Регистрация обязательна до оплаты, в форме 11 полей. Путь от карточки до оплаты занимает 4,5 минуты.', 'Гостевой заказ и 6 полей вместо 11', 'подрядчик сайта, 2–3 дня'],
        ['ok', 'Цена доставки появляется только на третьем шаге оформления. В 4 из 10 записей Вебвизора покупатель закрывает страницу именно здесь.', 'Показать доставку в корзине и в карточке', 'подрядчик сайта'],
        ['check', 'По цели «корзина → оплата» корзину бросают 78% мобильных покупателей. Цель настроена в июле, данных мало.', 'Сверить с заказами в CRM за тот же период', 'маркетолог'],
      ] },
      { t: 'Карточки товаров', src: '60 карточек сайта, отзывы на Ozon', rows: [
        ['ok', 'В 34 из 60 карточек нет плотности ткани и усадки после стирки. Это самые частые вопросы в отзывах на Ozon.', 'Блок «состав и уход» в шаблоне карточки', 'контент-менеджер, неделя'],
        ['ok', 'Фото в карточке на телефоне грузятся 4–6 секунд.', 'Сжать фото, перевести в WebP', 'подрядчик сайта'],
        ['check', 'Таблица размеров открывается на отдельной странице. Сколько людей не возвращается с неё, неизвестно.', 'Цель в Метрике на переход к таблице', 'маркетолог'],
      ] },
      { t: 'Цены против конкурентов', src: 'Парсер цен: 5 ходовых товаров × 3 конкурента, снимок 25.11', rows: [
        ['ok', 'Три комплекта дороже конкурентов А и Б на 18–25%. Разница в ткани и пошиве есть, но на странице про неё ни слова.', 'Строка «почему дороже» в трёх карточках', 'бренд-менеджер'],
        ['ok', 'На Ozon тот же комплект на 900 ₽ дешевле, чем на своём сайте.', 'Решить, где цена ниже и что сайт даёт взамен', 'собственник'],
        ['check', 'Конкурент А меняет цены раз в 1–2 недели. По одному снимку ритм не понять.', 'Ежедневный снимок цен 4 недели', 'мы, Парсер цен'],
      ] },
      { t: 'Видимость бренда в ответах ИИ', src: 'GEO-сервис: 9 вопросов покупателя в Алисе AI, ГигаЧате и DeepSeek', rows: [
        ['check', 'Бренд назван 1 раз из 9, конкуренты А и Б 6 раз.', 'Повторить замер через неделю', 'мы, GEO-сервис'],
        ['ok', 'Ответы ссылаются на обзоры и Яндекс Маркет. Бренда там нет, а на сайте нет страницы «как выбрать льняное бельё».', 'Страница-гид на сайте и карточка бренда на Маркете', 'маркетолог'],
      ] },
      { t: 'Стадия бренда', src: 'Диагностика по методу Системы Стейдж, интервью с собственником', rows: [
        ['ok', 'По выручке «Проверка спроса», около 55 млн ₽ в год с Ozon. Процессы на 38%: нет единой базы покупателей, повторные покупки не считают, поставки планируют на глаз.', 'Рекламу пока не наращивать, сначала свести базу', 'собственник с маркетологом'],
        ['check', 'Доля повторных покупок неизвестна: заказы сайта и Ozon лежат в разных местах.', 'Выгрузить заказы за год и свести по телефону', 'маркетолог, 2 дня'],
      ] },
    ],
    plan: [
      ['Неделя 1', 'Гостевой заказ, 6 полей, доставка в корзине', 'Мобильная конверсия: было 0,5%, ориентир 0,8%'],
      ['Неделя 2', 'Блок «состав и уход» в 10 ходовых карточках, строка «почему дороже» в трёх дорогих', 'Переход из карточки в корзину по этим 10 товарам'],
      ['Неделя 3', 'Страница-гид «как выбрать льняное бельё», решение по цене на сайте и Ozon', 'Повторный замер в ответах ИИ через 4 недели'],
      ['Неделя 4', 'Свести заказы сайта и Ozon, посчитать повторные покупки', 'Доля повторных покупок: первая честная цифра'],
    ],
  };
  const smpSt = (s) => `<span class="v6-smp-st is-${s}">${s === 'ok' ? 'подтверждено' : 'проверить'}</span>`;
  function companiesSamplePage() {
    shell('<div class="v6c" id="v6-smp"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    load().then(() => {
      track('co-sample-open', {});
      document.getElementById('v6-smp').innerHTML = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('companies')">Для бизнеса</a><span>/</span><span>Образец разбора</span></nav>
        <section class="v6-sechero" style="padding-top:24px"><div><span class="v6-eyebrow">Образец · бренд вымышленный</span><h1 class="v6-d">Где сайт «Сонного льна» теряет деньги</h1>
          <p class="v6-lead">Так выглядит отчёт по услуге «Где сайт теряет деньги». Ход разбора, статусы и план такие же, как в настоящем отчёте.</p>
          <p class="v6-smp-note"><b>Это пример.</b> Бренд «Сонный лён» и все цифры на странице придуманы, совпадения случайны.</p></div></section>
        <section class="v6-sec"><div class="v6-smp-facts">${SMP.facts.map(([k, v]) => `<div><span class="v6-meta">${e(k)}</span><b>${e(v)}</b></div>`).join('')}</div></section>
        <section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">Резюме</h2><p>Три места, где сайт теряет больше всего денег.</p></div></div>
          <ol class="v6-smp-sum">${SMP.summary.map(([t, x, s, why]) => `<li class="v6-card"><div class="v6-smp-sh"><b>${e(t)}</b>${smpSt(s)}</div><p>${e(x)}</p><small>${e(why)}</small></li>`).join('')}</ol>
          <p class="v6-meta" style="margin-top:12px">«Подтверждено» значит, что находку видно на сайте или в цифрах. «Проверить» значит, что для вывода нужны ещё данные, и сказано какие.</p></section>
        <section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">Находки по блокам</h2></div></div>
          ${SMP.blocks.map((b, i) => `<div class="v6-card v6-smp-b"><span class="v6-meta">0${i + 1} · ${e(b.src)}</span><h3 class="v6-h3">${e(b.t)}</h3>
            <ul class="v6-smp-rows">${b.rows.map(([s, x, step, who]) => `<li>${smpSt(s)}<p>${e(x)}</p><div class="v6-smp-do"><span><span class="v6-meta">Первый шаг</span>${e(step)}</span><span><span class="v6-meta">Кто делает</span>${e(who)}</span></div></li>`).join('')}</ul></div>`).join('')}</section>
        <section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">План на 30 дней</h2><p>Не больше одного-двух дел в неделю. У каждого есть цифра, по которой видно, сработало ли.</p></div></div>
          <ol class="v6-copk">${SMP.plan.map(([w, x, m], i) => `<li class="v6-copk-i"><span class="v6-copk-n">${i + 1}</span><div class="v6-copk-b"><b>${e(x)}</b><p class="v6-copk-r">${e(m)}</p></div><div class="v6-copk-m"><span class="v6-meta">${e(w)}</span></div></li>`).join('')}</ol>
          <p class="v6-meta" style="margin-top:16px">В разбор не вошли реклама, техническое SEO и ассортимент: это отдельные задачи. Если по ходу видно проблему там, она попадает в отчёт со статусом «проверить».</p></section>
        <section class="v6-sec" id="smp-mini"><div class="v6-card v6-smp-mini"><span class="v6-meta">Бесплатно · мини-разбор с Алёшей</span><h3 class="v6-h3">Опишите бизнес одной фразой</h3>
          <p>Алёша не видит ваш сайт и цифры. Он назовёт места, где такой бизнес обычно теряет деньги, и что проверить у себя первым. Это гипотезы для самопроверки, не разбор.</p>
          <label class="v6-uinput"><span class="v6-meta">Что продаёте, где и кому</span><textarea id="v6-smp-biz" rows="2" maxlength="400" placeholder="Например: детская одежда из хлопка, свой сайт и Wildberries, средний чек 3 500 ₽"></textarea><span class="v6-meta">Текст уйдёт Алёше. Не пишите туда пароли и данные покупателей.</span></label>
          <span class="v6-btns" style="margin-top:16px"><button type="button" class="v6b is-accent" onclick="V6.smpAsk()">Получить мини-разбор</button><button type="button" class="v6b is-soft" onclick="V6.smpCopy(this)">Скопировать запрос</button>${leaksSelfLink('co-sample')}</span>
          <p class="v6-meta" id="v6-smp-hint" aria-live="polite"></p></div></section>
        <section class="v6-sec" id="smp-talk"><div class="v6-dark v6-companies has-art"><div class="v6-co-art" aria-hidden="true"><img src="${artSrc('companies')}" alt="" loading="lazy"></div><div><span class="v6-meta" style="font-size:17px;color:#C9CACF">Разбор вашего сайта</span><h2 class="v6-h2" style="margin-top:16px !important">Такой же отчёт на ваших данных</h2></div>
          <div><p>Напишите Руслану в Telegram: сайт, что продаёте и кому. Ответим и предложим срок и стоимость.</p>${tgBox('smp-phrase', LEAKS_PHRASE, 'sample', true)}</div></div></section>`;
    }).catch(() => fail('v6-smp'));
  }
  function smpQuery() {
    const el = document.getElementById('v6-smp-biz');
    const biz = el ? el.value.trim() : '';
    if (!biz) return '';
    return `Мой бизнес: ${biz}\nСделай мини-разбор в духе услуги «Где сайт теряет деньги». Назови 3 места, где такой бизнес обычно теряет деньги на сайте: воронка и оформление заказа, карточки товаров, цены против конкурентов, видимость в ответах ИИ. Для каждого места: что проверить у себя, какую цифру посмотреть и первый шаг. Моих данных ты не видел, поэтому всё помечай статусом «проверить». Коротко и по делу, без общих советов.`;
  }
  function smpNeed() {
    const h = document.getElementById('v6-smp-hint'), el = document.getElementById('v6-smp-biz');
    if (h) h.textContent = 'Сначала опишите бизнес одной фразой.';
    if (el) el.focus();
  }
  function smpCopy(btn) {
    const q = smpQuery();
    if (!q) { smpNeed(); return false; }
    const h = document.getElementById('v6-smp-hint');
    try { navigator.clipboard.writeText(q).then(() => { if (btn) { btn.textContent = 'Скопировано'; setTimeout(() => { btn.textContent = 'Скопировать запрос'; }, 1600); } if (h) h.textContent = 'Запрос скопирован. Вставьте его в Алису AI, ГигаЧат или окно Алёши.'; }); } catch (_) {}
    track('co-sample-copy', {});
    return true;
  }
  function smpAsk() {
    const q = smpQuery();
    if (!q) { smpNeed(); return; }
    track('co-sample-ask', {});
    if (!document.getElementById('alesha-widget') || typeof aleshaAsk !== 'function') { smpCopy(null); return; }
    askAlesha('Мини-разбор бизнеса', q);
  }
  // ---------- ИИ-аудит отдела маркетплейсов (g8): всё в браузере, без контактов и без сохранения ----------
  let CA = { on: {}, h: {} };
  function coAuditPage() {
    shell('<div class="v6c" id="v6-ca"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    load().then(() => {
      track('co-audit-open', {});
      const units = D.units.filter((u) => u.id.startsWith('u-seller-') && hasSteps(u) && !u.review);
      const dirTitle = (u) => { for (const g of D.groups) for (const d of g.directions || []) if (String(u.task).startsWith(d.id + '.')) return d.title; return 'Другое'; };
      const groups = [];
      units.forEach((u) => { const t = dirTitle(u); let g = groups.find((x) => x.t === t); if (!g) groups.push(g = { t, us: [] }); g.us.push(u); });
      document.getElementById('v6-ca').innerHTML = `<section class="v6-phero"><div class="v6-phero-text"><span class="v6-eyebrow">Для бизнеса · аудит</span><h1 class="v6-d">Где ИИ вернёт часы вашему отделу</h1>
          <p class="v6-phero-lead">Отметьте задачи, которые отдел делает регулярно, и сколько часов в неделю на каждую уходит. Получите карту: что забирает больше всего времени и какое задание это ускоряет.</p>
          <p class="v6-meta">Всё считается в этом браузере. Ничего не отправляется и не сохраняется.</p></div>${art('icon-kompanii', 'v6-phero-art')}</section>
        <section class="v6-psec"><form class="v6-ca-form" onsubmit="V6.coAuditRun(); return false;">
          ${groups.map((g) => `<fieldset class="v6-ca-g"><legend class="v6-h3">${e(g.t)}</legend>${g.us.map((u) => `<div class="v6-ca-row"><label class="v6-ca-l"><input type="checkbox" data-u="${e(u.id)}" ${CA.on[u.id] ? 'checked' : ''} onchange="V6.coAuditSet('${e(u.id)}', this.checked, null)"> <span>${e(u.title)}</span></label>
            <label class="v6-ca-h"><input type="number" min="0" max="80" step="0.5" inputmode="decimal" value="${CA.h[u.id] || ''}" placeholder="0" aria-label="Часов в неделю: ${e(u.title)}" oninput="V6.coAuditSet('${e(u.id)}', null, this.value)"> <span class="v6-meta">ч в неделю</span></label></div>`).join('')}</fieldset>`).join('')}
          <button class="v6b is-accent v6-btn-lg" type="submit">Показать карту</button></form>
          <div id="v6-ca-res" aria-live="polite"></div></section>`;
    }).catch(() => fail('v6-ca'));
  }
  function coAuditSet(id, on, h) {
    if (on !== null) CA.on[id] = on;
    if (h !== null) { const v = Math.max(0, Math.min(80, parseFloat(String(h).replace(',', '.')) || 0)); CA.h[id] = v; if (v > 0) { CA.on[id] = true; const cb = document.querySelector(`input[data-u="${id}"]`); if (cb) cb.checked = true; } }
  }
  const fmtH = (h) => (h % 1 ? h.toFixed(1).replace('.', ',') : String(h));
  function coAuditRun() {
    const box = document.getElementById('v6-ca-res');
    if (!box) return;
    const rows = Object.keys(CA.on).filter((id) => CA.on[id]).map((id) => ({ u: unitById(id), h: CA.h[id] || 0 })).filter((x) => x.u).sort((a, b) => b.h - a.h);
    if (!rows.length) { box.innerHTML = '<p class="v6-lead" style="margin-top:28px">Отметьте хотя бы одну задачу.</p>'; return; }
    const week = rows.reduce((n, x) => n + x.h, 0);
    const month = Math.round(week * 52 / 12);
    const top = rows.filter((x) => x.h > 0).slice(0, 3);
    track('co-audit-result', { tasks: rows.length, hours: Math.round(week) });
    const phrase = `Здравствуйте, Руслан! Посчитали на Артефактах: отдел тратит около ${month} ч в месяц на ${rows.length} ${plural(rows.length, 'задачу', 'задачи', 'задач')}${top.length ? ', больше всего — ' + top.map((x) => x.u.title.toLowerCase()).join('; ') : ''}. Хочу обсудить пилот.`;
    box.innerHTML = `<div class="v6-ca-sum"><div><span class="v6-meta">Сейчас уходит</span><b>${fmtH(week)} ч в неделю</b><small>около ${month} ч в месяц</small></div><div><span class="v6-meta">Задач отмечено</span><b>${rows.length}</b><small>по каждой есть задание по шагам</small></div></div>
      <h3 class="v6-h3" style="margin-top:32px">Карта: с чего начать</h3>
      <ol class="v6-ca-map">${rows.map((x) => `<li><span class="v6-ca-hh">${x.h ? fmtH(x.h) + ' ч/нед' : 'часы не указаны'}</span><span><b>${e(x.u.title)}</b><small>${e(x.u.result || '')}</small></span><a class="v6-link" href="#unit-${e(x.u.id)}" onclick="V6.openUnit('${e(x.u.id)}','co-audit'); return false;">Задание · ${x.u.minutes} мин →</a></li>`).join('')}</ol>
      <p class="v6-meta" style="margin-top:16px">Сколько времени сэкономит ИИ, зависит от ваших данных и процесса. Задание показывает, за сколько минут его проходят по шагам; в пилоте замеряем до и после на ваших задачах.</p>
      <div class="v6-card" style="margin-top:28px"><h3 class="v6-h3">Разобрать карту с командой</h3><p>Пилот начинается с этого замера. Скопируйте фразу с итогом и отправьте Руслану.</p>${tgBox('ca-phrase', phrase, 'audit')}</div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // ---------- Стадии бренда: перенесено из Stage 06.10 (диагностика, пять стадий, метод). Аудит и внедрение — формат «Внедрение» для компаний ----------
  let BS = null;
  const loadBS = () => (BS ? Promise.resolve(BS) : fetch(dataUrl('brand-stages.json')).then((r) => (r.ok ? r.json() : Promise.reject(new Error('brand-stages ' + r.status)))).then((d) => (BS = d)));
  let BSC = { rev: null, i: 0, ans: [] };
  function bsLink(l) {
    const a = (on, t, m, hash) => `<a class="v6-bs-l" href="#${hash}" onclick="${on}; return false;"><span>${e(t)}</span><span class="m">${m}</span></a>`;
    if (l.kind === 'unit') { const u = unitById(l.ref); return u ? a(`V6.openUnit('${e(u.id)}','brand-stages')`, u.title, `задание · ${u.minutes} мин`, 'unit-' + e(u.id)) : ''; }
    if (l.kind === 'task') { const t = D.tasks[l.ref]; if (!t) return ''; return taskReady(t.id) ? a(`V6.openTask('${e(t.id)}','brand-stages')`, t.title, `задача${taskMins(t.id) ? ' · ' + taskMins(t.id) : ''}`, 'task-' + e(t.id)) : `<span class="v6-bs-l is-soon"><span>${e(t.title)}</span><span class="m">скоро</span></span>`; }
    if (l.kind === 'fw') { const c = fwById(l.ref); return c ? a(`V6.openFw('${e(c.id)}','brand-stages')`, c.title, 'метод', 'fw-' + e(c.id)) : ''; }
    if (l.kind === 'service') return a('V6.coSystem()', 'Внедрение с нами', 'для бизнеса', 'companies');
    return '';
  }
  function bsStage(s, here) {
    return `<details class="v6-bs-st${here ? ' is-here' : ''}" id="bs-${e(s.id)}"${here ? ' open' : ''}><summary><span class="v6-bs-n">${s.n}</span><span class="v6-bs-h"><b>${e(s.name)}</b><small>${e(s.en)} · ${e(s.revenue)}</small></span><span class="v6-bs-tr">${e(s.title)}</span>${here ? '<span class="v6t is-sm">вы здесь</span>' : ''}<span class="v6-more-cue" aria-hidden="true">Что делать</span></summary>
      <div class="v6-bs-body"><p class="v6-bs-about">${e(s.about)}</p>
        <div class="v6-bs-trap"><span class="v6-meta">Ловушка стадии</span><b>${e(s.trap.name)}</b><p>${e(s.trap.text)}</p></div>
        <h3 class="v6-h3">Что делать в первую очередь</h3>
        <ol class="v6-bs-acts">${s.actions.map((x) => `<li><b>${e(x.title)}</b><p>${e(x.text)}</p>${x.links.length ? `<div class="v6-bs-ls">${x.links.map(bsLink).join('')}</div>` : '<span class="v6-meta">Заданий пока нет</span>'}</li>`).join('')}</ol>
        <div class="v6-bs-foot"><div><span class="v6-meta">${s.n < 5 ? 'Пора на следующую стадию, если' : 'Вершина'}</span><p>${e(s.sign)}</p></div><div><span class="v6-meta">Частые ошибки</span><p>${e(s.rakes)}</p></div></div></div></details>`;
  }
  function bsCheck() {
    const box = document.getElementById('v6-bs-check');
    if (!box || !BS) return;
    const c = BS.check, Q = c.questions, S = BS.stages;
    const opt = (t, on) => `<button type="button" class="v6b is-soft" onclick="${on}">${t}</button>`;
    if (BSC.rev === null) {
      box.innerHTML = `<p class="v6-meta">Шаг 1 из 14</p><h3 class="v6-h3">Какая годовая выручка бренда?</h3><div class="v6-bs-opts">${S.map((x, i) => opt(`${e(x.name)} <small>${e(x.revenue)}</small>`, `V6.bsRev(${i})`)).join('')}</div>`;
      return;
    }
    if (BSC.i < Q.length) {
      const q = Q[BSC.i];
      box.innerHTML = `<p class="v6-meta">Шаг ${BSC.i + 2} из 14 · ${e(q.area)}</p><h3 class="v6-h3">${e(q.q)}</h3>
        <div class="v6-bs-opts">${[['Да', 2], ['Частично', 1], ['Нет', 0]].concat(q.na ? [['Не применимо', -1]] : []).map(([t, v]) => opt(t, `V6.bsAns(${v})`)).join('')}</div>
        <button type="button" class="v6-link" onclick="V6.bsBack()">← назад</button>`;
      return;
    }
    const counted = BSC.ans.filter((v) => v >= 0);
    const pct = counted.length ? Math.round(counted.reduce((n, v) => n + v, 0) / (counted.length * 2) * 100) : 0;
    const r = pct > 85 ? 4 : pct >= 70 ? 3 : pct >= 50 ? 2 : pct >= 30 ? 1 : 0;
    const gap = BSC.rev - r >= 2 ? c.gaps.behind : BSC.rev - r <= -1 ? c.gaps.ahead : c.gaps.sync;
    const weak = BSC.ans.map((v, i) => ({ v, q: Q[i] })).filter((x) => x.v >= 0 && x.v < 2).sort((a, b) => a.v - b.v).slice(0, 3);
    const consultation = weak.length === 3 ? 'Разобрать три слабых места' : weak.length ? 'Разобрать слабые места' : 'Обсудить следующий шаг';
    const stOf = (id) => S.find((x) => x.id === id);
    box.innerHTML = `<div class="v6-bs-res"><div><span class="v6-meta">Стадия по выручке</span><b>${e(S[BSC.rev].name)}</b><small>${e(S[BSC.rev].revenue)}</small></div><div><span class="v6-meta">Готовность процессов</span><b>${e(S[r].name)}</b><small>${pct}% по 13 направлениям</small></div></div>
      <div class="v6-bs-gap${gap === c.gaps.behind ? ' is-risk' : ''}"><b>${e(gap.label)}</b><p>${e(gap.text)}</p></div>
      <h3 class="v6-h3">Самые слабые места</h3>
      ${weak.length ? `<ul class="v6-bs-weak">${weak.map((x) => { const st = stOf(x.q.stage); return `<li><b>${e(x.q.area)}</b><span>${e(x.q.fix)}</span>${st ? `<button type="button" class="v6-link" onclick="V6.bsGo('${e(st.id)}')">Что делать: стадия «${e(st.name)}» →</button>` : ''}</li>`; }).join('')}</ul>` : '<p>Явных провалов нет. Точную глубину покажет аудит на ваших данных.</p>'}
      <span class="v6-btns"><button type="button" class="v6b is-accent" onclick="V6.bsGo('${e(S[BSC.rev].id)}')">К делам стадии «${e(S[BSC.rev].name)}»</button><button type="button" class="v6b is-soft" onclick="V6.bsReset()">Пройти заново</button></span>
      <div class="v6-tdoor"><span>Разобрать результат вместе с вашей командой.</span><a href="https://t.me/madzhitov" target="_blank" rel="noopener" onclick="umTrack('agency-door', { from: 'brand-check-result' })">${e(consultation)} ↗</a></div>`;
  }
  function coSystem() {
    open('companies');
    let n = 0;
    const t = setInterval(() => { const el = document.getElementById('co-system'); if (el || ++n > 40) { clearInterval(t); if (el) setTimeout(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'instant' }), 300); } }, 50);
  }
  function bsGo(id) {
    const d = document.getElementById('bs-' + id);
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function bsRev(i) { BSC = { rev: i, i: 0, ans: [] }; bsCheck(); }
  function bsAns(v) {
    BSC.ans[BSC.i] = v;
    BSC.i++;
    if (BSC.i >= BS.check.questions.length) {
      jset(KEY.brandStage, { rev: BSC.rev, ans: BSC.ans, date: new Date().toISOString() });
      const counted = BSC.ans.filter((x) => x >= 0);
      const pct = counted.length ? Math.round(counted.reduce((n, x) => n + x, 0) / (counted.length * 2) * 100) : 0;
      track('brand-check', { stage: BS.stages[BSC.rev].id, pct });
      const list = document.getElementById('v6-bs-list');
      if (list) list.innerHTML = BS.stages.map((s, k) => bsStage(s, k === BSC.rev)).join('');
    }
    bsCheck();
  }
  function bsBack() { if (BSC.i > 0) BSC.i--; else BSC.rev = null; bsCheck(); }
  function bsReset() { BSC = { rev: null, i: 0, ans: [] }; bsCheck(); }
  function brandStagesPage() {
    shell('<div class="v6c" id="v6-bs"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
    Promise.all([load(), loadBS()]).then(() => {
      const saved = jget(KEY.brandStage);
      BSC = saved && saved.rev != null && Array.isArray(saved.ans) && saved.ans.length === BS.check.questions.length ? { rev: saved.rev, i: saved.ans.length, ans: saved.ans } : { rev: null, i: 0, ans: [] };
      const here = BSC.i >= BS.check.questions.length ? BS.stages[BSC.rev].id : null;
      const m = BS.method;
      document.getElementById('v6-bs').innerHTML = `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('paths')">Обучение</a><span>/</span><span>Стадии бренда</span></nav>
        <section class="v6-sechero" style="padding-top:24px"><div><span class="v6-eyebrow">Для владельца и команды бренда</span><h1 class="v6-d">Стадии бренда</h1>
          <p class="v6-lead">Бренд растёт стадиями, и у каждой своя ловушка. Определите стадию и берите первые дела: к большинству уже есть задания.</p></div></section>
        <section class="v6-sec"><div class="v6-card v6-bs-checkw"><span class="v6-meta">Диагностика · около 3 минут</span><p class="v6-bs-intro">${e(BS.check.intro)}</p><div id="v6-bs-check"></div></div></section>
        <section class="v6-sec"><div class="v6-sec-head"><h2 class="v6-h2">Пять стадий</h2></div><div class="v6-bs-list" id="v6-bs-list">${BS.stages.map((s) => bsStage(s, s.id === here)).join('')}</div></section>
        <section class="v6-sec"><div class="v6-sec-head"><div><h2 class="v6-h2">Как устроен метод</h2><p>Диагностику вы делаете сами на этой странице. Аудит на ваших данных и внедрение мы делаем вместе с командой.</p></div></div>
          <div class="v6-bs-layers">${m.layers.map((x, i) => `<div class="v6-card"><span class="v6-meta">0${i + 1}</span><b>${e(x.name)}</b><p>${e(x.text)}</p></div>`).join('')}</div>
          <h3 class="v6-h3 v6-bs-sub">Что измеряем: ${m.tracks.length} направлений</h3>
          <p class="v6-meta">Зрелость не одно число. Продукт может быть на стадии роста, а данные ещё на запуске. Диагностика смотрит эти направления снаружи, аудит на ваших данных.</p>
          <span class="v6-tags" style="margin-top:12px">${m.tracks.map((t) => `<span class="v6t is-grey">${e(t)}</span>`).join('')}</span>
          <h3 class="v6-h3 v6-bs-sub">Что чиним: шесть контуров</h3>
          <p class="v6-meta">Порядок не случайный: сначала данные, на них стоит всё остальное.</p>
          <div class="v6-bs-cont">${m.contours.map((x) => `<div class="v6-bs-c"><span class="v6-meta">${e(x.kind)}</span><b>${e(x.name)}</b><p>${e(x.text)}</p><small>${x.tracks.map(e).join(' · ')}</small></div>`).join('')}</div>
          <p class="v6-meta" style="margin-top:28px">Основа метода: ${m.sources.map((x) => `${e(x.author)}, ${e(x.title)}`).join('; ')}.</p></section>
        <section class="v6-sec"><div class="v6-dark v6-dark-row"><div><span class="v6-meta">Аудит и внедрение</span><h2 class="v6-h2" style="margin-top:12px !important">Разобрать бренд на ваших данных</h2><p style="margin-top:12px">Аудит по шести контурам, план на 90 дней и внедрение вместе с вашей командой.</p></div>
          <button type="button" class="v6b is-white v6-btn-lg" onclick="V6.coSystem()">Как это устроено →</button></div></section>`;
      bsCheck();
    }).catch(() => fail('v6-bs'));
  }
  // ---------- фичи-модули: v6/setup-quiz.js (#setup), v6/fake-hunt.js (#fake) ----------
  // Модуль грузится по требованию и регистрирует себя через V6.ext(name, { render(box, ctx) }).
  const EXT = {}, EXT_FILE = { setup: 'setup-quiz', fake: 'fake-hunt', group: 'group' };
  const ext = (name, mod) => { EXT[name] = mod; };
  const extJs = (name) => EXT[name] ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = `v6/${EXT_FILE[name]}.js${VQ ? '?v=' + VQ : ''}`; s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
  function openX(name, arg, from) {
    if (!EXT_FILE[name]) return;
    if (!document.getElementById('v6x-css')) { const l = document.createElement('link'); l.id = 'v6x-css'; l.rel = 'stylesheet'; l.href = 'v6/features.css' + (VQ ? '?v=' + VQ : ''); document.head.appendChild(l); }
    go(name + (arg ? '-' + arg : ''), () => {
      shell('<div class="v6c" id="v6-x"><p class="v6-lead" style="padding-top:56px">Загружается…</p></div>');
      Promise.all([load(), extJs(name)]).then(() => EXT[name].render(document.getElementById('v6-x'), { D, arg: arg || '', from: from || 'link', dataUrl, track, esc: e, plural }))
        .catch(() => fail('v6-x'));
    }, name === 'group' ? '' : 'knowledge'); // группа — не раздел Справочника, в шапке ничего не подсвечиваем
  }
  const xDoor = (name, title, text, from) => `<a class="v6-learn-s is-ready" href="#${name}" onclick="V6.openX('${name}','','${from}'); return false;"><span><b>${title}</b><span class="v6-meta">${text}</span></span><span class="v6-meta">открыть →</span></a>`;
  const PAGES = { roles: rolesPage, tasks: tasksPage, paths: pathsPage, knowledge: knowledgePage, notebook: notebookPage, companies: companiesPage, 'companies-sample': companiesSamplePage, 'co-audit': coAuditPage, 'brand-stages': brandStagesPage };
  function open(name) {
    if (name === 'roles') name = 'tasks'; // страница «Кто вы?» убрана 24.11: роли — фильтры в «Решениях» и вкладки колоды
    if (name === 'home') { openStaticPage('home'); return; }
    if (name === 'reads') { location.assign('/pochitat/'); return; } // у «Почитать» один адрес — статичная полка /pochitat/
    if (name === 'knowledge') { KT = 'fw'; KTERM = ''; }
    go(name, PAGES[name], name === 'brand-stages' ? 'paths' : name === 'co-audit' || name === 'companies-sample' ? 'companies' : name);
  }
  function route(hash) {
    if (hash === 'reads') { location.replace('/pochitat/'); return true; } // старые ссылки #reads → /pochitat/
    if (hash === 'alesha') { openStaticPage('home'); setTimeout(() => { if (typeof aleshaToggle === 'function') aleshaToggle(); }, 300); return true; } // кнопка «Спросить Алёшу» со статичных страниц
    if (PAGES[hash]) { open(hash); return true; }
    let q = hash.match(/^tasks\?(.*)$/); if (q) { if (window.Koloda) Koloda.catParse(q[1]); open('tasks'); return true; } // каталог с фильтрами из адреса
    if (hash === 'dictionary' || hash === 'glossary') { openDict(); return true; }
    if (hash === 'knowledge-lessons') { KT = 'lessons'; go(hash, knowledgePage, 'knowledge'); return true; }
    if (hash === 'knowledge-tools' || hash === 'tools' || hash === 'instrumenty') { KT = 'tools'; KTERM = ''; go('knowledge-tools', knowledgePage, 'knowledge'); return true; }
    let t = hash.match(/^(?:term|glossary)-(.+)$/); if (t) { openDict(t[1]); return true; }
    let m = hash.match(/^role-([a-z]+)$/); if (m) { openRole(m[1], 'link'); return true; }
    m = hash.match(/^task-([a-z0-9.-]+)$/); if (m) { openTask(m[1], 'link'); return true; }
    if (hash === 'path-seller') { openSellerPath('link'); return true; }
    if (hash === 'path-main') { openMainPath('link'); return true; }
    if (hash === 'path-product') { openProductPath('link'); return true; }
    if (hash === 'path-marketing') { openMarketingPath('link'); return true; }
    m = hash.match(/^fw-([a-z0-9-]+)$/); if (m) { openFw(m[1], 'link'); return true; }
    m = hash.match(/^unit-([a-z0-9-]+)$/); if (m) { openUnit(m[1], 'link'); return true; }
    m = hash.match(/^veha-(seller|product|marketing)-(\d)$/); if (m) { openVeha(m[2], 'link', m[1]); return true; }
    m = hash.match(/^res-([a-z0-9-]+)$/); if (m) { openRes(m[1], 'link'); return true; }
    m = hash.match(/^(setup|fake)(?:-([a-z0-9]+))?$/); if (m) { openX(m[1], m[2], 'link'); return true; }
    m = hash.match(/^group(?:-([A-Za-z0-9._-]+))?$/); if (m) { openX('group', m[1], 'link'); return true; } // группа: #group, #group-<код>, #group-t.<код>.<ключ>
    return false;
  }

  // «Вы здесь впервые» (состояние F): пришёл прямой ссылкой на урок, прогресса и роли нет
  let entryHash = '';
  function firstVisitNote(id) {
    if (anyProgress() || ls.get(KEY.role) || prevVisit) return;
    if (!/^#lesson-/.test(entryHash)) return;
    try { if (sessionStorage.getItem('v6-first-seen')) return; } catch (_) {}
    const box = document.getElementById('lesson-content');
    if (!box || box.querySelector('.v6-first')) return;
    const div = document.createElement('div');
    div.className = 'v6-first';
    div.innerHTML = `<div><p><b>Вы здесь впервые.</b> Это один из уроков бесплатной платформы «Артефакты».</p><p>Совсем с нуля? Начните с основ — пять уроков.</p><a onclick="openLesson(1)">Основы →</a><a onclick="V6.open('roles')">Все решения</a></div><button type="button" aria-label="Закрыть" onclick="this.parentNode.remove()">×</button>`;
    box.prepend(div);
    try { sessionStorage.setItem('v6-first-seen', '1'); } catch (_) {}
  }

  function legacyWrap(active, section, title) {
    const box = document.getElementById('lesson-content');
    if (!box || box.querySelector(':scope > .v6-legacy')) return;
    setPage(true, active);
    const to = { paths: "V6.open('paths')", knowledge: "V6.open('knowledge')" }[active] || "openStaticPage('home')";
    const wrap = document.createElement('div');
    wrap.className = 'v6-page v6-legacy';
    wrap.innerHTML = `<div class="v6c v6-legacy-in"><nav class="v6-crumbs v6-lcrumbs" aria-label="Где вы"><a onclick="${to}">${e(section || 'Главная')}</a><span>/</span><span>${e(title)}</span></nav>
      <article class="v6-lsheet"><div class="lesson-view v6-legacy-view"></div></article></div>`;
    const view = wrap.querySelector('.v6-legacy-view');
    while (box.firstChild) view.appendChild(box.firstChild);   // узлы переносим, а не HTML: обработчики старых страниц сохраняются
    box.appendChild(wrap);
  }

  function install() {
    entryHash = location.hash;
    prevVisit = ls.get(KEY.last);
    ls.set(KEY.last, new Date().toISOString());
    // уход на урок, раздел, глоссарий, квиз — снять оболочку v6
    window.openGlossary = (termId) => openDict(termId);
    // ссылки-кнопки <a onclick> без адреса: доступны с клавиатуры (Tab, Enter) и читаются как ссылки
    const linkify = (root) => root.querySelectorAll && root.querySelectorAll('a[onclick]:not([href]):not([tabindex])').forEach((a) => { a.tabIndex = 0; a.setAttribute('role', 'link'); });
    linkify(document);
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && linkify(n.parentNode || n)))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', (ev) => { const a = ev.target; if (ev.key === 'Enter' && a && a.matches && a.matches('a[onclick]:not([href])')) { ev.preventDefault(); a.click(); } });
    termEvents();   // старый глоссарий → Словарь мира в Знаниях
    ['openLesson', 'openSection', 'openQuiz'].forEach((fn) => {
      const orig = window[fn];
      if (typeof orig !== 'function') return;
      window[fn] = function () { setPage(false, null); const r = orig.apply(this, arguments); if (fn === 'openLesson') firstVisitNote(arguments[0]); return r; };
    });
    const osp = window.openStaticPage;
    window.openStaticPage = function (name) {
      if (name === 'routes') return open('roles');   // ia/migration.md: Маршруты → внутри ролей
      if (name === 'trails') return open('paths');   // Тропинки → Пути
      if (name === 'my-progress') return open('notebook');   // «Мой путь» → Тетрадь (этап 2)
      if (PAGES[name]) return open(name);
      setPage(name === 'home', null);
      return osp.apply(this, arguments);
    };
    // старые страницы (разделы, словарь, квизы, «Что это» и др.) — в каркас v6: без старой колонки меню, белый лист, крошки.
    // Подменяем отрисовщики, а не openX: квиз перерисовывает себя при повторе.
    const LEGACY = {
      renderMainSection: ['paths', 'Пути', 'Главный путь'], renderTrackSection: ['paths', 'Пути', 'Мини-курс'],
      renderQuiz: ['paths', 'Пути', 'Квиз'], renderGlossary: ['knowledge', 'Справочник', 'Словарь'],
      renderAbout: [null, '', 'Что это'], renderHowTo: [null, '', 'Как заниматься'], renderFAQ: [null, '', 'Вопросы'],
      renderChangelog: [null, '', 'Что нового'], renderResources: [null, '', 'Источники'], renderArtifacts: [null, '', 'Галерея работ'],
    };
    Object.entries(LEGACY).forEach(([fn, meta]) => {
      const orig = window[fn];
      if (typeof orig !== 'function') return;
      window[fn] = function () { const r = orig.apply(this, arguments); try { legacyWrap(...meta); } catch (_) {} return r; };
    });
    const rl = window.renderLesson;
    if (typeof rl === 'function') window.renderLesson = function (id) { const r = rl.apply(this, arguments); try { lessonWrap(id); } catch (_) {} return r; };
    window.renderHome = home;
    window.renderFooter = footer;
    footer();
    // смена «#…» без перезагрузки (ссылка, ручной ввод): у старого сайта реакции не было
    window.addEventListener('hashchange', () => {
      const h = location.hash.slice(1);
      if (route(h)) return;
      const m = h.match(/^lesson-(\d+|[a-z]\d+)$/);
      if (m) { openLesson(/^\d+$/.test(m[1]) ? Number(m[1]) : m[1]); return; }
      // старые адреса — как при загрузке страницы (index.html, разбор адреса в init)
      let x;
      if ((x = h.match(/^quiz-(\d+)$/))) { openQuiz(Number(x[1])); return; }
      if ((x = h.match(/^section-(main|claude|projects|industry|everyday|vibe)$/))) { openSection(x[1]); return; }
      if ((x = h.match(/^glossary-(.+)$/))) { openGlossary(x[1]); return; }
      if (h === 'glossary') { openGlossary(); return; }
      if (['about', 'howto', 'faq', 'changelog', 'resources', 'my-progress', 'routes', 'trails', 'artifacts'].includes(h)) { openStaticPage(h); return; }
      if (h === 'home' || h === '') openStaticPage('home');
    });
  }

  window.V6 = { ext, openX, coSystem, coTrack, coBuyTab, smpAsk, smpCopy, coAuditSet, coAuditRun, bsRev, bsAns, bsBack, bsReset, bsGo, install, route, open, lessonDone, lessonNote, openRes, resCheck, funnel, openVeha, rubricRun, rubricSave, openUnit, unitGo, unitInput, unitCheck, unitResult, unitNote, unitHelp, askAlesha, copyText, showForm, showSend, postcard, tgLater, nbFilter, nbSearch, nbExport, nbImport, nbReset, openTask, openRole, openSellerPath, openMainPath, openProductPath, openMarketingPath, openFw, fwPrint, openKnowledge, openDict, ktab, ksearch, kf, calc, copyPrompt, chooseRole, fork, ask, channels, toggleMenu, closeMenu };
})();
