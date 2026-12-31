// Shared pieces of the paid flow: creator lookup, sign-in (Google or phone
// OTP), API calls, Razorpay checkout, toasts. Used by checkout.html (pricing)
// and call.html (call + after-call).
(function () {
  'use strict';
  const LIVE = window.PARASOCIALS_LIVE;
  const people = window.PARASOCIALS_CREATORS || {};
  const params = new URLSearchParams(location.search);
  const slug = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, ''));
  const id = params.get('id') || ({ bhagyashree: 'bhagyashree-mote', vaishnavi: 'vaishnavi-chaitanya', hebah: 'hebah-patel' })[slug] || slug;
  const live = LIVE && LIVE.creators[id];
  const person = people[id];
  // Price-test batch links (?o=<code>&f=<fan no>, codes in live.offers):
  // remembered for 7 days on this device, shown as that batch's prices and
  // sent in the payment notes so the backend charges the same (config.offer_prices).
  const OFFER = (() => { try {
    const offers = (live && live.offers) || {};
    const o = (params.get('o') || '').toLowerCase(), f = (params.get('f') || '').replace(/\D/g, '').slice(0, 4);
    if (o && offers[o]) localStorage.setItem('ps_offer_' + id, JSON.stringify({ o, f, t: Date.now() }));
    const s = JSON.parse(localStorage.getItem('ps_offer_' + id) || 'null');
    return s && offers[s.o] && Date.now() - s.t < 7 * 864e5 ? s : null;
  } catch (_) { return null; } })();
  if (OFFER) {
    OFFER.cfg = live.offers[OFFER.o];
    const tbl = OFFER.cfg.prices || {};
    // Flat offers mark their price "only" (₹50 only); top-ups during a call
    // are whatever this batch sells.
    LIVE.packages = LIVE.packages.filter(p => tbl[p.minutes]).map(p => Object.assign({}, p, { price: tbl[p.minutes] }, OFFER.cfg.style ? { only: true } : {}));
    const t = (LIVE.topups || []).filter(m => tbl[m]);
    LIVE.topups = t.length ? t : LIVE.packages.map(p => p.minutes);
  }
  // The mode picked on a batch page whose one package covers every mode;
  // the call sends it so she opens in that mode (stickiness.CALL_MODE).
  const callMode = (m) => { try { if (m === undefined) return Number(localStorage.getItem('ps_mode_' + id)) || 0; if (m) localStorage.setItem('ps_mode_' + id, String(m)); else localStorage.removeItem('ps_mode_' + id); } catch (_) {} return 0; };
  const offerNotes = () => (OFFER ? Object.assign({ offer: OFFER.o }, OFFER.f ? { fan: OFFER.f } : {}) : {});

  const $ = (sel, root = document) => root.querySelector(sel);
  // Analytics (analytics.js). A no-op if it didn't load.
  const track = (event, data) => { try { window.psTrack && window.psTrack(event, { creator_id: id, ...(OFFER ? { offer: OFFER.o } : {}), ...data }); } catch (_) {} };
  const priceOf = minutes => { const p = LIVE && LIVE.packages.find(x => x.minutes === minutes); return p ? p.price : undefined; };
  function el(tag, attrs = {}, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    children.flat().forEach(c => c != null && n.append(c));
    return n;
  }
  const icon = name => {
    const paths = {
      back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      phone: '<path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z" fill="currentColor"/>',
      end: '<path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85a1 1 0 01-1.4-.02L.29 13.08a1 1 0 010-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67a1 1 0 010 1.41l-2.48 2.48a1 1 0 01-1.4.02 11.3 11.3 0 00-2.67-1.85 1 1 0 01-.56-.9v-3.1A15 15 0 0012 9z" fill="currentColor"/>',
      mic: '<path d="M12 14a3 3 0 003-3V5a3 3 0 10-6 0v6a3 3 0 003 3zm5-3a5 5 0 01-10 0H5a7 7 0 006 6.92V21h2v-3.08A7 7 0 0019 11z" fill="currentColor"/>',
      clock: '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 18a8 8 0 110-16 8 8 0 010 16zm.5-13H11v6l5.2 3.1.8-1.3-4.5-2.6z"/>',
      micoff: '<path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5a3 3 0 00-6 0v.18zM4.27 3L3 4.27l6.01 6.01V11a3 3 0 003 3c.22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52a5.1 5.1 0 01-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28a7 7 0 002.54-.9L19.73 21 21 19.73z" fill="currentColor"/>',
      cc: '<path d="M19 4H5a2 2 0 00-2 2v12a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-4a1 1 0 011-1h3a1 1 0 011 1zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 01-1 1h-3a1 1 0 01-1-1v-4a1 1 0 011-1h3a1 1 0 011 1z" fill="currentColor"/>',
      speaker: '<path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0014 7.97v8.05A4.5 4.5 0 0016.5 12zM14 3.23v2.06a7 7 0 010 13.42v2.06A9 9 0 0014 3.23z" fill="currentColor"/>',
      wa: '<path d="M17.5 14.4c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07a8.2 8.2 0 01-2.4-1.48 9 9 0 01-1.66-2.07c-.17-.3 0-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.5h-.57a1.1 1.1 0 00-.8.37 3.3 3.3 0 00-1.04 2.47 5.8 5.8 0 001.2 3.07 13.2 13.2 0 005.08 4.49c.71.3 1.26.49 1.7.63.7.22 1.35.19 1.86.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12 21.8a9.8 9.8 0 01-5-1.37l-.36-.21-3.72.97 1-3.62-.24-.37A9.8 9.8 0 1112 21.8zM20.4 3.6A11.8 11.8 0 001.84 17.8L.16 24l6.33-1.66A11.8 11.8 0 0024 12.18 11.7 11.7 0 0020.4 3.6z" fill="currentColor"/>',
      x: '<path d="M17.8 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.36 5.77zm-1.08 16.17h1.7L7.37 4.73H5.54z" fill="currentColor"/>',
      ig: '<path d="M12 7.3a4.7 4.7 0 100 9.4 4.7 4.7 0 000-9.4zm0 7.7a3 3 0 110-6 3 3 0 010 6zm6-7.9a1.1 1.1 0 11-2.2 0 1.1 1.1 0 012.2 0zM21.9 8.2a5.4 5.4 0 00-1.5-3.8 5.4 5.4 0 00-3.8-1.5C15 2.8 9 2.8 7.4 2.9a5.4 5.4 0 00-3.8 1.5 5.4 5.4 0 00-1.5 3.8C2 9.8 2 14.2 2.1 15.8a5.4 5.4 0 001.5 3.8 5.4 5.4 0 003.8 1.5c1.6.1 7.6.1 9.2 0a5.4 5.4 0 003.8-1.5 5.4 5.4 0 001.5-3.8c.1-1.6.1-6 0-7.6zM19.8 18a3.1 3.1 0 01-1.7 1.7c-1.2.5-4 .4-5.3.4s-4.2.1-5.3-.4A3.1 3.1 0 015.8 18c-.5-1.2-.4-4-.4-5.3s-.1-4.2.4-5.3a3.1 3.1 0 011.7-1.7c1.2-.5 4-.4 5.3-.4s4.2-.1 5.3.4a3.1 3.1 0 011.7 1.7c.5 1.2.4 4 .4 5.3s.1 4.2-.4 5.3z" fill="currentColor"/>',
      more: '<path d="M18 16.1c-.8 0-1.4.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8a3 3 0 10-3-3c0 .2 0 .5.1.7L8 9.8A3 3 0 103 12a3 3 0 005 2.2l7.1 4.2-.1.6a2.9 2.9 0 102.9-2.9z" fill="currentColor"/>',
    };
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = paths[name] || '';
    return s;
  };

  // ── Back navigation ────────────────────────────────────────────────
  // True when this page was reached with the browser's Back/Forward (or
  // restored from its back-forward cache). Pages must not jump the caller
  // forward again (into a call or another page) in that case, or Back
  // feels broken: it bounces straight back to where they were.
  let restored = false;
  window.addEventListener('pageshow', e => { if (e.persisted) restored = true; });
  function arrivedByHistory() {
    if (restored) return true;
    try { const n = performance.getEntriesByType('navigation')[0]; return !!n && n.type === 'back_forward'; } catch (_) { return false; }
  }
  // An on-screen back arrow: go back when the previous page is ours,
  // otherwise (opened from a link or a new tab) go to the fallback page.
  function goBack(fallback) {
    let ours = false;
    try { ours = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (_) {}
    if (ours && history.length > 1) history.back();
    else location.href = fallback;
  }

  let toastTimer;
  function toast(msg, kind = 'info', ms = 3800) {
    let t = $('.toast');
    if (!t) { t = el('div', { class: 'toast', role: 'status' }); document.body.append(t); }
    t.textContent = msg; t.dataset.kind = kind; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  }

  // ── session (backend JWT, kept in localStorage) ─────────────────────
  const AUTH_KEY = 'parasocials-auth';
  function jwtExp(token) {
    try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch (_) { return 0; }
  }
  function getAuth() {
    try {
      const a = JSON.parse(localStorage.getItem(AUTH_KEY));
      if (a && a.token && jwtExp(a.token) - Date.now() > 60_000) return a;
    } catch (_) {}
    return null;
  }
  function setAuth(a) { try { localStorage.setItem(AUTH_KEY, JSON.stringify(a)); } catch (_) {} }
  function clearAuth() { try { localStorage.removeItem(AUTH_KEY); } catch (_) {} }

  async function api(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { 'Accept': 'application/json' };
    if (body) headers['Content-Type'] = 'application/json';
    if (auth) {
      const a = getAuth();
      if (!a) throw Object.assign(new Error('Please sign in again.'), { code: 'auth' });
      headers['Authorization'] = `Bearer ${a.token}`;
    }
    const res = await fetch(LIVE.apiBase + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (res.status === 401 && auth) { clearAuth(); throw Object.assign(new Error('Your sign-in expired. Please sign in again.'), { code: 'auth' }); }
    if (!res.ok) throw new Error((data && (data.detail || data.message || data.error)) || `Request failed (${res.status})`);
    return data;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const old = document.querySelector(`script[src="${src}"]`);
      if (old) { if (old.dataset.loaded) return resolve(); old.addEventListener('load', resolve); old.addEventListener('error', reject); return; }
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => { s.dataset.loaded = '1'; resolve(); };
      s.onerror = () => reject(new Error('Could not load a required script. Check your connection.'));
      document.head.appendChild(s);
    });
  }

  async function activeBooking() {
    const list = await api('/my-bookings');
    return (list || []).filter(b => b.influencer_id === live.influencerId && b.remaining_seconds > 20)
      .sort((a, b) => (!!b.started_at - !!a.started_at) || (new Date(a.expires_at) - new Date(b.expires_at)))[0] || null;
  }

  // ── sign-in sheet: Google, or phone number + OTP (Firebase) ─────────
  function openSheet(content, { onClose } = {}) {
    const back = el('div', { class: 'sheet-back', role: 'dialog', 'aria-modal': 'true' });
    const sheet = el('div', { class: 'sheet' }, el('div', { class: 'grab' }), content);
    back.append(sheet);
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    back.addEventListener('click', e => { if (e.target === back) close(); });
    document.addEventListener('keydown', onKey);
    document.body.append(back);
    return { close, sheet };
  }

  // Instagram / Facebook / Snapchat… open links in their own built-in
  // browser, where Google blocks sign-in and the mic often does not work.
  function inAppBrowser() {
    const ua = navigator.userAgent || '';
    if (/Instagram/i.test(ua)) return 'Instagram';
    if (/FBAN|FBAV|FB_IAB|FB4A|FBIOS/i.test(ua)) return 'Facebook';
    if (/Snapchat/i.test(ua)) return 'Snapchat';
    if (/LinkedInApp/i.test(ua)) return 'LinkedIn';
    if (/\bLine\//i.test(ua)) return 'LINE';
    if (/Android/i.test(ua) && /; wv\)/.test(ua)) return 'this app';
    return null;
  }
  const isAndroid = () => /Android/i.test(navigator.userAgent || '');
  function openInBrowser(url) {
    if (isAndroid()) {
      const u = new URL(url || location.href);
      const target = `${u.host}${u.pathname}${u.search}`;
      location.href = `intent://${target}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u.href)};end`;
    }
  }
  function browserSheet(app, url) {
    const first = person ? person.name.split(' ')[0] : '';
    const target = url || location.href;
    const copy = el('button', { class: 'link', type: 'button', text: 'Copy link' });
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(target); copy.textContent = 'Link copied ✓'; } catch (_) { copy.textContent = target; }
    });
    const steps = isAndroid()
      ? [el('button', { class: 'btn2', type: 'button', text: 'Open in Chrome', onclick: () => { track('inapp_open_browser', { app }); openInBrowser(target); } })]
      : [el('ol', { class: 'steps' },
          el('li', { text: 'Tap ••• at the top right' }),
          el('li', { text: app === 'Instagram' ? 'Tap “Open in external browser”' : 'Tap “Open in Safari”' }))];
    track('inapp_browser_prompt', { app });
    return openSheet(el('div', {},
      el('h2', { class: 'h', text: `Open in ${isAndroid() ? 'Chrome' : 'Safari'} to talk to ${first}` }),
      el('p', { class: 'sub', text: `${app}’s built-in browser can’t sign you in or use your mic. It takes one tap.` }),
      ...steps,
      el('p', { class: 'note' }, copy)));
  }

  function signIn(opts = {}) {
    if (getAuth()) return Promise.resolve(getAuth());
    const app = inAppBrowser();
    // Google sign-in is blocked in in-app browsers; phone OTP works there.
    const phoneOnly = !!(app && app !== 'this app' && (LIVE.whatsappOtp || LIVE.firebase));
    phoneOnlyMode = phoneOnly;
    if (app && app !== 'this app' && !phoneOnly) {
      browserSheet(app, opts.chromeUrl);
      return Promise.reject(Object.assign(new Error('in-app browser'), { quiet: true }));
    }
    return new Promise((resolve, reject) => {
      let done = false;
      const err = el('p', { class: 'err', role: 'alert', hidden: true });
      const say = m => { err.hidden = !m; err.textContent = m || ''; };
      const gbox = el('div', { class: 'gbtn' });
      const phoneBox = el('div');
      const emailBox = el('div', { class: 'email-login', hidden: true });
      const emailLink = el('button', { class: 'link small', type: 'button', text: 'Sign in with email and password' });
      emailLink.addEventListener('click', () => { emailLink.hidden = true; emailBox.hidden = false; buildEmail(emailBox, say, finish); });
      const v3 = !!opts.v3;
      const nameBox = el('div', { hidden: true });
      const body = v3 ? el('div', { class: 'v3-sheet' },
        opts.paid ? el('span', { class: 'paid', text: opts.paid }) : null,
        el('div', { class: 'row' }, el('img', { src: `assets/${person.photo}`, alt: '' }), el('h2', { class: 'h', text: `${person.name.split(' ')[0]} mimmalni emani pilavali?` })),
        el('p', { class: 'sub', text: 'Google tho okka tap. Next call lo kuda mimmalni gurtupettukuntundi.' }),
        gbox, phoneBox, nameBox, err) : el('div', {},
        el('h2', { class: 'h', text: opts.title || 'One tap and you’re in' }),
        el('p', { class: 'sub', text: opts.sub || `So ${person.name.split(' ')[0]} knows it’s you next time.` }),
        gbox, phoneBox, emailBox, err,
        el('p', { class: 'note', text: 'We never post anything or share your details.' }),
        el('p', { class: 'note' }, emailLink));
      track('login_prompt');
      const ui = openSheet(body, { onClose: () => { if (!done) { track('login_cancel'); reject(Object.assign(new Error('cancelled'), { quiet: true })); } } });
      const finish = (data, method) => {
        done = true;
        setAuth({ token: data.access_token, email: data.email || '', phone: data.phone || '', userId: data.user_id });
        try { window.psIdentify && window.psIdentify(); } catch (_) {}
        track('login', { method });
        if (!v3) { ui.close(); resolve(getAuth()); return; }
        // Flow v3: the name she will call them, then on to the call.
        gbox.hidden = true; phoneBox.hidden = true;
        const field = el('input', { class: 'field', type: 'text', maxlength: '24', autocomplete: 'given-name', value: String(data.name || '').split(' ')[0] || '' });
        const go = el('button', { class: 'btn2', type: 'button', text: 'Continue →' });
        const save = async () => {
          const name = field.value.trim();
          go.disabled = true;
          if (name && live) { try { await api('/relationship/name', { method: 'POST', body: { influencer_id: live.influencerId, name } }); track('v3_name_saved'); } catch (_) {} }
          ui.close(); resolve(getAuth());
        };
        go.addEventListener('click', save);
        field.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
        nameBox.replaceChildren(el('label', { text: 'Mee peru' }), field, go);
        nameBox.hidden = false;
        setTimeout(() => field.focus(), 50);
      };

      if (!phoneOnly) loadScript('https://accounts.google.com/gsi/client').then(() => {
        google.accounts.id.initialize({
          client_id: LIVE.googleClientId, auto_select: false, ux_mode: 'popup',
          callback: async resp => {
            try { say(''); finish(await api('/auth/google', { method: 'POST', body: { id_token: resp.credential }, auth: false }), 'google'); }
            catch (e) { track('login_error', { method: 'google' }); say(`Couldn’t sign you in: ${e.message}`); }
          },
        });
        google.accounts.id.renderButton(gbox, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(340, innerWidth - 40) });
      }).catch(() => say('Google sign-in couldn’t load. Check your connection.'));

      if (LIVE.whatsappOtp) buildWhatsApp(phoneBox, say, finish);
      else if (LIVE.firebase) buildPhone(phoneBox, say, finish);
    });
  }

  // Email + password: only for accounts the team sets up (there is no
  // sign-up), e.g. the login a payment reviewer is given.
  function buildEmail(box, say, finish) {
    if (box.childElementCount) return;
    const email = el('input', { class: 'field', type: 'email', autocomplete: 'username', placeholder: 'Email', 'aria-label': 'Email' });
    const pass = el('input', { class: 'field', type: 'password', autocomplete: 'current-password', placeholder: 'Password', 'aria-label': 'Password' });
    const go = el('button', { class: 'btn2', type: 'submit', text: 'Sign in' });
    const form = el('form', {}, email, pass, go);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!email.value.trim() || !pass.value) { say('Enter your email and password.'); return; }
      go.disabled = true; go.textContent = 'Signing in…';
      try { say(''); finish(await api('/auth/password', { method: 'POST', body: { email: email.value.trim(), password: pass.value }, auth: false }), 'email'); }
      catch (err) { track('login_error', { method: 'email' }); say(err.message || 'Couldn’t sign you in.'); }
      finally { go.disabled = false; go.textContent = 'Sign in'; }
    });
    box.append(el('div', { class: 'or', text: 'or use email' }), form);
    email.focus();
  }

  // WhatsApp OTP (our backend sends the code through Meta's WhatsApp Cloud API).
  function buildWhatsApp(box, say, finish) {
    const num = el('input', { class: 'field', type: 'tel', inputmode: 'numeric', autocomplete: 'tel-national', maxlength: '10', placeholder: '98765 43210', 'aria-label': 'WhatsApp number' });
    const send = el('button', { class: 'btn2', type: 'button', text: 'Get code on WhatsApp' });
    const code = el('input', { class: 'field otp', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', placeholder: '••••••', 'aria-label': 'Code from WhatsApp' });
    const verify = el('button', { class: 'btn2', type: 'button', text: 'Verify & continue' });
    const change = el('button', { class: 'link', type: 'button', text: 'Change number' });
    const resend = el('button', { class: 'link', type: 'button', text: 'Send again', disabled: true });
    const step1 = el('div', {}, el('div', { class: 'phone-row' }, el('span', { class: 'cc', text: '+91' }), num), send);
    const step2 = el('div', { hidden: true }, el('p', { class: 'sub', style: 'margin:0 0 10px' }), code, verify, el('p', { class: 'note' }, change, ' · ', resend));
    box.append(el('div', { class: 'or', text: phoneOnlyText() }), step1, step2);
    let phone = '', timer = null;
    const wait = () => {
      let left = 30; resend.disabled = true; resend.textContent = `Send again in ${left}s`;
      clearInterval(timer);
      timer = setInterval(() => { left--; if (left <= 0) { clearInterval(timer); resend.disabled = false; resend.textContent = 'Send again'; } else resend.textContent = `Send again in ${left}s`; }, 1000);
    };
    async function sendCode() {
      const digits = num.value.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) { say('Enter your 10-digit mobile number.'); return; }
      say(''); send.disabled = true; send.textContent = 'Sending…';
      try {
        await api('/auth/otp/send', { method: 'POST', body: { phone: digits }, auth: false });
        phone = digits;
        step1.hidden = true; step2.hidden = false;
        step2.querySelector('.sub').textContent = `Code sent on WhatsApp to +91 ${digits}`;
        track('otp_sent', { channel: 'whatsapp' });
        wait(); code.focus();
      } catch (e) {
        track('login_error', { method: 'whatsapp', step: 'send_otp' });
        say(e.message || 'Couldn’t send the code. Try again.');
      } finally { send.disabled = false; send.textContent = 'Get code on WhatsApp'; }
    }
    async function doVerify() {
      const c = code.value.replace(/\D/g, '');
      if (c.length !== 6) { say('Enter the 6-digit code.'); return; }
      say(''); verify.disabled = true; verify.textContent = 'Checking…';
      try {
        finish(await api('/auth/otp/verify', { method: 'POST', body: { phone, code: c }, auth: false }), 'whatsapp');
      } catch (e) {
        track('login_error', { method: 'whatsapp', step: 'verify_otp' });
        say(e.message || 'That code isn’t right. Try again.');
      } finally { verify.disabled = false; verify.textContent = 'Verify & continue'; }
    }
    send.addEventListener('click', sendCode);
    num.addEventListener('keydown', e => { if (e.key === 'Enter') sendCode(); });
    resend.addEventListener('click', () => { step2.hidden = true; step1.hidden = false; num.value = phone; sendCode(); });
    verify.addEventListener('click', doVerify);
    code.addEventListener('input', () => { if (code.value.replace(/\D/g, '').length === 6) doVerify(); });
    change.addEventListener('click', () => { step2.hidden = true; step1.hidden = false; code.value = ''; });
  }
  let phoneOnlyMode = false;
  const phoneOnlyText = () => (phoneOnlyMode ? 'Continue with your WhatsApp number' : 'or use your WhatsApp number');

  function buildPhone(box, say, finish) {
    const V = '10.12.5';
    const num = el('input', { class: 'field', type: 'tel', inputmode: 'numeric', autocomplete: 'tel-national', maxlength: '10', placeholder: '98765 43210', 'aria-label': 'Mobile number' });
    const send = el('button', { class: 'btn2', type: 'button', text: 'Send OTP' });
    const code = el('input', { class: 'field otp', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', placeholder: '••••••', 'aria-label': 'OTP code' });
    const verify = el('button', { class: 'btn2', type: 'button', text: 'Verify & continue' });
    const change = el('button', { class: 'link', type: 'button', text: 'Change number' });
    const step1 = el('div', {}, el('div', { class: 'phone-row' }, el('span', { class: 'cc', text: '+91' }), num), send);
    const step2 = el('div', { hidden: true }, el('p', { class: 'sub', style: 'margin:0 0 10px' }), code, verify, el('p', { class: 'note' }, change));
    const recaptcha = el('div', { id: 'recaptcha-box' });
    box.append(el('div', { class: 'or', text: 'or use your phone' }), step1, step2, recaptcha);
    let confirmation = null, verifier = null;

    async function ready() {
      await loadScript(`https://www.gstatic.com/firebasejs/${V}/firebase-app-compat.js`);
      await loadScript(`https://www.gstatic.com/firebasejs/${V}/firebase-auth-compat.js`);
      if (!firebase.apps.length) firebase.initializeApp(LIVE.firebase);
      if (!verifier) verifier = new firebase.auth.RecaptchaVerifier('recaptcha-box', { size: 'invisible' });
    }
    send.addEventListener('click', async () => {
      const digits = num.value.replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(digits)) { say('Enter your 10-digit mobile number.'); return; }
      say(''); send.disabled = true; send.textContent = 'Sending…';
      try {
        await ready();
        confirmation = await firebase.auth().signInWithPhoneNumber(`+91${digits}`, verifier);
        step1.hidden = true; step2.hidden = false;
        step2.querySelector('.sub').textContent = `Code sent to +91 ${digits}`;
        track('otp_sent');
        code.focus();
      } catch (e) {
        track('login_error', { method: 'phone', step: 'send_otp', error_code: (e && e.code) || 'unknown' });
        say(e && e.code === 'auth/too-many-requests' ? 'Too many tries. Please wait a bit, or use Google.' : 'Couldn’t send the code. Check the number and try again.');
        try { verifier && verifier.clear(); } catch (_) {}
        verifier = null;
      } finally { send.disabled = false; send.textContent = 'Send OTP'; }
    });
    async function doVerify() {
      const c = code.value.replace(/\D/g, '');
      if (c.length !== 6 || !confirmation) { say('Enter the 6-digit code.'); return; }
      say(''); verify.disabled = true; verify.textContent = 'Checking…';
      try {
        const cred = await confirmation.confirm(c);
        const token = await cred.user.getIdToken();
        finish(await api('/auth/phone', { method: 'POST', body: { id_token: token }, auth: false }), 'phone');
      } catch (e) {
        track('login_error', { method: 'phone', step: 'verify_otp', error_code: (e && e.code) || 'unknown' });
        say(e && e.code === 'auth/invalid-verification-code' ? 'That code isn’t right. Try again.' : `Couldn’t verify: ${e.message || e}`);
      } finally { verify.disabled = false; verify.textContent = 'Verify & continue'; }
    }
    verify.addEventListener('click', doVerify);
    code.addEventListener('input', () => { if (code.value.replace(/\D/g, '').length === 6) doVerify(); });
    change.addEventListener('click', () => { step2.hidden = true; step1.hidden = false; code.value = ''; });
  }

  // ── payment ─────────────────────────────────────────────────────────
  // LIVE.payMode 'link' (default): Razorpay Payment Link, paid on
  // Razorpay's own page (rzp.io). Works whatever websites are registered
  // with the Razorpay account. 'checkout': the in-page pop-up, which
  // only works once this site is registered there.
  //
  // Every payment link opened from this browser is remembered for an hour
  // (links expire after 30 min; a late return still gets booked). Before
  // anyone pays again, and whenever a pricing page opens, the remembered
  // links are checked first: a paid one becomes the booking, so a payer
  // whose return from Razorpay got lost is never asked to pay twice.
  const PAY_KEY = 'ps-pay';
  const PAY_TTL = 60 * 60 * 1000;
  const payList = () => {
    try {
      const v = JSON.parse(localStorage.getItem(PAY_KEY) || 'null');
      return (Array.isArray(v) ? v : v ? [v] : []).filter(x => x && x.link_id && Date.now() - (x.t || 0) < PAY_TTL);
    } catch (_) { return []; }
  };
  const payStore = list => { try { list.length ? localStorage.setItem(PAY_KEY, JSON.stringify(list.slice(-6))) : localStorage.removeItem(PAY_KEY); } catch (_) {} };
  const paySave = v => payStore([...payList().filter(x => x.link_id !== v.link_id), v]);
  const payDrop = linkId => payStore(payList().filter(x => x.link_id !== linkId));
  const linkStatus = linkId => {
    const entry = payList().find(x => x.link_id === linkId);
    // A link paid before signing in is claimed for this account with its one-time token.
    if (entry && entry.claim) return api('/payment/claim-link', { method: 'POST', body: { link_id: linkId, claim_token: entry.claim } });
    return api('/payment/link-status', { method: 'POST', body: { link_id: linkId } });
  };
  // Pay first, sign in after: allowed when the fan can sign in on this page
  // afterwards (in an in-app browser only phone OTP works there).
  const guestCheckout = () => !getAuth() && (!inAppBrowser() || !!(LIVE.whatsappOtp || LIVE.firebase) || inAppBrowser() === 'this app');
  const trackPurchase = (s, linkId, minutes, kind) => {
    const value = priceOf(minutes);
    track('purchase', { transaction_id: s.payment_id || linkId, currency: 'INR', value, minutes, purchase_kind: kind, booking_id: s.booking_id, items: itemsFor(minutes, kind, value) });
  };

  // Check this creator's remembered links, newest first. Returns
  // { paid, entry } for the first paid one (now booked by the server), else
  // { open: [entries still waiting for payment] }. Only a sign-in error throws.
  async function checkPendingLinks(kind) {
    const open = [];
    for (const entry of payList().filter(x => x.id === id && (!kind || x.kind === kind)).reverse()) {
      let s = null;
      try { s = await linkStatus(entry.link_id); } catch (e) {
        if (e.code === 'auth') throw e;
        if (/different account/.test(e.message || '')) payDrop(entry.link_id);
        continue;
      }
      if (s && s.status === 'paid' && s.booking_id) {
        payDrop(entry.link_id);
        trackPurchase(s, entry.link_id, entry.minutes || s.minutes, entry.kind || 'new');
        return { paid: s, entry };
      }
      if (s && s.status === 'created') open.push(entry);
      else if (s) payDrop(entry.link_id);   // cancelled / expired
    }
    return { open };
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const itemsFor = (minutes, kind, value) => [{ item_id: id, item_name: person ? person.name : id, item_category: kind === 'topup' ? 'top-up' : 'call', item_variant: `${minutes} min`, price: value, quantity: 1 }];

  async function pay(minutes, opts = {}) {
    return LIVE.payMode === 'checkout' ? payCheckout(minutes, opts) : payLink(minutes, opts);
  }

  // New calls: go to Razorpay's page; it brings the payer back to
  // checkout.html, where finishLinkPayment() picks it up. Top-ups: the
  // payment opens in a new tab so the call keeps going; we watch it here.
  async function payLink(minutes, { extendBookingId, onOpen } = {}) {
    const kind = extendBookingId ? 'topup' : 'new';
    const value = priceOf(minutes);
    track('begin_checkout', { currency: 'INR', value, minutes, purchase_kind: kind, items: itemsFor(minutes, kind, value) });
    // A tab must be opened straight from the tap, before any await, or the
    // browser blocks it.
    let tab = null;
    if (kind === 'topup') {
      try { tab = window.open('', '_blank'); } catch (_) {}
      if (tab) { try { tab.document.write('<p style="font:18px sans-serif;padding:24px">Opening payment…</p>'); } catch (_) {} }
    }
    const notes = { source: location.hostname, site_creator: id, ...offerNotes() };
    if (extendBookingId) notes.extend_booking_id = String(extendBookingId);
    const back = `${location.origin}/checkout.html?id=${encodeURIComponent(id)}&plink=1${kind === 'topup' ? '&topup=1' : ''}`;
    const extend = extendBookingId ? String(extendBookingId) : '';
    let link;
    try {
      const guest = kind === 'new' && !getAuth();
      // Paid already on an earlier link (its return got lost)? Use that.
      const pending = guest ? { open: payList().filter(x => x.id === id && x.claim) } : await checkPendingLinks(kind);
      if (pending.paid && (kind === 'new' || String(pending.entry.extend || '') === extend)) {
        try { tab && tab.close(); } catch (_) {}
        toast('Your earlier payment went through. No need to pay again.', 'info', 5000);
        return pending.paid.booking_id;
      }
      // A link for the same purchase that is still open: reuse it rather
      // than making a second payable link.
      const same = (pending.open || []).find(x => x.short_url && x.minutes === minutes && x.kind === kind
        && String(x.extend || '') === extend && Date.now() - x.t < 20 * 60 * 1000);
      link = same ? { link_id: same.link_id, short_url: same.short_url, claim_token: same.claim }
        : await api(guest ? '/payment/create-guest-link' : '/payment/create-link', { method: 'POST', auth: !guest, body: {
          duration_minutes: minutes, influencer_id: live.influencerId, provider_name: 'deepgram', currency: 'INR', notes, return_url: back,
        } });
    } catch (e) { try { tab && tab.close(); } catch (_) {} throw e; }
    paySave({ link_id: link.link_id, short_url: link.short_url, minutes, kind, value, id, extend, t: Date.now(), ...(link.claim_token ? { claim: link.claim_token } : {}) });
    track('payment_opened', { minutes, purchase_kind: kind, value, pay_mode: 'link' });

    if (kind === 'new') {
      location.href = link.short_url;
      return new Promise(() => {}); // the page is leaving
    }

    if (tab) { try { tab.location.href = link.short_url; } catch (_) { tab = null; } }
    let sheet = null;
    if (!tab) {
      // Pop-up blocked: one more tap opens it.
      const a = el('a', { class: 'btn2', href: link.short_url, target: '_blank', rel: 'noopener', text: `Pay ₹${value}` });
      sheet = openSheet(el('div', {}, el('h2', { class: 'h', text: `Add ${minutes} min` }),
        el('p', { class: 'sub', text: 'Payment opens in a new tab. Come back here when it’s done.' }), a), {});
    }
    onOpen && onOpen();
    try {
      const r = await watchLink(link.link_id, { tab, until: Date.now() + 115000 });
      trackPurchase(r, link.link_id, minutes, kind);
      payDrop(link.link_id);
      return r.booking_id;
    } finally { try { sheet && sheet.close(); } catch (_) {} }
  }

  // Poll the link until it is paid, closed or out of time.
  async function watchLink(linkId, { tab, until }) {
    let closedAt = 0;
    let wake = null;
    const onVis = () => { if (document.visibilityState === 'visible' && wake) wake(); };
    document.addEventListener('visibilitychange', onVis);
    try {
      while (Date.now() < until) {
        await new Promise(r => { wake = r; setTimeout(r, 2500); });
        wake = null;
        let s = null;
        try { s = await linkStatus(linkId); } catch (e) { if (e.code === 'auth') throw e; }
        if (s && s.status === 'paid' && s.booking_id) return s;
        if (s && (s.status === 'cancelled' || s.status === 'expired')) break;
        if (tab && tab.closed && !closedAt) closedAt = Date.now();
        if (closedAt && Date.now() - closedAt > 8000) break; // closed the tab without paying
      }
    } finally { document.removeEventListener('visibilitychange', onVis); }
    track('payment_cancelled', { purchase_kind: 'topup', pay_mode: 'link' });
    throw Object.assign(new Error('Payment not completed.'), { quiet: !!(tab && tab.closed) });
  }

  // On checkout.html: finish a payment Razorpay just sent the payer back
  // from (or one paid earlier whose return was lost). Resolves with
  // { bookingId, topup } once paid, null when there is nothing to finish.
  async function finishLinkPayment({ onChecking } = {}) {
    const href = location.href;
    // A guest payment carried over from an in-app browser (Instagram) to
    // Chrome: remember its claim here so this browser can book it.
    try {
      const q = new URLSearchParams(location.search);
      const cl = q.get('claim'), lid = q.get('razorpay_payment_link_id');
      if (cl && lid && !payList().some(x => x.link_id === lid)) paySave({ link_id: lid, claim: cl, id, kind: 'new', minutes: Number(q.get('minutes')) || undefined, t: Date.now() });
    } catch (_) {}
    const m = href.match(/razorpay_payment_link_id=(plink_[A-Za-z0-9]+)/);
    const returned = !!m || /[?&]plink=1/.test(href);
    const topup = /[?&]topup=1/.test(href);
    if (returned) history.replaceState(null, '', `${location.pathname}?id=${encodeURIComponent(id)}`);
    if (!getAuth()) {
      const paidReturn = /razorpay_payment_link_status=paid/.test(href);
      const guestLink = payList().some(x => x.id === id && x.claim && (!m || x.link_id === m[1]));
      if (!(returned && paidReturn && guestLink)) return null;
      track('guest_paid_sign_in_prompt');
      const entry = payList().find(x => x.id === id && x.claim && (!m || x.link_id === m[1]));
      const chromeUrl = entry ? `${location.origin}/checkout.html?id=${encodeURIComponent(id)}&plink=1&razorpay_payment_link_id=${encodeURIComponent(entry.link_id)}&razorpay_payment_link_status=paid&claim=${encodeURIComponent(entry.claim)}${entry.minutes ? `&minutes=${entry.minutes}` : ''}` : null;
      try {
        await signIn({ title: 'Payment received ✓', sub: `Log in to start your call with ${person.name.split(' ')[0]}. Your payment is saved to this account.`,
          v3: !!(live && live.flowV3), paid: entry && entry.value ? `₹${entry.value} andindi ✓` : 'Payment andindi ✓', chromeUrl });
      } catch (e) {
        throw Object.assign(new Error('Your payment is safe. Log in with the button below to start your call.'), { quiet: false });
      }
    }
    let done = [];
    try { done = JSON.parse(sessionStorage.getItem('ps-pay-done') || '[]'); } catch (_) {}
    if (m && done.includes(m[1])) return null;   // this return was already handled once
    const markDone = l => { try { sessionStorage.setItem('ps-pay-done', JSON.stringify([...done, l].slice(-10))); } catch (_) {} };
    const mine = payList().filter(x => x.id === id);
    const linkId = (m && m[1]) || (returned && mine.length ? mine[mine.length - 1].link_id : null);
    let s = null;
    if (linkId) {
      onChecking && onChecking();
      // Razorpay can take a few seconds to mark the link paid after the redirect.
      for (let i = 0; i < 8; i++) {
        try { s = await linkStatus(linkId); } catch (e) {
          if (e.code === 'auth' || /different account/.test(e.message)) { payDrop(linkId); throw e; }
        }
        if (s && s.status === 'paid' && s.booking_id) break;
        if (s && (s.status === 'cancelled' || s.status === 'expired')) break;
        if (i < 7) await sleep(2000);
      }
      if (s && s.status === 'paid' && s.booking_id) {
        const entry = mine.find(x => x.link_id === linkId);
        if (!topup || entry) trackPurchase(s, linkId, (entry && entry.minutes) || s.minutes, topup ? 'topup' : 'new');
        payDrop(linkId); markDone(linkId);
        return { bookingId: s.booking_id, topup };
      }
      if (s && s.status !== 'created') payDrop(linkId);
    }
    // Any other link opened here in the last hour that has been paid.
    if (mine.some(x => x.link_id !== linkId)) {
      if (!linkId && onChecking) onChecking();
      const other = await checkPendingLinks();
      if (other.paid) return { bookingId: other.paid.booking_id, topup: other.entry.kind === 'topup' };
    }
    if (returned) {
      track('payment_failed', { purchase_kind: topup ? 'topup' : 'new', pay_mode: 'link', link_status: s ? s.status : 'unknown' });
      throw new Error(s && s.status === 'created'
        ? 'We haven’t received the payment yet. If money was taken, wait a minute and open this page again. Don’t pay twice.'
        : 'Payment didn’t go through. No money was taken.');
    }
    return null;
  }

  // ── pop-up checkout: create order → Razorpay → verify. Resolves with booking id.
  async function payCheckout(minutes, { extendBookingId, onOpen } = {}) {
    const kind = extendBookingId ? 'topup' : 'new';
    const value = priceOf(minutes);
    const items = itemsFor(minutes, kind, value);
    track('begin_checkout', { currency: 'INR', value, minutes, purchase_kind: kind, items });
    const notes = { source: location.hostname, site_creator: id, ...offerNotes() };
    if (extendBookingId) notes.extend_booking_id = String(extendBookingId);
    const order = await api('/payment/create-order', { method: 'POST', body: {
      duration_minutes: minutes, influencer_id: live.influencerId, provider_name: 'deepgram', currency: 'INR', notes,
    } });
    await loadScript('https://checkout.razorpay.com/v1/checkout.js');
    const a = getAuth() || {};
    return new Promise((resolve, reject) => {
      const rzp = new Razorpay({
        key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
        name: 'Parasocials', description: `${minutes} min with ${person.name}`,
        prefill: { email: a.email || '', contact: a.phone || '' },
        theme: { color: '#171D14' },
        handler: async r => {
          try {
            const v = await api('/payment/verify-payment', { method: 'POST', body: {
              razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature,
            } });
            track('purchase', { transaction_id: r.razorpay_payment_id, currency: 'INR', value, minutes, purchase_kind: kind, booking_id: v.booking_id, items });
            resolve(v.booking_id);
          } catch (e) { track('payment_verify_failed', { minutes, purchase_kind: kind }); reject(new Error(`Payment received, but we couldn’t confirm it (${e.message}). Don’t pay again — contact support.`)); }
        },
        modal: { ondismiss: () => { track('payment_cancelled', { minutes, purchase_kind: kind, value }); reject(Object.assign(new Error('Payment cancelled.'), { quiet: true })); } },
      });
      rzp.on('payment.failed', r => {
        const err = (r && r.error) || {};
        track('payment_failed', { minutes, purchase_kind: kind, value, error_code: err.code, error_reason: err.reason, payment_method: err.metadata && err.metadata.payment_method });
        reject(new Error(err.description || 'Payment failed.'));
      });
      rzp.open();
      track('payment_opened', { minutes, purchase_kind: kind, value });
      onOpen && onOpen();
    });
  }

  window.PS = { offer: OFFER, offerNotes, callMode, LIVE, live, person, id, track, $, el, icon, toast, getAuth, clearAuth, api, loadScript, activeBooking, signIn, pay, finishLinkPayment, openSheet, inAppBrowser, browserSheet, arrivedByHistory, goBack, guestCheckout };
})();
