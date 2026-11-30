// Открытка результата «Сделано с ИИ» (решение Руслана 28.11): без имени, PNG 1080×1350, QR на страницу задания.
// Грузится по клику вместе с vendor/qrcode.js (qrcode-generator 1.4.4, MIT, локально, не с CDN).
(function () {
  const W = 1080, H = 1350, X = 80, CW = W - 2 * X;
  const C = { ink: '#16161A', accent: '#1F2F5C', tint: '#E3E8F2', t2: '#5A5B63', t3: '#6E6F78', line: '#E6E7EC', ground: '#F3F4F7', dark: '#0B0B0D' };
  const HEAD = "'Montserrat','Arial Black',sans-serif", BODY = "'Golos Text','PT Sans',system-ui,sans-serif";

  function lines(ctx, text, max) {
    const out = []; let cur = '';
    for (const w of String(text || '').split(/[ \t\n]+/).filter(Boolean)) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= max || !cur) cur = t; else { out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    return out;
  }
  function clip(ctx, ls, n, max) {
    if (ls.length <= n) return ls;
    const r = ls.slice(0, n); let last = r[n - 1];
    while (last && ctx.measureText(last + '…').width > max) last = last.replace(/\s*\S+$/, '');
    r[n - 1] = last + '…'; return r;
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  async function draw(u, url) {
    await Promise.all([`700 72px ${HEAD}`, `400 38px ${BODY}`, `700 30px ${BODY}`].map((f) => document.fonts.load(f, 'Сделано с ИИ')));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = C.ground; ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = C.ink; ctx.font = `700 36px ${HEAD}`; ctx.fillText('Артефакты', X, 120);
    const d = new Date(), date = [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('.') + '.' + d.getFullYear();
    ctx.fillStyle = C.t3; ctx.font = `400 30px ${BODY}`; ctx.textAlign = 'right'; ctx.fillText(date, W - X, 120); ctx.textAlign = 'left';

    let y = 210;
    ctx.font = `700 30px ${BODY}`; const lab = 'СДЕЛАНО С ИИ', lw = ctx.measureText(lab).width + 56;
    ctx.fillStyle = C.tint; rr(ctx, X, y, lw, 60, 30); ctx.fill();
    ctx.fillStyle = C.accent; ctx.fillText(lab, X + 28, y + 41);
    y += 60 + 90;

    // Заголовок: кегль уменьшается, пока не влезет в 4 строки
    let size = 76, tl;
    for (; size >= 52; size -= 6) { ctx.font = `700 ${size}px ${HEAD}`; tl = lines(ctx, u.title, CW); if (tl.length <= 4) break; }
    tl = clip(ctx, tl, 4, CW); ctx.fillStyle = C.ink;
    tl.forEach((l) => { ctx.fillText(l, X, y); y += size * 1.16; });

    if (u.result) {
      y += 24; ctx.font = `400 38px ${BODY}`; ctx.fillStyle = C.t2;
      clip(ctx, lines(ctx, u.result, CW), 3, CW).forEach((l) => { ctx.fillText(l, X, y); y += 52; });
    }

    const chips = [u.minutes ? '≈ ' + u.minutes + ' мин' : '', (u.tools || [])[0] || '', u.noVpn ? 'без VPN' : ''].filter(Boolean);
    y += 28; let cx = X; ctx.font = `400 30px ${BODY}`;
    chips.forEach((c) => {
      const w = ctx.measureText(c).width + 48; if (cx + w > W - X) return;
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.fillStyle = '#fff'; rr(ctx, cx, y, w, 56, 28); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.fillText(c, cx + 24, y + 38); cx += w + 14;
    });

    // Нижняя тёмная плашка с QR — как фирменная тёмная панель сайта
    const py = H - 80 - 300, ph = 300;
    ctx.save(); rr(ctx, X - 20, py, CW + 40, ph, 36); ctx.clip();
    ctx.fillStyle = C.dark; ctx.fillRect(0, py, W, ph);
    const g = ctx.createRadialGradient(X + 140, py + ph, 10, X + 140, py + ph, 520);
    g.addColorStop(0, 'rgba(84,110,190,.55)'); g.addColorStop(1, 'rgba(84,110,190,0)');
    ctx.fillStyle = g; ctx.fillRect(0, py, W, ph); ctx.restore();

    const qs = 220, qx = W - X - qs - 20, qy = py + 40;
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const n = qr.getModuleCount(), cell = (qs - 24) / n;
    ctx.fillStyle = '#fff'; rr(ctx, qx, qy, qs, qs, 16); ctx.fill(); ctx.fillStyle = C.ink;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(qx + 12 + c * cell, qy + 12 + r * cell, Math.ceil(cell), Math.ceil(cell));

    const tx = X + 20, tw = qx - tx - 40;
    ctx.fillStyle = '#fff'; ctx.font = `700 46px ${HEAD}`; ctx.fillText('Сделайте так же', tx, py + 100);
    ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = `400 32px ${BODY}`;
    clip(ctx, lines(ctx, u.noVpn ? 'Задание по шагам, бесплатно и без\u00A0VPN' : 'Задание по шагам, бесплатно', tw), 2, tw).forEach((l, k) => ctx.fillText(l, tx, py + 156 + k * 44));
    ctx.fillStyle = '#fff'; ctx.font = `700 32px ${BODY}`; ctx.fillText('ai.madzhitov.ru', tx, py + ph - 44);
    return cv;
  }

  async function make(u, box, track) {
    const url = `https://ai.madzhitov.ru/zadaniya/${u.id}.html?utm_source=postcard`;
    box.innerHTML = '<p class="v6-meta">Рисую открытку…</p>';
    let cv;
    try { cv = await draw(u, url); } catch (err) { box.innerHTML = '<p class="v6-meta">Не получилось нарисовать открытку. Обновите страницу и попробуйте ещё раз.</p>'; return; }
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    const name = `sdelano-s-ii-${u.id.replace(/^u-/, '')}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    const src = URL.createObjectURL(blob);
    box.innerHTML = `<div class="v6-pc"><img src="${src}" alt="Открытка «Сделано с ИИ»: ${u.title.replace(/"/g, '&quot;')}" width="1080" height="1350">
      <div class="v6-pc-r"><b>Открытка готова</b><p class="v6-meta">Без вашего имени. QR-код ведёт на это задание: кто отсканирует, сможет сделать так же.</p>
      <span class="v6-btns">${canShare ? '<button class="v6b v6-btn-lg" data-pc="share">Поделиться</button>' : ''}<a class="v6b ${canShare ? 'is-soft ' : ''}v6-btn-lg" data-pc="save" href="${src}" download="${name}">Скачать картинку</a></span></div></div>`;
    const sh = box.querySelector('[data-pc=share]');
    if (sh) sh.onclick = () => { track('postcard-share', { unit: u.id }); navigator.share({ files: [file], title: 'Сделано с ИИ', text: `${u.title} — ${url}` }).catch(() => {}); };
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    box.querySelector('[data-pc=save]').onclick = () => track('postcard-save', { unit: u.id });
  }
  window.V6Postcard = { make, draw };
})();
