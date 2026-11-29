// Pricing page: pick a session → sign in → pay → call.
(function () {
  'use strict';
  const { LIVE, live, person, id, $, el, icon, toast, getAuth, activeBooking, signIn, pay } = window.PS;
  const root = $('#app');
  if (!live || !person) { root.append(el('p', { class: 'err-card', text: 'This creator isn’t taking calls yet.' })); return; }
  const first = person.name.split(' ')[0];
  document.title = `Talk to ${first} · Parasocials`;

  let pkg = LIVE.packages.find(p => p.badge === 'Most loved') || LIVE.packages[0];
  let busy = false;

  const resume = el('a', { class: 'resume', hidden: true, href: '#' });
  const cards = LIVE.packages.map(p => {
    const b = el('button', { class: 'pack', type: 'button', role: 'radio', 'data-tone': p.tone, 'aria-checked': String(p === pkg), 'aria-label': `${p.minutes} minutes, ${p.label}, ₹${p.price}` },
      p.badge ? el('span', { class: 'badge', text: p.badge }) : null,
      el('span', { class: 'emoji', text: p.emoji, 'aria-hidden': 'true' }),
      el('span', { class: 'mins', 'aria-hidden': 'true' }, String(p.minutes), el('small', { text: 'min' })),
      el('span', { class: 'label', text: p.label, 'aria-hidden': 'true' }),
      el('span', { class: 'price', text: `₹${p.price}`, 'aria-hidden': 'true' }),
      el('span', { class: 'tick', text: '✓', 'aria-hidden': 'true' }));
    b.addEventListener('click', () => { pkg = p; cards.forEach(c => c.setAttribute('aria-checked', String(c === b))); paint(); });
    return b;
  });

  const cta = el('button', { class: 'cta', type: 'button' });
  const fine = el('p', { class: 'fine', text: 'UPI · cards · wallets — your minutes start when the call connects' });

  root.append(
    el('div', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back' }, icon('back')),
      el('span', { class: 'brand', text: 'parasocials' }),
      el('span', { style: 'width:44px' })),
    el('div', { class: 'avatar' }, el('img', { src: `assets/${person.photo}`, alt: '' }), el('span', { class: 'live-dot', title: 'Available now' })),
    el('h1', { class: 'title h', text: `Talk to ${first}` }),
    el('p', { class: 'tagline', text: live.tagline || person.category }),
    resume,
    el('div', { class: 'packs', role: 'radiogroup', 'aria-label': 'Choose your session' }, cards),
    el('div', { class: 'perks' }, el('span', { text: 'Real voice' }), el('span', { text: 'Remembers you' }), el('span', { text: 'Your language' })),
  );
  document.body.append(el('div', { class: 'dock' }, el('div', { class: 'dock-inner' }, cta, fine)));

  function paint() {
    cta.replaceChildren(icon('phone'), document.createTextNode(busy ? 'Opening payment…' : `Call for ${pkg.minutes} min · ₹${pkg.price}`));
    cta.disabled = busy;
  }
  paint();

  async function showResume() {
    if (!getAuth()) { resume.hidden = true; return; }
    try {
      const b = await activeBooking();
      if (!b) { resume.hidden = true; return; }
      const mins = Math.max(1, Math.floor(b.remaining_seconds / 60));
      resume.href = `./call.html?id=${encodeURIComponent(id)}&booking=${b.id}`;
      resume.replaceChildren(el('span', {}, el('b', { text: `${mins} min` }), ' left with ', first), el('span', { class: 'go', text: 'Call now →' }));
      resume.hidden = false;
    } catch (_) { resume.hidden = true; }
  }
  showResume();

  cta.addEventListener('click', async () => {
    if (busy) return;
    try {
      await signIn();
      busy = true; paint();
      const bookingId = await pay(pkg.minutes);
      location.href = `./call.html?id=${encodeURIComponent(id)}${bookingId ? `&booking=${bookingId}` : ''}`;
    } catch (e) {
      if (!e.quiet) toast(e.message, 'error', 6000);
      showResume();
    } finally { busy = false; paint(); }
  });
})();
