// Call page. Payment lands here and the call starts on its own: no
// pre-call screen. Then the after-call page (call again, share, rating).
// Talks to the backend's /ws/voice.
(function () {
  'use strict';
  const { LIVE, live, person, id, track, $, el, icon, toast, getAuth, api, activeBooking, pay, openSheet, arrivedByHistory } = window.PS;
  const root = $('#app');
  if (!live || !person) { root.append(el('p', { class: 'err-card', text: 'This creator isn’t taking calls yet.' })); return; }
  const first = person.name.split(' ')[0];
  const toPricing = () => location.replace(`./checkout.html?id=${encodeURIComponent(id)}`);
  const logo = (dark) => el('img', { src: `assets/brand/logo-${dark ? 'dark' : 'light'}.svg`, alt: 'parasocials' });
  document.title = `${first} · Parasocials`;

  // The call opens in the creator's main language and follows the caller
  // if they speak another one.
  const language = live.languages[0].code;

  // Persona-version test links (?v=) are retired; clear any stored choice.
  try { sessionStorage.removeItem(`ps_variant:${id}`); } catch (_) { /* storage blocked */ }

  // ── layout ──────────────────────────────────────────────────────────
  const timeEl = el('b', { text: '--:--' });
  const timer = el('span', { class: 'timer', hidden: true }, icon('clock'), timeEl, el('small', { text: 'left' }));
  const stateText = el('span', { text: 'Connecting…' });
  const tapStart = el('button', { class: 'tap-start', type: 'button', hidden: true }, icon('phone'), el('span', { text: 'Tap to start' }));
  // The photo is the screen: it fills the top and fades into the dark,
  // with the name, suggestions and controls sitting on the fade.
  const portraitImg = el('img', { src: `assets/${person.photo}`, alt: '' });
  const portrait = el('div', { class: 'portrait', 'aria-hidden': 'true' }, portraitImg);
  // The frame takes the photo's own shape (within limits) so it is not
  // over-zoomed and the face sits just under the header.
  portraitImg.addEventListener('load', () => { if (portraitImg.naturalWidth) portrait.style.setProperty('--photo-ar', `${portraitImg.naturalWidth} / ${portraitImg.naturalHeight}`); });
  const who = el('div', { class: 'who' },
    el('h1', { class: 'name h', text: person.name }),
    el('p', { class: 'state' }, el('span', { class: 'bars', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i')), stateText),
    el('p', { class: 'ai-tag', text: `AI voice of ${first} · not the real ${first}` }));

  const chips = el('div', { class: 'chips' });
  const ideas = el('div', { class: 'ideas' }, chips);

  const muteBtn = el('button', { class: 'ctl', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Mute' }, icon('mic'));
  const endBtn = el('button', { class: 'ctl end', type: 'button', 'aria-label': 'End call' }, icon('end'));
  const controls = el('div', { class: 'controls' },
    el('div', {}, muteBtn, el('span', { class: 'ctl-label', text: 'Mute' })),
    el('div', {}, endBtn, el('span', { class: 'ctl-label', text: 'End call' })));

  const callView = el('div', { class: 'call' },
    portrait,
    el('header', { class: 'call-top' }, el('span', { class: 'brand' }, logo(true)), timer),
    el('div', { class: 'stage' }, tapStart),
    who, ideas, controls);
  root.append(callView);
  document.body.classList.add('in-call');
  // Flow v3: a plain phone call. Name + count-up timer on top, one big
  // speaking / listening / thinking state, no suggestion chips.
  const V3 = !!(live.flowV3 && window.PSV3);
  const v3 = V3 ? window.PSV3.callWidgets(first) : null;
  if (V3) {
    document.body.classList.add('v3');
    callView.classList.add('v3');
    callView.append(v3.top, v3.state);
    callView.dataset.mode = 'listening';
    const lbls = controls.querySelectorAll('.ctl-label'); if (lbls[1]) lbls[1].textContent = 'Cut cheyandi';
  }
  let heardVoice = false, lastVoiceAt = 0, thinkingSince = 0;
  function v3mode(mode) { if (V3 && callView.dataset.mode !== mode) { callView.dataset.mode = mode; if (mode === 'thinking') thinkingSince = performance.now(); } }
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = '#171D14';

  function setChips(items) {
    chips.replaceChildren(...items.slice(0, 4).map(t => {
      const b = el('button', { class: 'chip', type: 'button', text: t });
      b.addEventListener('click', () => { if (ask(t)) { b.classList.add('sent'); stats.suggestions++; track('suggestion_tap', { suggestion_source: chipSource, position: items.indexOf(t) + 1 }); } });
      return b;
    }));
    ideas.hidden = !items.length;
  }
  let chipSource = 'starter';
  const stats = { suggestions: 0, interruptions: 0, mutes: 0, topups: 0 };
  setChips((live.starters && (live.starters[language] || live.starters.en)) || []);

  // ── booking ─────────────────────────────────────────────────────────
  let booking = null;
  const bookingReady = (async () => {
    if (!getAuth()) { track('call_redirect_to_pricing', { reason: 'signed_out' }); toPricing(); return null; }
    try {
      booking = await activeBooking();
      if (!booking) { track('call_redirect_to_pricing', { reason: 'no_minutes' }); toPricing(); return null; }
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
  let muted = false, mutedForPay = false, paying = false, topupOpen = null, topupOffered = false, buyTopup = () => {};
  let agentSpeaking = false, playUntil = 0, sources = [], quietUntil = 0, connectAt = 0, endCause = null;
  const PLAY_CUSHION = 0.2; // seconds of audio held before playing resumes
  const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const secsLeft = () => Math.max(0, Math.round((endsAt - Date.now()) / 1000));

  function setState(text) { stateText.textContent = text; }
  function setSpeaking(on) {
    if (V3) { if (on) heardVoice = false; v3mode(on ? 'speaking' : 'listening'); }
    callView.classList.toggle('speaking', on);
    callView.classList.toggle('listening', !on && connected);
    setState(on ? `${first} is talking` : (muted ? 'Muted' : 'Listening'));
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
    // Chunks are queued back to back. When the queue has run dry (the start
    // of a reply, or the network fell behind) the next chunk starts with a
    // small cushion so ordinary phone-network jitter doesn't cut the voice.
    const now = ctx.currentTime;
    const at = playUntil > now + 0.005 ? playUntil : now + PLAY_CUSHION;
    src.start(at); playUntil = at + audio.duration;
    sources.push(src);
    src.onended = () => { sources = sources.filter(x => x !== src); };
  }
  // ── barge-in: is the caller talking over her? ───────────────────────
  // Only a human voice may cut her off. Loudness alone stopped her for a
  // door bang, clattering utensils or a rustling bag. Each 20 ms frame now
  // counts as voice only if it is loud enough above the room (the noise
  // floor is the quiet end of the last ~3 s), repeats at a voice pitch,
  // keeps most of its energy below ~1.2 kHz, and is not a low thump
  // (pcm-capture-worklet.js measures these). She stops after 180 ms of
  // voice within 400 ms.
  const levels = [], recent = [];
  let floorLevel = 0.01, sinceFloor = 0;
  function isBargeIn(f) {
    const rms = f.rms;
    levels.push(rms); if (levels.length > 150) levels.shift();          // 3 s of 20 ms frames
    if (++sinceFloor >= 25 && levels.length >= 25) {                     // refresh twice a second
      sinceFloor = 0;
      const sorted = levels.slice().sort((a, b) => a - b);
      floorLevel = sorted[Math.floor(sorted.length * 0.2)];
    }
    if (levels.length < 25) return false;                               // room not measured yet
    const bar = Math.max(0.045, floorLevel * 3.5);
    const voice = rms > bar && f.pitch > 0.6 && f.low > 0.55 && f.sub < 0.5;
    recent.push(voice); if (recent.length > 20) recent.shift();          // last 400 ms
    const heard = recent.reduce((n, x) => n + x, 0);
    if (heard >= 9) { recent.length = 0; return true; }
    return false;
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
    if (V3) {
      v3.up.textContent = fmt(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
      v3.left.textContent = left > 60 ? `${Math.ceil(left / 60)} min migilayi` : `${left} sec migilayi`;
      callView.classList.toggle('low', left <= 30);
      const playing = agentSpeaking || (ctx && playUntil > ctx.currentTime + 0.05);
      if (connected && !playing) {
        const quiet = performance.now() - lastVoiceAt;
        if (heardVoice && quiet > 700 && !muted) v3mode('thinking'); else v3mode('listening');
        if (callView.dataset.mode === 'thinking' && performance.now() - thinkingSince > 9000) { heardVoice = false; v3mode('listening'); }
      }
      if (left <= 30 && left > 3 && !topupOffered && !paying) { topupOffered = true; showAsk(); }
    } else if (left <= 15 && left > 0 && !topupOffered && !paying) { topupOffered = true; offerTopup(); }
    if (topupOpen) topupOpen.querySelector('.countdown').textContent = paying ? 'Your call is on hold while you pay' : `${left}s left`;
    if (left <= 0 && !paying && Date.now() - endsAt > 6000) { endCause = 'time_up'; finish('done'); }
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
    track('topup_offered', { seconds_left: secsLeft() });
    tick();
    function buy(p) { ui.close(); return buyTopup(p); }
  }
  // v3: the 30-second "stay a little longer?" card (she asks at the same time).
  let askEl = null;
  function showAsk() {
    if (askEl || ended || !booking) return;
    const prices = (LIVE.topups || [5]).map(m => LIVE.packages.find(p => p.minutes === m)).filter(Boolean);
    askEl = window.PSV3.askCard({
      prices,
      onAdd: p => { hideAsk(); buyTopup(p); },
      onBye: () => { track('v3_extend_declined'); send({ type: 'decline' }); hideAsk(); endsAt = Math.min(endsAt, Date.now() + 14000); },
    });
    callView.append(askEl); callView.classList.add('asking');
    track('topup_offered', { seconds_left: secsLeft(), ui: 'v3' });
  }
  function hideAsk() { if (askEl) { askEl.remove(); askEl = null; } callView.classList.remove('asking'); }
  {
    async function buy(p) {
      if (paying) return;
      paying = true;
      send({ type: 'hold' });
      mutedForPay = !muted; if (mutedForPay) setMuted(true);
      stopPlayback();
      try {
        await pay(p.minutes, { extendBookingId: booking.id });
        send({ type: 'extended' });
        stats.topups++;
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
    buyTopup = buy;
  }

  // ── start: runs on its own; a tap is only asked for when the browser
  // blocks sound or the mic without one (mostly iPhone Safari). ────────
  function needTap(label) {
    starting = false;
    tapStart.querySelector('span').textContent = label;
    tapStart.hidden = false;
    setState('Ready');
    track('call_tap_needed', { reason: /mic/.test(label) ? 'mic_permission' : 'audio_blocked' });
  }
  tapStart.addEventListener('click', () => { tapStart.hidden = true; start(true); });

  // ── microphone: say why before the browser asks, help if blocked ─────
  async function micState() {
    try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch (_) { return 'unknown'; }
  }
  let micHelp = null;
  function askForMic() {
    starting = false;
    setState('Ready');
    const go = el('button', { class: 'btn2', type: 'button' }, document.createTextNode('Start the call'));
    const body = el('div', { class: 'mic-ask' },
      el('img', { class: 'mic-ask-photo', src: `assets/${person.photo}`, alt: '' }),
      el('h2', { class: 'h', text: `${first} needs to hear you` }),
      el('p', { class: 'sub', text: 'Your phone will ask to use the microphone. Tap “Allow”.' }),
      el('p', { class: 'ai-disclose', text: `You’ll be talking to the AI voice of ${first}, made with ${first}’s permission. It is not the real ${first}.` }),
      go);
    track('mic_preprompt_shown');
    const ui = openSheet(body, {});
    go.addEventListener('click', () => { ui.close(); start(true); });
  }
  function micBlocked() {
    starting = false;
    setState('Microphone is off');
    if (micHelp) return;
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const steps = ios
      ? ['Tap “aA” in the address bar', 'Tap “Website Settings”', 'Set Microphone to “Allow”', 'Come back and tap “Try again”']
      : ['Tap the 🔒 or ⓘ icon next to parasocials.co at the top', 'Tap “Permissions” (or “Site settings”)', 'Turn on “Microphone”', 'Come back and tap “Try again”'];
    const retry = el('button', { class: 'btn2', type: 'button', text: 'Try again' });
    const body = el('div', {},
      el('h2', { class: 'h', text: 'Turn on your microphone' }),
      el('p', { class: 'sub', text: `${first} can’t hear you yet. Your minutes have not started.` }),
      el('ol', { class: 'steps' }, steps.map(t => el('li', { text: t }))),
      retry);
    micHelp = openSheet(body, { onClose: () => { micHelp = null; needTap('Tap to try again'); } });
    retry.addEventListener('click', () => { const h = micHelp; micHelp = null; h && h.close(); location.reload(); });
  }

  async function start(fromTap) {
    if (connected || ended || starting) return;
    starting = true;
    setState('Connecting…');
    const b = await bookingReady;
    if (!b) { starting = false; return; }
    if (!fromTap && !micStream) {
      const state = await micState();
      if (state === 'denied') return micBlocked();
      if (state !== 'granted') return askForMic();
    }
    try {
      // voiceIsolation: the phone's own "voice focus" mode where the browser
      // offers it (ignored elsewhere); it removes far more crowd noise than
      // plain noiseSuppression.
      if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true, channelCount: 1 } });
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        gain = ctx.createGain(); gain.connect(ctx.destination);
        await ctx.audioWorklet.addModule('./pcm-capture-worklet.js?v=20261207voice');
        const source = ctx.createMediaStreamSource(micStream);
        worklet = new AudioWorkletNode(ctx, 'pcm-capture');
        // Cut traffic, fan and AC rumble below the voice before it is sent.
        if (ctx.createBiquadFilter) {
          const highpass = ctx.createBiquadFilter();
          highpass.type = 'highpass'; highpass.frequency.value = 90; highpass.Q.value = 0.7;
          source.connect(highpass); highpass.connect(worklet);
        } else source.connect(worklet);
        const sink = ctx.createGain(); sink.gain.value = 0; worklet.connect(sink); sink.connect(ctx.destination);
      }
      await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 600))]);
      if (ctx.state && ctx.state !== 'running' && !fromTap) return needTap(`Tap to start your call with ${first}`);
    } catch (e) {
      if (e && e.name === 'NotAllowedError') track('mic_permission_denied', { after_tap: fromTap ? 'yes' : 'no' });
      if (e && e.name === 'NotAllowedError') return micBlocked();
      starting = false;
      track('call_audio_error', { error_name: (e && e.name) || 'unknown' });
      toast(`Couldn’t start audio: ${e.message || e}`, 'error', 7000);
      return needTap('Tap to try again');
    }
    connect();
  }

  function connect() {
    const a = getAuth();
    if (!a) return toPricing();
    ws = new WebSocket(LIVE.wsUrl);
    connectAt = Date.now();
    track('call_connecting', { language });
    setTimeout(() => { if (!connected && !ended) endCause = 'connect_timeout'; if (!connected && !ended) finish('The call couldn’t connect. Check your internet and try again.'); }, 20000);
    ws.binaryType = 'arraybuffer';
    const silence = new Int16Array(320).buffer;
    const mode = window.PS.callMode ? window.PS.callMode() : 0;
    const init = { token: a.token, influencer_id: live.influencerId, language, transcripts: false, suggestions: !V3, ...(mode ? { mode } : {}) };
    ws.onopen = () => ws.send(JSON.stringify(init));

    worklet.port.onmessage = ({ data }) => {
      if (!connected || ended || !ws || ws.readyState !== 1) return;
      const talking = playUntil > ctx.currentTime + 0.05 || agentSpeaking;
      // isBargeIn runs on every frame so the room's noise floor stays current;
      // a tap on the call buttons is a loud thump right at the mic, so the
      // moment after one never counts as the caller talking.
      const loud = !muted && isBargeIn(data);
      if (V3 && !talking && !muted && data.rms > Math.max(0.03, floorLevel * 3) && data.pitch > 0.5) { heardVoice = true; lastVoiceAt = performance.now(); }
      if (talking && loud && performance.now() > quietUntil) {
        stopPlayback(); agentSpeaking = false; setSpeaking(false); send({ type: 'interrupt' });
        stats.interruptions++;
      }
      ws.send(muted ? silence : data.pcm);
    };

    ws.onmessage = ev => {
      if (typeof ev.data !== 'string') { playPcm(ev.data); return; }
      let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
      if (m.error) { endCause = 'server_error'; finish(m.error === 'Internal server error' ? 'The call couldn’t start. Please try again in a moment.' : m.error); return; }
      switch (m.type) {
        case 'init_ack': {
          connected = true; starting = false; startedAt = Date.now();
          callView.classList.add('live');
          timer.hidden = false;
          const secs = Math.min(booking.duration_minutes * 60 + 20, booking.remaining_seconds);
          endsAt = Date.now() + secs * 1000;
          timerId = setInterval(tick, 250); tick();
          setSpeaking(false);
          track('call_started', { language, booked_minutes: booking.duration_minutes, seconds_available: secs, connect_ms: Date.now() - connectAt });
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
        case 'extend_offer': if (V3 && !paying) { topupOffered = true; showAsk(); } break;
        case 'suggestions':
          if (Array.isArray(m.items) && m.items.length) { chipSource = 'live'; setChips(m.items); }
          break;
        case 'time_update':
          if (typeof m.remaining_seconds === 'number') { endsAt = Date.now() + m.remaining_seconds * 1000; if (m.remaining_seconds > 30) { topupOffered = false; if (V3) hideAsk(); } tick(); }
          break;
        case 'timeout': if (!paying) { endCause = 'time_up'; finish('done'); } break;
        case 'ended': endCause = 'server_ended'; finish(m.message || 'The call ended.'); break;
        default: break;
      }
    };
    ws.onclose = () => { if (!ended && !endCause) endCause = connected ? 'connection_lost' : 'connect_failed'; if (!ended) finish(connected ? 'done' : 'The call couldn’t connect. Please try again.'); };
    ws.onerror = () => {};
  }
  // Reached with Back/Forward: wait for a tap rather than starting a call
  // (and spending minutes) the moment the page shows.
  if (V3) bookingReady.then(b => {
    if (!b) return;
    const paid = new URLSearchParams(location.search).get('paid') === '1';
    window.PSV3.precall({ paid, first, photo: `assets/${person.photo}`,
      onAnswer: () => start(true),
      onLater: () => { toast(window.PSV3.CP.savedLater, 'info', 4000); setTimeout(() => location.replace(`/${id}`), 1200); } });
  });
  else if (arrivedByHistory()) bookingReady.then(b => { if (b) needTap(`Tap to start your call with ${first}`); });
  else start(false);
  // Same when the page comes back from the back-forward cache.
  window.addEventListener('pageshow', e => { if (e.persisted && !connected && !ended && !V3) needTap(`Tap to start your call with ${first}`); });

  function setMuted(on) {
    muted = on;
    muteBtn.setAttribute('aria-pressed', String(on));
    muteBtn.replaceChildren(icon(on ? 'micoff' : 'mic'));
    callView.classList.toggle('muted', on);
    if (connected && !ended && !agentSpeaking) setState(on ? 'Muted' : 'Listening');
  }
  muteBtn.addEventListener('click', () => { setMuted(!muted); if (muted) stats.mutes++; track('mute_toggle', { muted: muted ? 'yes' : 'no' }); });
  // Touching the screen near the mic makes a thump just before the click lands.
  [controls, ideas].forEach(n => n.addEventListener('pointerdown', () => { quietUntil = performance.now() + 800; }, true));
  endBtn.addEventListener('click', () => { endCause = 'user_hangup'; finish('done'); });
  window.addEventListener('pagehide', () => { if (!ended) { trackEnd('left_page', null); ended = true; try { ws && ws.close(); } catch (_) {} } });

  // One call_ended per call: how long it lasted and how it ended.
  function trackEnd(cause, error) {
    const talkedSec = connected && startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
    track('call_ended', {
      end_reason: cause || 'unknown', connected: connected ? 'yes' : 'no', duration_sec: talkedSec,
      seconds_left: connected ? secsLeft() : undefined, language,
      suggestions_used: stats.suggestions, interruptions: stats.interruptions, mutes: stats.mutes, topups: stats.topups,
      error_message: error ? String(error).slice(0, 100) : undefined,
    });
  }

  function finish(reason) {
    if (ended) return;
    trackEnd(endCause || (reason && reason !== 'done' ? 'error' : 'unknown'), reason && reason !== 'done' ? reason : null);
    ended = true; endedAt = Date.now();
    clearInterval(timerId);
    send({ type: 'close' });
    try { ws && ws.close(); } catch (_) {}
    try { micStream && micStream.getTracks().forEach(t => t.stop()); } catch (_) {}
    try { ctx && ctx.close(); } catch (_) {}
    document.querySelectorAll('.sheet-back').forEach(n => n.remove());
    const error = reason && reason !== 'done' ? reason : null;
    // A 3 or 5 minute call is a test: the scorecard is the first thing they see
    // (loading, then the card); closing it shows the after-call page.
    const testCall = !error && connected && live.scorecard && window.PSScore && booking &&
      (live.scorecardMinutes || [3, 5]).includes(Number(booking.duration_minutes));
    if (testCall) { showAfter(null, true, true); window.PSScore.waitAndOpen(Date.now()); return; }
    if (V3 && !error && connected) {
      window.PSV3.stopRing(); hideAsk();
      const themeMeta = document.querySelector('meta[name="theme-color"]'); if (themeMeta) themeMeta.content = '#171D14';
      callView.remove();
      window.PSV3.after({ live, person, api, apiBase: LIVE.apiBase, language, talkedSecs: Math.max(0, Math.round((endedAt - startedAt) / 1000)),
        onAgain: () => { activeBooking().then(b => { location.href = b && b.remaining_seconds > 20 ? `./call.html?id=${encodeURIComponent(id)}&booking=${b.id}` : `./checkout.html?id=${encodeURIComponent(id)}`; }).catch(() => { location.href = `./checkout.html?id=${encodeURIComponent(id)}`; }); },
        ratingSend: rating => { const a = getAuth(); track('rating_submitted', { rating, ui: 'v3' }); api('/feedback', { method: 'POST', auth: false, body: { user_id: (a && a.userId) || 0, influencer_id: live.influencerId, rating } }).catch(() => {}); } });
      return;
    }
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
    track('share_prompt_shown');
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

  function showAfter(error, talked, scoreShown) {
    const page = el('main', { class: 'page after' });
    document.body.classList.remove('in-call');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = '#F5F2E8';
    const again = el('button', { class: 'cta cta-lime', type: 'button' }, icon('phone'), document.createTextNode(`Talk to ${first} again`));
    let leftBooking = null;
    activeBooking().then(b => { if (b && b.remaining_seconds > 20) leftBooking = b; }).catch(() => {});
    again.addEventListener('click', () => {
      track('call_again_click', { has_minutes_left: leftBooking ? 'yes' : 'no', after_error: error ? 'yes' : 'no' });
      location.href = leftBooking ? `./call.html?id=${encodeURIComponent(id)}&booking=${leftBooking.id}` : `./checkout.html?id=${encodeURIComponent(id)}`;
    });

    page.append(el('div', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: `/${id}`, 'aria-label': 'Back', onclick: e => { e.preventDefault(); location.replace(`/${id}`); } }, icon('back')),
      el('span', { class: 'brand' }, logo()), el('span', { class: 'topbar-gap' })));

    const head = el('header', { class: 'after-head' },
      el('img', { class: 'after-photo', src: `assets/${person.photo}`, alt: '' }),
      el('h1', { class: 'h', text: person.name }));
    if (error) head.append(el('p', { class: 'err-card', text: error }));
    page.append(head);

    // Order after a call: rating and a feedback box, then talk again, then
    // sharing. A call that failed or never got going still gets the box
    // (no stars), after "Talk again": that is when we most want to hear.
    const rated = !error && talked;
    if (rated) page.append(feedback(true));
    page.append(el('section', { class: 'again-block' }, again));
    if (!rated) page.append(feedback(false));

    // A note from the creator about this call, written a few seconds after
    // it ends (personas with relationship memory only; others 404).
    if (!error && talked && live.keepsake) {
      const note = el('section', { class: 'keepsake', hidden: true });
      head.after(note);
      const since = Date.now();
      const poll = async (tries) => {
        try {
          const r = await api(`/relationship/keepsake?influencer_id=${encodeURIComponent(live.influencerId)}`);
          const at = r && r.at ? Date.parse(r.at) : 0;
          const k = (r && r.keepsake) || {};
          const line = k[language] || k.en || Object.values(k)[0];
          if (line && at >= since - 120000) {
            note.append(el('span', { class: 'keepsake-from', text: `A note from ${first}` }), el('p', { class: 'keepsake-line', text: line }));
            note.hidden = false;
            track('keepsake_shown');
            return;
          }
        } catch (_) { /* not written yet */ }
        if (tries > 0) setTimeout(() => poll(tries - 1), 4000);
      };
      setTimeout(() => poll(8), 5000);
    }

    // Test-me scorecard (Swaroop, 3+ minute calls): appears right under the header once scored.
    if (!error && talked && live.scorecard && window.PSScore && !scoreShown) window.PSScore.mount(head, Date.now());

    if (!error && talked && window.PSShare) page.append(window.PSShare.section());
    callView.replaceWith(page);
    window.scrollTo(0, 0);
  }

  // Stars and written feedback for this call share one row: the first
  // submit creates it, later star changes and the note update it.
  function feedback(withStars) {
    let rating = null;
    let feedbackId = null;
    let chain = Promise.resolve();
    const send = extra => (chain = chain.then(async () => {
      const a = getAuth();
      const r = await api('/feedback', { method: 'POST', auth: false, body: Object.assign({
        user_id: (a && a.userId) || 0, influencer_id: live.influencerId,
        feedback_id: feedbackId || undefined,
      }, extra) });
      if (r && r.feedback_id) feedbackId = r.feedback_id;
      return r;
    }));

    const section = el('section', { class: 'rate' });
    if (withStars) {
      const thanks = el('span', { class: 'thanks', 'aria-live': 'polite' });
      const stars = [1, 2, 3, 4, 5].map(n => el('button', { class: 'star', type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': `${n} star${n > 1 ? 's' : ''}`, text: '★' }));
      stars.forEach((s, i) => s.addEventListener('click', () => {
        stars.forEach((x, j) => { x.classList.toggle('on', j <= i); x.setAttribute('aria-checked', String(j === i)); });
        thanks.textContent = i >= 3 ? 'Thank you!' : 'Thanks, noted.';
        if (rating === i + 1) return;
        rating = i + 1;
        track('rating_submitted', { rating });
        send({ rating }).catch(() => {});
      }));
      section.append(el('span', { class: 'stars', role: 'radiogroup', 'aria-label': 'Rate your call' }, stars), thanks);
    }

    const box = el('textarea', { class: 'fb-text', rows: '1', maxlength: '2000', 'aria-label': 'Your feedback',
      placeholder: withStars ? 'Anything we should know? Tell us…' : 'Tell us what happened, or anything at all…' });
    const go = el('button', { class: 'fb-send', type: 'button', disabled: true, text: 'Send' });
    const note = el('p', { class: 'fb-note', 'aria-live': 'polite' });
    const grow = () => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight, 160)}px`; };
    box.addEventListener('input', () => { go.disabled = !box.value.trim(); note.textContent = ''; grow(); });
    go.addEventListener('click', async () => {
      const comment = box.value.trim();
      if (!comment) return;
      go.disabled = true; box.disabled = true; go.textContent = 'Sending…';
      try {
        await send(rating ? { rating, comment } : { comment });
        track('feedback_submitted', { chars: comment.length, has_rating: rating ? 'yes' : 'no' });
        card.replaceChildren(el('p', { class: 'fb-done', text: 'Got it, thank you. We read every note.' }));
      } catch (_) {
        go.disabled = false; box.disabled = false; go.textContent = 'Send';
        note.textContent = 'Couldn’t send that. Please try again.';
      }
    });
    const card = el('div', { class: 'fb' }, el('div', { class: 'fb-row' }, box, go), note);
    section.append(card);
    return section;
  }
})();
