// Call page: pre-call (language) → live call → after-call (rating, call
// again, share). Talks to the backend's /ws/voice.
(function () {
  'use strict';
  const { LIVE, live, person, id, $, el, icon, toast, getAuth, api, activeBooking, pay, openSheet } = window.PS;
  const root = $('#app');
  if (!live || !person) { root.append(el('p', { class: 'err-card', text: 'This creator isn’t taking calls yet.' })); return; }
  const first = person.name.split(' ')[0];
  const toPricing = () => location.replace(`./checkout.html?id=${encodeURIComponent(id)}`);
  document.title = `${first} · Parasocials`;

  // ── layout ──────────────────────────────────────────────────────────
  const clock = el('span', { class: 'pill', hidden: true }, el('span', { class: 'dot' }), el('span', { class: 't', text: '--:--' }));
  const ccBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-pressed': 'true', 'aria-label': 'Captions', title: 'Captions' }, icon('cc'));
  const stateEl = el('p', { class: 'state', text: 'Ready when you are' });
  const caption = el('p', { class: 'caption', 'aria-live': 'polite' });
  const youLine = el('p', { class: 'caption you' });
  const chipLabel = el('p', { class: 'chip-label', text: 'Try asking' });
  const chips = el('div', { class: 'chips' });
  const chipBox = el('div', {}, chipLabel, chips);
  const stage = el('div', { class: 'stage' },
    el('div', { class: 'orb' }, el('span', { class: 'ring' }), el('span', { class: 'ring' }), el('span', { class: 'ring' }), el('img', { src: `assets/${person.photo}`, alt: '' })),
    el('h1', { class: 'name h', text: person.name }), stateEl, caption, youLine);

  // pre-call
  const saved = (() => { try { return localStorage.getItem(`ps-lang-${id}`); } catch (_) { return null; } })();
  let language = (live.languages.find(l => l.code === saved) || live.languages[0]).code;
  const langBtns = live.languages.map(l => {
    const b = el('button', { class: 'lang', type: 'button', role: 'radio', 'aria-checked': String(l.code === language), text: l.name });
    b.addEventListener('click', () => {
      language = l.code; langBtns.forEach(x => x.setAttribute('aria-checked', String(x === b)));
      try { localStorage.setItem(`ps-lang-${id}`, language); } catch (_) {}
      setStarters();
    });
    return b;
  });
  const startBtn = el('button', { class: 'start', type: 'button', 'aria-label': 'Start the call' }, icon('phone'));
  const startLabel = el('p', { class: 'start-label', text: 'Tap to call · we’ll ask for your mic' });
  const pre = el('div', { class: 'pre' }, el('div', { class: 'langs', role: 'radiogroup', 'aria-label': 'Language' }, langBtns), startBtn, startLabel);

  // in-call controls
  const muteBtn = el('button', { class: 'ctl', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Mute' }, icon('mic'));
  const endBtn = el('button', { class: 'ctl end', type: 'button', 'aria-label': 'End call' }, icon('end'));
  const spkBtn = el('button', { class: 'ctl', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Sound off' }, icon('speaker'));
  const controls = el('div', { class: 'controls', hidden: true },
    el('div', {}, muteBtn, el('span', { class: 'ctl-label', text: 'Mute' })),
    el('div', {}, endBtn, el('span', { class: 'ctl-label', text: 'End' })),
    el('div', {}, spkBtn, el('span', { class: 'ctl-label', text: 'Sound' })));

  const callView = el('div', { class: 'call' },
    el('div', { class: 'topbar' }, el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back' }, icon('back')), clock, ccBtn),
    stage, chipBox, pre, controls);
  root.append(callView);

  function setChips(items, label) {
    chipLabel.textContent = label;
    chips.replaceChildren(...items.map(t => el('button', { class: 'chip', type: 'button', text: t, onclick: () => ask(t) })));
    chipBox.hidden = !items.length;
  }
  function setStarters() { setChips((live.starters && (live.starters[language] || live.starters.en)) || [], 'Try asking'); }
  setStarters();

  let captionsOn = true;
  ccBtn.addEventListener('click', () => {
    captionsOn = !captionsOn; ccBtn.setAttribute('aria-pressed', String(captionsOn));
    caption.hidden = youLine.hidden = !captionsOn;
  });

  // ── booking ─────────────────────────────────────────────────────────
  let booking = null;
  (async () => {
    if (!getAuth()) return toPricing();
    try {
      booking = await activeBooking();
      if (!booking) return toPricing();
    } catch (e) {
      if (e.code === 'auth') return toPricing();
      toast(`Couldn’t check your booking: ${e.message}`, 'error', 6000);
    }
  })();

  // ── call state ──────────────────────────────────────────────────────
  let ws = null, ctx = null, micStream = null, worklet = null, gain = null;
  let ended = false, connected = false, timerId = null, endsAt = 0;
  let muted = false, mutedForPay = false, paying = false, topupOpen = null, topupOffered = false;
  let agentSpeaking = false, playUntil = 0, sources = [], loudFrames = 0, gotSuggestions = false;
  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const secsLeft = () => Math.max(0, Math.round((endsAt - Date.now()) / 1000));

  function setSpeaking(on) {
    callView.classList.toggle('speaking', on);
    callView.classList.toggle('listening', !on && connected);
    stateEl.textContent = on ? `${first} is talking…` : 'Your turn — just talk';
  }
  function stopPlayback() {
    sources.forEach(s => { try { s.stop(); } catch (_) {} });
    sources = []; playUntil = ctx ? ctx.currentTime : 0;
  }
  function playPcm(buf) {
    if (!ctx || ended) return;
    const n = buf.byteLength >> 1;
    if (!n) return;
    const view = new DataView(buf);
    const audio = ctx.createBuffer(1, n, 44100);
    const ch = audio.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = view.getInt16(i * 2, true) / 32768;
    const src = ctx.createBufferSource();
    src.buffer = audio; src.connect(gain);
    const at = Math.max(ctx.currentTime + 0.03, playUntil);
    src.start(at); playUntil = at + audio.duration;
    sources.push(src);
    src.onended = () => { sources = sources.filter(x => x !== src); };
  }
  function send(obj) { try { ws && ws.readyState === 1 && ws.send(JSON.stringify(obj)); } catch (_) {} }

  function ask(text) {
    if (!connected || ended) { toast('Start the call first, then tap to ask.'); return; }
    if (agentSpeaking || playUntil > (ctx ? ctx.currentTime : 0)) { stopPlayback(); agentSpeaking = false; send({ type: 'interrupt' }); }
    youLine.textContent = `You: ${text}`;
    send({ type: 'ask', text });
  }

  function tick() {
    const left = secsLeft();
    clock.querySelector('.t').textContent = fmt(left);
    clock.classList.toggle('low', left <= 30);
    if (left <= 15 && left > 0 && !topupOffered && !paying) { topupOffered = true; offerTopup(); }
    if (topupOpen) topupOpen.querySelector('.countdown').textContent = paying ? 'Your call is on hold while you pay' : `${left}s left`;
    if (left <= 0 && !paying && Date.now() - endsAt > 6000) finish('done');
  }

  // ── top-up in the last seconds ──────────────────────────────────────
  function offerTopup() {
    const opts = (LIVE.topups || [5]).map(m => LIVE.packages.find(p => p.minutes === m)).filter(Boolean);
    if (!opts.length || !booking) return;
    const countdown = el('p', { class: 'countdown' });
    const body = el('div', {},
      el('h2', { class: 'h', text: `Keep talking to ${first}?` }),
      el('p', { class: 'sub', text: 'Add time without hanging up.' }),
      el('div', { class: 'topups' }, opts.map(p => el('button', { class: 'topup', type: 'button', onclick: () => buy(p) },
        el('b', { text: `+${p.minutes}` }), el('span', { text: `min · ₹${p.price}` })))),
      countdown,
      el('p', { class: 'note' }, el('button', { class: 'link', type: 'button', text: 'Not now', onclick: () => ui.close() })));
    const ui = openSheet(body, { onClose: () => { topupOpen = null; } });
    topupOpen = ui.sheet;
    tick();

    async function buy(p) {
      if (paying) return;
      paying = true;
      send({ type: 'hold' });
      mutedForPay = !muted; if (mutedForPay) setMuted(true);
      stopPlayback();
      ui.close();
      try {
        await pay(p.minutes, { extendBookingId: booking.id });
        send({ type: 'extended' });
        toast(`+${p.minutes} min added 🎉 Keep going!`);
        topupOffered = false;
      } catch (e) {
        if (!e.quiet) toast(e.message, 'error', 6000);
      } finally {
        paying = false;
        if (mutedForPay) { setMuted(false); mutedForPay = false; }
        if (secsLeft() <= 0) setTimeout(() => { if (!paying && secsLeft() <= 0) finish('done'); }, 4000);
      }
    }
  }

  // ── start ───────────────────────────────────────────────────────────
  startBtn.addEventListener('click', async () => {
    if (connected || ended || !booking) return;
    startBtn.disabled = true; startLabel.textContent = 'Connecting…';
    stateEl.textContent = `Calling ${first}…`;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      await ctx.resume();
      gain = ctx.createGain(); gain.connect(ctx.destination);
      await ctx.audioWorklet.addModule('./pcm-capture-worklet.js');
      const source = ctx.createMediaStreamSource(micStream);
      worklet = new AudioWorkletNode(ctx, 'pcm-capture');
      source.connect(worklet);
      const sink = ctx.createGain(); sink.gain.value = 0; worklet.connect(sink); sink.connect(ctx.destination);
    } catch (e) {
      startBtn.disabled = false; startLabel.textContent = 'Tap to call · we’ll ask for your mic';
      stateEl.textContent = 'Ready when you are';
      toast(e && e.name === 'NotAllowedError' ? 'Mic is blocked. Allow it in your browser settings and try again.' : `Couldn’t start audio: ${e.message || e}`, 'error', 7000);
      return;
    }
    const a = getAuth();
    if (!a) return toPricing();
    ws = new WebSocket(LIVE.wsUrl);
    ws.binaryType = 'arraybuffer';
    const silence = new Int16Array(320).buffer;
    ws.onopen = () => ws.send(JSON.stringify({ token: a.token, influencer_id: live.influencerId, language, transcripts: true, suggestions: true }));

    worklet.port.onmessage = ({ data }) => {
      if (!connected || ended || !ws || ws.readyState !== 1) return;
      const talking = playUntil > ctx.currentTime + 0.05 || agentSpeaking;
      if (talking && !muted && data.rms > 0.045) {
        if (++loudFrames >= 12) { loudFrames = 0; stopPlayback(); agentSpeaking = false; setSpeaking(false); send({ type: 'interrupt' }); }
      } else loudFrames = 0;
      ws.send(muted ? silence : data.pcm);
    };

    ws.onmessage = ev => {
      if (typeof ev.data !== 'string') { playPcm(ev.data); return; }
      let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
      if (m.error) { finish(m.error === 'Internal server error' ? 'The call couldn’t start. Please try again in a moment.' : m.error); return; }
      switch (m.type) {
        case 'init_ack': {
          connected = true;
          pre.hidden = true; controls.hidden = false; clock.hidden = false;
          const secs = Math.min(booking.duration_minutes * 60 + 20, booking.remaining_seconds);
          endsAt = Date.now() + secs * 1000;
          timerId = setInterval(tick, 250); tick();
          setSpeaking(false);
          break;
        }
        case 'AgentAudioStart': agentSpeaking = true; setSpeaking(true); break;
        case 'AgentAudioDone': {
          agentSpeaking = false;
          const wait = ctx ? Math.max(0, (playUntil - ctx.currentTime) * 1000) : 0;
          setTimeout(() => { if (!agentSpeaking && !ended) setSpeaking(false); }, wait);
          break;
        }
        case 'interrupt_ack': stopPlayback(); break;
        case 'transcript':
          if (m.role === 'assistant' && m.content) { caption.textContent = m.content; youLine.textContent = ''; }
          else if (m.role === 'user' && m.content) youLine.textContent = `You: ${m.content}`;
          break;
        case 'suggestions':
          if (Array.isArray(m.items) && m.items.length) { gotSuggestions = true; setChips(m.items, 'You could say'); }
          break;
        case 'time_update':
          if (typeof m.remaining_seconds === 'number') { endsAt = Date.now() + m.remaining_seconds * 1000; if (m.remaining_seconds > 30) topupOffered = false; tick(); }
          break;
        case 'hold_ack': break;
        case 'timeout': if (!paying) finish('done'); break;
        case 'ended': finish(m.message || 'The call ended.'); break;
        default: break;
      }
    };
    ws.onclose = () => { if (!ended) finish(connected ? 'done' : 'The call couldn’t connect. Please try again.'); };
    ws.onerror = () => {};
  });

  function setMuted(on) {
    muted = on;
    muteBtn.setAttribute('aria-pressed', String(on));
    muteBtn.replaceChildren(icon(on ? 'micoff' : 'mic'));
  }
  muteBtn.addEventListener('click', () => setMuted(!muted));
  spkBtn.addEventListener('click', () => {
    const off = spkBtn.getAttribute('aria-pressed') !== 'true';
    spkBtn.setAttribute('aria-pressed', String(off));
    if (gain) gain.gain.value = off ? 0 : 1;
  });
  endBtn.addEventListener('click', () => finish('done'));
  window.addEventListener('pagehide', () => { if (!ended) { ended = true; try { ws && ws.close(); } catch (_) {} } });

  function finish(reason) {
    if (ended) return;
    ended = true;
    clearInterval(timerId);
    send({ type: 'close' });
    try { ws && ws.close(); } catch (_) {}
    try { micStream && micStream.getTracks().forEach(t => t.stop()); } catch (_) {}
    try { ctx && ctx.close(); } catch (_) {}
    document.querySelectorAll('.sheet-back').forEach(n => n.remove());
    showAfter(reason && reason !== 'done' ? reason : null, connected);
  }

  // ── after the call ──────────────────────────────────────────────────
  function showAfter(error, talked) {
    const page = el('main', { class: 'page after' });
    const again = el('button', { class: 'cta', type: 'button' }, icon('phone'), document.createTextNode(`Call ${first} again`));
    again.addEventListener('click', async () => {
      try { const b = await activeBooking(); if (b) { location.href = `./call.html?id=${encodeURIComponent(id)}&booking=${b.id}`; return; } } catch (_) {}
      location.href = `./checkout.html?id=${encodeURIComponent(id)}`;
    });

    page.append(
      el('div', { class: 'topbar' }, el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back' }, icon('back')), el('span', { class: 'brand' }, el('img', { src: 'assets/brand/logo-light.svg', alt: 'parasocials' })), el('span', { style: 'width:44px' })),
      el('div', { class: 'avatar' }, el('img', { src: `assets/${person.photo}`, alt: '' })));

    if (error) {
      page.append(el('h1', { class: 'title h', text: 'Call ended' }), el('p', { class: 'err-card', text: error }));
    } else {
      page.append(el('h1', { class: 'title h', text: talked ? 'That was fun!' : 'See you soon' }));
      if (talked) page.append(...rating());
    }
    page.append(el('div', { style: 'margin-top:22px' }, again));
    if (!error && talked && window.PSShare) page.append(...window.PSShare.section());
    callView.replaceWith(page);
    window.scrollTo(0, 0);
  }

  function rating() {
    const thanks = el('p', { class: 'thanks', 'aria-live': 'polite' });
    let sent = false;
    const stars = [1, 2, 3, 4, 5].map(n => el('button', { class: 'star', type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': `${n} star${n > 1 ? 's' : ''}`, text: '★' }));
    stars.forEach((s, i) => s.addEventListener('click', async () => {
      stars.forEach((x, j) => { x.classList.toggle('on', j <= i); x.setAttribute('aria-checked', String(j === i)); });
      thanks.textContent = ['Oops, we’ll do better.', 'Thanks — we’re on it.', 'Thanks!', 'Yay, glad you liked it!', `${first} will be so happy 💛`][i];
      if (sent) return;
      sent = true;
      const a = getAuth();
      try { await api('/feedback', { method: 'POST', auth: false, body: { user_id: (a && a.userId) || 0, influencer_id: live.influencerId, rating: i + 1 } }); } catch (_) { sent = false; }
    }));
    return [el('p', { class: 'tagline', text: `How was your call with ${first}?` }), el('div', { class: 'stars', role: 'radiogroup', 'aria-label': 'Rate your call' }, stars), thanks];
  }
})();
