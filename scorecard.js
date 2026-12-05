// After-call "test me" scorecard (Swaroop). The backend scores the call a few
// seconds after it ends (GET /scorecard/latest); this shows it and makes a
// 1080x1350 share image for WhatsApp / Instagram / anywhere.
(function () {
  'use strict';
  const PS = window.PS;
  if (!PS) return;
  const { live, person, track, el, api } = PS;

  const LEVEL_COLOR = { 'Placement ready': '#1fb86a', 'Almost there': '#7c5cff', 'Getting there': '#f5a623', 'Starting point': '#ef5b5b' };
  const first = () => person.name.split(' ')[0];
  const siteLink = () => `${location.origin}/${PS.id || ''}`.replace(/\/$/, '');

  function render(card) {
    const color = LEVEL_COLOR[card.level] || '#7c5cff';
    const sec = el('section', { class: 'sc' });
    const ring = el('div', { class: 'sc-ring', style: `--p:${card.overall};--c:${color}` },
      el('b', { text: String(card.overall) }), el('small', { text: '/100' }));
    sec.append(
      el('span', { class: 'sc-kicker', text: `${first()}’s scorecard · ${card.track_name} · ${card.package}` }),
      el('div', { class: 'sc-top' }, ring,
        el('div', {}, el('p', { class: 'sc-level', style: `color:${color}`, text: card.level }),
          card.swaroop_line ? el('p', { class: 'sc-line', text: `“${card.swaroop_line}”` }) : null)),
    );
    const bars = el('div', { class: 'sc-bars' });
    (card.dimensions || []).forEach(d => bars.append(el('div', { class: 'sc-bar' },
      el('span', { class: 'sc-bar-name', text: d.name }),
      el('span', { class: 'sc-bar-track' }, el('i', { style: `width:${d.score * 10}%;background:${color}` })),
      el('b', { text: `${d.score}/10` }),
      d.note ? el('small', { text: d.note }) : null)));
    sec.append(bars);
    const list = (title, items, cls) => items && items.length
      ? el('div', { class: `sc-list ${cls}` }, el('h3', { text: title }), el('ul', {}, items.map(t => el('li', { text: t })))) : null;
    [list('What worked', card.strengths, 'good'), list(`Fix these first`, card.improvements, 'fix'),
      list(card.plan && card.plan.length ? 'Your plan' : '', card.plan, 'plan')].forEach(x => x && sec.append(x));

    const shareBtn = el('button', { class: 'sc-share', type: 'button', text: 'Share my score' });
    const waBtn = el('button', { class: 'sc-wa', type: 'button', text: 'WhatsApp' });
    const igBtn = el('button', { class: 'sc-ig', type: 'button', text: 'Instagram story' });
    const dlBtn = el('button', { class: 'sc-dl', type: 'button', text: 'Download' });
    sec.append(el('div', { class: 'sc-actions' }, shareBtn, el('div', { class: 'sc-row' }, waBtn, igBtn, dlBtn)));

    const text = `${first()} tested me: ${card.overall}/100 in the ${card.track_name} (${card.level}). Think you can beat it? ${siteLink()}`;
    let pngP = null;
    const png = () => (pngP = pngP || image(card));
    const file = async () => new File([await png()], `scorecard-${card.overall}.png`, { type: 'image/png' });
    const download = async () => {
      const url = URL.createObjectURL(await png());
      const a = el('a', { href: url, download: `scorecard-${card.overall}.png` }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    const shareFile = async (via) => {
      track('scorecard_share', { via, score: card.overall, track_name: card.track });
      try {
        const f = await file();
        if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return true; }
      } catch (e) { if (e && e.name === 'AbortError') return true; }
      return false;
    };
    shareBtn.addEventListener('click', async () => { if (!(await shareFile('native'))) await download(); });
    waBtn.addEventListener('click', async () => {
      if (!(await shareFile('whatsapp'))) window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });
    igBtn.addEventListener('click', async () => {
      // Instagram has no web share URL: share the image (pick Instagram → Story), else save it to post.
      if (!(await shareFile('instagram'))) { await download(); PS.toast && PS.toast('Saved. Open Instagram and add it to your story.'); }
    });
    dlBtn.addEventListener('click', () => { track('scorecard_share', { via: 'download', score: card.overall }); download(); });
    return sec;
  }

  // ── share image ──────────────────────────────────────────────────
  function loadImg(src) {
    return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  }
  function wrap(ctx, str, x, y, maxW, lh, maxLines) {
    const words = String(str || '').split(/\s+/); let line = '', lines = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) {
        ctx.fillText(line, x, y); y += lh; line = w; if (++lines >= maxLines - 1) { line = words.slice(words.indexOf(w)).join(' '); break; }
      } else line = t;
    }
    if (line) { while (ctx.measureText(line + '…').width > maxW && line.length > 4) line = line.slice(0, -2); ctx.fillText(line, x, y); y += lh; }
    return y;
  }
  async function image(card) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); const color = LEVEL_COLOR[card.level] || '#7c5cff';
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#14102b'); g.addColorStop(1, '#2a1f63');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const font = (w, s) => `${w} ${s}px Inter, "Segoe UI", Roboto, system-ui, sans-serif`;
    // header: photo + title
    const photo = await loadImg(`assets/${person.photo}`);
    if (photo) {
      x.save(); x.beginPath(); x.arc(150, 160, 80, 0, Math.PI * 2); x.clip();
      const s = Math.max(160 / photo.width, 160 / photo.height);
      x.drawImage(photo, 150 - photo.width * s / 2, 160 - photo.height * s / 2, photo.width * s, photo.height * s); x.restore();
      x.strokeStyle = color; x.lineWidth = 6; x.beginPath(); x.arc(150, 160, 83, 0, Math.PI * 2); x.stroke();
    }
    x.fillStyle = '#fff'; x.font = font(800, 54); x.fillText(`Tested by ${first()}`, 260, 150);
    x.fillStyle = 'rgba(255,255,255,.7)'; x.font = font(500, 34); x.fillText(`${card.track_name} · ${card.package}`, 260, 205);
    // score ring
    const cx = W / 2, cy = 470, r = 170;
    x.lineWidth = 34; x.strokeStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = color; x.lineCap = 'round'; x.beginPath();
    x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, card.overall / 100)); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = font(900, 150); x.fillText(String(card.overall), cx, cy + 50);
    x.fillStyle = 'rgba(255,255,255,.65)'; x.font = font(600, 36); x.fillText('out of 100', cx, cy + 105);
    x.fillStyle = color; x.font = font(800, 56); x.fillText(card.level, cx, 735);
    // bars
    x.textAlign = 'left'; let y = 820;
    (card.dimensions || []).slice(0, 5).forEach(d => {
      x.fillStyle = '#fff'; x.font = font(600, 32); x.fillText(d.name, 110, y);
      x.textAlign = 'right'; x.fillText(`${d.score}/10`, W - 110, y); x.textAlign = 'left';
      x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(110, y + 16, W - 220, 16);
      x.fillStyle = color; x.fillRect(110, y + 16, (W - 220) * d.score / 10, 16); y += 74;
    });
    // quote + footer
    if (card.swaroop_line) {
      x.fillStyle = 'rgba(255,255,255,.92)'; x.font = font('italic 600', 36); x.textAlign = 'center';
      wrap(x, `“${card.swaroop_line}”`, cx, Math.max(y + 30, 1195), W - 200, 46, 2);
    }
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = font(800, 34);
    x.fillText(`Can you beat ${card.overall}? ${location.host.replace(/^www\./, '')}/${PS.id || ''}`, cx, H - 50);
    return new Promise(res => c.toBlob(res, 'image/png'));
  }

  // Poll for this call's card; insert it after `anchor` when it arrives.
  function mount(anchor, since) {
    const holder = el('div', { class: 'sc-wait', hidden: true }, el('span', { class: 'sc-spin' }), el('span', { text: `${first()} is writing your scorecard…` }));
    anchor.after(holder);
    const poll = async (tries) => {
      try {
        const r = await api(`/scorecard/latest?influencer_id=${encodeURIComponent(live.influencerId)}`);
        const at = r && r.at ? Date.parse(r.at) : 0;
        if (r && r.card && at >= since - 180000) {
          holder.replaceWith(render(r.card));
          track('scorecard_shown', { score: r.card.overall, track_name: r.card.track });
          return;
        }
      } catch (_) { /* not written yet */ }
      if (tries > 0) setTimeout(() => poll(tries - 1), 4000); else holder.remove();
    };
    setTimeout(() => poll(14), 4000);
  }

  window.PSScore = { mount, image };
})();
