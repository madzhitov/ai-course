/* «Группа» (#group, #group-<код>, #group-t.<код>.<ключ>), с 05.12.2026.
   Преподаватель собирает группу из заданий с критериями (карточки Справочника с практикой и вехи продавца),
   участники входят по коду под ником и сдают работы, Алёша проверяет по критериям на нашем сервере (/api/group).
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
  const crumbs = (last) => `<nav class="v6-crumbs" aria-label="Где вы"><a href="#group" onclick="V6.openX('group','','crumbs'); return false;">Группа</a>${last ? `<span>/</span><span>${e(last)}</span>` : ''}</nav>`;
  const head = (eyebrow, h1, lead) => `<section class="v6x-head"><span class="v6-eyebrow">${e(eyebrow)}</span><h1 class="v6-d">${e(h1)}</h1>${lead ? `<p class="v6-lead">${lead}</p>` : ''}</section>`;
  const msg = (el, t, ok) => { if (el) { el.textContent = t; el.classList.toggle('is-bad', !ok); } };
  const mins = (ms) => Math.round(ms / 60000);
  const copyBtn = (text, label) => `<button type="button" class="v6b is-soft is-sm" data-copy="${e(text)}">${e(label || 'Скопировать')}</button>`;
  function wireCopy(root) {
    root.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => { const t = b.dataset.copy, was = b.textContent;
      const done = () => { b.textContent = 'Скопировано'; setTimeout(() => { b.textContent = was; }, 1600); };
      try { navigator.clipboard.writeText(t).then(done, () => { b.textContent = 'Скопируйте вручную'; }); } catch (_) { b.textContent = 'Скопируйте вручную'; } }; });
  }

  // ---------- вход: создать группу или войти по коду ----------
  function landing() {
    const mine = Object.entries(jget(KS, {})), taught = jget(KT, []);
    const cat = catalog(); const groups = [...new Set(cat.map((t) => t.group))];
    // 07.12: группа для преподавателей вузов и курсов и для руководителей команд; школьников не берём (18+)
    box.innerHTML = head('Для преподавателей и команд · бесплатно', 'Группа', 'Для преподавателя вуза или курсов и для руководителя команды. Соберите группу из заданий с критериями. Участники входят по коду, без регистрации, и сдают работы. Алёша проверяет каждую по критериям, вы видите всё в одной таблице и решаете сами.') + `
      ${mine.length || taught.length ? `<section class="v6-sec v6gr-mine"><h2 class="v6-h2">Ваши группы</h2><div class="v6gr-list">
        ${taught.map((t) => `<a class="v6gr-row" href="#group-t.${e(t.code)}"><b>${e(t.name)}</b><span class="v6-meta">вы преподаватель · код ${e(t.code)}</span></a>`).join('')}
        ${mine.map(([code, m]) => `<a class="v6gr-row" href="#group-${e(code)}"><b>${e(m.name || 'Группа ' + code)}</b><span class="v6-meta">вы участник · ${e(m.nick)}</span></a>`).join('')}</div></section>` : ''}
      <section class="v6-sec"><h2 class="v6-h2">Как это работает</h2><ol class="v6gr-how">
        <li class="v6x-card"><b>1. Соберите группу</b><span>Выберите до 12 заданий. Например, для курсовых: план курсовой и тренажёр к защите. Для курса по маркетингу: AIDA, JTBD и юнит-экономика.</span></li>
        <li class="v6x-card"><b>2. Отправьте код</b><span>Студенты открывают ссылку, вводят ник и сдают работы. Регистрация не нужна.</span></li>
        <li class="v6x-card"><b>3. Смотрите таблицу</b><span>Алёша ставит баллы по критериям сразу после сдачи. Вы правите балл, если не согласны, и разрешаете пересдачу.</span></li></ol>
        <p class="v6-meta">Участникам должно быть 18 лет. Школьников и студентов колледжей младше 18 в группу не зовите.</p></section>
      <section class="v6-sec v6gr-two">
        <form class="v6x-card v6gr-join" id="v6gr-join"><h2 class="v6x-h3">Меня позвали в группу</h2><label><span class="v6-meta">Код группы</span><input name="code" maxlength="7" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="например, k7mx2pq" required></label>
          <span class="v6-btns"><button class="v6b" type="submit">Войти</button></span><p class="v6-meta v6gr-msg" role="status"></p></form>
        <form class="v6x-card v6gr-new" id="v6gr-new"><h2 class="v6x-h3">Создать группу</h2>
          <label><span class="v6-meta">Название</span><input name="name" maxlength="80" placeholder="Отдел продаж, декабрь" required></label>
          <fieldset class="v6gr-tasks"><legend class="v6-meta">Задания (до 12). У каждого свои критерии, по ним проверяет Алёша</legend>
            ${groups.map((g) => `<p class="v6gr-tg">${e(g)}</p>${cat.filter((t) => t.group === g).map((t) => `<label class="v6gr-chk"><input type="checkbox" name="task" value="${e(t.id)}"><span><b>${e(t.title)}</b><span class="v6-meta">${e(t.task)} · ${t.rubric.length} ${plural(t.rubric.length, 'критерий', 'критерия', 'критериев')}</span></span></label>`).join('')}`).join('')}</fieldset>
          <label class="v6gr-chk"><input type="checkbox" name="adult"><span>Участникам есть 18. Работы школьников в ИИ не загружаем</span></label>
          <label class="v6gr-chk"><input type="checkbox" name="consent"><span>Согласен на обработку данных группы по <a href="privacy/" target="_blank" rel="noopener">политике обработки данных</a>: работы хранятся на нашем сервере в России до удаления группы, не дольше 12 месяцев без действий</span></label>
          <span class="v6-btns"><button class="v6b is-accent" type="submit">Создать группу</button></span><p class="v6-meta v6gr-msg" role="status"></p></form></section>`;
    const j = box.querySelector('#v6gr-join');
    j.onsubmit = (ev) => { ev.preventDefault(); const code = j.code.value.trim().toLowerCase(); if (!/^[a-z0-9]{7}$/.test(code)) { msg(j.querySelector('.v6gr-msg'), 'В коде 7 знаков: латинские буквы и цифры.'); return; } go(code); };
    const f = box.querySelector('#v6gr-new');
    f.querySelectorAll('[name=task]').forEach((x) => { x.onchange = () => { const n = f.querySelectorAll('[name=task]:checked').length; if (n > 12) { x.checked = false; msg(f.querySelector('.v6gr-msg'), 'Не больше 12 заданий в группе.'); } }; });
    f.onsubmit = (ev) => { ev.preventDefault(); const m = f.querySelector('.v6gr-msg'), b = f.querySelector('[type=submit]');
      const tasks = [...f.querySelectorAll('[name=task]:checked')].map((x) => x.value);
      if (!tasks.length) return msg(m, 'Выберите хотя бы одно задание.');
      if (!f.adult.checked) return msg(m, 'Отметьте, что участникам есть 18: иначе группу создать нельзя.');
      if (!f.consent.checked) return msg(m, 'Отметьте согласие на обработку данных.');
      b.disabled = true; msg(m, 'Создаём…', true);
      call({ a: 'create', name: f.name.value, tasks, adult: true, consent: true }).then((r) => {
        const t = jget(KT, []); t.unshift({ code: r.code, key: r.key, name: f.name.value.trim() }); jset(KT, t.slice(0, 20));
        C.track('group-create', { tasks: tasks.length }); go('t.' + r.code);
      }).catch((err) => { b.disabled = false; msg(m, err.message); }); };
  }

  // ---------- участник ----------
  function participant(code) {
    const all = jget(KS, {}), me = all[code];
    if (!me || !me.token) return joinForm(code);
    box.innerHTML = crumbs('') + '<p class="v6-lead">Загружается…</p>';
    call({ a: 'me', code, token: me.token }).then((r) => { all[code] = Object.assign(me, { name: r.group.name }); jset(KS, all); pList(code, r); })
      .catch((err) => { if (/заново|не найдена/.test(err.message)) { delete all[code]; jset(KS, all); } box.innerHTML = crumbs('') + `<p class="v6-lead">${e(err.message)}</p><p><a class="v6-link" href="#group" onclick="V6.openX('group'); return false;">К группам</a></p>`; });
  }
  function joinForm(code) {
    box.innerHTML = crumbs('Вход') + head('Код ' + code, 'Вход в группу', 'Напишите, как вас подписать: так вас увидит преподаватель. Регистрация не нужна, вход запомнит этот браузер.') + `
      <form class="v6x-card v6gr-narrow" id="v6gr-in"><label><span class="v6-meta">Имя в группе</span><input name="nick" maxlength="40" placeholder="Например, Маша К." autocomplete="name" required></label>
        <label class="v6gr-chk"><input type="checkbox" name="consent"><span>Мне есть 18, согласен на обработку имени и работ по <a href="privacy/" target="_blank" rel="noopener">политике обработки данных</a>: их увидит преподаватель группы, проверяет Алёша на сервере в России</span></label>
        <span class="v6-btns"><button class="v6b is-accent" type="submit">Войти</button></span><p class="v6-meta v6gr-msg" role="status"></p></form>`;
    const f = box.querySelector('#v6gr-in'); f.nick.focus();
    f.onsubmit = (ev) => { ev.preventDefault(); const m = f.querySelector('.v6gr-msg'); if (!f.consent.checked) return msg(m, 'Отметьте согласие: без него войти нельзя.');
      call({ a: 'join', code, nick: f.nick.value, consent: true }).then((r) => { const all = jget(KS, {}); all[code] = { token: r.token, nick: r.me.nick, name: r.group.name }; jset(KS, all); C.track('group-join', {}); participant(code); })
        .catch((err) => msg(m, err.message)); };
  }
  const status = (w) => (!w ? ['', 'не сдано'] : w.retry ? ['is-retry', 'можно пересдать'] : w.passed ? ['is-ok', 'зачтено'] : ['is-part', `${w.total} из ${w.max} · доработать`]);
  function pList(code, r) {
    const W = {}; (r.works || []).forEach((w) => { W[w.task] = w; });
    const done = r.group.tasks.filter((t) => W[t.id] && W[t.id].passed).length;
    box.innerHTML = crumbs(r.group.name) + head(`Вы: ${r.me.nick} · зачтено ${done} из ${r.group.tasks.length}`, r.group.name, 'Выберите задание, сделайте его в своём чат-ИИ или в документе и вставьте результат. Алёша проверит по критериям, преподаватель увидит работу и баллы.') + `
      <section class="v6-sec"><div class="v6gr-list">${r.group.tasks.map((t) => { const s = status(W[t.id]); return `<button type="button" class="v6gr-row" data-t="${e(t.id)}"><b>${e(t.title)}</b><span class="v6-meta">${e(t.task)}</span><span class="v6gr-st ${s[0]}">${e(s[1])}</span></button>`; }).join('')}</div></section>`;
    box.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => pTask(code, r, b.dataset.t); });
  }
  const crit = (t, w, i) => { const c = w && w.result.criteria[i]; const s = w ? w.scores[i] : null; const tch = w && w.teacher && Number.isInteger(w.teacher[i]);
    return `<li class="v6gr-c"><span class="v6gr-sc s${s == null ? 'x' : s}">${s == null ? '' : s + '/2'}</span><span><b>${e(t.rubric[i].criterion)}</b>${t.rubric[i].must ? '' : ' <span class="v6-meta">(по желанию)</span>'}
      ${c && c.quote ? `<q>${e(c.quote)}</q>` : ''}${c && c.tip ? `<span class="v6gr-tip">${e(c.tip)}</span>` : ''}${tch ? '<span class="v6-meta">Балл поставил преподаватель.</span>' : ''}</span></li>`; };
  function result(t, w) {
    return `<div class="v6gr-res ${w.passed ? 'is-ok' : ''}" tabindex="-1"><p class="v6gr-rh">${w.passed ? 'Зачтено' : 'Пока не зачтено'} · ${w.total} из ${w.max}</p>${w.result.summary ? `<p>${e(w.result.summary)}</p>` : ''}
      <ol class="v6gr-cl">${t.rubric.map((_, i) => crit(t, w, i)).join('')}</ol>${w.passed ? '' : '<p class="v6-meta">Пересдать можно, когда разрешит преподаватель. Напишите ему, когда доработаете.</p>'}</div>`;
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
      <section class="v6-sec v6gr-task"><div class="v6x-card"><h2 class="v6x-h3">Критерии</h2><ol class="v6gr-cl is-plain">${t.rubric.map((c) => `<li>${e(c.criterion)}${c.must ? '' : ' <span class="v6-meta">(по желанию)</span>'}</li>`).join('')}</ol></div>
      ${open ? `<form class="v6x-card" id="v6gr-sub"><label><span class="v6-meta">Ваша работа${w ? ` · попытка ${w.attempt + 1}` : ''}</span><textarea name="text" rows="12" maxlength="6000" placeholder="Вставьте сюда работу: таблицу текстом, расчёт, выводы"></textarea></label>
        <span class="v6-btns"><button class="v6b is-accent" type="submit">Сдать на проверку</button><button type="button" class="v6-link" data-back>К заданиям</button></span><p class="v6-meta v6gr-msg" role="status">Проверка займёт до минуты. Сдать можно один раз, пересдать — с разрешения преподавателя.</p></form>` : ''}
      <div id="v6gr-out">${w && !w.retry ? result(t, w) : ''}</div>${open ? '' : '<p><button type="button" class="v6-link" data-back>К заданиям</button></p>'}</section>`;
    box.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => participant(code); });
    const f = box.querySelector('#v6gr-sub'); if (!f) return;
    f.text.addEventListener('paste', () => { if (!f.text.value.trim()) pasted = true; });
    f.onsubmit = (ev) => { ev.preventDefault(); const m = f.querySelector('.v6gr-msg'), b = f.querySelector('[type=submit]');
      if (!f.text.value.trim()) return msg(m, 'Вставьте работу.');
      b.disabled = true; msg(m, 'Алёша проверяет по критериям…', true);
      call({ a: 'submit', code, token: me.token, task: id, text: f.text.value, pasted, ms: Date.now() - opened }).then((x) => {
        C.track('group-submit', { passed: x.work.passed }); f.remove(); const o = box.querySelector('#v6gr-out'); o.innerHTML = result(t, x.work); o.firstChild.focus();
        r.works = (r.works || []).filter((y) => y.task !== id).concat(x.work);
      }).catch((err) => { b.disabled = false; msg(m, err.message); }); };
  }

  // ---------- преподаватель ----------
  const FLAG = {
    pasted: 'Вставлено целиком. Это не обман: часто работу пишут в документе. Но если таких много, спросите участника, как он работал.',
    short: 'Работа заметно короче, чем нужно для критериев. Стоит открыть и посмотреть самим.',
    fast: 'Между открытием задания и сдачей прошло очень мало времени.',
  };
  const flagsOf = (w) => [w.pasted && 'pasted', (w.result.flags || []).some((f) => f.k === 'short') && 'short', !w.pasted && w.ms && w.ms < 120000 && 'fast'].filter(Boolean);
  function teacherView(code, key) {
    box.innerHTML = crumbs('Панель') + '<p class="v6-lead">Загружается…</p>';
    call({ a: 'panel', code, key }).then((r) => panel(code, key, r)).catch((err) => { box.innerHTML = crumbs('Панель') + `<p class="v6-lead">${e(err.message)}</p>`; });
  }
  function panel(code, key, r, open) {
    jset(KT, jget(KT, []).map((x) => (x.code === code ? { code, key, name: r.group.name } : x)));
    const W = {}; r.works.forEach((w) => { W[w.pid + '|' + w.task] = w; });
    const link = site() + '#group-' + code, tlink = site() + '#group-t.' + code + '.' + key;
    const cell = (p, tk) => { const w = W[p.id + '|' + tk.id]; if (!w) return '<td><span class="v6-meta">—</span></td>';
      const fl = flagsOf(w); return `<td><button type="button" class="v6gr-cell ${w.retry ? 'is-retry' : w.passed ? 'is-ok' : 'is-part'}" data-w="${e(p.id)}|${e(tk.id)}" aria-label="${e(p.nick)}, ${e(tk.title)}: ${w.total} из ${w.max}">${w.total}/${w.max}${fl.length ? '<i aria-hidden="true">!</i>' : ''}</button></td>`; };
    box.innerHTML = crumbs(r.group.name) + head(`Панель преподавателя · ${r.people.length} ${plural(r.people.length, 'участник', 'участника', 'участников')}`, r.group.name, '') + `
      <section class="v6-sec v6gr-share v6x-card"><p class="v6gr-code">Код группы <b>${e(code)}</b></p><p>Отправьте участникам ссылку: <span class="v6gr-url">${e(link)}</span></p>
        <span class="v6-btns">${copyBtn(link, 'Скопировать ссылку для участников')}<button type="button" class="v6b is-soft is-sm" data-reload>Обновить</button></span>
        <p class="v6-meta">Эта страница открывается по вашей личной ссылке. Сохраните её: восстановить ссылку нельзя. ${copyBtn(tlink, 'Скопировать мою ссылку')}</p></section>
      <section class="v6-sec">${r.people.length ? `<div class="v6gr-tw"><table class="v6gr-t"><thead><tr><th scope="col">Участник</th>${r.group.tasks.map((x) => `<th scope="col">${e(x.title)}</th>`).join('')}</tr></thead>
        <tbody>${r.people.map((p) => `<tr><th scope="row">${e(p.nick)}</th>${r.group.tasks.map((x) => cell(p, x)).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="v6-meta v6gr-leg"><span class="v6gr-cell is-ok">8/8</span> зачтено <span class="v6gr-cell is-part">5/8</span> доработать <span class="v6gr-cell is-part">5/8<i>!</i></span> стоит посмотреть самим</p>`
        : '<p class="v6-lead">Пока никто не вошёл. Отправьте ссылку участникам, они появятся здесь.</p>'}</section>
      <div id="v6gr-work"></div>
      <section class="v6-sec v6gr-del"><button type="button" class="v6-link" data-del>Удалить группу</button></section>`;
    wireCopy(box);
    box.querySelector('[data-reload]').onclick = () => teacherView(code, key);
    box.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => work(code, key, r, b.dataset.w); });
    const del = box.querySelector('[data-del]');
    del.onclick = () => { if (del.dataset.sure) { call({ a: 'delete', code, key }).then(() => { jset(KT, jget(KT, []).filter((x) => x.code !== code)); go(''); }).catch((err) => { del.textContent = err.message; }); return; }
      del.dataset.sure = '1'; del.textContent = 'Точно удалить? Все работы пропадут. Нажмите ещё раз'; };
    if (open) work(code, key, r, open);
  }
  function work(code, key, r, wid) {
    const [pid, tid] = wid.split('|'); const w = r.works.find((x) => x.pid === pid && x.task === tid); const t = r.group.tasks.find((x) => x.id === tid); const p = r.people.find((x) => x.id === pid);
    const out = box.querySelector('#v6gr-work'); const fl = flagsOf(w);
    out.innerHTML = `<section class="v6-sec v6x-card v6gr-wk" tabindex="-1"><p class="v6-eyebrow">${e(p.nick)} · попытка ${w.attempt} · ${new Date(w.at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${w.ms ? ` · ${mins(w.ms) || 'меньше 1'} мин над заданием` : ''}</p>
      <h2 class="v6x-h3">${e(t.title)} · ${w.total} из ${w.max}${w.passed ? ' · зачтено' : ''}</h2>
      ${fl.map((k) => `<p class="v6gr-flag">${e(FLAG[k])}</p>`).join('')}
      <details class="v6gr-text"><summary>Текст работы</summary><pre>${e(w.text)}</pre></details>
      <ol class="v6gr-cl">${t.rubric.map((c, i) => { const a = w.result.criteria[i]; return `<li class="v6gr-c"><span class="v6gr-sc s${w.scores[i]}">${w.scores[i]}/2</span><span><b>${e(c.criterion)}</b>${a.quote ? `<q>${e(a.quote)}</q>` : ''}${a.tip ? `<span class="v6gr-tip">Алёша: ${e(a.tip)}</span>` : ''}
        <span class="v6gr-ov" role="group" aria-label="Поправить балл за критерий ${i + 1}">${[0, 1, 2].map((s) => `<button type="button" class="v6-pill" data-n="${i}" data-s="${s}" aria-pressed="${w.scores[i] === s}">${s}</button>`).join('')}${w.teacher && Number.isInteger(w.teacher[i]) ? '<span class="v6-meta">ваш балл, Алёша ставил ' + a.score + '</span>' : ''}</span></span></li>`; }).join('')}</ol>
      <span class="v6-btns">${w.retry ? '<span class="v6-meta">Пересдача разрешена</span>' : '<button type="button" class="v6b is-soft is-sm" data-retry>Разрешить пересдачу</button>'}</span><p class="v6-meta v6gr-msg" role="status"></p></section>`;
    const sec = out.firstChild; sec.focus({ preventScroll: true }); sec.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const m = sec.querySelector('.v6gr-msg');
    sec.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => call({ a: 'override', code, key, pid, task: tid, n: Number(b.dataset.n), score: Number(b.dataset.s) }).then((x) => {
      r.works = r.works.map((y) => (y.pid === pid && y.task === tid ? x.work : y)); C.track('group-override', {}); panel(code, key, r, wid); }).catch((err) => msg(m, err.message)); });
    const rb = sec.querySelector('[data-retry]'); if (rb) rb.onclick = () => call({ a: 'retry', code, key, pid, task: tid }).then(() => { w.retry = true; panel(code, key, r, wid); }).catch((err) => msg(m, err.message));
  }

  function render(el, ctx) {
    C = ctx; box = el; e = ctx.esc;
    const a = ctx.arg || '';
    // ключ преподавателя: из ссылки сохраняем в браузер и убираем из адреса (не попадёт в историю, аналитику, на скриншот)
    let m = /^t\.([a-z0-9]{7})\.([A-Za-z0-9_-]{16,64})$/.exec(a);
    if (m) { const t = jget(KT, []).filter((x) => x.code !== m[1]); t.unshift({ code: m[1], key: m[2], name: '' }); jset(KT, t.slice(0, 20));
      history.replaceState(null, '', '#group-t.' + m[1]); return teacherView(m[1], m[2]); }
    m = /^t\.([a-z0-9]{7})$/.exec(a);
    if (m) { const t = jget(KT, []).find((x) => x.code === m[1]); if (t) return teacherView(m[1], t.key);
      box.innerHTML = crumbs('Панель') + '<p class="v6-lead">Этот браузер не знает ключ преподавателя. Откройте полную ссылку преподавателя, которую вы сохранили при создании группы.</p>'; return; }
    if (/^[a-z0-9]{7}$/.test(a)) return participant(a);
    landing();
  }
  if (window.V6 && V6.ext) V6.ext('group', { render });
})();
