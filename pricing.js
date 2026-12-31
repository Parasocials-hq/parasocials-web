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
  // Batch links (live.offers, flow.js): one package covers every mode.
  // 'single' shows just that package; 'modes' keeps the mode cards, all at
  // the one price, after an optional free trial call.
  const OFF = window.PS.offer, STYLE = V3 && OFF && OFF.cfg ? OFF.cfg.style || null : null;
  const trialKey = 'ps_trial_' + id;
  const trialUsed = () => { try { return !!localStorage.getItem(trialKey); } catch (_) { return false; } };
  const trial = STYLE === 'modes' && OFF.cfg.trial && !trialUsed() ? OFF.cfg.trial : 0;
  if (STYLE) {
    const one = LIVE.packages[0];
    PACKS = STYLE === 'modes' ? (live.roles || []).filter(r => r.m > 1).map(r => Object.assign({}, one, { role: r }))
      : [Object.assign({}, one, { role: { name: `${one.minutes} minutes`, cta: `Call ${first}` } })];
  }
  let pkg = (STYLE ? PACKS.find(p => p.role && p.role.tag) : null) || PACKS.find(p => p.minutes === live.defaultMinutes) || PACKS.find(p => p.highlight || (p.role && p.role.best)) || PACKS[0];
  // Batch pages: the price card on top shows the chosen mode under ₹50.
  const ymEm = el('span', { class: 'em', 'aria-hidden': 'true' }), ymName = el('b');
  const ymBox = el('div', { class: 'v3x-ym' }, ymEm, el('div', {}, el('small', { text: 'Your mode' }), ymName));
  const setYm = bump => {
    ymEm.textContent = (pkg.role && pkg.role.e) || ''; ymName.textContent = (pkg.role && pkg.role.name) || '';
    if (bump) { ymBox.classList.remove('bump'); void ymBox.offsetWidth; ymBox.classList.add('bump'); }
  };
  if (STYLE === 'modes') setYm(false);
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
    const priceText = trial ? `Free ${trial} min` : `₹${p.price}${p.only ? ' only' : ''}`;
    const b = el('button', { class: STYLE ? 'v3-mode v3x-tile' : 'v3-mode', type: 'button', role: 'radio', 'aria-checked': String(p === pkg), 'aria-label': STYLE ? p.role.name : `${p.role.name}, ${priceText}, ${trial || p.minutes} minutes` },
      p.role.tag ? el('span', { class: 'tag', 'aria-hidden': 'true', text: `⭐ ${p.role.tag}` }) : null,
      el('span', { class: 'em', 'aria-hidden': 'true', text: p.role.e }),
      el('b', { 'aria-hidden': 'true', text: p.role.name }),
      STYLE ? null : el('small', { 'aria-hidden': 'true' }, el('strong', { text: priceText }), ` · ${p.minutes} min`));
    b.addEventListener('click', () => {
      pkg = p; cards.forEach(c => c.setAttribute('aria-checked', String(c === b))); paint();
      if (STYLE) setYm(true);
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
      STYLE === 'modes' ? '' : el('div', { class: 'v3m-head' },
        el('img', { src: `assets/${person.photo}`, alt: '' }),
        STYLE === 'single' ? el('h1', { class: 'h' }, 'Talk to', el('br'), first) : el('h1', { class: 'h' }, `Make ${first}`, el('br'), 'your…')),
      resume,
      STYLE === 'modes' ? el('div', { class: 'v3x-offer' },
        trial ? el('span', { class: 'v3x-rib', text: `🎁 First ${trial} minutes FREE` }) : '',
        el('div', { class: 'v3x-p' }, el('b', { text: `₹${PACKS[0].price}` }), el('em', { text: 'only' }), el('span', { text: `${PACKS[0].minutes} min` })),
        el('p', { class: 'v3x-sub', text: trial ? `after your free ${trial} minutes · any mode` : 'One price for every mode' }),
        ymBox) : '',
      STYLE === 'modes' ? el('p', { class: 'v3x-pick', text: 'Pick your mode' }) : '',
      STYLE === 'single' ? el('div', { class: 'v3o-one' },
        el('p', { class: 'v3o-price' }, el('b', { text: `₹${PACKS[0].price}` }), el('span', { text: ' only' })),
        el('p', { class: 'v3o-mins', text: `${PACKS[0].minutes} minutes with ${first}` }),
        el('p', { class: 'v3o-sub', text: 'Talk about anything. Every mode is included:' }),
        el('div', { class: 'v3o-modes' }, (live.roles || []).filter(r => r.m > 1).map(r => el('span', { text: `${r.e} ${r.name}` }))))
        : el('div', { class: 'v3m-grid', role: 'radiogroup', 'aria-label': 'Choose a mode' }, cards),
      !STYLE && (live.wishes || []).length ? el('div', { class: 'v3m-wishes' },
        el('p', { class: 'v3m-wl', text: `🎁 Or send a wish in ${first}’s voice` }),
        el('div', { class: 'v3m-wrow' }, live.wishes.map(w => el('a', { class: 'v3m-wish', href: `/wish?k=${w.kind}`, onclick: () => track('wish_entry_click', { kind: w.kind }) },
          el('span', { class: 'em', 'aria-hidden': 'true', text: w.e }), el('b', { text: w.name }), el('small', { text: `₹${w.price}` }))))) : '',
      haveTime || '',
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
    const label = STYLE === 'single' ? `Call ${first} · ₹${pkg.price} only` : trial ? `Start my free ${trial} min · ${pkg.role.name}`
      : `${pkg.role.cta} · ₹${pkg.price}${pkg.only ? ' only' : ''}`;
    if (V3) cta.replaceChildren(...(busy ? [document.createTextNode(busyText)] : [icon('phone'), document.createTextNode(label)]));
    else cta.replaceChildren(icon('phone'), document.createTextNode(busy ? busyText : `Call for ${pkg.minutes} min · ₹${pkg.price}`));
    cta.disabled = busy;
  }
  paint();

  // Batch pages: a ~4 s intro that sells the offer, then the modes. Once per
  // tab session; never on a return from payment or a Back/Forward visit.
  (function offerIntro() {
    if (STYLE !== 'modes') return;
    if (new URLSearchParams(location.search).get('plink') || arrivedByHistory()) return;
    const key = 'ps_intro_' + id + (trial ? '_t' : '');
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch (_) {}
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const price = PACKS[0].price, mins = PACKS[0].minutes;
    let body;
    if (trial) {
      const cols = ['#C9ED42', '#ff5fa2', '#ffffff', '#5aa9ff', '#f4b73f'];
      const bits = Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2, d = 90 + (i % 4) * 22;
        return `<i style="background:${cols[i % 5]};--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d - 30)}px;--r:${i * 47}deg"></i>`;
      }).join('');
      body = `<div class="v3x-gift v3x-k" style="animation-delay:.05s"><div class="box"></div><div class="lid"></div><div class="conf">${bits}</div></div>
        <p class="v3x-eye v3x-k" style="animation-delay:.7s">Surprise! Meeku vachindi</p>
        <p class="v3x-big v3x-k" style="animation-delay:.85s"><span class="cnt">0</span><small>min</small></p>
        <span class="v3x-stamp">FREE</span>
        <p class="v3x-then v3x-k" style="animation-delay:2.1s">Nachithe, <b>${mins} minutes for just ₹${price}</b>. Any mode.</p>`;
    } else {
      body = `<p class="v3x-eye v3x-k" style="animation-delay:.05s">${first} tho matladandi</p>
        <div class="v3x-ring v3x-k" style="animation-delay:.1s"><svg viewBox="0 0 160 160" aria-hidden="true"><circle class="bg" cx="80" cy="80" r="70"/><circle class="fg" cx="80" cy="80" r="70"/></svg>
          <div class="mid"><b class="cnt">0</b><span>minutes</span></div></div>
        <p class="v3x-price">₹${price}<small>only</small></p>
        <p class="v3x-then v3x-k" style="animation-delay:2.2s">Any mode. Talk about anything. <b>One price.</b></p>`;
    }
    const ov = el('div', { class: 'v3x-intro', role: 'dialog', 'aria-modal': 'true', 'aria-label': trial ? `${trial} free minutes with ${first}` : `${mins} minutes with ${first} for ₹${price}` });
    ov.innerHTML = `<div class="v3x-who"><img src="assets/${person.photo}" alt=""></div><div class="v3x-body">${body}</div>
      <div class="v3x-bar"><i></i></div><div class="v3x-next"><button type="button" class="v3x-go">Pick your mode →</button></div>`;
    document.body.append(ov);
    void ov.offsetWidth; ov.classList.add('play');
    const cnt = ov.querySelector('.cnt'), to = trial || mins, dur = trial ? 500 : 1300, wait = trial ? 850 : 300;
    if (reduce) cnt.textContent = to;
    else setTimeout(() => {
      const t0 = performance.now();
      const tick = t => { const k = Math.min(1, (t - t0) / dur); cnt.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }, wait);
    let done = false;
    const close = how => {
      if (done) return; done = true; clearTimeout(timer);
      track('offer_intro_done', { how, kind: trial ? 'free_trial' : 'flat_price' });
      ov.classList.add('out'); setTimeout(() => ov.remove(), 350);
    };
    const timer = setTimeout(() => close('auto'), 4700);
    ov.querySelector('.v3x-go').addEventListener('click', () => close('tap'));
    track('offer_intro_shown', { kind: trial ? 'free_trial' : 'flat_price' });
  })();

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

  // Batch 3: the free trial call. Needs an account (the booking is theirs);
  // the server allows it once per account and once per fan link.
  async function startTrial() {
    track('trial_click', { role: pkg.role.name });
    try {
      if (!getAuth()) await signIn({ title: `Talk to ${first} free`, sub: `Sign in to start your free ${trial} minutes.` });
      window.PS.callMode(pkg.role.m);
      const booked = await activeBooking().catch(() => null);
      if (booked && goToBooking(booked, 'trial_has_time', true)) return;
      busy = true; busyText = `Calling ${first}…`; paint();
      const r = await window.PS.api('/payment/free-trial', { method: 'POST', body: { influencer_id: live.influencerId, offer: OFF.o, fan: OFF.f || '' } });
      try { localStorage.setItem(trialKey, '1'); } catch (_) {}
      track('trial_started', { minutes: r.minutes, role: pkg.role.name });
      location.replace(`./call.html?id=${encodeURIComponent(id)}&booking=${r.booking_id}`);
    } catch (e) {
      busy = false; paint();
      if (/already used/i.test((e && e.message) || '')) {
        try { localStorage.setItem(trialKey, '1'); } catch (_) {}
        track('trial_already_used');
        toast(`Your free minutes are used. ${PACKS[0].minutes} minutes for just ₹${PACKS[0].price}!`, 'info', 6000);
        setTimeout(() => location.reload(), 1800);
        return;
      }
      if (!e.quiet) toast(e.message, 'error', 6000);
    }
  }

  cta.addEventListener('click', async () => {
    if (busy) return;
    if (trial) return startTrial();
    if (STYLE) window.PS.callMode(STYLE === 'modes' ? pkg.role.m : 0);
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
