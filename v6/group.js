/* «Группа» (#group, #group-new, #group-new.<набор>, #group-demo, #group-<код>, #group-<код>.<N>, #group-t.<код>.<ключ>), с 05.12.2026.
   Преподаватель собирает группу из заданий с критериями (задания «Учёбы», карточки Справочника с практикой, вехи продавца),
   участники входят по коду под ником и сдают работы, Алёша проверяет по критериям на нашем сервере (/api/group).
   08.12 (группа v2): пример с вымышленной группой, готовые наборы, создание в два шага, срок сдачи, экран ссылок после создания,
   «Вернуть с комментарием» и «Зачесть», выгрузка таблицы в CSV для Excel.
   08.12 вечер, по тесту: наверх после смены экрана, у задания участника свой адрес #group-<код>.<N> (кнопка «Назад» не уводит из группы),
   черновик работы сохраняется в браузере, на шаге 2 задания набора первыми, остальные свёрнуты.
   Только для взрослых. Грузится из v6.js по требованию (V6.openX) и регистрируется через V6.ext. */
(function () {
  'use strict';
  const API = (typeof ALESHA_API === 'string' ? ALESHA_API : '/api/alesha').replace(/\/alesha$/, '/group');
  const KS = 'v6-group', KT = 'v6-group-t'; // участник: { код: { token, nick } }; преподаватель: [{ code, key, name }]
  let C = null, box = null, e = null;
  const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (_) { return d; } };
  const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const site = () => location.origin + location.pathname;
  const call = (body) => fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => r.json().catch(() => ({})).then((j) => (r.ok ? j : Promise.reject(new Error(j.error || 'Сервер не ответил. Попробуйте ещё раз.')))));
  const plural = (n, a, b, c) => C.plural(n, a, b, c);
  const go = (arg) => { V6.openX('group', arg || '', 'group'); };
  const MAX_TASKS = 12;
  const top = () => { try { window.scrollTo(0, 0); } catch (_) {} };
  const KD = 'v6-group-draft'; // черновики работ: { 'код|задание': текст }, живут в этом браузере до сдачи
  const draft = (k, v) => { const d = jget(KD, {}); if (v === undefined) return d[k] || ''; if (v) d[k] = v.slice(0, 6000); else delete d[k]; jset(KD, d); return v; };

  // готовые наборы: id заданий те же, что в каталоге сервера (lib/groups.mjs → catalog)
  const SETS = [
    { id: 'kurs', title: 'Курсовая и защита', name: 'Курсовая', ids: ['unit:u-study-coursework', 'unit:u-study-ai-rules', 'unit:u-study-defense'] },
    { id: 'sess', title: 'Сессия без паники', name: 'Подготовка к сессии', ids: ['unit:u-study-exam-plan', 'unit:u-study-lecture-notes', 'unit:u-study-quiz', 'unit:u-study-explain'] },
    { id: 'mkt', title: 'Маркетинг: основы', name: 'Маркетинг', ids: ['fw:aida', 'fw:jtbd', 'fw:stp', 'fw:unit-economics-sku'] },
  ];

  // задания с критериями — те же, что знает сервер (lib/groups.mjs → catalog)
  function catalog() {
    const out = [];
    // 07.12: задания «Учёбы» первыми — группу чаще собирают преподаватели
    (C.D.units || []).forEach((u) => { if (u.gate && (u.gate.rubric || []).length) out.push({ id: 'unit:' + u.id, title: u.title, task: u.gate.task, rubric: u.gate.rubric, group: 'Учёба с ИИ' }); });
    (C.D.fw || []).forEach((c) => { if (c.gate && (c.gate.rubric || []).length) out.push({ id: 'fw:' + c.id, title: c.title, task: c.gate.task, rubric: c.gate.rubric, group: c.group || 'Справочник' }); });
    const seller = ((C.D.paths || {}).rolePaths || []).find((r) => r.id === 'seller');
    (seller ? seller.stages : []).forEach((st, i) => { const m = st.milestone; if (m && (m.rubric || []).length) out.push({ id: 'veha:seller-' + (i + 1), title: 'Веха: ' + m.title, task: m.gives || m.title, rubric: m.rubric, group: 'Путь продавца' }); });
    return out;
  }
  const sets = (cat) => SETS.map((s) => Object.assign({}, s, { ids: s.ids.filter((id) => cat.some((t) => t.id === id)) })).filter((s) => s.ids.length);

  // срок сдачи: «YYYY-MM-DD», конец дня по времени браузера
  const dueEnd = (due) => (due ? new Date(due + 'T23:59:59').getTime() : NaN);
  const dueText = (due) => { const t = dueEnd(due); return Number.isFinite(t) ? new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : ''; };
  const daysLeft = (due) => Math.ceil((dueEnd(due) - Date.now()) / 86400000);
  const late = (w, due) => Number.isFinite(dueEnd(due)) && Date.parse(w.at) > dueEnd(due);
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  const crumbs = (last) => `<nav class="v6-crumbs" aria-label="Где вы"><a href="#group" onclick="V6.openX('group','','crumbs'); return false;">Группа</a>${last ? `<span>/</span><span>${e(last)}</span>` : ''}</nav>`;
  const head = (eyebrow, h1, lead) => `<section class="v6x-head"><span class="v6-eyebrow">${e(eyebrow)}</span><h1 class="v6-d">${e(h1)}</h1>${lead ? `<p class="v6-lead">${lead}</p>` : ''}</section>`;
  const msg = (el, t, ok) => { if (el) { el.textContent = t; el.classList.toggle('is-bad', !ok); } };
  const mins = (ms) => Math.round(ms / 60000);
  const copyBtn = (text, label, soft) => `<button type="button" class="v6b ${soft === false ? '' : 'is-soft '}is-sm" data-copy="${e(text)}">${e(label || 'Скопировать')}</button>`;
  function wireCopy(root) {
    root.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => { const t = b.dataset.copy, was = b.textContent;
      const done = () => { b.textContent = 'Скопировано'; setTimeout(() => { b.textContent = was; }, 1600); };
      try { navigator.clipboard.writeText(t).then(done, () => { b.textContent = 'Скопируйте вручную'; }); } catch (_) { b.textContent = 'Скопируйте вручную'; } }; });
  }
  const setCard = (s, cat, tail) => `<button type="button" class="v6gr-set" data-set="${e(s.id)}"><b>${e(s.title)}</b><span class="v6-meta">${s.ids.map((id) => e((cat.find((t) => t.id === id) || {}).title || id)).join(' · ')}</span><span class="v6gr-set-n">${s.ids.length} ${plural(s.ids.length, 'задание', 'задания', 'заданий')}${tail || ''}</span></button>`;
  const wireSets = (root) => root.querySelectorAll('[data-set]').forEach((b) => { b.onclick = () => go('new.' + b.dataset.set); });

  // ---------- вход ----------
  function landing() {
    const mine = Object.entries(jget(KS, {})), taught = jget(KT, []);
    const cat = catalog();
    // 07.12: группа для преподавателей вузов и курсов и для руководителей команд; школьников не берём (18+)
    box.innerHTML = `<section class="v6gr-hero">
        <div>${head('Для преподавателей вузов, курсов и руководителей команд · бесплатно', 'Группа', 'Дайте студентам задания с ИИ и получите все работы в одной таблице. Алёша проверяет каждую по критериям, вы решаете, что зачесть и что вернуть.')}
          <span class="v6-btns"><button type="button" class="v6b is-accent" data-go="new">Создать группу</button><button type="button" class="v6b is-soft" data-go="demo">Посмотреть на примере</button></span>
          <p class="v6-meta">Без регистрации. Создание занимает 2 минуты. Участникам должно быть 18: школьников и студентов колледжей младше 18 в группу не зовите.</p></div>
        <form class="v6x-card v6gr-join" id="v6gr-join"><h2 class="v6x-h3">Меня позвали в группу</h2><label><span class="v6-meta">Код из 7 знаков</span><input name="code" maxlength="7" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="например, k7mx2pq" required></label>
          <span class="v6-btns"><button class="v6b" type="submit">Войти</button></span><p class="v6-meta">Обычно преподаватель присылает ссылку: по ней код вводить не нужно.</p><p class="v6-meta v6gr-msg" role="status"></p></form></section>
      ${mine.length || taught.length ? `<section class="v6-sec v6gr-mine"><h2 class="v6-h2">Ваши группы</h2><div class="v6gr-list">
        ${taught.map((t) => `<a class="v6gr-row" href="#group-t.${e(t.code)}"><b>${e(t.name || 'Группа ' + t.code)}</b><span class="v6-meta">вы преподаватель · код ${e(t.code)}</span></a>`).join('')}
        ${mine.map(([code, m]) => `<a class="v6gr-row" href="#group-${e(code)}"><b>${e(m.name || 'Группа ' + code)}</b><span class="v6-meta">вы участник · ${e(m.nick)}</span></a>`).join('')}</div></section>` : ''}
      <section class="v6-sec"><h2 class="v6-h2">Готовые наборы</h2><div class="v6gr-sets">${sets(cat).map((s) => setCard(s, cat, ' · собрать группу')).join('')}</div></section>
      <section class="v6-sec"><h2 class="v6-h2">Как это работает</h2><ol class="v6gr-how">
        <li class="v6x-card"><b>1. Выберите задания</b><span>Готовый набор или свои, до 12. У каждого задания 3–5 критериев, по ним проверяет Алёша.</span></li>
        <li class="v6x-card"><b>2. Отправьте ссылку</b><span>Студенты входят под ником, без регистрации, и сдают работы до срока.</span></li>
        <li class="v6x-card"><b>3. Смотрите таблицу</b><span>Зачтите, поправьте балл или верните с комментарием. Таблица скачивается для Excel.</span></li></ol></section>`;
    box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
    wireSets(box);
    const j = box.querySelector('#v6gr-join');
    j.onsubmit = (ev) => { ev.preventDefault(); const code = j.code.value.trim().toLowerCase(); if (!/^[a-z0-9]{7}$/.test(code)) { msg(j.querySelector('.v6gr-msg'), 'В коде 7 знаков: латинские буквы и цифры.'); return; } go(code); };
  }

  // ---------- создание: шаг 1, набор ----------
  function newStep1() {
    const cat = catalog();
    box.innerHTML = crumbs('Новая группа') + head('Создание группы · шаг 1 из 2', 'С чего начнём?', '') + `
      <section class="v6-sec"><div class="v6gr-sets">${sets(cat).map((s) => setCard(s, cat)).join('')}
        <button type="button" class="v6gr-set is-own" data-set="own"><b>Свои задания</b><span class="v6-meta">Выбрать из ${cat.length} ${plural(cat.length, 'задания', 'заданий', 'заданий')} с критериями</span></button></div></section>`;
    wireSets(box);
  }

  // ---------- создание: шаг 2, задания, название, срок ----------
  function newStep2(setId) {
    const cat = catalog(); const st = sets(cat).find((s) => s.id === setId);
    const picked = new Set(st ? st.ids : []);
    const groups = [...new Set(cat.map((t) => t.group))];
    const pt = (t) => `<label class="v6gr-pt"><input type="checkbox" name="task" value="${e(t.id)}"${picked.has(t.id) ? ' checked' : ''}><span><b>${e(t.title)}</b><span class="v6-meta">${t.rubric.length} ${plural(t.rubric.length, 'критерий', 'критерия', 'критериев')}</span></span></label>`;
    const groupsHtml = (keep) => groups.map((g) => { const ts = cat.filter((t) => t.group === g && keep(t)); return ts.length ? `<h2 class="v6x-h3 v6gr-tg">${e(g)}</h2><div class="v6gr-pick">${ts.map(pt).join('')}</div>` : ''; }).join('');
    box.innerHTML = crumbs('Новая группа') + head('Создание группы · шаг 2 из 2', st ? st.title : 'Свои задания', '') + `
      <section class="v6-sec v6gr-new">
        <div class="v6gr-pickcol"><p class="v6-meta" id="v6gr-cnt" role="status"></p>
          ${st ? `<h2 class="v6x-h3 v6gr-tg">В наборе</h2><div class="v6gr-pick">${cat.filter((t) => picked.has(t.id)).map(pt).join('')}</div>
          <details class="v6gr-more"><summary>Добавить другие задания (${cat.length - picked.size})</summary>${groupsHtml((t) => !picked.has(t.id))}</details>` : groupsHtml(() => true)}</div>
        <form class="v6x-card v6gr-side" id="v6gr-new">
          <label><span class="v6-meta">Название группы</span><input name="name" maxlength="80" value="${e(st ? st.name : '')}" placeholder="Курсовая, 3 курс" required></label>
          <label><span class="v6-meta">Сдать до</span><input name="due" type="date" min="${today()}"></label>
          <p class="v6-meta">Можно оставить пустым. После срока сдать ещё можно, в таблице будет пометка «после срока».</p>
          <label class="v6gr-chk"><input type="checkbox" name="adult"><span>Участникам есть 18. Работы школьников в ИИ не загружаем</span></label>
          <label class="v6gr-chk"><input type="checkbox" name="consent"><span>Даю согласие на обработку данных группы по <a href="privacy/" target="_blank" rel="noopener">политике обработки данных</a>: работы хранятся на нашем сервере в России до удаления группы, не дольше 12 месяцев без действий</span></label>
          <span class="v6-btns"><button class="v6b is-accent" type="submit">Создать группу</button></span>
          <button type="button" class="v6-link" data-back>Другой набор</button><p class="v6-meta v6gr-msg" role="status"></p></form></section>`;
    const f = box.querySelector('#v6gr-new'), m = f.querySelector('.v6gr-msg');
    const boxes = [...box.querySelectorAll('[name=task]')];
    const count = () => { const n = boxes.filter((x) => x.checked).length; box.querySelector('#v6gr-cnt').textContent = `Выбрано ${n} из ${MAX_TASKS}. Нажмите на задание, чтобы добавить или убрать.`;
      boxes.forEach((x) => x.closest('.v6gr-pt').classList.toggle('is-on', x.checked)); };
    boxes.forEach((x) => { x.onchange = () => { if (boxes.filter((y) => y.checked).length > MAX_TASKS) { x.checked = false; msg(m, `Не больше ${MAX_TASKS} заданий в группе.`); } else if (/Не больше/.test(m.textContent)) msg(m, '', true); count(); }; });
    count();
    f.querySelector('[data-back]').onclick = () => go('new');
    f.onsubmit = (ev) => { ev.preventDefault(); const b = f.querySelector('[type=submit]');
      const tasks = boxes.filter((x) => x.checked).map((x) => x.value);
      if (!tasks.length) return msg(m, 'Выберите хотя бы одно задание.');
      if (!f.adult.checked) return msg(m, 'Отметьте, что участникам есть 18: иначе группу создать нельзя.');
      if (!f.consent.checked) return msg(m, 'Отметьте согласие на обработку данных.');
      b.disabled = true; msg(m, 'Создаём…', true);
      const name = f.name.value.trim();
      call({ a: 'create', name, tasks, due: f.due.value || '', adult: true, consent: true }).then((r) => {
        const t = jget(KT, []); t.unshift({ code: r.code, key: r.key, name }); jset(KT, t.slice(0, 20));
        C.track('group-create', { tasks: tasks.length, set: setId, due: f.due.value ? 1 : 0 });
        history.replaceState(null, '', '#group-t.' + r.code); // ключ в адрес не кладём
        created(r.code, r.key, name);
      }).catch((err) => { b.disabled = false; msg(m, err.message); }); };
  }

  // ---------- ссылки сразу после создания ----------
  const tgShare = (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  const mailTo = (subj, body) => `mailto:?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
  function keepCard(code, key, name) {
    const tlink = site() + '#group-t.' + code + '.' + key;
    return `<div class="v6x-card v6gr-keep"><h2 class="v6x-h3">Ваша ссылка преподавателя</h2>
      <p>Только по ней открывается таблица с работами. Восстановить её нельзя: сохраните сейчас, лучше в двух местах.</p>
      <p class="v6gr-url v6gr-box">${e(tlink)}</p>
      <span class="v6-btns">${copyBtn(tlink, 'Скопировать', false)}
        <a class="v6b is-soft is-sm" href="${e(tgShare(tlink, 'Ссылка преподавателя группы «' + name + '». Не пересылайте её студентам.'))}" target="_blank" rel="noopener">Отправить себе в Телеграм</a>
        <a class="v6b is-soft is-sm" href="${e(mailTo('Группа «' + name + '»: ссылка преподавателя', 'Таблица с работами группы открывается по этой ссылке. Не пересылайте её студентам.\n\n' + tlink))}">Отправить себе на почту</a></span></div>`;
  }
  function created(code, key, name) {
    const link = site() + '#group-' + code;
    box.innerHTML = crumbs(name) + head('Группа создана', name, '') + `
      <section class="v6-sec v6gr-made">
        <div class="v6x-card"><h2 class="v6x-h3">Для студентов</h2><p class="v6-meta">Код группы</p><p class="v6gr-big">${e(code)}</p>
          <p class="v6gr-url">${e(link)}</p><span class="v6-btns">${copyBtn(link, 'Скопировать ссылку', false)}</span></div>
        ${keepCard(code, key, name)}</section>
      <p><button type="button" class="v6b" data-open>Открыть таблицу группы</button></p>`;
    wireCopy(box); top(); const h1 = box.querySelector('h1'); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    box.querySelector('[data-open]').onclick = () => { top(); teacherView(code, key); };
  }

  // ---------- участник ----------
  function participant(code, n) {
    const all = jget(KS, {}), me = all[code];
    if (!me || !me.token) return joinForm(code);
    box.innerHTML = crumbs('') + '<p class="v6-lead">Загружается…</p>';
    call({ a: 'me', code, token: me.token }).then((r) => { all[code] = Object.assign(me, { name: r.group.name }); jset(KS, all); const t = n && r.group.tasks[n - 1]; if (t) pTask(code, r, t.id); else pList(code, r); })
      .catch((err) => { if (/заново|не найдена/.test(err.message)) { delete all[code]; jset(KS, all); } box.innerHTML = crumbs('') + `<p class="v6-lead">${e(err.message)}</p><p><a class="v6-link" href="#group" onclick="V6.openX('group'); return false;">К группам</a></p>`; });
  }
  function joinForm(code) {
    box.innerHTML = crumbs('Вход') + head('Код ' + code, 'Вход в группу', 'Напишите, как вас подписать: так вас увидит преподаватель. Регистрация не нужна, вход запомнит этот браузер.') + `
      <form class="v6x-card v6gr-narrow" id="v6gr-in"><label><span class="v6-meta">Имя в группе</span><input name="nick" maxlength="40" placeholder="Например, Маша К." autocomplete="name" required></label>
        <label class="v6gr-chk"><input type="checkbox" name="consent"><span>Мне есть 18, даю согласие на обработку имени и работ по <a href="privacy/" target="_blank" rel="noopener">политике обработки данных</a>: их увидит преподаватель группы, проверяет Алёша на сервере в России</span></label>
        <span class="v6-btns"><button class="v6b is-accent" type="submit">Войти</button></span><p class="v6-meta v6gr-msg" role="status"></p></form>`;
    const f = box.querySelector('#v6gr-in'); f.nick.focus();
    f.onsubmit = (ev) => { ev.preventDefault(); const m = f.querySelector('.v6gr-msg'); if (!f.consent.checked) return msg(m, 'Отметьте согласие: без него войти нельзя.');
      call({ a: 'join', code, nick: f.nick.value, consent: true }).then((r) => { const all = jget(KS, {}); all[code] = { token: r.token, nick: r.me.nick, name: r.group.name }; jset(KS, all); C.track('group-join', {}); participant(code); })
        .catch((err) => msg(m, err.message)); };
  }
  const status = (w, due) => (!w ? ['', due ? 'не сдано · до ' + dueText(due) : 'не сдано'] : w.retry ? ['is-retry', 'вернули на доработку'] : w.passed ? ['is-ok', `зачтено · ${w.total} из ${w.max}`] : ['is-part', `${w.total} из ${w.max} · доработать`]);
  function pList(code, r) {
    const W = {}; (r.works || []).forEach((w) => { W[w.task] = w; });
    const done = r.group.tasks.filter((t) => W[t.id] && W[t.id].passed && !W[t.id].retry).length;
    const due = r.group.due;
    box.innerHTML = crumbs(r.group.name) + head(`Вы: ${r.me.nick} · зачтено ${done} из ${r.group.tasks.length}${due ? ' · сдать до ' + dueText(due) : ''}`, r.group.name, 'Выберите задание, сделайте его в своём чат-ИИ или в документе и вставьте результат. Алёша проверит по критериям, преподаватель увидит работу и баллы.') + `
      <section class="v6-sec"><div class="v6gr-list">${r.group.tasks.map((t) => { const w = W[t.id], s = status(w, due); return `<button type="button" class="v6gr-row${w && w.retry ? ' is-back' : ''}" data-t="${e(t.id)}"><b>${e(t.title)}</b><span class="v6-meta">${w && w.retry && w.comment ? 'Преподаватель: ' + e(w.comment) : e(t.task)}</span><span class="v6gr-st ${s[0]}">${e(s[1])}</span></button>`; }).join('')}</div></section>`;
    box.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => go(code + '.' + (r.group.tasks.findIndex((x) => x.id === b.dataset.t) + 1)); });
  }
  const crit = (t, w, i) => { const c = w && w.result.criteria[i]; const s = w ? w.scores[i] : null; const tch = w && w.teacher && Number.isInteger(w.teacher[i]);
    return `<li class="v6gr-c"><span class="v6gr-sc s${s == null ? 'x' : s}">${s == null ? '' : s + '/2'}</span><span><b>${e(t.rubric[i].criterion)}</b>${t.rubric[i].must ? '' : ' <span class="v6-meta">(по желанию)</span>'}
      ${c && c.quote ? `<q>${e(c.quote)}</q>` : ''}${c && c.tip && !tch ? `<span class="v6gr-tip">${e(c.tip)}</span>` : ''}${tch ? '<span class="v6-meta">Балл поставил преподаватель.</span>' : ''}</span></li>`; };
  function result(t, w) {
    return `<div class="v6gr-res ${w.passed ? 'is-ok' : ''}" tabindex="-1"><p class="v6gr-rh">${w.passed ? 'Зачтено' : 'Пока не зачтено'} · ${w.total} из ${w.max}</p>${w.accepted ? '<p>Зачёл преподаватель.</p>' : w.result.summary ? `<p>${e(w.result.summary)}</p>` : ''}
      <ol class="v6gr-cl">${t.rubric.map((_, i) => crit(t, w, i)).join('')}</ol>${w.passed ? '' : '<p class="v6-meta">Пересдать можно, когда преподаватель вернёт работу на доработку. Напишите ему, когда доработаете.</p>'}</div>`;
  }
  // 07.12: где лежат шаги и готовый запрос для ИИ — участник открывает их в новой вкладке и не теряет форму сдачи
  function howTo(id) {
    const m = /^(unit|fw|veha):(.+)$/.exec(id); if (!m) return '';
    const fw = m[1] === 'fw' && (C.D.fw || []).find((c) => c.id === m[2]);
    const href = m[1] === 'unit' ? '#unit-' + m[2] : m[1] === 'veha' ? '#path-seller' : fw && fw.full ? '/metody/' + m[2] + '.html' : '#fw-' + m[2];
    const label = m[1] === 'unit' ? 'Как сделать: шаги и готовый запрос для ИИ' : m[1] === 'veha' ? 'Этот этап на пути продавца' : 'Как устроен метод и пример';
    return `<br><a class="v6-link" href="${e(href)}" target="_blank" rel="noopener">${label} →</a>`;
  }
  function pTask(code, r, id) {
    const t = r.group.tasks.find((x) => x.id === id); const w = (r.works || []).find((x) => x.task === id); const me = jget(KS, {})[code];
    const open = !w || w.retry; const opened = Date.now(); let pasted = false;
    box.innerHTML = crumbs(r.group.name) + head(r.group.name, t.title, e(t.task) + howTo(id)) + `
      <section class="v6-sec v6gr-task">${w && w.retry && w.comment ? `<p class="v6gr-note"><b>Преподаватель:</b> ${e(w.comment)}</p>` : ''}
      <div class="v6x-card"><h2 class="v6x-h3">Критерии</h2><ol class="v6gr-cl is-plain">${t.rubric.map((c) => `<li>${e(c.criterion)}${c.must ? '' : ' <span class="v6-meta">(по желанию)</span>'}</li>`).join('')}</ol></div>
      ${open ? `<form class="v6x-card" id="v6gr-sub"><label><span class="v6-meta">Ваша работа${w ? ` · попытка ${w.attempt + 1}` : ''}${r.group.due ? ' · сдать до ' + dueText(r.group.due) : ''}</span><textarea name="text" rows="12" maxlength="6000" placeholder="Вставьте сюда работу: таблицу текстом, расчёт, выводы"></textarea></label>
        <p class="v6-meta">Сдать можно один раз, снова — только если преподаватель вернёт работу. Проверка займёт до минуты. Черновик сохраняется в этом браузере.</p>
        <span class="v6-btns"><button class="v6b is-accent" type="submit">Сдать на проверку</button><button type="button" class="v6-link" data-back>К заданиям</button></span><p class="v6-meta v6gr-msg" role="status"></p></form>` : ''}
      <div id="v6gr-out">${w && !w.retry ? result(t, w) : ''}</div>${open ? '' : '<p><button type="button" class="v6-link" data-back>К заданиям</button></p>'}</section>`;
    box.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => go(code); });
    const f = box.querySelector('#v6gr-sub'); if (!f) return;
    const dk = code + '|' + id;
    f.text.value = draft(dk) || (w && w.retry ? w.text || '' : ''); // черновик, иначе прошлый текст возвращённой работы
    f.text.addEventListener('input', () => draft(dk, f.text.value));
    f.text.addEventListener('paste', () => { if (!f.text.value.trim()) pasted = true; });
    f.onsubmit = (ev) => { ev.preventDefault(); const m = f.querySelector('.v6gr-msg'), b = f.querySelector('[type=submit]');
      if (!f.text.value.trim()) return msg(m, 'Вставьте работу.');
      b.disabled = true; msg(m, 'Алёша проверяет по критериям…', true);
      call({ a: 'submit', code, token: me.token, task: id, text: f.text.value, pasted, ms: Date.now() - opened }).then((x) => {
        C.track('group-submit', { passed: x.work.passed }); draft(dk, ''); f.remove(); const nt = box.querySelector('.v6gr-note'); if (nt) nt.remove();
        const o = box.querySelector('#v6gr-out'); o.innerHTML = result(t, x.work); o.firstChild.focus();
        r.works = (r.works || []).filter((y) => y.task !== id).concat(x.work);
      }).catch((err) => { b.disabled = false; msg(m, err.message); }); };
  }

  // ---------- преподаватель ----------
  const FLAG = {
    pasted: 'Вставлено целиком. Это не обман: часто работу пишут в документе. Но если таких много, спросите участника, как он работал.',
    short: 'Работа заметно короче, чем нужно для критериев. Стоит открыть и посмотреть самим.',
    fast: 'Между открытием задания и сдачей прошло очень мало времени.',
  };
  const flagsOf = (w) => (w.accepted || w.retry ? [] : [w.pasted && 'pasted', (w.result.flags || []).some((f) => f.k === 'short') && 'short', !w.pasted && w.ms && w.ms < 120000 && 'fast'].filter(Boolean));
  const cellOf = (w) => (w.retry ? ['is-retry', 'вернули'] : w.passed ? ['is-ok', `${w.total}/${w.max}`] : ['is-part', `${w.total}/${w.max}`]);
  function teacherView(code, key) {
    box.innerHTML = crumbs('Таблица') + '<p class="v6-lead">Загружается…</p>';
    call({ a: 'panel', code, key }).then((r) => panel(code, key, r)).catch((err) => {
      if (/не найдена|неверна/.test(err.message)) jset(KT, jget(KT, []).filter((x) => x.code !== code)); // не держим в «Ваших группах» то, чего нет
      box.innerHTML = crumbs('Таблица') + `<p class="v6-lead">${e(err.message)}</p><p><a class="v6-link" href="#group" onclick="V6.openX('group'); return false;">К группам</a></p>`; });
  }

  // выгрузка: одна строка на работу, «;» и BOM — так русский Excel открывает файл без мастера импорта
  function csv(r) {
    const q = (v) => { const s = String(v == null ? '' : v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const rows = [['Участник', 'Задание', 'Баллы', 'Из', 'Статус', 'Сдано', 'После срока', 'Попытка', 'Комментарий преподавателя']];
    r.people.forEach((p) => r.group.tasks.forEach((t) => { const w = r.works.find((x) => x.pid === p.id && x.task === t.id);
      rows.push(w ? [p.nick, t.title, w.total, w.max, w.retry ? 'вернули на доработку' : w.passed ? 'зачтено' : 'не зачтено', new Date(w.at).toLocaleString('ru-RU').replace(',', ''), late(w, r.group.due) ? 'да' : '', w.attempt, w.comment || '']
        : [p.nick, t.title, '', '', 'не сдано', '', '', '', '']); }));
    const blob = new Blob(['﻿' + rows.map((x) => x.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (r.group.name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'группа') + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  // действия преподавателя: на сервер или, в примере, только в памяти страницы
  function act(ctx, body) {
    if (!ctx.demo) return call(Object.assign({ code: ctx.code, key: ctx.key }, body));
    const w = ctx.r.works.find((x) => x.pid === body.pid && x.task === body.task); const t = ctx.r.group.tasks.find((x) => x.id === body.task);
    if (body.a === 'override') { w.teacher = w.teacher || []; w.teacher[body.n] = body.score; }
    if (body.a === 'retry') { w.retry = true; w.accepted = false; w.comment = body.comment || ''; }
    if (body.a === 'accept') { w.accepted = true; w.retry = false; w.comment = ''; }
    w.scores = w.result.criteria.map((c, i) => (w.teacher && Number.isInteger(w.teacher[i]) ? w.teacher[i] : c.score));
    w.total = w.scores.reduce((a, b) => a + b, 0); w.passed = w.accepted || t.rubric.every((c, i) => !c.must || w.scores[i] === 2);
    return Promise.resolve({ ok: true, work: w });
  }

  function panel(code, key, r, open, demo) {
    const ctx = { code, key, r, demo: !!demo };
    if (!demo) jset(KT, jget(KT, []).map((x) => (x.code === code ? { code, key, name: r.group.name } : x)));
    const W = {}; r.works.forEach((w) => { W[w.pid + '|' + w.task] = w; });
    const link = site() + '#group-' + code, due = r.group.due;
    const look = r.works.filter((w) => flagsOf(w).length).length, back = r.works.filter((w) => w.retry).length;
    const cell = (p, tk) => { const w = W[p.id + '|' + tk.id]; if (!w) return '<td><span class="v6-meta">не сдано</span></td>';
      const fl = flagsOf(w), c = cellOf(w), lt = late(w, due);
      return `<td><button type="button" class="v6gr-cell ${c[0]}" data-w="${e(p.id)}|${e(tk.id)}" aria-label="${e(p.nick)}, ${e(tk.title)}: ${e(c[1])}${lt ? ', после срока' : ''}">${e(c[1])}${fl.length ? '<i aria-hidden="true">!</i>' : ''}</button>${lt ? '<span class="v6gr-late">после срока</span>' : ''}</td>`; };
    const dl = due ? daysLeft(due) : null;
    box.innerHTML = (demo ? '' : crumbs(r.group.name)) + (demo ? `<div class="v6gr-demo"><span>Это пример: вымышленная группа. Нажимайте на ячейки, ничего не сломается и никуда не отправится.</span><button type="button" class="v6b is-accent is-sm" data-go="new">Создать свою группу</button></div>` : '') +
      head(`Таблица преподавателя · ${r.people.length} ${plural(r.people.length, 'участник', 'участника', 'участников')} · код ${code}`, r.group.name, '') + `
      ${r.people.length ? `<section class="v6-sec v6gr-stats">
        <div class="v6x-card"><b>${r.works.length}</b><span class="v6-meta">${plural(r.works.length, 'работа сдана', 'работы сданы', 'работ сдано')} из ${r.people.length * r.group.tasks.length}</span></div>
        <div class="v6x-card"><b>${look}</b><span class="v6-meta">стоит посмотреть самим</span></div>
        <div class="v6x-card"><b>${back}</b><span class="v6-meta">вернули на доработку</span></div>
        ${due ? `<div class="v6x-card"><b>${e(dueText(due))}</b><span class="v6-meta">${dl > 0 ? `срок, ${plural(dl, 'остался', 'осталось', 'осталось')} ${dl} ${plural(dl, 'день', 'дня', 'дней')}` : dl === 0 ? 'срок сегодня' : 'срок прошёл'}</span></div>` : ''}</section>` : ''}
      <section class="v6-sec v6gr-tools"><span class="v6-btns"><button type="button" class="v6b is-soft is-sm" data-csv>Скачать таблицу для Excel</button>${demo ? '' : copyBtn(link, 'Ссылка для студентов') + '<button type="button" class="v6b is-soft is-sm" data-reload>Обновить</button>'}</span></section>
      <section class="v6-sec">${r.people.length ? `${r.group.tasks.length > 1 ? '<p class="v6-meta v6gr-swipe">Таблицу можно листать вбок</p>' : ''}<div class="v6gr-tw"><table class="v6gr-t"><thead><tr><th scope="col">Участник</th>${r.group.tasks.map((x) => `<th scope="col">${e(x.title)}</th>`).join('')}</tr></thead>
        <tbody>${r.people.map((p) => `<tr><th scope="row">${e(p.nick)}</th>${r.group.tasks.map((x) => cell(p, x)).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="v6-meta v6gr-leg"><span class="v6gr-cell is-ok">8/8</span> зачтено <span class="v6gr-cell is-part">5/8</span> не зачтено <span class="v6gr-cell is-ok">8/8<i>!</i></span> стоит посмотреть самим <span class="v6gr-cell is-retry">вернули</span> ждём пересдачу</p>`
        : '<p class="v6-lead">Пока никто не вошёл. Отправьте ссылку участникам, они появятся здесь.</p>'}</section>
      <div id="v6gr-work"></div>
      ${demo ? '' : `<section class="v6-sec v6gr-share v6x-card"><p class="v6gr-code">Код группы <b>${e(code)}</b></p><p>Ссылка для студентов: <span class="v6gr-url">${e(link)}</span></p><span class="v6-btns">${copyBtn(link, 'Скопировать ссылку для студентов')}</span></section>
      ${keepCard(code, key, r.group.name)}
      <section class="v6-sec v6gr-del"><button type="button" class="v6-link" data-del>Удалить группу</button></section>`}`;
    wireCopy(box);
    box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
    box.querySelector('[data-csv]').onclick = () => { csv(r); C.track('group-csv', { demo: demo ? 1 : 0 }); };
    const rl = box.querySelector('[data-reload]'); if (rl) rl.onclick = () => teacherView(code, key);
    box.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => work(ctx, b.dataset.w); });
    const del = box.querySelector('[data-del]');
    if (del) del.onclick = () => { if (del.dataset.sure) { call({ a: 'delete', code, key }).then(() => { jset(KT, jget(KT, []).filter((x) => x.code !== code)); go(''); }).catch((err) => { del.textContent = err.message; }); return; }
      del.dataset.sure = '1'; del.textContent = 'Точно удалить? Все работы пропадут. Нажмите ещё раз'; };
    if (open) work(ctx, open);
  }
  function work(ctx, wid) {
    const r = ctx.r; const [pid, tid] = wid.split('|'); const w = r.works.find((x) => x.pid === pid && x.task === tid); const t = r.group.tasks.find((x) => x.id === tid); const p = r.people.find((x) => x.id === pid);
    const out = box.querySelector('#v6gr-work'); const fl = flagsOf(w);
    const redraw = (x) => { if (x && x.work) r.works = r.works.map((y) => (y.pid === pid && y.task === tid ? Object.assign({ pid }, x.work) : y)); panel(ctx.code, ctx.key, r, wid, ctx.demo); };
    out.innerHTML = `<section class="v6-sec v6x-card v6gr-wk" tabindex="-1"><p class="v6-eyebrow">${e(p.nick)} · попытка ${w.attempt} · ${new Date(w.at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${w.ms ? ` · ${mins(w.ms) || 'меньше 1'} мин над заданием` : ''}${late(w, r.group.due) ? ' · после срока' : ''}</p>
      <h2 class="v6x-h3">${e(t.title)} · ${w.total} из ${w.max}${w.retry ? ' · вернули на доработку' : w.passed ? ' · зачтено' : ''}</h2>
      ${fl.map((k) => `<p class="v6gr-flag">${e(FLAG[k])}</p>`).join('')}
      ${w.retry && w.comment ? `<p class="v6gr-note"><b>Ваш комментарий:</b> ${e(w.comment)}</p>` : ''}
      <details class="v6gr-text"><summary>Текст работы</summary><pre>${e(w.text)}</pre></details>
      <ol class="v6gr-cl">${t.rubric.map((c, i) => { const a = w.result.criteria[i]; return `<li class="v6gr-c"><span class="v6gr-sc s${w.scores[i]}">${w.scores[i]}/2</span><span><b>${e(c.criterion)}</b>${a.quote ? `<q>${e(a.quote)}</q>` : ''}${a.tip ? `<span class="v6gr-tip">Алёша: ${e(a.tip)}</span>` : ''}
        <span class="v6gr-ov" role="group" aria-label="Поправить балл за критерий ${i + 1}">${[0, 1, 2].map((s) => `<button type="button" class="v6-pill" data-n="${i}" data-s="${s}" aria-pressed="${w.scores[i] === s}">${s}</button>`).join('')}${w.teacher && Number.isInteger(w.teacher[i]) ? '<span class="v6-meta">ваш балл, Алёша ставил ' + a.score + '</span>' : ''}</span></span></li>`; }).join('')}</ol>
      ${w.retry ? '<p class="v6-meta">Ждём пересдачу: студент видит ваш комментарий у задания.</p>' : `<label class="v6gr-cm"><span class="v6-meta">Комментарий студенту</span><textarea name="comment" rows="3" maxlength="600" placeholder="Что исправить. Студент увидит это рядом с заданием"></textarea></label>`}
      <span class="v6-btns">${w.retry ? '' : '<button type="button" class="v6b is-accent is-sm" data-back>Вернуть с комментарием</button>'}${w.passed && !w.retry ? '' : '<button type="button" class="v6b is-soft is-sm" data-ok>Зачесть</button>'}</span><p class="v6-meta v6gr-msg" role="status"></p></section>`;
    const sec = out.firstChild; sec.focus({ preventScroll: true }); sec.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const m = sec.querySelector('.v6gr-msg');
    sec.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => act(ctx, { a: 'override', pid, task: tid, n: Number(b.dataset.n), score: Number(b.dataset.s) })
      .then((x) => { C.track('group-override', {}); redraw(x); }).catch((err) => msg(m, err.message)); });
    const rb = sec.querySelector('[data-back]');
    if (rb) rb.onclick = () => { const cm = sec.querySelector('[name=comment]').value.trim();
      if (!cm) { msg(m, 'Напишите, что исправить: студент увидит это рядом с заданием.'); sec.querySelector('[name=comment]').focus(); return; } rb.disabled = true;
      act(ctx, { a: 'retry', pid, task: tid, comment: cm }).then(() => { w.retry = true; w.accepted = false; w.passed = false; w.comment = cm; C.track('group-return', { comment: cm ? 1 : 0 }); redraw(); })
        .catch((err) => { rb.disabled = false; msg(m, err.message); }); };
    const ok = sec.querySelector('[data-ok]');
    if (ok) ok.onclick = () => act(ctx, { a: 'accept', pid, task: tid }).then((x) => { C.track('group-accept', {}); redraw(x); }).catch((err) => msg(m, err.message));
  }

  // ---------- пример: вымышленная группа на наборе «Курсовая и защита», без сервера ----------
  function demo() {
    const cat = catalog(); const st = sets(cat).find((s) => s.id === 'kurs') || sets(cat)[0];
    const tasks = st.ids.map((id) => cat.find((t) => t.id === id));
    const due = new Date(Date.now() + 12 * 86400000); due.setMinutes(due.getMinutes() - due.getTimezoneOffset());
    const TIP = ['В работе этого не нашёл.', 'Частично: стоит раскрыть подробнее.', 'Есть, видно по тексту работы.'];
    const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();
    const mk = (pid, ti, scores, extra) => { const t = tasks[ti]; if (!t) return null; const sc = t.rubric.map((_, i) => (scores[i] == null ? 2 : scores[i]));
      const w = Object.assign({ pid, task: t.id, attempt: 1, at: ago(30 + ti * 20), ms: 34 * 60000, pasted: false, retry: false, accepted: false, comment: '', teacher: null,
        text: 'Пример работы. В настоящей группе здесь текст, который вставил студент: план, расчёт, выводы.',
        result: { summary: '', flags: [], criteria: sc.map((s) => ({ score: s, quote: '', tip: TIP[s] })) } }, extra || {});
      w.scores = sc.slice(); w.total = sc.reduce((a, b) => a + b, 0); w.max = t.rubric.length * 2; w.passed = t.rubric.every((c, i) => !c.must || sc[i] === 2);
      return w; };
    const r = { group: { code: 'primer1', name: 'Курсовая, 3 курс', due: due.toISOString().slice(0, 10), tasks },
      people: [{ id: 'p1', nick: 'Маша К.' }, { id: 'p2', nick: 'Тимур А.' }, { id: 'p3', nick: 'Лена С.' }, { id: 'p4', nick: 'Артём Б.' }],
      works: [mk('p1', 0, [2, 2, 2, 2, 1]), mk('p1', 1, []), mk('p1', 2, [2, 2, 1]), mk('p2', 0, [2, 1, 1, 0, 2]), mk('p2', 1, []),
        mk('p3', 0, [], { pasted: true, ms: 60000 })].filter(Boolean) };
    C.track('group-demo', {});
    panel('primer1', '', r, null, true);
  }

  function render(el, ctx) {
    C = ctx; box = el; e = ctx.esc;
    const a = ctx.arg || '';
    if (a === 'new') return newStep1();
    let m = /^new\.(kurs|sess|mkt|own)$/.exec(a); if (m) return newStep2(m[1]);
    if (a === 'demo') return demo();
    // ключ преподавателя: из ссылки сохраняем в браузер и убираем из адреса (не попадёт в историю, аналитику, на скриншот)
    m = /^t\.([a-z0-9]{7})\.([A-Za-z0-9_-]{16,64})$/.exec(a);
    if (m) { const t = jget(KT, []).filter((x) => x.code !== m[1]); t.unshift({ code: m[1], key: m[2], name: '' }); jset(KT, t.slice(0, 20));
      history.replaceState(null, '', '#group-t.' + m[1]); return teacherView(m[1], m[2]); }
    m = /^t\.([a-z0-9]{7})$/.exec(a);
    if (m) { const t = jget(KT, []).find((x) => x.code === m[1]); if (t) return teacherView(m[1], t.key);
      box.innerHTML = crumbs('Таблица') + '<p class="v6-lead">Этот браузер не знает ключ преподавателя. Откройте полную ссылку преподавателя, которую вы сохранили при создании группы.</p>'; return; }
    if (/^[a-z0-9]{7}$/.test(a)) return participant(a);
    m = /^([a-z0-9]{7})\.(\d{1,2})$/.exec(a); if (m) return participant(m[1], Number(m[2]));
    landing();
  }
  if (window.V6 && V6.ext) V6.ext('group', { render });
})();
