// Колода решений на главной (v6-brief/research/wordstat-2026-11-24, прототип glavnaya.html).
// Данные: v6/data/koloda.json (действия, аудитории, слоты «скоро») + units.json и tasks.json через V6.kdata().
// Первый экран (#kd-hero) лежит в разметке дважды: #v6-prehero в index.html и home() в v6.js — править вместе.
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? one : x >= 2 && x <= 4 && (y < 12 || y > 14) ? few : many; };
  const track = (n, d) => { try { umTrack(n, d); } catch (_) {} };
  // пастель карты по аудитории (DESIGN.md 0.3: --p1 голубой, --p2 персик, --p3 мята, --p4 лаванда)
  const TINT = { ai: '--p1', self: '--p3', seller: '--p2', marketing: '--p2', product: '--p4', teacher: '--p3', student: '--p4', pro: '--p1' };
  const ROLE = { ai: 'Для всех', self: 'Для себя', seller: 'Продажи онлайн', marketing: 'Маркетинг', product: 'Продукт и проекты', teacher: 'Учителю', student: 'Учёба', pro: 'Продвинутым' };
  const WORKROLES = [['all', 'Вся работа'], ['seller', 'Продажи онлайн'], ['marketing', 'Маркетинг'], ['product', 'Продукт и проекты']];
  // Масти действий: линия 2.2 в цвет текста, сетка 32 (направление Б концепта иллюстраций, 25.11)
  const ICON = {
    write: '<path d="M6 26.5 8 19 21.5 5.5a2.5 2.5 0 0 1 3.5 0l1.5 1.5a2.5 2.5 0 0 1 0 3.5L13 24.5z" stroke-linejoin="round"/><path d="M18.5 8.5l5 5M6 26.5l4.5-1"/>',
    count: '<rect x="7" y="4" width="18" height="24" rx="4"/><rect x="11" y="8" width="10" height="5" rx="1.5" fill="currentColor" stroke="none"/><g fill="currentColor" stroke="none"><circle cx="12" cy="18" r="1.4"/><circle cx="16" cy="18" r="1.4"/><circle cx="20" cy="18" r="1.4"/><circle cx="12" cy="23" r="1.4"/><circle cx="16" cy="23" r="1.4"/><circle cx="20" cy="23" r="1.4"/></g>',
    find: '<circle cx="14" cy="14" r="8.5"/><path d="m20.5 20.5 6 6" stroke-width="2.6"/><path d="M10.5 12a4 4 0 0 1 3.5-3" stroke-width="2"/>',
    invent: '<path d="M16 4a8 8 0 0 0-4.6 14.5c.9.7 1.6 1.7 1.6 2.9V22h6v-.6c0-1.2.7-2.2 1.6-2.9A8 8 0 0 0 16 4z" stroke-linejoin="round"/><path d="M13 25.5h6M14 28.5h4"/>',
    decide: '<path d="M16 28V15M16 15 8.5 7.5M16 15l7.5-7.5"/><path d="M8 12V7h5M24 12V7h-5" stroke-linejoin="round"/><circle cx="16" cy="15" r="2.2" fill="currentColor" stroke="none"/>',
    show: '<rect x="4" y="5" width="24" height="16" rx="3"/><path d="M16 21v4M10 28l6-3 6 3" stroke-linejoin="round"/><path d="M9 16l4-4 3 3 5-5" stroke-width="2" stroke-linejoin="round"/>',
    delegate: '<circle cx="8.5" cy="10" r="3.5"/><circle cx="23.5" cy="10" r="3.5"/><path d="M3.5 24a5 5 0 0 1 10 0M18.5 24a5 5 0 0 1 10 0"/><path d="M12.5 18.5h7m-2.5-2.5 2.5 2.5-2.5 2.5" stroke-width="2" stroke-linejoin="round"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false">${ICON[k] || ''}</svg>`;

  // Сначала действие, аудитория — фильтр под ним (26.11). Прежний ключ kd-aud не читаем: по умолчанию «Все».
  let K = null, CARDS = [], aud = 'all', verb = 'write', wrole = 'all';
  try { const a = localStorage.getItem('kd-aud2'); if (a) aud = a; } catch (_) {}

  function build(D) {
    K = D.koloda;
    if (!K.audiences.some((a) => a.id === aud)) aud = 'all';
    const real = D.units.filter((u) => Array.isArray(u.steps) && u.steps.length && K.units[u.id]).map((u) => {
      const t = D.tasks[u.task] || {};
      const last = u.steps.map((s) => s.checklist).filter(Boolean).pop() || [];
      return { id: u.id, tk: u.task, v: K.units[u.id], grp: t.group, t: u.title, r: u.result, m: u.minutes, lv: u.level, tools: u.tools || [], nv: !!u.noVpn, needs: u.needs || [],
        steps: u.steps.map((s) => s.title), p: (u.steps.find((s) => s.prompt) || {}).prompt, ch: last.slice(0, 3), review: !!u.review,
        fw: (u.basedOn || []).map((id) => D.fw.find((c) => c.id === id)).filter(Boolean).map((c) => ({ id: c.id, t: c.title, page: !!c.full })) };
    });
    CARDS = real.concat(K.soon.map((s) => ({ gap: true, id: s.id, v: s.verb, grp: s.group, t: s.title, r: s.result, w: s.where })));
  }
  const A = () => K.audiences.find((a) => a.id === aud);
  const byId = (id) => CARDS.find((c) => c.id === id);
  // задания «для всех» (группа ai) видны в каждой аудитории; подуровень работы сужает только рабочие группы
  function inAud(c, id, wr) {
    const a = id ? K.audiences.find((x) => x.id === id) : A(), w = id ? (wr || 'all') : wrole;
    if (c.grp === 'ai' || (a.extra || []).includes(c.id)) return a.id !== 'work' || w === 'all';
    if (!a.groups.includes(c.grp)) return false;
    return a.id !== 'work' || w === 'all' || c.grp === w;
  }

  function back(c) {
    let h = `<div class="kd-scroll"><div class="kd-bt">${esc(c.t)}</div>`;
    if (c.tools.length) h += `<p class="kd-fw">Где делать: ${esc(c.tools.join(', '))}${c.nv ? ', без VPN' : ''}</p>`;
    if (c.needs.length) h += `<h4>Понадобится</h4><ul>${c.needs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    h += `<h4>Шаги</h4><ol>${c.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`;
    if (c.ch.length) h += `<h4>Проверка</h4><ul>${c.ch.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    if (c.fw.length) h += `<p class="kd-fw">Внутри метод: ${c.fw.map((f) => f.page ? `<a href="/metody/${esc(f.id)}.html">${esc(f.t)}</a>` : esc(f.t)).join(', ')}</p>`;
    h += `</div><div class="kd-bb"><a class="is-main" href="#unit-${esc(c.id)}" data-kd-open="${esc(c.id)}">Сделать по шагам</a>`;
    if (c.p) h += `<button type="button" data-kd-copy="${esc(c.id)}">Скопировать запрос</button>`;
    if (c.grp === 'seller' || c.grp === 'marketing') h += `<button type="button" data-kd-work="1">Внедрить в работу</button>`;
    return h + '</div>';
  }
  // плашки карты: в ряду колоды одна, самая нужная (черновик → аудитория → без VPN); на большой карте все
  function chips(c, big, cat) {
    // в каталоге (29.11) на карте ещё и уровень, если задание не «с нуля»: по нему фильтруют
    const lvChip = cat && c.lv && c.lv !== 'с нуля' && `<span class="kd-chip">${esc(c.lv)}</span>`;
    const list = [c.review && '<span class="kd-chip is-o">черновик</span>', lvChip, !cat && c.nv && '<span class="kd-chip">без VPN</span>'].filter(Boolean);
    return (big ? list : list.slice(0, cat ? 2 : 1)).join('');
  }
  function card(c, big, cat) {
    if (c.gap) return `<div class="kd-card is-gap${big ? ' is-big' : ''}"><div class="kd-in"><div class="kd-face kd-front">
      <div class="kd-row">${svg(c.v)}<span class="kd-min">Скоро</span></div>
      <div class="kd-t">${esc(c.t)}</div><div class="kd-r">${esc(c.r)}</div>
      <div class="kd-foot"><span>${esc(c.w || '')}</span><span>${esc(ROLE[c.grp] || '')}</span></div></div></div></div>`;
    return `<div class="kd-card${big ? ' is-big' : ''}" data-kd-card="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.t)}, ${c.m} ${plural(c.m, 'минута', 'минуты', 'минут')}. Перевернуть карту">
      <div class="kd-in"><div class="kd-face kd-front${c.t.length > 46 ? ' is-long' : ''}" style="--kd-tint:var(${TINT[c.grp] || '--p1'})">
        <div class="kd-row"><span class="kd-for">${esc(ROLE[c.grp] || '')}</span><span class="kd-chips">${chips(c, big, cat)}</span></div>
        <div class="kd-t">${esc(c.t)}</div><div class="kd-r">${esc(c.r)}</div>
        <div class="kd-foot"><span class="kd-time">${c.m} ${plural(c.m, 'минута', 'минуты', 'минут')}</span><span class="kd-hint">↻ Что внутри</span><a class="kd-go" href="#unit-${esc(c.id)}" data-kd-open="${esc(c.id)}" aria-label="Открыть: ${esc(c.t)}">→</a></div>
      </div><div class="kd-face kd-back">${back(c)}</div></div></div>`;
  }

  function renderHero() {
    const a = A(), q = (id) => document.getElementById(id);
    if (!q('kd-hero')) return;
    q('kd-verbs').innerHTML = K.verbs.map((v) => {
      const all = CARDS.filter((c) => c.v === v.id && inAud(c)), ready = all.filter((c) => !c.gap).length, soon = all.length - ready;
      const n = ready ? `${ready} ${plural(ready, 'задание', 'задания', 'заданий')}` : soon ? 'скоро' : '—';
      return `<button type="button" class="kd-verb" data-kd-verb="${v.id}" aria-pressed="${v.id === verb}"${all.length ? '' : ' disabled'}>${svg(v.id)}<span><b>${esc(v.title)}</b><small>${esc(v.hint)}</small></span><span class="kd-vn">${n}</span></button>`;
    }).join('');
    const f = byId(a.first);
    q('kd-first').innerHTML = f ? card(f, true) : '';
    q('kd-note').textContent = a.note;
  }
  function renderDeck() {
    const box = document.getElementById('kd-deck');
    if (!box) return;
    const v = K.verbs.find((x) => x.id === verb);
    const list = CARDS.filter((c) => c.v === verb && inAud(c)).sort((x, y) => (!!x.gap - !!y.gap) || (!!x.review - !!y.review) || x.m - y.m);
    const cnt = (id, w) => CARDS.filter((c) => c.v === verb && !c.gap && (w ? inAud(c, 'work') && (w === 'all' || c.grp === w) : inAud(c, id))).length;
    const workN = cnt('work');
    const audRow = `<div class="kd-for" role="group" aria-label="Для кого"><span class="kd-for-l">Для кого:</span>${K.audiences.map((x) => { const n = cnt(x.id); return `<button type="button" data-kd-aud="${x.id}" aria-pressed="${x.id === aud}"${n ? '' : ' disabled'}>${esc(x.tab)}<em>${n}</em></button>`; }).join('')}</div>`;
    const subRow = aud === 'work' && workN > 6 ? `<div class="kd-for is-sub" role="group" aria-label="Какая работа"><span class="kd-for-l">Какая работа:</span>${WORKROLES.map(([w, n]) => { const c = cnt('work', w); return `<button type="button" data-kd-wrole="${w}" aria-pressed="${w === wrole}"${c ? '' : ' disabled'}>${n}<em>${c}</em></button>`; }).join('')}</div>` : '';
    box.innerHTML = `<div class="v6-sec-head"><div><h2 class="v6-h2">${esc(v.title)}</h2><p>${esc(v.hint)}</p></div></div>${audRow}${subRow}
      <div class="kd-grid">${list.length ? list.map((c) => `<div>${card(c)}</div>`).join('') + backs(list.length) : '<p class="v6-lead">Для этой аудитории здесь пока нет карт.</p>'}</div>`;
  }
  // Рубашки добирают неполный ряд: «вся колода аудитории» ведёт в каталог с фильтром, «другое действие» — к выбору действий (26.11)
  const BACK_ART = { all: 'home-deck', self: 'role-self', teacher: 'role-teacher', student: 'role-student', work: 'role-specialist' };
  function backs(n) {
    const k = n >= 4 ? (4 - n % 4) % 4 : 4 - n, a = A();
    if (!k) return '';
    const all = CARDS.filter((c) => !c.gap && inAud(c)).length;
    const others = K.verbs.filter((v) => v.id !== verb && CARDS.some((c) => c.v === v.id && !c.gap && inAud(c))).map((v) => v.title);
    const one = `<div><a class="kd-cb" href="#tasks" data-kd-all="${esc(aud)}"><b>${aud === 'all' ? 'Весь каталог' : 'Вся колода: ' + esc(a.tab.toLowerCase())}</b><img src="v6/art/${BACK_ART[aud] || 'home-deck'}.svg" alt="" loading="lazy"><span>${all} ${plural(all, 'задание', 'задания', 'заданий')}</span></a></div>`;
    const two = others.length ? `<div><button type="button" class="kd-cb" data-kd-pick="1"><b>Другое действие</b><img src="v6/art/home-deck.svg" alt="" loading="lazy"><span>${esc(others.slice(0, 4).join(' · '))}</span></button></div>` : '';
    return k >= 2 ? one + two : one;
  }
  function render() { renderHero(); renderDeck(); }

  function rest() {
    return `<section class="v6-sec" id="kd-deck"></section><section class="v6-sec" id="kd-pres-home"></section>`;
  }
  function presetsHome() {
    const box = document.getElementById('kd-pres-home'); if (!box) return;
    const tiles = presetTiles(''); if (!tiles) { box.remove(); return; }
    box.innerHTML = `<div class="v6-sec-head is-split"><div><h2 class="v6-h2">Подборки решений</h2><p>${((K && K.presets) || []).filter((p) => presetCount(p)).length} готовых наборов: новое, креатив, короткие задания, для своей работы.</p></div><a class="v6-link" href="#tasks" data-kd-all="all">Все ${CARDS.filter((c) => !c.gap).length} ${pl(CARDS.filter((c) => !c.gap).length, 'задание', 'задания', 'заданий')} →</a></div><div class="kd-pres">${tiles}</div>`;
  }
  // Полоса «Об Артефактах» внизу главной: сквозное не мешается с колодой и обучением (26.11)
  function about() {
    return `<section class="v6-sec" id="kd-svc"></section>
      <section class="v6-sec"><div class="kd-work"><div><span class="kd-eye">Для бизнеса</span><h2>ИИ в работе компании</h2>
        <p>Обучим команду работать с ИИ на своих данных или сделаем под ключ. Ведёт Руслан Маджитов с командой.</p>
        <div class="kd-wb"><button type="button" class="is-main" data-kd-work="1">Что делаем для бизнеса</button><a href="#companies-sample" onclick="V6.open('companies-sample'); return false;">Образец разбора</a></div></div>
        <ul class="kd-wl">${[['co-leaks', 'Где сайт теряет деньги', 'Разбор сайта или магазина: воронка, карточки, цены, видимость в ответах ИИ. Выводы письменно, с первым шагом.'],
          ['co-system', 'Обучение команды', 'Группа из 3–6 человек за 4 недели осваивает рабочие процессы с ИИ. Замер часов до и после.'],
          ['co-system', 'Дашборды и отчёты', 'Под ваши процессы и данные, под ключ. Пример: сервис «Птичка напела».'],
          ['co-system', 'Финмодель и юнит-экономика', 'P&amp;L, деньги товаров и каналов на ваших данных.'],
          ['co-system', 'Разбор бренда', 'Стадия бренда, слабые места и план на 90 дней.']].map(([id, t, x]) => `<li><a href="#companies" data-kd-co="${id}"><b>${t}</b><span>${x}</span><i>Подробнее →</i></a></li>`).join('')}</ul></div></section>`;
  }
  function services() {
    const box = document.getElementById('kd-svc');
    if (!box || typeof fetch !== 'function') return;
    const pick = ['Алиса AI', 'ГигаЧат', 'DeepSeek', 'Qwen Chat', 'Suno', 'Gamma'];
    fetch('/tools/neyroseti-bez-vpn/data.json').then((r) => r.ok ? r.json() : Promise.reject()).then((d) => {
      const rows = d.services.filter((s) => pick.includes(s.name) && s.vpn === 'yes');
      const date = new Date(d.checked).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
      box.innerHTML = `<div class="v6-sec-head is-split"><div><h2 class="v6-h2">Бесплатно и без VPN</h2><p>Сервисы, в которых делаются карты. Проверяем раз в месяц: сайт открывается из России, регистрация проходит без VPN.</p></div><p>Проверено ${esc(date)}</p></div>
        <div class="kd-tbl"><table><thead><tr><th>Сервис</th><th>Что умеет</th><th>Сколько бесплатно</th></tr></thead><tbody>${rows.map((s) => `<tr><td><b>${esc(s.name)}</b><small>${esc(s.country)}</small></td><td>${(s.tasks || []).map((t) => `<span class="kd-tag">${esc(t)}</span>`).join(' ')}</td><td>${esc(s.free)}</td></tr>`).join('')}</tbody></table></div>
        <p class="kd-more"><a class="v6b is-soft" href="/tools/neyroseti-bez-vpn/">Все сервисы с источниками</a><a class="v6b is-soft" href="#resources" onclick="openStaticPage('resources'); return false;">Источники уроков</a></p>`;
    }).catch(() => { box.remove(); });
  }

  function onClick(ev) {
    const t = ev.target;
    const op = t.closest('[data-kd-open]'); if (op) { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ev.stopPropagation(); track('kd-open', { unit: op.dataset.kdOpen, aud }); V6.openUnit(op.dataset.kdOpen, 'home'); return; }
    const cp = t.closest('[data-kd-copy]'); if (cp) { ev.stopPropagation(); const c = byId(cp.dataset.kdCopy); track('kd-copy', { unit: c.id });
      const done = (txt) => { cp.textContent = txt; setTimeout(() => { cp.textContent = 'Скопировать запрос'; }, 1600); };
      try { navigator.clipboard.writeText(c.p).then(() => done('Скопировано'), () => done('Не вышло, откройте шаги')); } catch (_) { done('Не вышло, откройте шаги'); }
      return; }
    const co = t.closest('[data-kd-co]'); if (co) { ev.preventDefault(); track('kd-co', { to: co.dataset.kdCo }); V6.open('companies');
      const go = (n) => { const el = document.getElementById(co.dataset.kdCo); if (el) scrollToEl(el); else if (n) setTimeout(() => go(n - 1), 150); }; setTimeout(() => go(20), 50); return; }
    const pre = t.closest('[data-kd-preset]'); if (pre) { ev.preventDefault(); const onCat = !!document.getElementById('kd-cat-list'); applyPreset(onCat ? pre.dataset.kdPreset : (CAT.p = '', pre.dataset.kdPreset));
      track('kd-preset', { id: pre.dataset.kdPreset, from: onCat ? 'catalog' : 'home' });
      // выбрали подборку — показываем результат: прокрутка к «Найдено N»; сняли подборку — остаёмся на месте
      if (onCat) { catChips(); catList(); const f = document.getElementById('v6-ask-t'); if (f) f.value = ''; if (CAT.p) scrollToEl(document.querySelector('.kd-found')); } else V6.open('tasks'); return; }
    const all = t.closest('[data-kd-all]'); if (all) { ev.preventDefault(); CAT.a = aud; CAT.w = wrole; CAT.v = 'all'; CAT.l = 'all'; CAT.p = ''; track('kd-all', { aud }); V6.open('tasks'); return; }
    const gd = t.closest('[data-kd-group]'); if (gd) { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); track('group-door', { from: gd.dataset.kdGroup }); V6.openX('group', '', gd.dataset.kdGroup); return; }
    const pk = t.closest('[data-kd-pick]'); if (pk) { const h = document.getElementById('kd-verbs'); if (h) h.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); return; }
    const wk = t.closest('[data-kd-work]'); if (wk) { ev.stopPropagation(); track('agency-door', { from: 'home-deck' }); V6.open('companies'); return; }
    if (t.closest('a')) return;
    if (onCat(ev)) return;
    const ob = t.closest('[data-kd-onb]');
    if (ob) { const seen = ob.dataset.kdOnb === '1'; document.documentElement.classList.toggle('kd-seen', seen); try { localStorage.setItem('kd-seen', seen ? '1' : '0'); } catch (_) {} track('kd-onb', { seen }); return; }
    const au = t.closest('[data-kd-aud]'); if (au && !au.disabled) { aud = au.dataset.kdAud; wrole = 'all'; try { localStorage.setItem('kd-aud2', aud); } catch (_) {} track('kd-aud', { aud }); render(); return; }
    const vb = t.closest('[data-kd-verb]'); if (vb && !vb.disabled) { verb = vb.dataset.kdVerb; track('kd-verb', { verb, aud }); render(); const d = document.getElementById('kd-deck'); if (d) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
    const wr = t.closest('[data-kd-wrole]'); if (wr) { wrole = wr.dataset.kdWrole; render(); return; }
    const c = t.closest('[data-kd-card]'); if (c) { c.classList.toggle('is-flip'); if (c.classList.contains('is-flip')) track('kd-flip', { unit: c.dataset.kdCard }); }
  }
  function onKey(ev) {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('[data-kd-card]')) { ev.preventDefault(); ev.target.classList.toggle('is-flip'); }
  }
  let bound = false;
  // Вызывает home() после загрузки данных: заполняет первый экран и добавляет секции ниже.
  function onbNumbers(D) {
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const nu = D.units.filter((u) => Array.isArray(u.steps) && u.steps.length).length;
    set('kd-n-units', `${nu} ${plural(nu, 'задание', 'задания', 'заданий')}`); set('kd-b-units', `${nu} ${plural(nu, 'решение', 'решения', 'решений')}`);
    try {
      const nl = [...LESSONS, ...TRACK_LESSONS].filter((l) => l.content).length;
      if (nl) { set('kd-n-lessons', `${nl} ${plural(nl, 'урок', 'урока', 'уроков')}`); set('kd-b-lessons', `${nl} ${plural(nl, 'урок', 'урока', 'уроков')}`); }
    } catch (_) {}
    const nm = (D.paths.trails || []).length; set('kd-n-minis', `${nm} ${plural(nm, 'мини-курс', 'мини-курса', 'мини-курсов')}`);
    set('kd-n-fw', `${D.fw.length} ${plural(D.fw.length, 'метод', 'метода', 'методов')}`); set('kd-b-fw', `${D.fw.length} ${plural(D.fw.length, 'метод', 'метода', 'методов')} и словарь`);
    fetch('v6/data/dictionary.json').then((r) => r.ok ? r.json() : null).then((d) => { if (d && d.terms) set('kd-n-terms', `${d.terms.length} ${plural(d.terms.length, 'термин', 'термина', 'терминов')}`); }).catch(() => {});
  }
  function mount(D, restBox, aboutBox) {
    onbNumbers(D);
    build(D);
    if (restBox) restBox.insertAdjacentHTML('afterbegin', rest());
    if (aboutBox) aboutBox.insertAdjacentHTML('afterbegin', about());
    render(); presetsHome();
    services();
    if (!bound) { document.addEventListener('click', onClick); document.addEventListener('keydown', onKey); bound = true; }
  }
  // ---------- Каталог «Решений»: поиск и фильтры «для кого» и «что сделать» (прототип модели 25.11) ----------
  const CAT = { a: 'all', w: 'all', v: 'all', l: 'all', p: '', q: '', soon: false };
  const scrollToEl = (el) => { if (!el) return; const h = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header')) || 72; window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - h - 16) }); };
  // Подборки (27.11): плашки-пресеты на главной и над фильтрами каталога. Данные — koloda.json → presets.
  const PRESET = (id) => ((K && K.presets) || []).find((x) => x.id === id);
  const inPreset = (c, p) => !p || (p.ids ? p.ids.includes(c.id) : p.tasks ? p.tasks.some((t) => (c.tk || '').startsWith(t)) : p.max ? c.m <= p.max : p.level ? c.lv === p.level : p.a ? inAud(c, p.a, p.w || 'all') : true);
  const presetCount = (p) => CARDS.filter((c) => !c.gap && inPreset(c, p)).length;
  function presetTiles(on) {
    return ((K && K.presets) || []).map((p) => { const n = presetCount(p); if (!n) return '';
      return `<a class="kd-pre${on === p.id ? ' is-on' : ''}" href="#tasks" data-kd-preset="${esc(p.id)}" aria-pressed="${on === p.id}"><span class="kd-pre-img"><img src="v6/art/${esc(p.art)}.svg" alt="" loading="lazy"></span><span class="kd-pre-b"><span class="kd-pre-n">${n} ${pl(n, 'задание', 'задания', 'заданий')}</span><b>${esc(p.title)}</b><span class="kd-pre-l">${esc(p.lead)}</span></span></a>`; }).join('');
  }
  function applyPreset(id) {
    const p = PRESET(id); CAT.a = 'all'; CAT.w = 'all'; CAT.v = 'all'; CAT.l = 'all'; CAT.q = ''; CAT.p = p && CAT.p !== id ? id : '';
  }
  // уровни заданий (units.json → level); «продвинутый» добавлен 27.11 под серию про агентов
  const LEVELS = [['all', 'Любой'], ['с нуля', 'С нуля'], ['уверенный', 'Уверенный'], ['продвинутый', 'Продвинутый']];
  const pl = (n, a, b, c) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c; };
  function catList() {
    const box = document.getElementById('kd-cat-list'); if (!box) return;
    const q = CAT.q.trim().toLowerCase();
    const items = CARDS.filter((c) => (CAT.soon || !c.gap) && inAud(c, CAT.a, CAT.w) && (CAT.v === 'all' || c.v === CAT.v) && (CAT.l === 'all' || (!c.gap && c.lv === CAT.l)) && (!CAT.p || (!c.gap && inPreset(c, PRESET(CAT.p)))) && (!q || (c.t + ' ' + (c.r || '')).toLowerCase().includes(q)))
      .sort((x, y) => (!!x.gap - !!y.gap) || (!!x.review - !!y.review) || ((x.m || 99) - (y.m || 99)));
    const ready = items.filter((c) => !c.gap).length;
    const gname = (id) => ROLE[id] || '';
    const pr = PRESET(CAT.p);
    document.getElementById('kd-cat-found').innerHTML = (ready ? `Найдено ${ready} ${pl(ready, 'задание', 'задания', 'заданий')}` : 'Ничего не нашлось. Попробуйте другое слово или сбросьте фильтры')
      + (pr ? ` · подборка «${esc(pr.title)}» <button type="button" class="kd-pre-x" data-kd-preset="${esc(pr.id)}">сбросить</button>` : '');
    // 29.11: каталог — сеткой тех же карт, что колода на главной (переворот, «Открыть»), а не узким списком
    box.innerHTML = items.map((c) => card(c, false, true)).join('');
    const door = document.getElementById('kd-cat-door'); if (door) door.innerHTML = GROUP_AUD.includes(CAT.a) || GROUP_AUD.includes(CAT.p) ? groupDoor('catalog') : '';
    catSync();
  }
  // ---------- Фильтры каталога в адресе (07.12): #tasks?for=teacher&do=write&level=start&set=quick&q=… — ссылку можно переслать ----------
  const LV_SLUG = { 'с нуля': 'start', 'уверенный': 'mid', 'продвинутый': 'pro' };
  function catHash() {
    const p = new URLSearchParams();
    if (CAT.a !== 'all') p.set('for', CAT.a);
    if (CAT.a === 'work' && CAT.w !== 'all') p.set('work', CAT.w);
    if (CAT.v !== 'all') p.set('do', CAT.v);
    if (CAT.l !== 'all') p.set('level', LV_SLUG[CAT.l] || CAT.l);
    if (CAT.p) p.set('set', CAT.p);
    if (CAT.q.trim()) p.set('q', CAT.q.trim());
    if (CAT.soon) p.set('soon', '1');
    const qs = p.toString();
    return '#tasks' + (qs ? '?' + qs : '');
  }
  // каталог на экране — адрес повторяет фильтры; replaceState: щелчки по фильтрам не копятся в истории «Назад»
  function catSync() { if (/^#tasks(\?|$)/.test(location.hash) && location.hash !== catHash()) history.replaceState(null, '', catHash()); }
  // разбор адреса до отрисовки каталога (V6.route); незнакомые значения молча отбрасываем
  function catParse(qs) {
    const p = new URLSearchParams(qs), lv = Object.keys(LV_SLUG).find((k) => LV_SLUG[k] === p.get('level'));
    CAT.a = /^(self|work|teacher|student)$/.test(p.get('for')) ? p.get('for') : 'all';
    CAT.w = CAT.a === 'work' && /^(seller|marketing|product)$/.test(p.get('work')) ? p.get('work') : 'all';
    CAT.v = /^[a-z]+$/.test(p.get('do') || '') ? p.get('do') : 'all';
    CAT.l = lv || 'all';
    CAT.p = /^[a-z0-9-]+$/.test(p.get('set') || '') ? p.get('set') : '';
    CAT.q = (p.get('q') || '').slice(0, 200);
    CAT.soon = p.get('soon') === '1';
  }
  // Вход в «Группу» (07.12): преподавателю студентов и учителю — из каталога с фильтром или подборкой «Учёба»/«Учителю»
  const GROUP_AUD = ['teacher', 'student'];
  const groupDoor = (from) => `<div class="v6-doorbox kd-gdoor"><span><b>Ведёте занятия у студентов?</b> Соберите группу: студенты входят по коду и сдают задания, Алёша проверяет каждую работу по критериям, вы видите всё в одной таблице. Для участников от 18 лет.</span><a class="v6b is-soft v6-btn-lg" href="#group" data-kd-group="${from}">Собрать группу</a></div>`;
  function catChips() {
    const chip = (k, v, t) => `<button type="button" data-kd-cat="${k}" data-v="${esc(v)}" aria-pressed="${CAT[k] === v}">${esc(t)}</button>`;
    document.getElementById('kd-cat-g').innerHTML = K.audiences.map((a) => chip('a', a.id, a.tab)).join('');
    const sw = document.getElementById('kd-cat-w');
    document.getElementById('kd-cat-wrap').hidden = CAT.a !== 'work';
    sw.innerHTML = WORKROLES.map(([w, n]) => chip('w', w, n)).join('');
    document.getElementById('kd-cat-v').innerHTML = chip('v', 'all', 'Всё') + K.verbs.map((x) => chip('v', x.id, x.title)).join('');
    document.getElementById('kd-cat-l').innerHTML = LEVELS.map(([l, t]) => chip('l', l, t)).join('');
    const pb = document.getElementById('kd-cat-p'); if (pb) pb.innerHTML = presetTiles(CAT.p);
    document.querySelectorAll('#kd-cat-l [data-v]').forEach((b) => { b.disabled = b.dataset.v !== 'all' && !CARDS.some((c) => !c.gap && c.lv === b.dataset.v); });
  }
  // tasksPage() в v6.js рисует первый экран с поиском (#v6-ask-t) и зовёт catalog().
  function catalog(D, box, field) {
    build(D);
    if (CAT.v !== 'all' && !K.verbs.some((x) => x.id === CAT.v)) CAT.v = 'all'; // из адреса могло прийти что угодно
    if (CAT.p && !PRESET(CAT.p)) CAT.p = '';
    box.innerHTML = `<div class="kd-pres-h"><h2 class="v6-h2">Подборки</h2><p>С чего начать: готовые наборы заданий. Или настройте фильтры ниже.</p></div>
      <div class="kd-pres" id="kd-cat-p"></div>
      <div class="kd-fl"><span class="kd-fl-l">Для кого</span><div class="kd-chiprow" id="kd-cat-g"></div></div>
      <div class="kd-fl is-sub" id="kd-cat-wrap"><span class="kd-fl-l">Какая работа</span><div class="kd-chiprow" id="kd-cat-w"></div></div>
      <div class="kd-fl"><span class="kd-fl-l">Что сделать</span><div class="kd-chiprow" id="kd-cat-v"></div></div>
      <div class="kd-fl"><span class="kd-fl-l">Уровень</span><div class="kd-chiprow" id="kd-cat-l"></div></div>
      <div id="kd-cat-door"></div>
      <div class="kd-found"><span id="kd-cat-found"></span>${K.soon.length ? `<label><input type="checkbox" id="kd-cat-soon"${CAT.soon ? ' checked' : ''}> показать, что скоро</label>` : ''}</div>
      <div class="kd-grid kd-cat-grid" id="kd-cat-list"></div>`;
    catChips(); catList();
    // пришли с подборкой (с главной) — сразу к найденным заданиям
    if (CAT.p) setTimeout(() => scrollToEl(document.querySelector('.kd-found')), 0);
    if (document.getElementById('kd-cat-soon')) document.getElementById('kd-cat-soon').onchange = (ev) => { CAT.soon = ev.target.checked; catList(); };
    if (field) { field.value = CAT.q; field.addEventListener('input', () => { CAT.q = field.value; catList(); }); }
    if (!bound) { document.addEventListener('click', onClick); document.addEventListener('keydown', onKey); bound = true; }
  }
  function onCat(ev) {
    const b = ev.target.closest('[data-kd-cat]'); if (!b) return false;
    CAT[b.dataset.kdCat] = b.dataset.v; if (b.dataset.kdCat === 'a') CAT.w = 'all';
    track('kd-cat', { k: b.dataset.kdCat, v: b.dataset.v }); catChips(); catList(); return true;
  }
  // каталог с заранее выбранной аудиторией и направлением работы (страница «Для работы»)
  const catFor = (a, w) => { CAT.a = a || 'all'; CAT.w = w || 'all'; CAT.v = 'all'; CAT.l = 'all'; CAT.p = ''; };
  window.Koloda = { mount, catalog, catFor, catParse };
})();
