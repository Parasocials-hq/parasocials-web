// Shareable story cards (1080×1920) drawn on canvas after a call. No call
// content is used — just the creator, a hook line and the link.
(function () {
  'use strict';
  const { live, person, id, el, icon, toast } = window.PS;
  if (!live || !person) return;
  const first = person.name.split(' ')[0];
  const link = `parasocials.co/${live.shareSlug || id}`;
  const url = `https://${link}`;
  const W = 1080, H = 1920;
  const color = live.color || '#ff5fa2';

  const photo = new Image();
  const photoReady = new Promise(r => { photo.onload = r; photo.onerror = r; });
  photo.src = `assets/${person.photo}`;

  const fontReady = (document.fonts && document.fonts.load) ? document.fonts.load('600 100px Bricolage').catch(() => {}) : Promise.resolve();
  const HEAD = "600 {s}px Bricolage, 'Space Grotesk', sans-serif";
  const head = s => HEAD.replace('{s}', s);

  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  function cover(c, img, x, y, w, h, round) {
    c.save();
    if (round === 'circle') { c.beginPath(); c.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2); c.clip(); }
    else { roundRect(c, x, y, w, h, round || 0); c.clip(); }
    if (img.naturalWidth) {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2.6, iw, ih);
    } else { c.fillStyle = '#333'; c.fillRect(x, y, w, h); }
    c.restore();
  }
  function lines(c, text, x, y, size, lh, color, align = 'left', maxW = W - 2 * (align === 'center' ? 80 : x)) {
    c.font = head(size);
    const widest = Math.max(...text.split('\n').map(t => c.measureText(t).width));
    if (widest > maxW) size = Math.floor(size * maxW / widest);
    c.font = head(size); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    text.split('\n').forEach((t, i) => c.fillText(t, x, y + i * size * lh));
  }
  function footer(c, dark) {
    const ink = dark ? '#f7f4ea' : '#14180f', pill = dark ? '#c6e844' : '#14180f', pillText = dark ? '#14180f' : '#f7f4ea';
    const label = `Your turn → ${link}`;
    let fs = 46;
    c.font = `700 ${fs}px 'DM Sans', sans-serif`;
    while (c.measureText(label).width > W - 240 && fs > 30) { fs -= 2; c.font = `700 ${fs}px 'DM Sans', sans-serif`; }
    c.textAlign = 'center';
    const w = c.measureText(label).width + 120;
    roundRect(c, (W - w) / 2, 1640, w, 120, 60); c.fillStyle = pill; c.fill();
    c.fillStyle = pillText; c.fillText(label, W / 2, 1716);
    c.font = "500 32px 'DM Sans', sans-serif"; c.fillStyle = ink; c.globalAlpha = .6;
    c.fillText('an AI voice experience · parasocials', W / 2, 1830); c.globalAlpha = 1;
  }

  const templates = [
    function lime(c) {
      c.fillStyle = '#c6e844'; c.fillRect(0, 0, W, H);
      c.fillStyle = color; c.beginPath(); c.arc(W - 60, 180, 260, 0, Math.PI * 2); c.fill();
      cover(c, photo, 110, 170, 860, 1000, 64);
      c.save(); c.translate(150, 1110); c.rotate(-0.06);
      roundRect(c, 0, 0, 420, 100, 50); c.fillStyle = '#14180f'; c.fill();
      c.font = "700 44px 'DM Sans', sans-serif"; c.fillStyle = '#c6e844'; c.textAlign = 'center'; c.fillText('🎙️ ON A CALL', 210, 66);
      c.restore();
      lines(c, `I just talked\nto ${first}!`, 110, 1360, 120, 1.0, '#14180f');
      footer(c, false);
    },
    function night(c) {
      c.fillStyle = '#14180f'; c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(W / 2, 760, 50, W / 2, 760, 900);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(20,24,15,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      lines(c, 'Guess who I was\non a call with 👀', W / 2, 330, 104, 1.08, '#f7f4ea', 'center');
      c.beginPath(); c.arc(W / 2, 900, 345, 0, Math.PI * 2); c.lineWidth = 18; c.strokeStyle = '#c6e844'; c.stroke();
      cover(c, photo, W / 2 - 320, 580, 640, 640, 'circle');
      lines(c, person.name, W / 2, 1400, 96, 1, '#f7f4ea', 'center');
      c.font = "600 44px 'DM Sans', sans-serif"; c.fillStyle = '#c6e844'; c.textAlign = 'center';
      c.fillText('● LIVE  ·  real voice, real talk', W / 2, 1490);
      footer(c, true);
    },
    function pop(c) {
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, color); g.addColorStop(1, '#7c5cff');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.globalAlpha = .18; c.fillStyle = '#fff';
      for (let i = 0; i < 14; i++) { c.beginPath(); c.arc((i * 137) % W, (i * 311) % H, 30 + (i % 4) * 22, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
      lines(c, 'Not a dream.', 100, 300, 92, 1, '#14180f');
      lines(c, `I actually\ntalked to\n${first} ✨`, 100, 470, 150, 0.98, '#f7f4ea');
      c.save(); c.translate(560, 1000); c.rotate(0.07);
      roundRect(c, -20, -20, 460, 560, 40); c.fillStyle = '#f7f4ea'; c.fill();
      cover(c, photo, 0, 0, 420, 440, 26);
      c.font = "700 40px 'DM Sans', sans-serif"; c.fillStyle = '#14180f'; c.textAlign = 'center'; c.fillText(`${first} 💬`, 210, 505);
      c.restore();
      footer(c, false);
    },
  ];

  async function render(i, canvas) {
    await Promise.all([photoReady, fontReady]);
    canvas.width = W; canvas.height = H;
    templates[i](canvas.getContext('2d'));
  }
  const toBlob = canvas => new Promise(r => canvas.toBlob(r, 'image/png'));

  function section() {
    let pick = 0;
    const canvases = templates.map(() => el('canvas', { width: W, height: H }));
    const tiles = canvases.map((cv, i) => {
      const b = el('button', { class: 'tpl', type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'aria-label': `Story design ${i + 1}` }, cv);
      b.addEventListener('click', () => { pick = i; tiles.forEach(t => t.setAttribute('aria-checked', String(t === b))); });
      return b;
    });
    canvases.forEach((cv, i) => render(i, cv));
    const text = `I just talked to ${person.name} 🎙️ Your turn:`;

    async function file() {
      const blob = await toBlob(canvases[pick]);
      return new File([blob], `parasocials-${id}.png`, { type: 'image/png' });
    }
    async function nativeShare(withText = true) {
      const f = await file();
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share(withText ? { files: [f], text: `${text} ${url}` } : { files: [f] }); return true; }
        catch (e) { if (e && e.name === 'AbortError') return true; }
      }
      return false;
    }
    async function download() {
      const f = await file();
      const a = el('a', { href: URL.createObjectURL(f), download: f.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    const actions = [
      { cls: 's-ig', name: 'Story', ic: 'ig', run: async () => { if (!(await nativeShare(false))) { await download(); toast('Saved! Add it to your Instagram story 📸', 'info', 5000); } } },
      { cls: 's-wa', name: 'WhatsApp', ic: 'wa', run: async () => { if (!(await nativeShare())) open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener'); } },
      { cls: 's-x', name: 'X', ic: 'x', run: () => open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener') },
      { cls: 's-more', name: 'Save', ic: 'more', run: async () => { if (!(await nativeShare())) { await download(); toast('Saved to your device'); } } },
    ];
    return [
      el('h2', { class: 'section-label', text: 'Flex it on your story ✨' }),
      el('div', { class: 'templates', role: 'radiogroup', 'aria-label': 'Choose a story design' }, tiles),
      el('div', { class: 'share-row' }, actions.map(a => el('button', { class: `share ${a.cls}`, type: 'button', onclick: a.run }, el('i', {}, icon(a.ic)), a.name))),
    ];
  }
  window.PSShare = { section };
})();
