/* «Маршрут на месяц за 5 вопросов» (#route, #route-<код>). Пять вопросов → план на 4 недели из заданий, уроков и путей сайта.
   Правила и тексты — v6/data/route-quiz.json, задания — C.D (tasks.json, units.json). Без запросов к ИИ.
   Грузится из v6.js по требованию (V6.openX) и регистрируется через V6.ext. */
(function () {
  'use strict';
  const KEY = 'v6-route';
  let Q = null, C = null, st = null;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} } };
  const site = () => location.origin + location.pathname;
  const IDS = ['role', 'lvl', 'goal', 'hrs', 'fmt'];

  function loadAll() {
    if (Q) return Promise.resolve();
    return fetch(C.dataUrl('route-quiz.json')).then((r) => r.ok ? r.json() : Promise.reject(new Error('route-quiz ' + r.status))).then((q) => { Q = q; });
  }
  const opts = (id) => (Q.questions.find((q) => q.id === id) || {}).options || [];
  const optTitle = (id, code) => (opts(id).find((o) => o.code === code) || {}).title || '';
  // код в адресе: роль, опыт, цель, часы, формат — 5 символов, например s2t3g
  function parse(code) {
    const m = /^([smpotufc])([1-4])([tbuk])([135])([sgp])$/.exec(code || '');
    return m ? { role: m[1], lvl: m[2], goal: m[3], hrs: m[4], fmt: m[5] } : null;
  }
  const codeOf = (a) => IDS.map((k) => a[k]).join('');

  // ---------- правила ----------
  const unit = (id) => C.D.units.find((u) => u.id === id && !u.review && (u.steps || []).length);
  const unitStep = (u) => u && { kind: 'unit', id: u.id, title: u.title, minutes: u.minutes, note: u.result || '' };
  function roleUnits(role) {
    const out = [];
    (Q.roleGroups[role] || []).forEach((gid) => {
      const g = C.D.groups.find((x) => x.id === gid);
      ((g && g.directions) || []).forEach((d) => (d.tasks || []).forEach((t) => {
        const u = C.D.units.find((x) => x.task === t.id && !x.review && (x.steps || []).length);
        if (u) out.push(unitStep(u));
      }));
    });
    return out;
  }
  function plan(a) {
    const per = a.hrs === '1' ? 1 : a.hrs === '3' ? 2 : 3, lvl = +a.lvl, list = [];
    if (lvl <= 2) list.push(Q.start.base);
    if (lvl <= 3) list.push(Q.start.setup);
    const key = a.goal === 'b' && lvl === 4 ? 'b4' : a.goal === 'b' && a.role === 'c' ? 'bc' : a.goal;
    const role = roleUnits(a.role);
    [...Q.steps[key], ...Q.steps.fill].forEach((s) => {
      if (s.kind === 'role') list.push(...role);
      else if (s.kind === 'unit') { const x = unitStep(unit(s.id)); if (x) list.push(x); }
      else list.push(s);
    });
    list.push(...role);
    const seen = new Set(), uniq = list.filter((s) => s && !seen.has(s.kind + s.id) && seen.add(s.kind + s.id));
    const weeks = [0, 1, 2, 3].map((w) => uniq.slice(w * per, (w + 1) * per));
    return { per, weeks, steps: weeks.flat(), fin: Q.finale[a.goal === 'k' ? 'k' : a.fmt] };
  }
  const kindLabel = { unit: 'Задание', lesson: 'Уроки', x: 'Анкета', trail: 'Тропинка', path: 'Путь', page: 'Сервис' };

  // ---------- экраны ----------
  const head = () => `<nav class="v6-crumbs" aria-label="Где вы"><a onclick="V6.open('paths')">Обучение</a><span>/</span><span>Маршрут на месяц</span></nav>
    <section class="v6x-head"><span class="v6-eyebrow">Пять вопросов · около 2 минут</span><h1 class="v6-d">Маршрут на месяц</h1>
      <p class="v6-lead">Ответьте на пять вопросов и получите план на четыре недели из заданий и уроков Артефактов. Без регистрации, маршрут хранится в ссылке.</p></section>`;

  function question() {
    const e = C.esc, i = st.i, q = Q.questions[i], cur = st.a[q.id];
    return `<div class="v6x-card"><div class="v6x-prog" aria-hidden="true">${Q.questions.map((_, k) => `<span class="${k < i ? 'is-done' : k === i ? 'is-now' : ''}"></span>`).join('')}</div>
      <span class="v6-meta">Вопрос ${i + 1} из ${Q.questions.length}</span><h2 class="v6x-q">${e(q.title)}</h2>
      <div class="v6x-opts" role="group" aria-label="${e(q.title)}">${q.options.map((o) => `<button type="button" class="v6x-opt" aria-pressed="${cur === o.code}" onclick="RouteQuiz.answer('${e(q.id)}','${e(o.code)}')">${e(o.title)}</button>`).join('')}</div>
      ${i > 0 ? '<button type="button" class="v6-link v6x-back" onclick="RouteQuiz.back()">← Назад</button>' : ''}</div>`;
  }

  function stepHtml(s, n) {
    const e = C.esc, meta = [kindLabel[s.kind] || '', s.minutes ? `≈ ${s.minutes} мин` : '', s.note || ''].filter(Boolean).join(' · ');
    return `<li><button type="button" class="v6x-step" onclick="RouteQuiz.go(${n})"><b>${e(s.title)}</b><span class="v6-meta">${e(meta)}</span></button></li>`;
  }
  function result() {
    const e = C.esc, a = st.a, p = plan(a), code = codeOf(a);
    const mins = p.steps.reduce((x, s) => x + (s.minutes || 0), 0), hrs = Math.round(mins / 6) / 10;
    const tags = IDS.map((k) => optTitle(k, a[k]));
    let n = 0;
    const weeks = p.weeks.map((w, i) => `<li class="v6x-wk"><span class="v6x-wk-n" aria-hidden="true">${i + 1}</span><h3 class="v6x-wk-t">${i + 1}-я неделя</h3><ol class="v6x-wk-s">${w.map((s) => stepHtml(s, n++)).join('')}</ol></li>`).join('');
    const f = p.fin;
    return `<div class="v6x-card v6x-res"><span class="v6-meta">Ваш маршрут · код ${e(code)}</span>
      <h2 class="v6x-q">${e(Q.result[a.role])}</h2>
      <span class="v6-tags">${tags.map((x) => `<span class="v6t is-grey">${e(x)}</span>`).join('')}</span>
      <div class="v6x-sum"><div><b>4 недели</b><span class="v6-meta">по ${p.per} ${C.plural(p.per, 'шагу', 'шага', 'шагов')} в неделю</span></div><div><b>${p.steps.length}</b><span class="v6-meta">${C.plural(p.steps.length, 'шаг', 'шага', 'шагов')}</span></div>${mins ? `<div><b>≈ ${String(hrs).replace('.', ',')} ч</b><span class="v6-meta">по оценкам заданий${p.steps.some((s) => !s.minutes) ? ', без уроков и тропинок' : ''}</span></div>` : ''}</div>
      <ol class="v6x-weeks">${weeks}</ol>
      <div class="v6x-fin"><div><span class="v6-meta">После четырёх недель${f.price ? ' · ' + e(f.price) : ''}</span><h3 class="v6x-h3">${e(f.title)}</h3><p>${e(f.text)}</p></div><button type="button" class="v6b is-soft v6-btn-lg" onclick="RouteQuiz.fin()">${e(f.btn)}</button></div>
      <span class="v6-btns"><button type="button" class="v6b is-accent v6-btn-lg" onclick="RouteQuiz.go(0)">Начать первую неделю</button><button type="button" class="v6b is-soft v6-btn-lg" onclick="RouteQuiz.share(this)">Поделиться ссылкой</button><button type="button" class="v6-link" onclick="RouteQuiz.restart()">Пройти заново</button></span>
      <p class="v6-meta v6x-msg" role="status"></p></div>`;
  }
  function draw() {
    const box = document.getElementById('v6x-route'); if (!box) return;
    box.innerHTML = st.i >= Q.questions.length ? result() : question();
  }

  // ---------- действия ----------
  function answer(id, code) {
    if (!st.started) { st.started = true; C.track('route-start', { from: C.from }); }
    st.a[id] = code;
    st.i = Q.questions.findIndex((q) => q.id === id) + 1;
    if (st.i >= Q.questions.length) {
      const c = codeOf(st.a);
      ls.set(KEY, JSON.stringify({ code: c, date: new Date().toISOString() }));
      try { history.replaceState(null, '', '#route-' + c); } catch (_) {}
      C.track('route-done', { code: c, role: st.a.role, goal: st.a.goal, fmt: st.a.fmt });
    }
    draw();
  }
  function back() { if (st.i > 0) st.i--; draw(); }
  function restart() { st = { i: 0, a: {}, started: st.started }; try { history.replaceState(null, '', '#route'); } catch (_) {} draw(); }
  function openStep(s) {
    if (s.kind === 'unit') V6.openUnit(s.id, 'route');
    else if (s.kind === 'lesson' && typeof openLesson === 'function') openLesson(s.id);
    else if (s.kind === 'x') V6.openX(s.id, '', 'route');
    else if (s.kind === 'trail' && typeof openSection === 'function') openSection(s.id);
    else if (s.kind === 'path') V6.openMainPath('route');
    else if (s.kind === 'page') V6.open(s.id);
  }
  function go(n) { const s = plan(st.a).steps[n]; if (!s) return; C.track('route-step', { code: codeOf(st.a), n, kind: s.kind }); openStep(s); }
  function fin() {
    const f = plan(st.a).fin, url = `${site()}#route-${codeOf(st.a)}`;
    C.track('route-finale', { code: codeOf(st.a), kind: f.kind });
    if (f.kind === 'tg') { location.href = 'https://t.me/madzhitov?text=' + encodeURIComponent(f.phrase.replace('{url}', url)); return; }
    V6.open(f.id);
    if (f.anchor) { let k = 0; const t = setInterval(() => { const el = document.getElementById(f.anchor); if (el || ++k > 30) { clearInterval(t); if (el) el.scrollIntoView({ behavior: 'smooth' }); } }, 100); }
  }
  function say(btn, msg) { const m = btn.closest('.v6x-res').querySelector('.v6x-msg'); if (m) m.textContent = msg; }
  function share(btn) {
    const url = `${site()}#route-${codeOf(st.a)}`;
    if (navigator.share) { navigator.share({ title: 'Мой маршрут на месяц', text: 'Маршрут на месяц · Артефакты', url }).catch(() => {}); return; }
    const done = () => say(btn, 'Ссылка скопирована: ' + url);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => say(btn, url));
    else say(btn, url);
  }

  function render(box, ctx) {
    C = ctx;
    box.innerHTML = head() + '<div id="v6x-route"><p class="v6-lead">Загружается…</p></div>';
    return loadAll().then(() => {
      let a = parse(ctx.arg);
      if (!a && !ctx.arg) { try { const saved = JSON.parse(ls.get(KEY) || 'null'); if (saved) a = parse(saved.code); } catch (_) {} }
      st = a ? { i: Q.questions.length, a, started: true } : { i: 0, a: {}, started: false };
      if (a) C.track('route-open', { code: codeOf(a) });
      draw();
    }).catch(() => { const b = document.getElementById('v6x-route'); if (b) b.innerHTML = '<p class="v6-lead">Не удалось загрузить данные. Обновите страницу.</p>'; });
  }

  window.RouteQuiz = { render, answer, back, restart, go, fin, share, parse, plan: (a) => plan(a) };
  if (window.V6 && V6.ext) V6.ext('route', { render });
})();
