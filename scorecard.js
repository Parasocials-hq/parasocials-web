// After-call "test me" scorecard (Swaroop). The backend scores the call a few
// seconds after it ends (GET /scorecard/latest).
//
// Flow: when the card arrives it opens full screen as the SHARE IMAGE only
// ("Tested by Swaroop · My score is 70 · Can you beat it?") with Share and
// "See scorecard in detail". The detail view has the skills, notes, what
// worked and fixes, and its own Share. Closing returns to the after-call page.
(function () {
  'use strict';
  const PS = window.PS;
  if (!PS) return;
  const { live, person, track, el, api } = PS;

  const LEVEL_COLOR = { 'Placement ready': '#1fb86a', 'Almost there': '#7c5cff', 'Getting there': '#f5a623', 'Starting point': '#ef5b5b' };
  const LIME = '#c9ed42';
  const first = () => person.name.split(' ')[0];
  const host = () => (location.host || 'www.parasocials.co').replace(/^www\./, '');
  const siteLink = () => `https://${host()}/${PS.id || ''}`.replace(/\/$/, '');
  const roundName = card => ({ hr: 'HR round', tech: 'Interview round', academic: 'Academic round' })[card.track] || card.track_name || 'interview';
  // Shared with the image: a challenge, not a report.
  const shareText = card => `My score is ${card.overall} in ${first()}'s ${roundName(card)}. I don't think you can beat me. Try it 👉 ${siteLink()}`;

  // ── sharing ──────────────────────────────────────────────────────
  // The image is built as soon as the card opens, so a tap can share it at
  // once: browsers only allow sharing (and pop-ups) straight from a tap, and
  // waiting for the image after the tap silently blocked it before.
  function sharer(card) {
    const name = `my-score-${card.overall}.png`;
    let blob = null, file = null;
    const ready = image(card).then(b => { blob = b; try { file = new File([b], name, { type: 'image/png' }); } catch (_) {} return b; });
    const text = shareText(card);
    const download = () => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    const fallback = () => {
      if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
      download();
      try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (_) {}
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      PS.toast && PS.toast('Image saved. Share it with your friends!');
    };
    const share = (where) => {
      track('scorecard_share', { via: where, score: card.overall, track_name: card.track });
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], text }).catch(e => { if (e && e.name !== 'AbortError') fallback(); });
        return;
      }
      fallback();
    };
    return { ready, share };
  }

  // A button that stays disabled for the moment it takes to draw the image.
  function shareButton(s, label, where) {
    const b = el('button', { class: 'scx-primary', type: 'button', disabled: true, text: 'Getting your card ready…' });
    const on = () => { b.disabled = false; b.textContent = label; };
    s.ready.then(on, on);
    b.addEventListener('click', () => s.share(where));
    return b;
  }

  // ── full-screen views: loading → share card → detail ────────────
  let shell = null;
  const closeShell = () => { if (shell) shell.remove(); document.documentElement.classList.remove('scx-open'); };
  function ensureShell() {
    if (shell && shell.isConnected) return shell;
    shell = el('div', { class: 'scx', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your scorecard' });
    document.documentElement.classList.add('scx-open');
    document.body.append(shell);
    return shell;
  }
  const show = v => { ensureShell().replaceChildren(v); shell.scrollTop = 0; };
  const closeBtn = () => el('button', { class: 'scx-close', type: 'button', 'aria-label': 'Close', onclick: closeShell, text: '×' });
  // Goes on to the after-call page (rating, feedback, talk again).
  const continueBtn = () => el('button', { class: 'scx-continue', type: 'button', onclick: () => { track('scorecard_continue'); closeShell(); }, text: 'Continue to feedback →' });

  function loading(textLine) {
    show(el('div', { class: 'scx-view scx-loading' }, closeBtn(),
      el('img', { class: 'scx-loading-photo', src: `assets/${person.photo}`, alt: '' }),
      el('span', { class: 'scx-spin', 'aria-hidden': 'true' }),
      el('p', { class: 'scx-loading-text', text: textLine || `${first()} is checking your answers…` }),
      el('p', { class: 'scx-loading-sub', text: 'Your scorecard will be ready in a few seconds.' }),
      continueBtn()));
  }

  function open(card) {
    const s = sharer(card);
    const preview = () => {
      const img = el('img', { class: 'scx-img', alt: `My score is ${card.overall}. Can you beat it? Tested by ${first()}.` });
      s.ready.then(b => { img.src = URL.createObjectURL(b); });
      const detailBtn = el('button', { class: 'scx-secondary', type: 'button', text: 'View detailed score',
        onclick: () => { track('scorecard_detail_open', { score: card.overall }); show(detail()); } });
      return el('div', { class: 'scx-view' }, closeBtn(), el('div', { class: 'scx-imgwrap' }, img),
        el('div', { class: 'scx-actions' }, shareButton(s, 'Share my score', 'card'), detailBtn), continueBtn());
    };
    const detail = () => {
      const color = LEVEL_COLOR[card.level] || '#7c5cff';
      const back = el('button', { class: 'scx-back', type: 'button', 'aria-label': 'Back', onclick: () => show(preview()), text: '‹ Back' });
      const ring = el('div', { class: 'sc-ring', style: `--p:${card.overall};--c:${color}` },
        el('b', { text: String(card.overall) }), el('small', { text: '/100' }));
      const sec = el('section', { class: 'sc' },
        el('span', { class: 'sc-kicker', text: `${first()}’s scorecard · ${roundName(card)}` }),
        el('div', { class: 'sc-top' }, ring,
          el('div', {}, el('p', { class: 'sc-level', style: `color:${color}`, text: card.level }),
            card.swaroop_line ? el('p', { class: 'sc-line', text: `“${card.swaroop_line}”` }) : null)));
      const bars = el('div', { class: 'sc-bars' });
      (card.dimensions || []).forEach(d => bars.append(el('div', { class: 'sc-bar' },
        el('span', { class: 'sc-bar-name', text: d.name }),
        el('span', { class: 'sc-bar-track' }, el('i', { style: `width:${d.score * 10}%;background:${color}` })),
        el('b', { text: `${d.score}/10` }),
        d.note ? el('small', { text: d.note }) : null)));
      sec.append(bars);
      const list = (title, items, cls) => items && items.length
        ? el('div', { class: `sc-list ${cls}` }, el('h3', { text: title }), el('ul', {}, items.map(t => el('li', { text: t })))) : null;
      [list('What worked', card.strengths, 'good'), list('Fix these first', card.improvements, 'fix'),
        list(`${first()}’s next step`, card.plan, 'plan')].forEach(x => x && sec.append(x));
      sec.append(el('p', { class: 'scx-challenge', text: `My score is ${card.overall}. I don't think you can beat me. Try it.` }),
        el('div', { class: 'scx-actions' }, shareButton(s, 'Share my scorecard', 'detail')));
      return el('div', { class: 'scx-view scx-detail' }, el('div', { class: 'scx-bar' }, back, closeBtn()), sec, continueBtn());
    };
    show(preview());
    track('scorecard_shown', { score: card.overall, track_name: card.track });
  }

  // ── share image (1080x1350): the USER's score is the hero; Swaroop is a small "tested by" badge below ──
  function loadImg(src) {
    return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  }
  async function image(card) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const font = (w, s) => `${w} ${s}px "Bricolage Grotesque", Bricolage, Inter, "Segoe UI", Roboto, system-ui, sans-serif`;
    try { await Promise.race([document.fonts.load(font(800, 100)), new Promise(r => setTimeout(r, 1500))]); } catch (_) { /* system font */ }
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#120d26'); bg.addColorStop(1, '#2a1f63');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // soft lime glow behind the number
    const glow = x.createRadialGradient(W / 2, 560, 40, W / 2, 560, 520);
    glow.addColorStop(0, 'rgba(201,237,66,.22)'); glow.addColorStop(1, 'rgba(201,237,66,0)');
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    x.textAlign = 'center';
    // round pill
    x.font = font(800, 34); const pill = roundName(card).toUpperCase();
    const pw = x.measureText(pill).width + 64;
    x.fillStyle = '#ffffff1f'; x.beginPath(); x.roundRect ? x.roundRect((W - pw) / 2, 90, pw, 70, 35) : x.rect((W - pw) / 2, 90, pw, 70); x.fill();
    x.fillStyle = '#ffffffd9'; x.fillText(pill, W / 2, 138);
    // "My score is" / 70 / "Can you beat it?"
    x.fillStyle = '#ffffffe6'; x.font = font(800, 84); x.fillText('My score is', W / 2, 300);
    x.save(); x.shadowColor = 'rgba(201,237,66,.6)'; x.shadowBlur = 70;
    x.fillStyle = LIME; x.font = font(800, 400); x.fillText(String(card.overall), W / 2, 680); x.restore();
    x.fillStyle = '#fff'; x.font = font(800, 116); x.fillText('Can you beat it?', W / 2, 860);
    // tested by Swaroop (small profile photo)
    const photo = await loadImg(`assets/${person.photo}`);
    x.font = font(700, 44); const label = `Tested by ${first()}`;
    const lw = x.measureText(label).width, R = 56, gap = 24, total = R * 2 + gap + lw, left = (W - total) / 2, cy = 1030;
    if (photo) {
      x.save(); x.beginPath(); x.arc(left + R, cy, R, 0, Math.PI * 2); x.clip();
      const s = Math.max((R * 2) / photo.width, (R * 2) / photo.height);
      x.drawImage(photo, left + R - photo.width * s / 2, cy - photo.height * s * 0.38, photo.width * s, photo.height * s); x.restore();
      x.strokeStyle = LIME; x.lineWidth = 6; x.beginPath(); x.arc(left + R, cy, R + 3, 0, Math.PI * 2); x.stroke();
    }
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(label, left + R * 2 + gap, cy + 16);
    // footer
    x.textAlign = 'center'; x.fillStyle = LIME; x.font = font(800, 46);
    x.fillText(`Test yours → ${host()}/${PS.id || ''}`, W / 2, 1250);
    return new Promise(res => c.toBlob(res, 'image/png'));
  }

  // Poll for this call's card.
  //  - test call (3/5 min): the loading screen opens at once and turns into the card.
  //  - any other call: silent; the card opens only if one was made (a test the caller asked for).
  function poll(since, tries, onCard, onGiveUp) {
    const go = async (left) => {
      try {
        const r = await api(`/scorecard/latest?influencer_id=${encodeURIComponent(live.influencerId)}`);
        const at = r && r.at ? Date.parse(r.at) : 0;
        if (r && r.card && at >= since - 180000) { onCard(r.card); return; }
      } catch (_) { /* not written yet */ }
      if (left > 0) setTimeout(() => go(left - 1), 3000); else if (onGiveUp) onGiveUp();
    };
    setTimeout(() => go(tries), 2500);
  }
  function mount(anchor, since) { poll(since, 20, open); }
  function waitAndOpen(since) {
    loading();
    poll(since, 30, open, () => {
      if (shell && shell.isConnected) loading('Your scorecard is taking a little longer…');
      poll(since, 30, open, () => { if (shell && shell.isConnected) closeShell(); });
    });
  }

  window.PSScore = { mount, waitAndOpen, image, open };
})();
