// Call page. Payment lands here and the call starts on its own: no
// pre-call screen. Then the after-call page (call again, share, rating).
// Talks to the backend's /ws/voice.
(function () {
  'use strict';
  const { LIVE, live, person, id, $, el, icon, toast, getAuth, api, activeBooking, pay, openSheet } = window.PS;
  const root = $('#app');
  if (!live || !person) { root.append(el('p', { class: 'err-card', text: 'This creator isn’t taking calls yet.' })); return; }
  const first = person.name.split(' ')[0];
  const toPricing = () => location.replace(`./checkout.html?id=${encodeURIComponent(id)}`);
  const logo = () => el('img', { src: 'assets/brand/logo-light.svg', alt: 'parasocials' });
  document.title = `${first} · Parasocials`;

  // Language was picked on the pricing page (or last time).
  const saved = (() => { try { return localStorage.getItem(`ps-lang-${id}`); } catch (_) { return null; } })();
  const language = (live.languages.find(l => l.code === saved) || live.languages[0]).code;

  // ── layout ──────────────────────────────────────────────────────────
  const timeEl = el('b', { text: '--:--' });
  const timer = el('span', { class: 'timer', hidden: true }, timeEl, el('small', { text: 'left' }));
  const stateText = el('span', { text: 'Connecting…' });
  const tapStart = el('button', { class: 'tap-start', type: 'button', hidden: true }, icon('phone'), el('span', { text: 'Tap to start' }));
  const portrait = el('section', { class: 'portrait' },
    el('img', { src: `assets/${person.photo}`, alt: '' }),
    el('div', { class: 'who' },
      el('h1', { class: 'name h', text: person.name }),
      el('p', { class: 'state' }, el('span', { class: 'bars', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i')), stateText)),
    tapStart);

  const ideasLabel = el('p', { class: 'ideas-label', text: 'Try asking' });
  const chips = el('div', { class: 'chips' });
  const ideas = el('div', { class: 'ideas' }, ideasLabel, chips);

  const muteBtn = el('button', { class: 'ctl', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Mute' }, icon('mic'));
  const endBtn = el('button', { class: 'ctl end', type: 'button', 'aria-label': 'End call' }, icon('end'));
  const spkBtn = el('button', { class: 'ctl', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Sound off' }, icon('speaker'));
  const controls = el('div', { class: 'controls' },
    el('div', {}, muteBtn, el('span', { class: 'ctl-label', text: 'Mute' })),
    el('div', {}, endBtn, el('span', { class: 'ctl-label', text: 'End' })),
    el('div', {}, spkBtn, el('span', { class: 'ctl-label', text: 'Speaker' })));

  const callView = el('div', { class: 'call' },
    el('header', { class: 'call-top' }, el('span', { class: 'brand' }, logo()), timer),
    portrait, ideas, controls);
  root.append(callView);

  function setChips(items, label) {
    ideasLabel.textContent = label;
    chips.replaceChildren(...items.slice(0, 3).map(t => {
      const b = el('button', { class: 'chip', type: 'button', text: t });
      b.addEventListener('click', () => { if (ask(t)) b.classList.add('sent'); });
      return b;
    }));
    ideas.hidden = !items.length;
  }
  setChips((live.starters && (live.starters[language] || live.starters.en)) || [], 'Try asking');

  // ── booking ─────────────────────────────────────────────────────────
  let booking = null;
  const bookingReady = (async () => {
    if (!getAuth()) { toPricing(); return null; }
    try {
      booking = await activeBooking();
      if (!booking) { toPricing(); return null; }
      return booking;
    } catch (e) {
      if (e.code === 'auth') { toPricing(); return null; }
      toast(`Couldn’t check your booking: ${e.message}`, 'error', 6000);
      return null;
    }
  })();

  // ── call state ──────────────────────────────────────────────────────
  let ws = null, ctx = null, micStream = null, worklet = null, gain = null;
  let ended = false, connected = false, starting = false, timerId = null, endsAt = 0, startedAt = 0, endedAt = 0;
  let muted = false, mutedForPay = false, paying = false, topupOpen = null, topupOffered = false;
  let agentSpeaking = false, playUntil = 0, sources = [], loudFrames = 0;
  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const secsLeft = () => Math.max(0, Math.round((endsAt - Date.now()) / 1000));

  function setState(text) { stateText.textContent = text; }
  function setSpeaking(on) {
    callView.classList.toggle('speaking', on);
    callView.classList.toggle('listening', !on && connected);
    setState(on ? `${first} is talking` : 'Listening');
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
    if (!connected || ended) { toast('One sec, the call is still connecting.'); return false; }
    if (agentSpeaking || playUntil > (ctx ? ctx.currentTime : 0)) { stopPlayback(); agentSpeaking = false; send({ type: 'interrupt' }); }
    send({ type: 'ask', text });
    return true;
  }

  function tick() {
    const left = secsLeft();
    timeEl.textContent = fmt(left);
    timer.classList.toggle('low', left <= 30);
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
        toast(`+${p.minutes} min added. Keep going!`);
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

  // ── start: runs on its own; a tap is only asked for when the browser
  // blocks sound or the mic without one (mostly iPhone Safari). ────────
  function needTap(label) {
    starting = false;
    tapStart.querySelector('span').textContent = label;
    tapStart.hidden = false;
    setState('Ready');
  }
  tapStart.addEventListener('click', () => { tapStart.hidden = true; start(true); });

  async function start(fromTap) {
    if (connected || ended || starting) return;
    starting = true;
    setState('Connecting…');
    const b = await bookingReady;
    if (!b) { starting = false; return; }
    try {
      if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        gain = ctx.createGain(); gain.connect(ctx.destination);
        await ctx.audioWorklet.addModule('./pcm-capture-worklet.js');
        const source = ctx.createMediaStreamSource(micStream);
        worklet = new AudioWorkletNode(ctx, 'pcm-capture');
        source.connect(worklet);
        const sink = ctx.createGain(); sink.gain.value = 0; worklet.connect(sink); sink.connect(ctx.destination);
      }
      await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 600))]);
      if (ctx.state && ctx.state !== 'running' && !fromTap) return needTap(`Tap to start your call with ${first}`);
    } catch (e) {
      if (e && e.name === 'NotAllowedError') return needTap(fromTap ? 'Allow the mic in your browser settings, then tap' : 'Tap and allow the mic to start');
      starting = false;
      toast(`Couldn’t start audio: ${e.message || e}`, 'error', 7000);
      return needTap('Tap to try again');
    }
    connect();
  }

  function connect() {
    const a = getAuth();
    if (!a) return toPricing();
    ws = new WebSocket(LIVE.wsUrl);
    setTimeout(() => { if (!connected && !ended) finish('The call couldn’t connect. Check your internet and try again.'); }, 20000);
    ws.binaryType = 'arraybuffer';
    const silence = new Int16Array(320).buffer;
    ws.onopen = () => ws.send(JSON.stringify({ token: a.token, influencer_id: live.influencerId, language, transcripts: false, suggestions: true }));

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
          connected = true; starting = false; startedAt = Date.now();
          callView.classList.add('live');
          timer.hidden = false;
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
        case 'suggestions':
          if (Array.isArray(m.items) && m.items.length) setChips(m.items, 'You could say');
          break;
        case 'time_update':
          if (typeof m.remaining_seconds === 'number') { endsAt = Date.now() + m.remaining_seconds * 1000; if (m.remaining_seconds > 30) topupOffered = false; tick(); }
          break;
        case 'timeout': if (!paying) finish('done'); break;
        case 'ended': finish(m.message || 'The call ended.'); break;
        default: break;
      }
    };
    ws.onclose = () => { if (!ended) finish(connected ? 'done' : 'The call couldn’t connect. Please try again.'); };
    ws.onerror = () => {};
  }
  start(false);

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
    ended = true; endedAt = Date.now();
    clearInterval(timerId);
    send({ type: 'close' });
    try { ws && ws.close(); } catch (_) {}
    try { micStream && micStream.getTracks().forEach(t => t.stop()); } catch (_) {}
    try { ctx && ctx.close(); } catch (_) {}
    document.querySelectorAll('.sheet-back').forEach(n => n.remove());
    const error = reason && reason !== 'done' ? reason : null;
    if (!error && connected && window.PSShare) offerShare();
    else showAfter(error, connected);
  }

  // Right after a good call, ask them to share while it's fresh. Closing
  // the pop-up (or "Maybe later") goes on to the after-call page.
  function offerShare() {
    callView.classList.remove('speaking', 'listening');
    setState('Call ended');
    timer.hidden = true;
    const later = el('button', { class: 'link', type: 'button', text: 'Maybe later' });
    const body = el('div', {}, window.PSShare.section({ sheet: true, onShare: () => { later.textContent = 'Done'; } }),
      el('p', { class: 'note' }, later));
    const ui = openSheet(body, { onClose: () => showAfter(null, true) });
    later.addEventListener('click', () => ui.close());
  }

  // ── after the call: talk again and share lead, rating is last ───────
  function talkedFor() {
    const s = Math.max(0, Math.round(((endedAt || Date.now()) - startedAt) / 1000));
    if (s < 60) return `${s} sec`;
    return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} sec` : ''}`;
  }

  function showAfter(error, talked) {
    const page = el('main', { class: 'page after' });
    const againNote = el('p', { class: 'again-note', text: `From ₹${Math.min(...LIVE.packages.map(p => p.price))}` });
    const again = el('button', { class: 'cta', type: 'button' }, icon('phone'), document.createTextNode(`Talk to ${first} again`));
    let leftBooking = null;
    activeBooking().then(b => { if (b && b.remaining_seconds > 20) { leftBooking = b; againNote.textContent = `You still have ${Math.max(1, Math.floor(b.remaining_seconds / 60))} min left`; } }).catch(() => {});
    again.addEventListener('click', () => {
      location.href = leftBooking ? `./call.html?id=${encodeURIComponent(id)}&booking=${leftBooking.id}` : `./checkout.html?id=${encodeURIComponent(id)}`;
    });

    page.append(el('div', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back' }, icon('back')),
      el('span', { class: 'brand' }, logo()), el('span', { style: 'width:44px' })));

    const head = el('header', { class: 'after-head' }, el('img', { class: 'after-photo', src: `assets/${person.photo}`, alt: '' }));
    if (error) head.append(el('p', { class: 'eyebrow', text: 'Call ended' }), el('h1', { class: 'h', text: 'Something went wrong' }), el('p', { class: 'err-card', text: error }));
    else if (talked) head.append(el('p', { class: 'eyebrow', text: `Call ended · ${talkedFor()}` }), el('h1', { class: 'h', text: 'Hope that made your day.' }));
    else head.append(el('h1', { class: 'h', text: 'See you soon' }));
    page.append(head);

    page.append(el('section', { class: 'card again-card' },
      el('p', { class: 'card-title', text: 'Pick up where you left off' }), again, againNote));

    if (!error && talked) {
      if (window.PSShare) page.append(window.PSShare.section());
      page.append(rating());
    }
    callView.replaceWith(page);
    window.scrollTo(0, 0);
  }

  function rating() {
    const thanks = el('span', { class: 'thanks', 'aria-live': 'polite' });
    let sent = false;
    const stars = [1, 2, 3, 4, 5].map(n => el('button', { class: 'star', type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': `${n} star${n > 1 ? 's' : ''}`, text: '★' }));
    stars.forEach((s, i) => s.addEventListener('click', async () => {
      stars.forEach((x, j) => { x.classList.toggle('on', j <= i); x.setAttribute('aria-checked', String(j === i)); });
      thanks.textContent = i >= 3 ? 'Thank you!' : 'Thanks, noted.';
      if (sent) return;
      sent = true;
      const a = getAuth();
      try { await api('/feedback', { method: 'POST', auth: false, body: { user_id: (a && a.userId) || 0, influencer_id: live.influencerId, rating: i + 1 } }); } catch (_) { sent = false; }
    }));
    return el('section', { class: 'rate' },
      el('span', { class: 'rate-label', text: 'How was the call?' }),
      el('span', { class: 'stars', role: 'radiogroup', 'aria-label': 'Rate your call' }, stars), thanks);
  }
})();
