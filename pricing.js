// Pricing page: pick a session → sign in → pay → call. One screen, no
// scrolling: who you are calling, the plans, the button.
(function () {
  'use strict';
  const { LIVE, live, person, id, track, $, el, icon, toast, getAuth, activeBooking, signIn, pay, finishLinkPayment, inAppBrowser, browserSheet, arrivedByHistory, goBack } = window.PS;
  const root = $('#app');
  if (!live || !person) { root.append(el('p', { class: 'err-card', text: 'This creator isn’t taking calls yet.' })); return; }
  const first = person.name.split(' ')[0];
  document.title = `Talk to ${first} · Parasocials`;

  // A creator can relabel or re-highlight plans (live.packageOverrides, keyed by minutes)
  // and pick which plan starts selected (live.defaultMinutes).
  // Flow v3: plans are roles ("Make Sreemukhi your best friend"), longest first.
  const V3 = !!(live.flowV3 && window.PSV3);
  let PACKS = LIVE.packages.map(p => Object.assign({}, p, (live.packageOverrides || {})[p.minutes] || {}));
  if (V3) {
    PACKS = (live.roles || []).map(r => Object.assign({}, LIVE.packages.find(p => p.minutes === r.m) || {}, { role: r })).filter(p => p.price);
    document.body.classList.add('v3');
  }
  let pkg = PACKS.find(p => p.minutes === live.defaultMinutes) || PACKS.find(p => p.highlight || (p.role && p.role.best)) || PACKS[0];
  let busy = false, busyText = 'Opening payment…';
  track('pricing_view', { signed_in: getAuth() ? 'yes' : 'no' });

  // The call starts in the creator's main language; the conversation
  // switches by itself if the caller speaks another one.
  const lang = live.languages[0].code;

  // Opened inside Instagram/Facebook: say so before they pick and pay.
  const app = inAppBrowser && inAppBrowser();
  const inApp = app && app !== 'this app'
    ? el('button', { class: 'inapp', type: 'button', onclick: () => browserSheet(app) },
        el('span', { text: `Opened from ${app}? Open in your browser for the call to work` }), el('b', { text: 'Open →' }))
    : null;

  const resume = el('a', { class: 'resume', hidden: true, href: '#' });
  // Flow v3 mode cards: emoji, mode name, "₹59 · 3 min", optional tag.
  const cards = V3 ? PACKS.map(p => {
    const b = el('button', { class: 'v3-mode', type: 'button', role: 'radio', 'aria-checked': String(p === pkg), 'aria-label': `${p.role.name}, ₹${p.price}, ${p.minutes} minutes` },
      p.role.tag ? el('span', { class: 'tag', 'aria-hidden': 'true', text: `⭐ ${p.role.tag}` }) : null,
      el('span', { class: 'em', 'aria-hidden': 'true', text: p.role.e }),
      el('b', { 'aria-hidden': 'true', text: p.role.name }),
      el('small', { 'aria-hidden': 'true' }, el('strong', { text: `₹${p.price}` }), ` · ${p.minutes} min`));
    b.addEventListener('click', () => {
      pkg = p; cards.forEach(c => c.setAttribute('aria-checked', String(c === b))); paint();
      track('package_selected', { minutes: p.minutes, value: p.price, currency: 'INR', role: p.role.name });
    });
    return b;
  }) : PACKS.map(p => {
    // one row per plan, in time order; the highlighted plan (Bestie mode) wears a lime ring
    const b = el('button', { class: p.highlight ? 'pack bestie' : 'pack', type: 'button', role: 'radio', 'aria-checked': String(p === pkg), 'aria-label': `${p.minutes} minutes${p.label ? ', ' + p.label : ''}, ₹${p.price}` },
      el('span', { class: 'mins', 'aria-hidden': 'true', text: `${p.minutes} min` }),
      el('span', { class: 'plan', 'aria-hidden': 'true' }, p.label ? el('span', { class: 'label', text: p.label }) : null),
      el('span', { class: 'price', text: `₹${p.price}`, 'aria-hidden': 'true' }),
      el('span', { class: 'tick', 'aria-hidden': 'true' }),
      p.badge ? el('span', { class: 'badge', 'aria-hidden': 'true', text: p.badge }) : null,
    );
    b.addEventListener('click', () => { pkg = p; cards.forEach(c => c.setAttribute('aria-checked', String(c === b))); paint(); track('package_selected', { minutes: p.minutes, value: p.price, currency: 'INR' }); });
    return b;
  });

  const cta = el('button', { class: 'cta', type: 'button' });
  // Already have talk time (paid earlier or given access)? Sign in here; the
  // call opens by itself when the account has minutes left.
  const haveTime = V3 && !getAuth() ? el('button', { class: 'v3m-signin', type: 'button' }, 'Already have talk time? ', el('u', { text: 'Sign in' })) : null;
  if (haveTime) haveTime.addEventListener('click', async () => {
    track('pricing_signin_click');
    try {
      await signIn({ title: 'Sign in', sub: 'Use the same Google account or email you used before.' });
      haveTime.remove();
      const b = await activeBooking().catch(() => null);
      if (b) goToBooking(b, 'pricing_sign_in', true);
      else toast(`No talk time on this account yet. Pick a mode to talk to ${first}.`, 'info', 6000);
    } catch (e) { if (!e.quiet) toast(e.message, 'error', 6000); }
  });

  if (V3) {
    root.classList.add('v3p');
    document.body.classList.add('v3m');
    root.append(
      el('div', { class: 'topbar' },
        el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back', onclick: e => { e.preventDefault(); goBack(`/${id}`); } }, icon('back')),
        el('span', { class: 'brand' }, el('img', { src: 'assets/brand/logo-light.svg', alt: 'parasocials' })),
        el('span', { class: 'topbar-gap' })),
      el('div', { class: 'v3m-head' },
        el('img', { src: `assets/${person.photo}`, alt: '' }),
        el('h1', { class: 'h' }, `Make ${first}`, el('br'), 'your…')),
      resume,
      el('div', { class: 'v3m-grid', role: 'radiogroup', 'aria-label': 'Choose a mode' }, cards),
      (live.wishes || []).length ? el('div', { class: 'v3m-wishes' },
        el('p', { class: 'v3m-wl', text: `🎁 Or send a wish in ${first}’s voice` }),
        el('div', { class: 'v3m-wrow' }, live.wishes.map(w => el('a', { class: 'v3m-wish', href: `/wish?k=${w.kind}`, onclick: () => track('wish_entry_click', { kind: w.kind }) },
          el('span', { class: 'em', 'aria-hidden': 'true', text: w.e }), el('b', { text: w.name }), el('small', { text: `₹${w.price}` }))))) : null,
      haveTime,
      el('p', { class: 'v3m-trust', text: `AI voice, made with ${first}’s permission` }));
  } else root.append(...[
    el('div', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back', onclick: e => { e.preventDefault(); goBack(`/${id}`); } }, icon('back')),
      el('span', { class: 'brand' }, el('img', { src: 'assets/brand/logo-light.svg', alt: 'parasocials' })),
      el('span', { class: 'topbar-gap' })),
    inApp,
    el('div', { class: 'avatar' }, el('img', { src: `assets/${person.photo}`, alt: '' }), el('span', { class: 'live-dot', title: 'Available now' })),
    el('h1', { class: 'title h', text: `Talk to ${first}` }),
    resume,
    el('p', { class: 'pick-label', text: 'Choose your call time' }),
    el('div', { class: 'packs', role: 'radiogroup', 'aria-label': 'Choose your call time' }, cards),
  ].filter(Boolean));
  document.body.append(el('div', { class: 'dock' }, el('div', { class: 'dock-inner' }, cta)));

  function paint() {
    if (V3) cta.replaceChildren(...(busy ? [document.createTextNode(busyText)] : [icon('phone'), document.createTextNode(`${pkg.role.cta} · ₹${pkg.price}`)]));
    else cta.replaceChildren(icon('phone'), document.createTextNode(busy ? busyText : `Call for ${pkg.minutes} min · ₹${pkg.price}`));
    cta.disabled = busy;
  }
  paint();

  // Signed in with talk time left: straight to the call, no extra button.
  // Guarded so a call page that bounces back here can never loop.
  function goToBooking(b, why, force) {
    let recent = 0;
    try { recent = Number(sessionStorage.getItem('ps_autogo') || 0); } catch (_) {}
    if (!force && Date.now() - recent < 15000) return false;
    try { sessionStorage.setItem('ps_autogo', String(Date.now())); } catch (_) {}
    track('booking_auto_open', { reason: why, minutes_left: Math.floor(b.remaining_seconds / 60) });
    busy = true; busyText = `Opening your call with ${first}…`; paint();
    location.replace(`./call.html?id=${encodeURIComponent(id)}&booking=${b.id}`);
    return true;
  }

  async function showResume(autoOpen = true) {
    if (!getAuth()) { resume.hidden = true; return; }
    try {
      const b = await activeBooking();
      if (!b) { resume.hidden = true; return; }
      if (autoOpen && goToBooking(b, 'page_open')) return;
      const mins = Math.max(1, Math.floor(b.remaining_seconds / 60));
      resume.href = `./call.html?id=${encodeURIComponent(id)}&booking=${b.id}`;
      resume.replaceChildren(el('span', {}, el('b', { text: `${mins} min` }), ' left with ', first), el('span', { class: 'go', text: 'Call now →' }));
      if (resume.hidden) track('resume_offer_shown', { minutes_left: mins });
      resume.hidden = false;
    } catch (_) { resume.hidden = true; }
  }
  resume.addEventListener('click', () => track('resume_click'));

  // Back from Razorpay's payment page (or a payment whose return got lost).
  const toCall = bookingId => { location.replace(`./call.html?id=${encodeURIComponent(id)}${bookingId ? `&booking=${bookingId}` : ''}&paid=1`); };
  const finishReturn = async (autoOpen = true) => {
    try {
      const done = await finishLinkPayment({ onChecking: () => { busy = true; busyText = 'Confirming your payment…'; paint(); } });
      if (done && done.topup) return topupDone();
      if (done) return toCall(done.bookingId);
    } catch (e) { if (!e.quiet) toast(e.message, 'error', 9000); }
    busy = false; busyText = 'Opening payment…'; paint();
    showResume(autoOpen);
  };
  finishReturn(!arrivedByHistory());
  // Coming back with the browser's Back button restores this page from
  // memory without running it again (it would still say "Opening payment…"
  // and never notice the payment). Check again whenever that happens.
  // Here the caller pressed Back on purpose, so only a just-paid link opens
  // the call; talk time left shows as the "Call now" bar instead of
  // bouncing them forward again.
  window.addEventListener('pageshow', e => { if (e.persisted) finishReturn(false); });

  // A top-up paid in its own tab: the call is still open in the first tab.
  function topupDone() {
    root.replaceChildren(el('div', { class: 'paid-done' },
      el('div', { class: 'avatar' }, el('img', { src: `assets/${person.photo}`, alt: '' })),
      el('h1', { class: 'title h', text: 'Time added ✓' }),
      el('p', { class: 'sub', text: `Go back to your call with ${first}. This tab can be closed.` })));
    document.querySelector('.dock') && document.querySelector('.dock').remove();
    setTimeout(() => { try { window.close(); } catch (_) {} }, 1500);
  }

  cta.addEventListener('click', async () => {
    if (busy) return;
    track('pay_button_click', { minutes: pkg.minutes, value: pkg.price, currency: 'INR', language: lang, signed_in: getAuth() ? 'yes' : 'no' });
    try {
      // Pay first, sign in after (when sign-in will work on the way back).
      // Flow v3 always pays first, even inside Instagram: the claim travels
      // to Chrome with the "open in browser" link if sign-in needs it.
      if (V3 && !getAuth()) {
        busy = true; busyText = window.PSV3.CP.yay; paint(); cta.classList.add('yay');
        window.PSV3.celebrate(cta);
        await new Promise(r => setTimeout(r, 900));
        cta.classList.remove('yay'); busyText = window.PSV3.CP.opening; paint();
      } else if (!(window.PS.guestCheckout && window.PS.guestCheckout())) {
        await signIn();
        const booked = await activeBooking().catch(() => null);
        if (booked && goToBooking(booked, 'after_sign_in', true)) return;
      }
      if (V3 && getAuth() && !busy) { busy = true; busyText = window.PSV3.CP.yay; paint(); window.PSV3.celebrate(cta); await new Promise(r => setTimeout(r, 900)); }
      busy = true; busyText = V3 ? window.PSV3.CP.opening : 'Opening payment…'; paint();
      toCall(await pay(pkg.minutes));
    } catch (e) {
      if (!e.quiet) toast(e.message, 'error', 6000);
      showResume();
    } finally { busy = false; paint(); }
  });
})();
