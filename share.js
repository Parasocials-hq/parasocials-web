// Shareable story cards (1080×1920) drawn on canvas after a call, in each
// language the creator speaks, plus a "you + them" card with the caller's
// own photo (it never leaves the phone). No call content is used. Every
// card says it is the creator's AI voice, not the real person.
(function () {
  'use strict';
  const { live, person, id, el, icon, toast } = window.PS;
  const track = window.PS.track || (() => {});
  if (!live || !person) return;
  const first = person.name.split(' ')[0];
  const link = `parasocials.co/${live.shareSlug || id}`;
  const url = `https://${link}`;
  const W = 1080, H = 1920;
  const LIME = '#C9ED42', INK = '#171D14', IVORY = '#F5F2E8'; // brand kit

  const share = live.share || { langs: ['en'], names: { en: first } };
  const LANG_LABEL = { te: 'తెలుగు', hi: 'हिन्दी', mr: 'मराठी', en: 'English' };
  // {n} = the creator's name in that language.
  const COPY = {
    en: { lime: 'I just talked\nto {n}!', badge: 'ON A CALL', night: 'Guess who I was\non a call with', popSmall: 'Not a dream.', pop: 'I actually\ntalked to\n{n}.', duo: 'Me & {n}', duoSub: 'just had a chat', ai: 'AI voice of {n} · not the real {n}', turn: 'Your turn', add: 'Add your photo' },
    te: { lime: 'నేను ఇప్పుడే\n{n} తో\nమాట్లాడా!', badge: 'కాల్ లో', night: 'ఊహించండి,\nనేను ఎవరితో\nమాట్లాడానో?', popSmall: 'కల కాదు.', pop: 'నిజంగా\n{n} తో\nమాట్లాడా.', duo: 'నేను & {n}', duoSub: 'ఇప్పుడే మాట్లాడుకున్నాం', ai: '{n} AI వాయిస్ · నిజమైన {n} కాదు', turn: 'మీ వంతు', add: 'మీ ఫోటో పెట్టండి' },
    hi: { lime: 'मैंने अभी\n{n} से\nबात की!', badge: 'कॉल पर', night: 'बताओ, मैंने\nकिससे बात की?', popSmall: 'सपना नहीं.', pop: 'सच में\n{n} से\nबात की.', duo: 'मैं और {n}', duoSub: 'अभी-अभी बात हुई', ai: '{n} की AI आवाज़ · असली {n} नहीं', turn: 'अब आपकी बारी', add: 'अपनी फ़ोटो लगाएँ' },
    mr: { lime: 'मी आत्ताच\n{n}शी\nगप्पा मारल्या!', badge: 'कॉलवर', night: 'ओळखा पाहू,\nमाझा कॉल\nकोणासोबत होता?', popSmall: 'स्वप्न नाही.', pop: 'खरंच\n{n}शी\nगप्पा मारल्या.', duo: 'मी आणि {n}', duoSub: 'आत्ताच गप्पा झाल्या', ai: '{n}चा AI आवाज · खरी {n} नाही', turn: 'आता तुमची पाळी', add: 'तुमचा फोटो लावा' },
  };
  let lang = share.langs[0];
  const t = key => (COPY[lang] || COPY.en)[key].split('{n}').join(share.names[lang] || first);

  const photo = new Image();
  const photoReady = new Promise(r => { photo.onload = r; photo.onerror = r; });
  photo.src = `assets/${person.photo}`;
  let selfie = null; // the caller's own photo, for the duo card

  const fontReady = (document.fonts && document.fonts.load) ? document.fonts.load('600 100px Bricolage').catch(() => {}) : Promise.resolve();
  const STACK = "'Noto Sans Telugu', 'Noto Sans Devanagari', 'Nirmala UI', 'Space Grotesk', sans-serif";
  const head = s => `600 ${s}px Bricolage, ${STACK}`;
  const body = (w, s) => `${w} ${s}px 'DM Sans', ${STACK}`;

  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  function cover(c, img, x, y, w, h, round) {
    c.save();
    if (round === 'circle') { c.beginPath(); c.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); c.clip(); }
    else { roundRect(c, x, y, w, h, round || 0); c.clip(); }
    if (img && img.naturalWidth) {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2.6, iw, ih);
    } else { c.fillStyle = '#333'; c.fillRect(x, y, w, h); }
    c.restore();
  }
  function lines(c, text, x, y, size, lh, color, align = 'left', maxW = W - 2 * (align === 'center' ? 80 : x)) {
    c.font = head(size);
    const widest = Math.max(...text.split('\n').map(s => c.measureText(s).width));
    if (widest > maxW) size = Math.floor(size * maxW / widest);
    c.font = head(size); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    // Telugu and Devanagari letters stand taller than Latin ones.
    const step = size * lh * (lang === 'en' ? 1 : 1.32);
    text.split('\n').forEach((s, i) => c.fillText(s, x, y + i * step));
  }
  // Link pill + the AI line, on every card.
  function footer(c, dark) {
    const ink = dark ? IVORY : INK, pill = dark ? LIME : INK, pillText = dark ? INK : IVORY;
    const label = `${t('turn')} → ${link}`;
    let fs = 46;
    c.font = body(700, fs);
    while (c.measureText(label).width > W - 240 && fs > 30) { fs -= 2; c.font = body(700, fs); }
    c.textAlign = 'center';
    const w = c.measureText(label).width + 120;
    roundRect(c, (W - w) / 2, 1620, w, 120, 60); c.fillStyle = pill; c.fill();
    c.fillStyle = pillText; c.fillText(label, W / 2, 1696);
    let as = 34; c.font = body(600, as);
    while (c.measureText(t('ai')).width > W - 140 && as > 24) { as -= 2; c.font = body(600, as); }
    c.fillStyle = ink; c.globalAlpha = .8;
    c.fillText(t('ai'), W / 2, 1812); c.globalAlpha = 1;
  }

  const templates = [
    { key: 'lime', draw(c) {
      c.fillStyle = LIME; c.fillRect(0, 0, W, H);
      cover(c, photo, 110, 150, 860, 980, 64);
      c.save(); c.translate(150, 1070); c.rotate(-0.06);
      c.font = body(700, 44); const bw = Math.max(420, c.measureText(t('badge')).width + 90);
      roundRect(c, 0, 0, bw, 100, 50); c.fillStyle = INK; c.fill();
      c.fillStyle = LIME; c.textAlign = 'center'; c.fillText(t('badge'), bw / 2, 66);
      c.restore();
      lines(c, t('lime'), 110, lang === 'en' ? 1310 : 1265, lang === 'en' ? 104 : 88, 1.05, INK);
      footer(c, false);
    } },
    { key: 'duo', draw(c) {
      c.fillStyle = INK; c.fillRect(0, 0, W, H);
      lines(c, t('duo'), W / 2, 330, 120, 1.05, IVORY, 'center');
      // caller on the left, creator on the right, slightly overlapping
      const r = 270, cy = 900;
      c.beginPath(); c.arc(W / 2 + 175, cy, r + 14, 0, Math.PI * 2); c.fillStyle = IVORY; c.fill();
      cover(c, photo, W / 2 + 175 - r, cy - r, r * 2, r * 2, 'circle');
      c.beginPath(); c.arc(W / 2 - 175, cy, r + 14, 0, Math.PI * 2); c.fillStyle = LIME; c.fill();
      if (selfie) cover(c, selfie, W / 2 - 175 - r, cy - r, r * 2, r * 2, 'circle');
      else {
        c.beginPath(); c.arc(W / 2 - 175, cy, r, 0, Math.PI * 2); c.fillStyle = '#2a3224'; c.fill();
        c.fillStyle = LIME; c.textAlign = 'center'; c.font = body(700, 150); c.fillText('+', W / 2 - 175, cy + 20);
        c.font = body(600, 40); c.fillText(t('add'), W / 2 - 175, cy + 100);
      }
      lines(c, t('duoSub'), W / 2, 1330, 70, 1, LIME, 'center');
      footer(c, true);
    } },
    { key: 'night', draw(c) {
      c.fillStyle = INK; c.fillRect(0, 0, W, H);
      lines(c, t('night'), W / 2, lang === 'en' ? 300 : 240, lang === 'en' ? 100 : 86, 1.1, IVORY, 'center');
      c.beginPath(); c.arc(W / 2, 930, 345, 0, Math.PI * 2); c.lineWidth = 18; c.strokeStyle = LIME; c.stroke();
      cover(c, photo, W / 2 - 320, 610, 640, 640, 'circle');
      lines(c, share.names[lang] || person.name, W / 2, 1440, 100, 1, IVORY, 'center');
      footer(c, true);
    } },
    { key: 'pop', draw(c) {
      c.fillStyle = IVORY; c.fillRect(0, 0, W, H);
      lines(c, t('popSmall'), 100, 290, 88, 1, INK);
      lines(c, t('pop'), 100, 460, 140, 1.02, INK);
      c.save(); c.translate(560, 1000); c.rotate(0.07);
      roundRect(c, -20, -20, 460, 560, 40); c.fillStyle = LIME; c.fill();
      cover(c, photo, 0, 0, 420, 440, 26);
      c.font = body(700, 40); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(share.names[lang] || first, 210, 505);
      c.restore();
      footer(c, false);
    } },
  ];

  async function render(i, canvas) {
    await Promise.all([photoReady, fontReady]);
    canvas.width = W; canvas.height = H;
    templates[i].draw(canvas.getContext('2d'));
  }
  const toBlob = canvas => new Promise(r => canvas.toBlob(r, 'image/png'));

  // opts.sheet: render for the end-of-call pop-up instead of a page card.
  // opts.onShare: called after any share action.
  function section(opts = {}) {
    let pick = 0;
    const canvases = templates.map(() => el('canvas', { width: W, height: H }));
    // Each card's image file is made as soon as it is drawn, so a tap can
    // hand it over at once: share sheets and new tabs only open when they
    // are called straight from the tap, not after waiting on something.
    const files = [];
    const paint = i => render(i, canvases[i]).then(() => toBlob(canvases[i])).then(blob => {
      if (blob) files[i] = new File([blob], `parasocials-${id}.png`, { type: 'image/png' });
    }).catch(() => {});
    const redraw = () => canvases.forEach((cv, i) => { files[i] = null; paint(i); });
    const picker = el('input', { type: 'file', accept: 'image/*', hidden: true });
    const DUO = templates.findIndex(x => x.key === 'duo');
    function choosePhoto() { picker.value = ''; picker.click(); }
    picker.addEventListener('change', () => {
      const f = picker.files && picker.files[0];
      if (!f) return;
      const img = new Image();
      img.onload = () => { selfie = img; files[DUO] = null; paint(DUO); track('share_photo_added'); };
      img.src = URL.createObjectURL(f);
    });

    const tiles = canvases.map((cv, i) => {
      const b = el('button', { class: 'tpl', type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'aria-label': i === DUO ? 'Card with your photo' : `Story design ${i + 1}` }, cv);
      b.addEventListener('click', () => {
        if (i === DUO && (pick === DUO || !selfie)) choosePhoto();
        pick = i; tiles.forEach(x => x.setAttribute('aria-checked', String(x === b)));
        track('share_card_selected', { template: i + 1 });
      });
      return b;
    });
    redraw();

    const langRow = share.langs.length > 1
      ? el('div', { class: 'share-langs', role: 'radiogroup', 'aria-label': 'Card language' }, share.langs.map(code => {
          const b = el('button', { class: 'share-lang', type: 'button', role: 'radio', 'aria-checked': String(code === lang), text: LANG_LABEL[code] || code });
          b.addEventListener('click', () => {
            lang = code;
            langRow.querySelectorAll('.share-lang').forEach(x => x.setAttribute('aria-checked', String(x === b)));
            redraw();
            track('share_language', { language: code });
          });
          return b;
        }))
      : null;

    const text = () => `${t('lime').replace(/\n/g, ' ')} ${url}`;

    const ANDROID = /Android/i.test(navigator.userAgent || '');
    const fileNow = () => files[pick];
    const notReady = () => { toast('One moment, the card is still being made…'); paint(pick); };
    function save(f) {
      const a = el('a', { href: URL.createObjectURL(f), download: f.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    }
    function copyLink() {
      try { return navigator.clipboard.writeText(url).then(() => true, () => false); } catch (_) { return Promise.resolve(false); }
    }
    // Called straight from the tap (no waiting first), or the browser refuses.
    function shareFiles(data) {
      try { if (navigator.canShare && navigator.canShare(data)) return navigator.share(data).then(() => true, e => e && e.name === 'AbortError'); } catch (_) {}
      return null;
    }
    const needSelfie = () => { if (pick === DUO && !selfie) { choosePhoto(); return true; } return false; };
    const caption = () => `${t('lime').replace(/\n/g, ' ')} 👉 ${url}`;
    const actions = [
      // Instagram takes no image or link from a web page. On Android: save
      // the card, copy the link and open Instagram's story camera, where the
      // card is the newest photo and the link goes in a Link sticker. On
      // iPhone the card can only reach Instagram through the share sheet.
      { cls: 's-ig', name: 'Story', ic: 'ig', run: () => {
          if (needSelfie()) return;
          const f = fileNow(); if (!f) return notReady();
          if (ANDROID) {
            save(f);
            copyLink();
            toast('Card saved & link copied. In Instagram, pick the card, then add a Link sticker and paste', 'info', 9000);
            setTimeout(() => { location.href = 'intent://story-camera#Intent;scheme=instagram;package=com.instagram.android;end'; }, 700);
            return;
          }
          const p = shareFiles({ files: [f] });
          if (!p) { save(f); copyLink(); toast(`Card saved. Add ${link} as a Link sticker`, 'info', 7000); return; }
          p.then(() => copyLink()).then(ok => toast(ok ? 'Link copied. Add a Link sticker in your story and paste it' : `Add ${link} as a Link sticker`, 'info', 7000));
        } },
      // The card with the link as its caption: the link is tappable in WhatsApp.
      { cls: 's-wa', name: 'WhatsApp', ic: 'wa', run: () => {
          if (needSelfie()) return;
          const f = fileNow();
          const p = f && shareFiles({ files: [f], text: caption() });
          if (!p) window.open(`https://wa.me/?text=${encodeURIComponent(caption())}`, '_blank', 'noopener');
        } },
      // Straight into X with the text and link; the link shows as a big
      // picture card of the creator that opens their page.
      { cls: 's-x', name: 'X', ic: 'x', run: () => {
          window.open(`https://x.com/intent/post?text=${encodeURIComponent(t('lime').replace(/\n/g, ' '))}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
        } },
      { cls: 's-more', name: 'Save', ic: 'more', run: () => {
          if (needSelfie()) return;
          const f = fileNow(); if (!f) return notReady();
          save(f); toast('Saved to your phone');
        } },
    ];
    const done = (fn, a) => () => { track('share', { method: a.name.toLowerCase(), content_type: 'story_card', item_id: id, template: pick + 1, placement: opts.sheet ? 'popup' : 'after_page', language: lang }); fn(); opts.onShare && opts.onShare(); };
    actions.forEach(a => { a.run = done(a.run, a); });
    const head = opts.sheet
      ? [el('h2', { class: 'h', text: `Tell your friends you talked to ${first}` })]
      : [el('p', { class: 'card-title', text: 'Share the moment' })];
    return el('section', { class: opts.sheet ? 'share-sheet' : 'card share-card' },
      head, langRow, picker,
      el('div', { class: 'templates', role: 'radiogroup', 'aria-label': 'Choose a story design' }, tiles),
      el('div', { class: 'share-row' }, actions.map(a => el('button', { class: `share ${a.cls}`, type: 'button', onclick: a.run }, el('i', {}, icon(a.ic)), a.name))));
  }
  window.PSShare = { section };
})();
