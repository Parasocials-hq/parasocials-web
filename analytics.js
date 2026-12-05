// Analytics: Google Analytics 4 via gtag.js (G-P44ZKKD1HW is the team's property;
// G-6BRL0T07EK is the earlier one, kept so its history continues), plus the Google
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
  const GA_IDS = ['G-P44ZKKD1HW', 'G-6BRL0T07EK'];   // events go to every configured property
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
  gtag('set', { page_type: pageType, creator_id: creatorFromUrl || '(none)', signed_in: userId() ? 'yes' : 'no' });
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
})();
