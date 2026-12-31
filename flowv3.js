// Flow v3 (Sreemukhi first): shared pieces used by pricing.js, flow.js and
// call.js when the creator's live config has flowV3: true.
//   - celebration burst (pricing button)
//   - role clip player (pricing speech bubble)
//   - pre-call "Call andukondi" screen + incoming-call ring screen with a
//     ringtone (the tap before it unlocks sound, mic and vibration)
//   - after-call voice-note card with share (Insta Story image, WhatsApp
//     link to /n/<token>, save) and a 5-face rating
// Copy is Roman-letter Telugu for now (CP below).
(function () {
  'use strict';
  const CP = {
    yay: 'Super! 💛',
    opening: 'Payment open chestunnam…',
    paidTitle: 'Payment aipoyindi',
    readyTitle: 'Sreemukhi ready ga undi',
    readySub: 'Mee call kosam wait chestondi.',
    connecting: 'Sreemukhi ni line loki teesukostunnam…',
    callNow: 'Call andukondi',
    pcall: 'Parasocials call',
    calling: 'call chestondi…',
    ringing: 'Ring avutondi',
    hint: 'Etti “Hello Sreemukhi!” anandi chalu',
    later: 'Tarvata',
    answer: 'Ettandi',
    starts: 'Meeru ettake mee time modalavutundi',
    savedLater: 'Mee call save ayyindi. Eppudaina call cheyandi.',
    ai: 'AI voice',
    ended: (m, s) => `Call mugisindi · ${m ? `${m} min ` : ''}${s} sec`,
    forYou: 'SREEMUKHI NUNCHI MEEKU 💛',
    writing: 'Sreemukhi mee kosam voice note record chestondi…',
    noNote: 'Mee call chala bagundi! Malli call cheyandi.',
    share: 'Ee card ni share cheyandi',
    save: 'Save',
    again: 'Malli call cheyandi',
    againLeft: m => `${m} min migilayi · Ippude call`,
    how: 'Call ela undi?',
    thanks: 'Thank you! 💛',
    linkCopied: 'Link copy ayyindi. Story lo link sticker lo paste cheyandi.',
    waText: (url) => `Sreemukhi naaku voice note pampindi 💛 Vinandi: ${url}`,
  };

  const $el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'html') n.innerHTML = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && n.append(c));
    return n;
  };
  const SVG = {
    phone: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 22a2.5 2.5 0 002.5-2.5h-5A2.5 2.5 0 0012 22zm7-6V11a7 7 0 00-5.5-6.8V3a1.5 1.5 0 00-3 0v1.2A7 7 0 005 11v5l-2 2v1h18v-1z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07a8.2 8.2 0 01-2.4-1.48 9 9 0 01-1.66-2.07c-.17-.3 0-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.5h-.57a1.1 1.1 0 00-.8.37 3.3 3.3 0 00-1.04 2.47 5.8 5.8 0 001.2 3.07 13.2 13.2 0 005.08 4.49c.71.3 1.26.49 1.7.63.7.22 1.35.19 1.86.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12 21.8a9.8 9.8 0 01-5-1.37l-.36-.21-3.72.97 1-3.62-.24-.37A9.8 9.8 0 1112 21.8zM20.4 3.6A11.8 11.8 0 001.84 17.8L.16 24l6.33-1.66A11.8 11.8 0 0024 12.18 11.7 11.7 0 0020.4 3.6z"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  };
  const svg = (name) => { const s = document.createElement('span'); s.innerHTML = SVG[name]; return s.firstChild; };
  const track = (e, d) => { try { window.PS && window.PS.track(e, d); } catch (_) {} };

  // ── background + celebration ─────────────────────────────────────────
  function background() {
    const bg = $el('div', { class: 'v3-bg', 'aria-hidden': 'true' });
    [['💛', 78, 9, 34, -8], ['🎉', 7, 19, 26, 12], ['👗', 85, 24, 22, -14], ['🎶', 15, 5, 20, 10]].forEach(([e, x, y, s, r], i) => {
      bg.append($el('i', { text: e, style: `left:${x}%;top:${y}%;font-size:${s}px;--r:${r}deg;animation-delay:${-i * 0.7}s` }));
    });
    return bg;
  }
  function celebrate(anchor) {
    const fx = $el('div', { class: 'v3-fx', 'aria-hidden': 'true' });
    const r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight - 80, width: 0, height: 0 };
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const cols = ['#ff5fa2', '#C9ED42', '#f4b73f', '#ffffff', '#ff8fc4'];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.3, d = 90 + (i % 3) * 45, sz = 16 + (i % 3) * 5;
      const h = $el('span', { class: 'h3', html: `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24"><path d="M12 21s-7-4.4-9.3-9C1 8.4 3.3 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.7 0 6 3.9 4.3 7.5C19 16.6 12 21 12 21z" fill="${cols[i % 5]}"/></svg>` });
      h.style.cssText = `left:${cx - sz / 2}px;top:${cy - sz / 2}px;--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d - 40).toFixed(0)}px;animation-delay:${(i % 4) * 0.04}s`;
      fx.append(h);
    }
    for (let i = 0; i < 26; i++) {
      const c = $el('i', { class: 'cf' });
      c.style.cssText = `left:${Math.random() * 100}%;width:${6 + (i % 3) * 3}px;height:${i % 2 ? 6 : 11}px;background:${cols[i % 5]};animation-delay:${Math.random() * 0.4}s;${i % 4 ? '' : 'border-radius:50%;'}`;
      fx.append(c);
    }
    document.body.append(fx);
    setTimeout(() => fx.remove(), 3200);
    try { navigator.vibrate && navigator.vibrate(30); } catch (_) {}
  }

  // ── role clips on the pricing page ───────────────────────────────────
  let clip = null;
  function playClip(url, onState) {
    try {
      if (clip) { clip.pause(); clip = null; }
      if (!url) return;
      clip = new Audio(url);
      clip.addEventListener('playing', () => onState && onState(true));
      clip.addEventListener('ended', () => onState && onState(false));
      clip.addEventListener('pause', () => onState && onState(false));
      clip.play().catch(() => onState && onState(false));
    } catch (_) { onState && onState(false); }
  }

  // ── ringtone (two short bursts, then a pause), on the tapped AudioContext ──
  let ring = null;
  function startRing() {
    stopRing();
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination);
      const oscs = [400, 450].map(f => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); return o; });
      const burst = () => {
        const t = ctx.currentTime + 0.05;
        [[0, 0.4], [0.6, 1.0]].forEach(([a, b]) => { g.gain.setValueAtTime(0.14, t + a); g.gain.setValueAtTime(0, t + b); });
      };
      burst();
      const id = setInterval(burst, 3000);
      ring = { ctx, oscs, id, until: setTimeout(stopRing, 45000) };
      ctx.resume && ctx.resume();
    } catch (_) { ring = null; }
    try { navigator.vibrate && navigator.vibrate([400, 200, 400, 2000, 400, 200, 400, 2000, 400, 200, 400]); } catch (_) {}
  }
  function stopRing() {
    if (ring) {
      clearInterval(ring.id); clearTimeout(ring.until);
      try { ring.oscs.forEach(o => o.stop()); ring.ctx.close(); } catch (_) {}
      ring = null;
    }
    try { navigator.vibrate && navigator.vibrate(0); } catch (_) {}
  }

  // ── pre-call + incoming call ─────────────────────────────────────────
  // paid: just came back from paying. onAnswer runs on the "Ettandi" tap
  // (call.js starts the call from that gesture: mic + audio unlock).
  function precall({ paid, first, photo, onAnswer, onLater }) {
    const pre = $el('div', { class: 'v3-pre' },
      $el('div', { class: 'ava' }, $el('i'), $el('i'), $el('i'), $el('img', { src: photo, alt: '' }), paid ? $el('span', { class: 'ok', text: '✓' }) : null),
      $el('h1', { class: 'h', text: paid ? CP.paidTitle : CP.readyTitle }),
      $el('p', { text: paid ? CP.connecting : CP.readySub }),
      $el('button', { class: 'go', type: 'button', onclick: () => { track('v3_get_call_tap', { paid: paid ? 'yes' : 'no' }); pre.remove(); showRing(); } }, svg('phone'), document.createTextNode(CP.callNow)));
    document.body.append(pre);
    track('v3_precall_shown', { paid: paid ? 'yes' : 'no' });

    function showRing() {
      const r = $el('div', { class: 'v3-ring' },
        $el('div', { class: 'bg', style: `background-image:url(${photo})` }), $el('div', { class: 'fade' }),
        $el('div', { class: 'src' }, svg('phone'), document.createTextNode(CP.pcall)),
        $el('h1', { class: 'h', text: first }),
        $el('div', { class: 'calling', text: CP.calling }),
        $el('div', { class: 'pill' }, $el('span', { class: 'bell', html: SVG.bell }), document.createTextNode(CP.ringing), $el('span', { class: 'v3-eq', html: '<i></i><i></i><i></i><i></i>' })),
        $el('div', { class: 'hint', text: CP.hint }),
        $el('div', { class: 'btns' },
          $el('button', { class: 'no', type: 'button', onclick: () => { stopRing(); track('v3_ring_later'); r.remove(); onLater && onLater(); } },
            $el('span', { class: 'c' }, svg('phone')), document.createTextNode(CP.later)),
          $el('button', { class: 'yes', type: 'button', onclick: () => { stopRing(); track('v3_ring_answer'); r.remove(); onAnswer && onAnswer(); } },
            $el('span', { class: 'c' }, svg('phone')), $el('b', { text: CP.answer }))),
        $el('div', { class: 'fine', text: CP.starts }),
        $el('div', { style: 'padding-bottom:6px' }, $el('span', { class: 'v3-ai', text: CP.ai })));
      document.body.append(r);
      startRing();
      track('v3_ring_shown');
    }
  }

  // ── in-call widgets (call.js mounts them) ────────────────────────────
  function callWidgets(first) {
    const up = $el('div', { class: 'up', text: '00:00' });
    const left = $el('div', { class: 'left', text: '' });
    const top = $el('div', { class: 'v3-top' }, $el('span', { class: 'v3-ai', text: CP.ai }), $el('h1', { text: first }), up, left);
    const bars = $el('div', { class: 'bars' }); for (let i = 0; i < 11; i++) bars.append($el('i'));
    const state = $el('div', { class: 'v3-state' },
      $el('div', { class: 'w s' }, bars, $el('span', { class: 'lbl', text: `${first} matladutondi` })),
      $el('div', { class: 'w l' }, $el('div', { class: 'mic' }, $el('i'), $el('i'), $el('i'), $el('b', { html: SVG.mic })), $el('span', { class: 'lbl', text: 'Mee maata vintondi' })),
      $el('div', { class: 'w t' }, $el('div', { class: 'dots' }, $el('i'), $el('i'), $el('i')), $el('span', { class: 'lbl', text: 'Alochistondi…' })));
    return { top, state, up, left, mutedLabel: () => state.querySelector('.w.l .lbl') };
  }
  function askCard({ prices, onAdd, onBye }) {
    const card = $el('div', { class: 'v3-ask', role: 'dialog' },
      $el('b', { class: 't', text: 'Ayyo, time aipotondi!' }),
      $el('div', { class: 's', text: 'Inkasepu matladadama?' }),
      $el('div', { class: 'opts' },
        ...prices.map(p => $el('button', { type: 'button', onclick: () => onAdd(p) }, $el('big', { text: `+${p.minutes} min` }), $el('small', { text: `₹${p.price}${p.only ? ' only' : ''}` }))),
        $el('button', { class: 'bye', type: 'button', text: 'Vaddu, bye chepta', onclick: onBye })),
      $el('div', { class: 'n', text: 'Meeru pay chesetappudu tanu wait chestundi' }));
    return card;
  }

  // ── after the call: her voice-note card ──────────────────────────────
  function after({ live, person, api, apiBase, talkedSecs, language, onAgain, ratingSend }) {
    document.body.className = 'v3-after';
    const first = person.name.split(' ')[0];
    const photo = `assets/${person.photo}`;
    const m = Math.floor(talkedSecs / 60), s = talkedSecs % 60;
    const noteP = $el('p', { class: 'note', text: '' });
    const vn = $el('div', { class: 'v3-vn wait', text: CP.writing });
    const card = $el('div', { class: 'v3-card' },
      $el('div', { class: 'ph', style: `background-image:url(${photo})` }, $el('span', { text: CP.forYou }), $el('span', { class: 'v3-ai', text: CP.ai })),
      $el('div', { class: 'bd' }, vn, noteP,
        $el('div', { class: 'ft' }, $el('img', { src: 'assets/brand/logo-light.svg', alt: 'parasocials' }), $el('span', { text: 'parasocials.co/sreemukhi' }))));
    const shareBtn = (icon, label, bg, fn) => $el('button', { type: 'button', disabled: true, onclick: fn }, $el('span', { class: 'ic', style: `background:${bg}`, html: SVG[icon] }), document.createTextNode(label));
    let token = null, noteText = '';
    const shareUrl = () => token ? `https://www.parasocials.co/n/${token}` : 'https://www.parasocials.co/sreemukhi';
    const bIg = shareBtn('ig', 'Insta Story', 'linear-gradient(135deg,#f9ce34,#ee2a7b,#6228d7)', () => shareImage('story'));
    const bWa = shareBtn('wa', 'WhatsApp', '#25D366', () => { track('v3_share', { to: 'whatsapp' }); location.href = `https://wa.me/?text=${encodeURIComponent(CP.waText(shareUrl()))}`; });
    const bSv = shareBtn('dl', CP.save, 'rgba(255,255,255,.16)', () => shareImage('save'));
    const again = $el('button', { class: 'cta', type: 'button' }, svg('phone'), document.createTextNode(CP.again));
    again.addEventListener('click', () => onAgain());
    const thanks = $el('div', { class: 'thanks' });
    const faces = $el('div', { class: 'faces' }, ...['😞', '😐', '🙂', '😄', '🤩'].map((f, i) => $el('button', { type: 'button', text: f, 'aria-label': `${i + 1}`, onclick: e => {
      faces.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget));
      thanks.textContent = CP.thanks; ratingSend(i + 1);
    } })));
    const page = $el('main', { class: 'v3a' },
      $el('div', { class: 'ended', text: CP.ended(m, s) }), card,
      $el('div', { class: 'shl', text: CP.share }), $el('div', { class: 'shr' }, bIg, bWa, bSv),
      $el('div', { class: 'again' }, again),
      $el('div', { class: 'rate' }, $el('span', { text: CP.how }), faces), thanks);
    document.querySelectorAll('#app > *').forEach(n => n.remove());
    document.getElementById('app').append(page);
    window.scrollTo(0, 0);
    setTimeout(() => celebrate(card), 300);
    try { window.PS.activeBooking().then(b => { if (b && b.remaining_seconds > 20) again.lastChild.textContent = CP.againLeft(Math.max(1, Math.floor(b.remaining_seconds / 60))); }).catch(() => {}); } catch (_) {}

    // Her note is written a few seconds after the call; the voice takes a few more.
    const since = Date.now();
    const poll = async (tries) => {
      try {
        const r = await api(`/relationship/keepsake?influencer_id=${encodeURIComponent(live.influencerId)}`);
        const at = r && r.at ? Date.parse(r.at) : 0;
        const k = (r && r.keepsake) || {};
        if (at >= since - 120000) {
          noteText = k.te_roman || (language === 'en' ? k.en : '') || k.en || k.te || '';
          token = r.token || null;
          showNote();
          track('v3_note_shown', { voice: token ? 'yes' : 'no' });
          return;
        }
      } catch (_) { /* not written yet */ }
      if (tries > 0) setTimeout(() => poll(tries - 1), 4000);
      else { noteText = CP.noNote; showNote(); }
    };
    setTimeout(() => poll(14), 4000);

    function showNote() {
      noteP.textContent = noteText ? `“${noteText}”` : '';
      [bIg, bWa, bSv].forEach(b => { b.disabled = false; });
      if (!token) { vn.remove(); return; }
      const audio = new Audio(`${apiBase}/keepsake/${token}/audio`);
      const btn = $el('button', { type: 'button', 'aria-label': 'Play', html: SVG.play });
      const wv = $el('div', { class: 'wv' }); let seed = 9;
      for (let i = 0; i < 28; i++) { seed = (seed * 9301 + 49297) % 233280; wv.append($el('i', { style: `height:${(5 + (seed / 233280) * 15).toFixed(0)}px` })); }
      const tm = $el('span', { class: 'tm', text: '0:00' });
      vn.className = 'v3-vn'; vn.replaceChildren(btn, wv, tm);
      const bars = [...wv.children];
      audio.addEventListener('loadedmetadata', () => { if (isFinite(audio.duration)) tm.textContent = `0:${String(Math.round(audio.duration)).padStart(2, '0')}`; });
      audio.addEventListener('timeupdate', () => { const p = audio.duration ? audio.currentTime / audio.duration : 0; bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < p)); });
      audio.addEventListener('ended', () => { btn.innerHTML = SVG.play; });
      btn.addEventListener('click', () => {
        if (audio.paused) { audio.play().catch(() => {}); btn.innerHTML = SVG.pause; track('v3_voice_note_play'); }
        else { audio.pause(); btn.innerHTML = SVG.play; }
      });
      // Play it once on its own: it's her talking to them.
      audio.play().then(() => { btn.innerHTML = SVG.pause; }).catch(() => {});
    }

    // Story image (1080x1920): her photo, the note, the link.
    async function render() {
      const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      try { await document.fonts.load('700 50px "DM Sans"'); } catch (_) {}
      g.fillStyle = '#171D14'; g.fillRect(0, 0, W, H);
      const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = photo; });
      if (img) {
        const ph = 1180, sc = Math.max(W / img.width, ph / img.height), w = img.width * sc, h = img.height * sc;
        g.drawImage(img, (W - w) / 2, Math.min(0, (ph - h) * 0.14), w, h);
        const gr = g.createLinearGradient(0, 600, 0, ph); gr.addColorStop(0, 'rgba(23,29,20,0)'); gr.addColorStop(1, '#171D14');
        g.fillStyle = gr; g.fillRect(0, 600, W, ph - 600);
      }
      g.fillStyle = '#C9ED42'; g.font = '700 40px "DM Sans", sans-serif'; g.fillText(CP.forYou, 80, 1110);
      // white note card
      const x = 70, y = 1170, w = W - 140, h = 560, r = 44;
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill();
      g.fillStyle = '#171D14'; g.font = '600 50px "DM Sans", sans-serif';
      const words = `“${noteText}”`.split(/\s+/); let line = '', ly = y + 110;
      for (const word of words) {
        const t = line ? `${line} ${word}` : word;
        if (g.measureText(t).width > w - 120 && line) { g.fillText(line, x + 60, ly); line = word; ly += 70; if (ly > y + h - 60) break; } else line = t;
      }
      if (ly <= y + h - 60) g.fillText(line, x + 60, ly);
      g.fillStyle = '#F5F2E8'; g.font = '700 42px "DM Sans", sans-serif';
      g.fillText(token ? '🎧 Tana voice note vinandi:' : 'Meeru kuda Sreemukhi ki call cheyandi:', 80, 1820);
      g.fillStyle = '#C9ED42'; g.font = '700 46px "DM Sans", sans-serif';
      g.fillText(shareUrl().replace('https://www.', ''), 80, 1880);
      g.fillStyle = 'rgba(245,242,232,.6)'; g.font = '600 30px "DM Sans", sans-serif';
      g.fillText(CP.ai, W - 80 - g.measureText(CP.ai).width, 80);
      return new Promise(res => c.toBlob(res, 'image/png'));
    }
    async function shareImage(kind) {
      track('v3_share', { to: kind === 'story' ? 'instagram' : 'save' });
      const blob = await render();
      if (!blob) return;
      const file = new File([blob], 'sreemukhi-note.png', { type: 'image/png' });
      if (kind === 'story') {
        try { await navigator.clipboard.writeText(shareUrl()); window.PS.toast(CP.linkCopied, 'info', 5000); } catch (_) {}
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
      }
      const a = $el('a', { href: URL.createObjectURL(blob), download: 'sreemukhi-note.png' });
      document.body.append(a); a.click(); a.remove();
    }
  }

  window.PSV3 = { CP, background, celebrate, playClip, precall, callWidgets, askCard, after, stopRing };
})();
