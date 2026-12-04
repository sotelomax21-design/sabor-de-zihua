/* Motor del menú digital (v2): pestañas, destacados, índice de secciones, secciones,
   franjas de video y ficha de platillo — todo a partir de window.MENU (data.js).
   Pensado primero para celular: poco trabajo en scroll, videos sólo cuando se ven,
   el botón "atrás" del teléfono cierra la ficha. */
(function () {
  const M = window.MENU;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);

  const saved = localStorage.getItem('menu-lang');
  const state = { lang: saved || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en'), tab: 0 };

  const t = (x) => (x == null ? '' : typeof x === 'string' || typeof x === 'number' ? String(x) : x[state.lang] ?? x.es);
  const money = (p) => { if (p == null || p === '') return ''; const s = String(p); return s.startsWith('+') ? '+$' + s.slice(1) : '$' + s; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = (s) => String(s).replace(/<[^>]+>/g, '');

  const UI = {
    es: { featured: 'Lo más pedido', swipe: 'Desliza', close: 'Cerrar', lang: 'EN', sections: 'Secciones', all: 'Todo el menú', top: 'Arriba', fav: 'Favorito', tap: 'Toca para ver' },
    en: { featured: 'Most ordered', swipe: 'Swipe', close: 'Close', lang: 'ES', sections: 'Sections', all: 'Full menu', top: 'Top', fav: 'Favorite', tap: 'Tap to see' },
  };
  const ui = (k) => (M.ui && M.ui[k] ? t(M.ui[k]) : UI[state.lang][k]);

  /* ---------- media ---------- */
  const base = (p) => p.split('/').pop();
  // miniatura cuadrada pre-generada en img/t/
  const thumbOf = (it) => (it.img ? 'img/t/' + base(it.img) : it.poster ? 'img/t/v-' + base(it.poster) : '');
  const hasMedia = (it) => !!(it.img || it.video);
  function bigMedia(it, cls, eager) {
    if (it.video && !saveData) {
      return `<video class="${cls}" src="${it.video}" poster="${it.poster || it.img || ''}" muted loop playsinline preload="${eager ? 'auto' : 'none'}" aria-hidden="true"></video>`;
    }
    const src = it.img || it.poster;
    return src ? `<img class="${cls}" src="${src}" alt="${esc(t(it.n))}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">` : '';
  }

  /* ---------- render ---------- */
  function render() {
    document.documentElement.lang = state.lang;
    const menu = M.menus[state.tab];
    document.body.dataset.menu = menu.id;

    const tabs = $('#tabs');
    if (tabs) {
      tabs.hidden = M.menus.length < 2;
      tabs.innerHTML = M.menus.map((m, i) => `<button role="tab" aria-selected="${i === state.tab}" data-tab="${i}">${esc(t(m.label))}</button>`).join('');
    }
    const lb = $('#langBtn');
    if (lb) lb.textContent = ui('lang');
    $$('[data-i18n]').forEach((el) => { const v = M.i18n && M.i18n[el.dataset.i18n]; if (v) el.innerHTML = t(v); });

    // destacados
    const feat = menu.featured || [];
    $('#featured').innerHTML = feat.length
      ? `<div class="feat-head"><h2>${esc(t(menu.featuredTitle) || ui('featured'))}</h2><span class="swipe">${esc(ui('swipe'))} <i>→</i></span></div>
         <div class="feat-track">${feat.map((f, i) => {
           const m = hasMedia(f);
           return `<button class="feat-card${m ? '' : ' text'}" data-feat="${i}" style="--i:${i}">
             ${m ? bigMedia(f, 'feat-media', i < 2) : `<span class="feat-desc">${esc(strip(t(f.d)))}</span>`}
             ${f.tag ? `<span class="feat-tag">${esc(t(f.tag))}</span>` : ''}
             <span class="feat-info"><span class="feat-name">${esc(t(f.n))}</span><span class="feat-price">${money(Array.isArray(f.p) ? f.p.find((x) => x != null) : f.p)}</span></span>
           </button>`;
         }).join('')}</div>
         <div class="feat-dots" aria-hidden="true">${feat.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>`
      : '';

    // barra de secciones
    $('#nav').innerHTML = `<button class="idx-btn" aria-label="${esc(ui('sections'))}"><span></span></button><div class="nav-track">${menu.sections
      .map((s) => `<a href="#${s.id}" data-sec="${s.id}">${esc(t(s.title))}</a>`).join('')}</div>`;

    // secciones + franjas
    const bands = (menu.bands || []);
    $('#sections').innerHTML = menu.sections.map((s) => sectionHTML(s) + bands.filter((b) => b.after === s.id).map(bandHTML).join('')).join('') + footHTML(menu);

    wire();
  }

  function priceHTML(p, sizes) {
    if (Array.isArray(p)) return `<span class="price multi">${p.map((v) => `<span>${v == null ? '' : money(v)}</span>`).join('')}</span>`;
    if (sizes) return `<span class="price multi"><span></span><span>${money(p)}</span></span>`;
    return `<span class="price">${money(p)}</span>`;
  }
  const chips = (g) => `<div class="chips">${g.items.map((x) => `<span class="chip">${esc(t(x.n))}${x.p != null ? ` <b>${money(x.p)}</b>` : ''}</span>`).join('')}</div>`;

  function sectionHTML(s) {
    const sizes = s.sizes ? `<div class="sizes"><span>${s.sizes.map((z) => `<b>${esc(t(z))}</b>`).join('')}</span></div>` : '';
    const items = (s.items || []).map((it, i) => {
      const has = hasMedia(it);
      const tag = has ? 'button' : 'div';
      return `<${tag} class="item${has ? ' has-media' : ''}${it.star ? ' star' : ''}" ${has ? `data-item="${s.id}:${i}"` : ''}>
        ${has ? `<span class="thumb"><img src="${thumbOf(it)}" alt="" loading="lazy" decoding="async" width="84" height="84">${it.video ? '<i class="play"></i>' : ''}</span>` : ''}
        <span class="txt">
          <span class="row"><span class="name">${esc(t(it.n))}${it.star ? ' <em class="badge" title="' + esc(ui('fav')) + '">★</em>' : ''}</span><span class="dots"></span>${priceHTML(it.p, s.sizes)}</span>
          ${it.d ? `<span class="desc">${t(it.d)}</span>` : ''}
        </span>
      </${tag}>`;
    }).join('');
    const extras = (s.extras || []).map((g) => `<div class="extras">${g.title ? `<p class="ex-title">${esc(t(g.title))}</p>` : ''}${chips(g)}</div>`).join('');
    return `<section class="sec reveal${s.script ? ' script' : ''}" id="${s.id}" data-deco="${s.deco || ''}">
      <header class="sec-head"><h2>${esc(t(s.title))}</h2>${s.kicker ? `<p class="kicker">${t(s.kicker)}</p>` : ''}</header>
      ${s.note ? `<p class="note">${t(s.note)}</p>` : ''}
      ${(s.pre || []).map((g) => `<div class="extras pre">${g.title ? `<p class="ex-title">${esc(t(g.title))}</p>` : ''}${chips(g)}</div>`).join('')}
      ${sizes}
      <div class="items">${items}</div>
      ${extras}
      ${s.after ? `<p class="note after">${t(s.after)}</p>` : ''}
    </section>`;
  }

  function bandHTML(b) {
    const v = b.video && !saveData;
    return `<div class="band reveal">
      ${v ? `<video class="band-media" src="${b.video}" poster="${b.poster}" muted loop playsinline preload="none" aria-hidden="true"></video>` : `<img class="band-media" src="${b.poster || b.img}" alt="" loading="lazy" decoding="async">`}
      <div class="band-txt"><p class="band-k">${esc(t(b.kicker))}</p><h3>${esc(t(b.title))}</h3>${b.text ? `<p>${esc(t(b.text))}</p>` : ''}</div>
    </div>`;
  }

  const footHTML = (menu) => `<div class="foot-notes reveal">${(menu.notes || []).map((n) => `<p>${t(n)}</p>`).join('')}</div>`;

  /* ---------- ficha / índice (bottom sheet) ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const sheet = $('#sheet');
  const card = $('.sheet-card', sheet);
  let pushed = false;
  function showSheet(html, mode) {
    $('.sheet-body', sheet).innerHTML = html;
    sheet.dataset.mode = mode;
    const v = $('video', sheet);
    if (v) v.play().catch(() => {});
    sheet.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add('open')));
    document.body.classList.add('locked');
    if (!pushed) { history.pushState({ sheet: 1 }, ''); pushed = true; }
  }
  function openItem(it) {
    const price = Array.isArray(it.p)
      ? it.p.map((v, i) => (v == null ? '' : `<span><small>${esc(t((it.sizes || [])[i] || ''))}</small>${money(v)}</span>`)).join('')
      : `<span>${money(it.p)}</span>`;
    showSheet(`${hasMedia(it) ? `<div class="sheet-media">${bigMedia(it, 'sm', true)}</div>` : '<div class="sheet-pad"></div>'}
      <div class="sheet-txt"><h3>${esc(t(it.n))}</h3>${it.d ? `<p>${t(it.d)}</p>` : ''}<div class="sheet-price">${price}</div></div>`, 'item');
  }
  function openIndex() {
    const menu = M.menus[state.tab];
    showSheet(`<div class="sheet-pad"></div><div class="sheet-txt idx"><h3>${esc(ui('sections'))}</h3><div class="idx-grid">${menu.sections
      .map((s) => `<button data-go="${s.id}"><b>${esc(t(s.title))}</b><small>${(s.items || []).length}</small></button>`).join('')}</div></div>`, 'index');
  }
  function closeSheet(fromPop) {
    if (sheet.hidden) return;
    sheet.classList.remove('open');
    document.body.classList.remove('locked');
    if (pushed && !fromPop) { pushed = false; history.back(); }
    pushed = false;
    setTimeout(() => { if (!sheet.classList.contains('open')) { sheet.hidden = true; $('.sheet-body', sheet).innerHTML = ''; } }, reduce ? 0 : 360);
  }
  let pendingGo = null;
  const runPending = () => { if (!pendingGo) return; const id = pendingGo; pendingGo = null; setTimeout(() => goTo(id), 30); };
  addEventListener('popstate', () => { closeSheet(true); runPending(); });
  sheet.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go) { pendingGo = go.dataset.go; closeSheet(); if (!pushed) runPending(); return; }
    if (e.target === sheet || e.target.closest('.sheet-close')) closeSheet();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  // deslizar hacia abajo para cerrar
  (() => {
    let y0 = null, dy = 0;
    card.addEventListener('touchstart', (e) => { if (card.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; card.style.transition = 'none'; } }, { passive: true });
    card.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); card.style.transform = `translateY(${dy}px)`; }, { passive: true });
    card.addEventListener('touchend', () => { if (y0 == null) return; card.style.transition = ''; card.style.transform = ''; if (dy > 90) closeSheet(); y0 = null; });
  })();

  function goTo(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const off = ($('#nav').offsetHeight || 0) + 6;
    let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; // ignora transformaciones de animación
    scrollTo({ top: y - off, behavior: reduce ? 'auto' : 'smooth' });
  }

  /* ---------- wiring ---------- */
  let io, vio, spy;
  function wire() {
    const menu = M.menus[state.tab];

    $('#sections').onclick = (e) => {
      const b = e.target.closest('[data-item]');
      if (!b) return;
      const [sid, i] = b.dataset.item.split(':');
      const s = menu.sections.find((x) => x.id === sid);
      openItem({ ...s.items[+i], sizes: s.sizes });
    };
    $('#featured').onclick = (e) => { const b = e.target.closest('[data-feat]'); if (b) openItem(menu.featured[+b.dataset.feat]); };

    // puntos del carrusel
    const track = $('.feat-track'), dots = $$('.feat-dots i');
    if (track && dots.length) {
      let raf = 0;
      track.addEventListener('scroll', () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const c = track.firstElementChild; if (!c) return;
          const step = c.offsetWidth + parseFloat(getComputedStyle(track).columnGap || 14);
          const k = Math.min(dots.length - 1, Math.round(track.scrollLeft / step));
          dots.forEach((d, j) => d.classList.toggle('on', j === k));
        });
      }, { passive: true });
    }

    // aparecer al entrar en pantalla (ligero)
    io && io.disconnect();
    io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    $$('.reveal, #featured').forEach((el) => (reduce ? el.classList.add('in') : io.observe(el)));

    // videos: sólo se reproducen mientras se ven
    vio && vio.disconnect();
    vio = new IntersectionObserver((ents) => ents.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause();
    }), { threshold: 0.25 });
    $$('#featured video, #sections video').forEach((v) => vio.observe(v));

    // resaltar la sección actual
    spy && spy.disconnect();
    const links = $$('#nav a');
    let current = '';
    spy = new IntersectionObserver((ents) => {
      ents.forEach((en) => {
        if (!en.isIntersecting || current === en.target.id) return;
        current = en.target.id;
        links.forEach((a) => a.classList.toggle('on', a.dataset.sec === current));
        const on = links.find((a) => a.dataset.sec === current);
        if (on) { const tr = on.parentElement; tr.scrollTo({ left: on.offsetLeft - tr.clientWidth / 2 + on.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' }); }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('.sec').forEach((s) => spy.observe(s));

    $('#nav').onclick = (e) => {
      if (e.target.closest('.idx-btn')) { openIndex(); return; }
      const a = e.target.closest('a');
      if (!a) return;
      e.preventDefault();
      goTo(a.dataset.sec);
    };
  }

  // pestañas, idioma, arriba
  document.addEventListener('click', (e) => {
    const tb = e.target.closest('#tabs [data-tab]');
    if (tb && +tb.dataset.tab !== state.tab) {
      state.tab = +tb.dataset.tab;
      document.body.classList.add('switching');
      setTimeout(() => {
        render();
        const anchor = $('#tabs') || $('#nav');
        scrollTo({ top: anchor.getBoundingClientRect().top + scrollY - 10, behavior: 'auto' });
        document.body.classList.remove('switching');
      }, reduce ? 0 : 180);
    }
    if (e.target.closest('#langBtn')) {
      state.lang = state.lang === 'es' ? 'en' : 'es';
      localStorage.setItem('menu-lang', state.lang);
      const y = scrollY; render(); scrollTo(0, y);
    }
    if (e.target.closest('#toTop, #fab')) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    const cta = e.target.closest('.cta');
    if (cta) { e.preventDefault(); const el = $('#tabs:not([hidden])') || $('#featured'); scrollTo({ top: el.getBoundingClientRect().top + scrollY - 12, behavior: reduce ? 'auto' : 'smooth' }); }
  });

  // video de portada: vertical en celular, horizontal en pantalla ancha.
  // Bucle sin salto: un segundo video idéntico entra con fundido antes del final.
  const hv = $('.hero video');
  if (hv) {
    if (saveData) hv.remove();
    else {
      const XF = 1.1; // segundos de fundido
      hv.loop = false;
      const hv2 = hv.cloneNode();
      hv2.removeAttribute('autoplay');
      hv.after(hv2);
      let cur = hv, nxt = hv2, fading = false, visible = true;
      const want = () => matchMedia('(orientation: portrait)').matches ? hv.dataset.portrait || hv.dataset.landscape : hv.dataset.landscape || hv.dataset.portrait;
      const pick = () => {
        const w = want();
        if (!w || cur.src.endsWith(w)) return;
        [cur, nxt].forEach(v => { v.src = w; v.load(); });
        if (visible) cur.play().catch(() => {});
      };
      const swap = () => {
        if (fading) return;
        fading = true;
        cur.after(nxt);                // el que entra queda encima
        nxt.currentTime = 0;
        nxt.play().then(() => {
          nxt.classList.add('on');
          setTimeout(() => {
            cur.classList.remove('on'); cur.pause();
            [cur, nxt] = [nxt, cur];
            fading = false;
          }, XF * 1000);
        }).catch(() => { fading = false; cur.currentTime = 0; cur.play().catch(() => {}); });
      };
      [hv, hv2].forEach(v => {
        v.muted = true;
        v.addEventListener('timeupdate', () => { if (v === cur && v.duration && v.currentTime > v.duration - XF - .15) swap(); });
        v.addEventListener('ended', () => { if (v === cur) swap(); });
      });
      hv.addEventListener('playing', () => hv.classList.add('on'), { once: true });
      pick();
      matchMedia('(orientation: portrait)').addEventListener?.('change', pick);
      // pausar cuando la portada no se ve (ahorra batería y mantiene el scroll fluido)
      if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) cur.play().catch(() => {}); else { cur.pause(); nxt.pause(); }
      }).observe(hv.parentElement);
    }
  }

  // scroll: una sola lectura por cuadro
  const hero = $('.hero');
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY, h = hero ? hero.offsetHeight : 300;
      document.body.classList.toggle('scrolled', y > h - 90);
      document.body.classList.toggle('deep', y > h + 900);
      if (hero && !reduce && y < h) hero.style.setProperty('--py', y);
      ticking = false;
    });
  }, { passive: true });

  render();
  // portada lista: rápido, sin hacer esperar
  const ready = () => document.body.classList.add('ready');
  if (reduce) ready(); else setTimeout(ready, 450);
})();
