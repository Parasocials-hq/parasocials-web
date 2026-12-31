// Analytics: Google Analytics 4 via gtag.js (G-P44ZKKD1HW, the team's property; the
// older G-6BRL0T07EK was dropped on 2026-12-06 at the owner's request), plus the Google
// Tag Manager container (GTM-TGS4HJTZ) for any other tags added there later.
// GA4 is sent from here directly: do NOT also add a GA4 tag inside GTM, or
// every page view and event is counted twice.
//
// The rest of the site calls window.psTrack(event, params).
//
// Privacy: never send emails, phone numbers, names or free text the user
// typed. The only identity sent is the backend's numeric user id, as user_id,
// so a signed-in person's visits join up across devices.
(function () {
  'use strict';
  const GA_IDS = ['G-P44ZKKD1HW'];   // events go to every configured property
  const GA_ID = GA_IDS[0];
  const GTM_ID = 'GTM-TGS4HJTZ';
  const dl = window.dataLayer = window.dataLayer || [];
  function gtag() { dl.push(arguments); }
  window.gtag = window.gtag || gtag;

  const params = new URLSearchParams(location.search);
  const slug = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, ''));
  const PAGES = { '': 'home', index: 'home', explore: 'explore', creators: 'creators', checkout: 'pricing', call: 'call', feedback: 'feedback', person: 'creator' };
  const ALIAS = { bhagyashree: 'bhagyashree-mote', vaishnavi: 'vaishnavi-chaitanya', hebah: 'hebah-patel' };
  const pageType = PAGES.hasOwnProperty(slug) ? PAGES[slug] : 'creator';   // /sreemukhi, /swaroop … are creator pages
  const creatorFromUrl = params.get('id') || (pageType === 'creator' && slug !== 'person' ? ALIAS[slug] || slug : null);

  function userId() {
    try { const a = JSON.parse(localStorage.getItem('parasocials-auth')); return a && a.userId ? String(a.userId) : undefined; } catch (_) { return undefined; }
  }

  // gtag.js
  const g = document.createElement('script');
  g.async = true; g.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  (document.head || document.documentElement).appendChild(g);
  gtag('js', new Date());
  // Parameters sent with every event, including the automatic page_view.
  // Batch price-test links (?o=<code>&f=<fan no>): every event carries the
  // batch and the fan number from the link (flow.js keeps them 7 days, so
  // the call and after-call pages still know). The fan number is the row in
  // our own fan sheet, never a name or handle.
  const BATCH = { a7k: '1_current_prices', b3m: '2_rs50_30min', c9p: '3_free2_then_rs50' };
  const offerInfo = (() => { try {
    const o = (params.get('o') || '').replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase(), f = (params.get('f') || '').replace(/\D/g, '').slice(0, 4);
    if (o) return { o, f };
    const s = JSON.parse(localStorage.getItem('ps_offer_' + (creatorFromUrl || '')) || 'null');
    return s && s.o && Date.now() - s.t < 7 * 864e5 ? { o: s.o, f: s.f || '' } : null;
  } catch (_) { return null; } })();
  gtag('set', { page_type: pageType, creator_id: creatorFromUrl || '(none)', signed_in: userId() ? 'yes' : 'no',
    offer: offerInfo ? offerInfo.o : '(none)', batch: offerInfo ? (BATCH[offerInfo.o] || offerInfo.o) : '(none)', fan_no: offerInfo && offerInfo.f ? offerInfo.f : '(none)' });
  GA_IDS.forEach(id => gtag('config', id, { user_id: userId() }));

  // GTM container (loads after gtag is configured).
  dl.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const t = document.createElement('script');
  t.async = true; t.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  (document.head || document.documentElement).appendChild(t);

  window.psTrack = function (event, data) {
    try {
      const p = { ...(data || {}) };
      if (!p.creator_id) p.creator_id = creatorFromUrl || '(none)';
      Object.keys(p).forEach(k => p[k] === undefined && delete p[k]);
      gtag('event', event, p);
    } catch (_) {}
  };
  // Call after sign-in so later events know who this is.
  window.psIdentify = function () {
    const u = userId();
    gtag('set', { user_id: u, signed_in: u ? 'yes' : 'no' });
    GA_IDS.forEach(id => gtag('config', id, { user_id: u, send_page_view: false }));
  };

  // A creator's profile page is the top of the purchase funnel (GA4 "view_item").
  if (pageType === 'creator' && creatorFromUrl) window.psTrack('view_item', { items: [{ item_id: creatorFromUrl, item_category: 'creator' }] });

  // ── clicks tracked site-wide, without touching each page's markup ──
  const creatorFromHref = href => {
    try {
      const u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      const p = u.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, '');
      if (p === 'person' || p === 'checkout') return u.searchParams.get('id');
      if (/^[a-z][a-z-]+$/.test(p) && !PAGES.hasOwnProperty(p)) return ALIAS[p] || p;
    } catch (_) {}
    return null;
  };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const creator = creatorFromHref(href);
    if (/checkout\.html/.test(href)) window.psTrack('call_cta_click', { creator_id: creator || undefined, cta_text: (a.textContent || '').trim().slice(0, 40) });
    else if (creator) window.psTrack('creator_card_click', { creator_id: creator });
  }, true);

  // ── Everything else, site-wide (2026-12-30) ──
  // ui_click (every tap on a button/link/control), dead_click (taps on things
  // that aren't controls), scroll_depth (10/25/50/75/90/100% of the page and of
  // any scrolling panel), section_view + section_time (each section seen and
  // for how long), field_focus/field_change (which field, never its value),
  // media_play/pause/ended, copy, tab_hidden/tab_visible, js_error, and
  // page_leave (active seconds, max scroll). Never sends typed text, URL query
  // strings (payment claims live there) or anything inside [data-private].
  const track = window.psTrack;
  const path = location.pathname;
  const clip = (s, n) => {
    s = (s || '').replace(/\s+/g, ' ').trim();
    if (/@|\d{6,}/.test(s)) return '(redacted)';           // looks like an email or phone
    return s.slice(0, n || 60);
  };
  const isPrivate = el => !!(el.closest && el.closest('[data-private], input, textarea, [contenteditable="true"]'));
  const labelOf = el => {
    if (isPrivate(el) && !/^(button|submit|checkbox|radio)$/.test(el.type || '')) return '';
    return clip(el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt') || el.innerText || el.textContent || el.value || '');
  };
  const sectionOf = el => {
    const s = el.closest && el.closest('[data-track-section], section, article, header, footer, nav, main, dialog, aside');
    if (!s) return '(page)';
    return s.getAttribute('data-track-section') || s.id || (s.getAttribute('aria-label') ? clip(s.getAttribute('aria-label'), 40) : '') ||
      (s.querySelector('h1,h2,h3') ? clip(s.querySelector('h1,h2,h3').textContent, 40) : '') || s.tagName.toLowerCase() + (s.classList[0] ? '.' + s.classList[0] : '');
  };
  const describe = el => ({
    element: el.tagName.toLowerCase() + (el.type && el.tagName !== 'A' ? ':' + el.type : ''),
    el_id: el.id || undefined,
    el_class: (typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') || undefined,
    section: sectionOf(el),
    page_path: path,
  });
  const hrefInfo = a => {
    try { const u = new URL(a.getAttribute('href'), location.href); return u.origin === location.origin ? u.pathname : u.host + u.pathname; } catch (_) { return undefined; }
  };

  // Clicks and taps
  const CONTROL = 'a[href], button, [role="button"], [role="radio"], [role="tab"], [role="link"], [role="menuitem"], [role="switch"], [role="checkbox"], input, select, textarea, label, summary, [onclick], [data-track]';
  let lastDead = 0;
  document.addEventListener('click', e => {
    try {
      const t = e.target && e.target.nodeType === 1 ? e.target : e.target && e.target.parentElement;
      if (!t) return;
      const c = t.closest(CONTROL);
      const pos = { x_pct: Math.round(100 * e.clientX / Math.max(1, innerWidth)), y_pct: Math.round(100 * e.clientY / Math.max(1, innerHeight)) };
      if (c) {
        const p = { ...describe(c), ...pos, label: c.getAttribute('data-track') || labelOf(c) || undefined };
        if (c.tagName === 'A') { p.link_to = hrefInfo(c); p.outbound = /^https?:/.test(c.getAttribute('href') || '') && !(c.href || '').startsWith(location.origin) ? 'yes' : 'no'; }
        if (c.getAttribute('aria-checked') != null) p.state = c.getAttribute('aria-checked');
        if (c.type === 'checkbox' || c.type === 'radio') p.state = String(c.checked);
        track('ui_click', p);
      } else if (Date.now() - lastDead > 400) {
        lastDead = Date.now();
        track('dead_click', { ...describe(t), ...pos, label: isPrivate(t) ? undefined : clip(t.textContent, 40) || undefined });
      }
    } catch (_) {}
  }, true);

  // Scroll depth: the page and every scrolling panel (sheets, modals, lists)
  const MARKS = [10, 25, 50, 75, 90, 100];
  const seen = new Map();               // container key → Set of marks sent
  let maxPagePct = 0;
  const pctOf = el => {
    if (el === document || el === document.documentElement || el === document.body) {
      const h = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
      if (h <= innerHeight + 4) return null;   // one-screen page: nothing to scroll
      return Math.min(100, Math.round(100 * (scrollY + innerHeight) / h));
    }
    if (el.scrollHeight <= el.clientHeight + 4) return null;
    return Math.min(100, Math.round(100 * (el.scrollTop + el.clientHeight) / el.scrollHeight));
  };
  const checkScroll = el => {
    const page = el === document || el === document.documentElement || el === document.body;
    const pct = pctOf(el);
    if (pct == null) return;
    const key = page ? 'page' : (el.id || (typeof el.className === 'string' && el.className.trim().split(/\s+/)[0]) || el.tagName.toLowerCase());
    if (page) maxPagePct = Math.max(maxPagePct, pct);
    let s = seen.get(key); if (!s) seen.set(key, s = new Set());
    MARKS.forEach(m => { if (pct >= m && !s.has(m)) { s.add(m); track('scroll_depth', { percent: m, scroller: key, page_path: path }); } });
  };
  let scrollQueued = new Set(), scrollFrame = 0;
  document.addEventListener('scroll', e => {
    scrollQueued.add(e.target);
    if (!scrollFrame) scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; scrollQueued.forEach(checkScroll); scrollQueued = new Set(); });
  }, { capture: true, passive: true });

  // Sections: seen (half visible) and seconds spent on each
  const sectionStart = new Map(), sectionSeen = new Set(), sectionTotal = new Map();
  const secName = el => el.getAttribute('data-track-section') || el.id || (el.getAttribute('aria-label') ? clip(el.getAttribute('aria-label'), 40) : '') ||
    (el.querySelector('h1,h2,h3') ? clip(el.querySelector('h1,h2,h3').textContent, 40) : '') || '';
  const endSection = (el, now) => {
    const t0 = sectionStart.get(el); if (t0 == null) return;
    sectionStart.delete(el);
    const sec = (now - t0) / 1000;
    if (sec >= 1) { const n = secName(el); sectionTotal.set(n, (sectionTotal.get(n) || 0) + sec); track('section_time', { section: n, seconds: Math.round(sec), page_path: path }); }
  };
  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(entries => {
      const now = Date.now();
      entries.forEach(en => {
        const el = en.target, n = secName(el);
        if (!n) return;
        // In view = half of it visible, or (tall sections) it fills half the screen.
        const inView = en.isIntersecting && (en.intersectionRatio >= 0.5 || en.intersectionRect.height >= innerHeight * 0.5);
        if (inView && document.visibilityState === 'visible') {
          if (!sectionStart.has(el)) sectionStart.set(el, now);
          if (!sectionSeen.has(n)) { sectionSeen.add(n); track('section_view', { section: n, page_path: path }); }
        } else endSection(el, now);
      });
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });
    const observed = new WeakSet();
    const watch = () => document.querySelectorAll('[data-track-section], section, article, dialog, [role="dialog"], form').forEach(el => { if (!observed.has(el)) { observed.add(el); io.observe(el); } });
    const startWatching = () => {
      watch();
      // Pages that swap views in place (flow v3, wish, pricing) add sections later.
      let q = 0;
      new MutationObserver(() => { if (!q) q = setTimeout(() => { q = 0; watch(); checkScroll(document); }, 300); }).observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) startWatching(); else document.addEventListener('DOMContentLoaded', startWatching);
  }

  // Form fields: which field was used, never what was typed
  const fieldName = el => el.name || el.id || el.getAttribute('aria-label') || el.placeholder || el.type || el.tagName.toLowerCase();
  document.addEventListener('focusin', e => { const el = e.target; if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) track('field_focus', { field: clip(fieldName(el), 40), ...describe(el) }); }, true);
  document.addEventListener('change', e => {
    const el = e.target; if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    const p = { field: clip(fieldName(el), 40), ...describe(el) };
    if (el.type === 'checkbox' || el.type === 'radio') p.state = String(el.checked);
    else if (el.tagName === 'SELECT') p.option = clip(el.options[el.selectedIndex] && el.options[el.selectedIndex].text, 40);
    else p.length = (el.value || '').length;
    track('field_change', p);
  }, true);

  // Audio/video (voice notes, previews)
  ['play', 'pause', 'ended'].forEach(type => document.addEventListener(type, e => {
    const m = e.target; if (!m || !/^(AUDIO|VIDEO)$/.test(m.tagName)) return;
    track('media_' + type, { media: m.tagName.toLowerCase(), position_sec: Math.round(m.currentTime || 0), duration_sec: isFinite(m.duration) ? Math.round(m.duration) : undefined, section: sectionOf(m), page_path: path });
  }, true));

  document.addEventListener('copy', () => track('copy', { page_path: path }), true);

  // Errors the visitor hit
  let errs = 0;
  window.addEventListener('error', e => { if (errs++ < 5) track('js_error', { message: clip(e.message, 100), source: clip((e.filename || '').replace(location.origin, ''), 80), line: e.lineno || undefined, page_path: path }); });
  window.addEventListener('unhandledrejection', e => { if (errs++ < 5) track('js_error', { message: clip(String(e.reason && (e.reason.message || e.reason)), 100), source: 'promise', page_path: path }); });

  // Time on page: active (tab visible) seconds, and how far they scrolled
  const t0 = Date.now(); let activeMs = 0, visibleSince = document.visibilityState === 'visible' ? t0 : null, left = false;
  const leave = reason => {
    const now = Date.now();
    if (visibleSince != null) { activeMs += now - visibleSince; visibleSince = null; }
    sectionStart.forEach((_, el) => endSection(el, now));
    if (left) return; left = true;
    track('page_leave', { reason, active_sec: Math.round(activeMs / 1000), total_sec: Math.round((now - t0) / 1000), max_scroll_pct: maxPagePct, page_scrolls: document.documentElement.scrollHeight > innerHeight + 4 ? 'yes' : 'no', sections_seen: sectionSeen.size, page_path: path, transport_type: 'beacon' });
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      track('tab_hidden', { active_sec: Math.round((activeMs + (visibleSince != null ? Date.now() - visibleSince : 0)) / 1000), page_path: path });
      if (visibleSince != null) { activeMs += Date.now() - visibleSince; visibleSince = null; }
      sectionStart.forEach((_, el) => endSection(el, Date.now()));
    } else {
      track('tab_visible', { page_path: path });
      visibleSince = Date.now(); left = false;
      // Restart section timers for what is on screen now.
      if (io) document.querySelectorAll('[data-track-section], section, article, dialog, [role="dialog"], form').forEach(el => { io.unobserve(el); io.observe(el); });
    }
  });
  window.addEventListener('pagehide', () => leave('pagehide'));
  addEventListener('load', () => checkScroll(document));
})();
