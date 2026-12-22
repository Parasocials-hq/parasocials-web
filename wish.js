// Wishes: pay, then type a name (or a message), then Sreemukhi's voice note
// on a card to share. No sign-in: the wish is tied to this browser by a claim
// token the backend gave when the payment link was made (wishes.py).
(function () {
  const LIVE = window.PARASOCIALS_LIVE || {};
  const API = LIVE.apiBase || 'https://api.parasocials.co';
  const CREATOR = 'sreemukhi';
  const C = ((LIVE.creators || {})[CREATOR] || {});
  const KINDS = C.wishes || [];
  const view = document.getElementById('view');
  const qs = new URLSearchParams(location.search);
  const STORE = 'ps_wishes';
  const track = (e, d) => { try { window.psTrack && window.psTrack(e, Object.assign({ creator_id: CREATOR }, d || {})); } catch (_) {} };

  const el = (tag, attrs, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && n.append(c));
    return n;
  };
  const show = (...nodes) => { view.replaceChildren(...nodes); window.scrollTo(0, 0); };
  const toast = msg => { const t = el('div', { class: 'toast', text: msg }); document.body.append(t); setTimeout(() => t.remove(), 2600); };

  const saved = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (_) { return {}; } };
  const save = (id, rec) => { try { const all = saved(); all[id] = Object.assign(all[id] || {}, rec); localStorage.setItem(STORE, JSON.stringify(all)); } catch (_) {} };

  async function api(path, body) {
    const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    let data = null; try { data = await r.json(); } catch (_) {}
    if (!r.ok) { const e = new Error((data && data.detail) || 'Something went wrong. Please try again.'); e.status = r.status; throw e; }
    return data;
  }

  const head = (title, lead) => [
    el('div', { class: 'head' }, el('img', { src: '/assets/creators/sreemukhi.jpg', alt: '' }), el('h1', { text: title })),
    lead ? el('p', { class: 'lead', text: lead }) : null,
  ];
  const kindOf = k => KINDS.find(x => x.kind === k);

  // ── 1. Pick and pay ────────────────────────────────────────────────
  function pick(initial) {
    let chosen = kindOf(initial) || KINDS[0];
    const cta = el('button', { class: 'cta', type: 'button' });
    const paint = () => { cta.textContent = `Pay ₹${chosen.price} · ${chosen.name}`; };
    const cards = KINDS.map(k => {
      const b = el('button', { class: 'kind', type: 'button', role: 'radio', 'aria-checked': String(k === chosen) },
        el('span', { class: 'em', 'aria-hidden': 'true', text: k.e }),
        el('span', null, el('b', { text: k.name }), el('small', { text: k.blurb })),
        el('span', { class: 'pr', text: `₹${k.price}` }));
      b.addEventListener('click', () => { chosen = k; cards.forEach(c => c.setAttribute('aria-checked', String(c === b))); paint(); track('wish_pick', { kind: k.kind }); });
      return b;
    });
    paint();
    const err = el('div', { class: 'err', hidden: true });
    cta.addEventListener('click', async () => {
      cta.disabled = true; err.hidden = true;
      track('wish_pay_click', { kind: chosen.kind, value: chosen.price, currency: 'INR' });
      try {
        const r = await api('/wishes/create-link', { influencer_id: CREATOR, kind: chosen.kind, return_url: `${location.origin}/wish?k=${chosen.kind}` });
        save(r.wish_id, { token: r.claim_token, kind: chosen.kind, at: Date.now() });
        location.href = r.short_url;
      } catch (e) { err.textContent = e.message; err.hidden = false; cta.disabled = false; }
    });
    show(...head('Send a wish in her voice', 'She records it, you share the card with your friend on WhatsApp or Insta.'),
      el('div', { class: 'kinds', role: 'radiogroup', 'aria-label': 'Choose a wish' }, cards), err,
      el('div', { class: 'dock' }, cta, el('p', { class: 'fine', text: 'AI voice of Sreemukhi, made with her permission. You type the details after paying.' })));
  }

  // ── 2. After paying: the form ─────────────────────────────────────
  function form(id, rec, kind) {
    const k = kindOf(kind) || { kind, name: 'Wish', e: '🎁' };
    const f = {};
    const field = (key, label, input) => { f[key] = input; return [el('label', { for: 'f_' + key }, ...label), input]; };
    const nodes = [];
    if (kind === 'birthday') {
      nodes.push(...field('to', ['Whose birthday is it?'], el('input', { id: 'f_to', maxlength: 30, autocomplete: 'off', placeholder: 'Their name, e.g. Naveena' })));
      nodes.push(...field('from', ['Your name ', el('small', { text: '(optional)' })], el('input', { id: 'f_from', maxlength: 30, autocomplete: 'off', placeholder: 'So she can say who it’s from' })));
      nodes.push(...field('about', ['Anything she should mention? ', el('small', { text: '(optional)' })], el('textarea', { id: 'f_about', maxlength: 300, placeholder: 'e.g. turning 21, loves biryani, just got a new job' })));
    } else if (kind === 'roast') {
      nodes.push(...field('to', ['Who is she roasting?'], el('input', { id: 'f_to', maxlength: 30, autocomplete: 'off', placeholder: 'Your friend’s name' })));
      nodes.push(...field('from', ['Your name ', el('small', { text: '(optional)' })], el('input', { id: 'f_from', maxlength: 30, autocomplete: 'off', placeholder: 'She’ll say you told her everything' })));
      nodes.push(...field('about', ['Give her material ', el('small', { text: '(optional, makes it funnier)' })], el('textarea', { id: 'f_about', maxlength: 300, placeholder: 'e.g. always late, sleeps in class, 50 selfies for one post' })));
    } else {
      nodes.push(...field('to', ['Who is it for?'], el('input', { id: 'f_to', maxlength: 30, autocomplete: 'off', placeholder: 'Their name' })));
      nodes.push(...field('from', ['Your name'], el('input', { id: 'f_from', maxlength: 30, autocomplete: 'off', placeholder: 'She’ll say it’s from you' })));
      const ta = el('textarea', { id: 'f_message', maxlength: 400, placeholder: 'What should she tell them? e.g. Sorry I missed your graduation, I’m so proud of you.' });
      const cnt = el('div', { class: 'count', text: '0 / 400' });
      ta.addEventListener('input', () => { cnt.textContent = `${ta.value.length} / 400`; });
      nodes.push(...field('message', ['Your message'], ta), cnt);
    }
    const lang = el('select', { id: 'f_lang' }, el('option', { value: 'te', text: 'తెలుగు (Telugu)' }), el('option', { value: 'en', text: 'English' }), el('option', { value: 'hi', text: 'हिन्दी (Hindi)' }));
    nodes.push(...field('lang', ['Language'], lang));
    const err = el('div', { class: 'err', hidden: true });
    const cta = el('button', { class: 'cta', type: 'button', text: 'Make my wish' });
    cta.addEventListener('click', async () => {
      const body = { wish_id: id, claim_token: rec.token, to: (f.to.value || '').trim(), from: f.from ? f.from.value.trim() : '',
        about: f.about ? f.about.value.trim() : '', message: f.message ? f.message.value.trim() : '', lang: lang.value };
      if (!body.to) { err.textContent = 'Please type their name.'; err.hidden = false; f.to.focus(); return; }
      if (kind === 'message' && body.message.length < 3) { err.textContent = 'Please type your message.'; err.hidden = false; f.message.focus(); return; }
      save(id, { draft: body });
      track('wish_make', { kind, lang: body.lang });
      busy();
      try {
        const r = await api('/wishes/make', body);
        save(id, { note: r.note_token });
        track('wish_ready', { kind });
        card(id, r.note_token, kind);
      } catch (e) {
        track('wish_rejected', { kind, status: e.status || 0 });
        form(id, rec, kind);
        const d = saved()[id] && saved()[id].draft;
        if (d) { f.to.value = d.to || ''; if (f.from) f.from.value = d.from || ''; if (f.about) f.about.value = d.about || ''; if (f.message) f.message.value = d.message || ''; lang.value = d.lang || 'te'; }
        const e2 = view.querySelector('.err'); e2.textContent = e.message; e2.hidden = false; e2.scrollIntoView({ block: 'center' });
      }
    });
    const d = rec.draft;
    if (d) { f.to.value = d.to || ''; if (f.from) f.from.value = d.from || ''; if (f.about) f.about.value = d.about || ''; if (f.message) f.message.value = d.message || ''; lang.value = d.lang || 'te'; }
    show(...head(`${k.e} ${k.name}`, 'Paid. Now tell her the details.'), ...nodes, err,
      el('div', { class: 'dock' }, cta, el('p', { class: 'fine', text: 'Kind words only: she won’t say anything hurtful, romantic from herself, or promotional.' })));
  }

  function busy() {
    show(el('div', { class: 'busy' }, el('div', { class: 'ring', 'aria-hidden': 'true' }),
      el('h1', { text: 'She’s recording it…' }), el('p', { class: 'lead', text: 'This takes about 20 seconds. Don’t close this page.' })));
  }

  // ── 3. The card ────────────────────────────────────────────────────
  const LABEL = { birthday: '🎂 BIRTHDAY WISH FROM SREEMUKHI', roast: '🔥 SREEMUKHI ROASTS', message: '💌 A MESSAGE VIA SREEMUKHI' };
  const SHARE_TEXT = { birthday: 'Sreemukhi has a birthday wish for you 🎂', roast: 'Sreemukhi roasted you 🔥 listen', message: 'Sreemukhi has a message for you 💌' };
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  async function card(id, token, kind) {
    const url = `https://www.parasocials.co/n/${token}`;
    const note = el('p', { class: 'note', text: '…' });
    const play = el('button', { type: 'button', 'aria-label': 'Play' });
    const wv = el('div', { class: 'wv' }); const tm = el('span', { class: 'tm', text: '0:00' });
    const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>';
    const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
    play.innerHTML = PLAY;
    let seed = 7; for (let i = 0; i < 28; i++) { seed = (seed * 9301 + 49297) % 233280; wv.append(el('i', { style: `height:${(5 + (seed / 233280) * 15).toFixed(0)}px` })); }
    const audio = new Audio(`${API}/keepsake/${token}/audio`);
    audio.addEventListener('loadedmetadata', () => { if (isFinite(audio.duration)) tm.textContent = fmt(audio.duration); });
    audio.addEventListener('timeupdate', () => { const p = audio.duration ? audio.currentTime / audio.duration : 0; [...wv.children].forEach((b, j) => { b.className = j / wv.children.length < p ? 'on' : ''; }); });
    audio.addEventListener('ended', () => { play.innerHTML = PLAY; });
    play.addEventListener('click', () => { if (audio.paused) { audio.play(); play.innerHTML = PAUSE; track('wish_play', { kind }); } else { audio.pause(); play.innerHTML = PLAY; } });
    const text = `${SHARE_TEXT[kind] || 'A voice note from Sreemukhi'} ${url}`;
    const wa = el('a', { class: 'wa', href: `https://wa.me/?text=${encodeURIComponent(text)}`, target: '_blank', rel: 'noopener', onclick: () => track('wish_share', { kind, via: 'whatsapp' }) }, 'Send on WhatsApp');
    const copy = el('button', { type: 'button', text: 'Copy link' });
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (_) { prompt('Copy this link', url); } track('wish_share', { kind, via: 'copy' }); });
    const more = el('button', { type: 'button', text: navigator.share ? 'Share…' : 'Save audio' });
    more.addEventListener('click', async () => {
      if (navigator.share) { try { await navigator.share({ title: 'Sreemukhi', text: SHARE_TEXT[kind] || '', url }); track('wish_share', { kind, via: 'native' }); } catch (_) {} }
      else { const a = el('a', { href: `${API}/keepsake/${token}/audio`, download: `sreemukhi-${kind}.mp3` }); document.body.append(a); a.click(); a.remove(); track('wish_share', { kind, via: 'download' }); }
    });
    show(el('h1', { style: 'text-align:center;margin-top:14px', text: 'Ready to send' }),
      el('div', { class: 'card' },
        el('div', { class: 'ph' }, el('span', { class: 'lbl', text: LABEL[kind] || 'SREEMUKHI NUNCHI 💛' }), el('span', { class: 'ai', text: 'AI voice' })),
        el('div', { class: 'bd' }, el('div', { class: 'vn' }, play, wv, tm), note)),
      el('div', { class: 'share' }, wa, copy, more),
      el('a', { class: 'again', href: '/wish', text: 'Send another wish' }));
    try { const r = await fetch(`${API}/keepsake/${token}`); if (r.ok) { const n = await r.json(); note.textContent = `“${n.note}”`; } } catch (_) {}
  }

  // ── Router ─────────────────────────────────────────────────────────
  async function start() {
    if (!KINDS.length) { show(el('p', { class: 'lead', text: 'Wishes aren’t available right now.' })); return; }
    const all = saved();
    const id = (qs.get('w') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
    if (!id) { pick(qs.get('k')); return; }
    const rec = all[id];
    if (!rec || !rec.token) {
      show(...head('Open this on the phone you paid from', 'This wish is tied to the browser you paid in. If you paid and can’t get it, write to us with your payment receipt and we’ll make it for you.'));
      track('wish_missing_claim'); return;
    }
    if (rec.note) { card(id, rec.note, rec.kind); return; }
    show(el('div', { class: 'busy' }, el('div', { class: 'ring' }), el('p', { class: 'lead', text: 'Checking your payment…' })));
    let st = null;
    for (let i = 0; i < 8; i++) {
      try { st = await api('/wishes/status', { wish_id: id, claim_token: rec.token }); } catch (e) { st = null; }
      if (st && st.status !== 'created') break;
      await new Promise(r => setTimeout(r, 2500));
    }
    if (!st) { show(...head('We couldn’t check the payment', 'Please refresh this page in a minute.')); return; }
    if (st.status === 'ready' && st.note_token) { save(id, { note: st.note_token }); card(id, st.note_token, st.kind); return; }
    if (st.status === 'paid') { track('wish_paid', { kind: st.kind, value: st.amount / 100, currency: 'INR' }); form(id, rec, st.kind); return; }
    if (st.status === 'expired') { pick(st.kind); return; }
    show(...head('Payment not finished', 'If money was taken, refresh in a minute: it can take a moment to reach us.'),
      el('div', { class: 'dock' }, el('button', { class: 'cta', type: 'button', text: 'Refresh', onclick: () => location.reload() })));
  }
  start();
})();
