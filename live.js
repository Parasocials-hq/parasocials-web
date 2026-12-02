// Production flow for live creators (see live-config.js):
//   checkout.html — Google sign-in → Razorpay → verified booking
//   call.html     — real voice call over the backend's /ws/voice
// Creators that are not live are left to the design preview in app.js.
(function () {
  'use strict';
  const LIVE = window.PARASOCIALS_LIVE;
  const people = window.PARASOCIALS_CREATORS || {};
  if (!LIVE) return;
  const params = new URLSearchParams(location.search);
  const slug = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, ''));
  const id = params.get('id') || ({ bhagyashree: 'bhagyashree-mote', vaishnavi: 'vaishnavi-chaitanya', hebah: 'hebah-patel' })[slug] || slug;
  const live = LIVE.creators[id];
  const page = document.body.dataset.page;
  if (!live || !people[id]) return;
  const person = people[id];
  const firstName = person.name.split(' ')[0];
  const $ = sel => document.querySelector(sel);

  // ── session (JWT from /auth/google, kept in localStorage) ───────────
  const AUTH_KEY = 'parasocials-auth';
  function jwtExp(token) {
    try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch (_) { return 0; }
  }
  function getAuth() {
    try {
      const a = JSON.parse(localStorage.getItem(AUTH_KEY));
      if (a && a.token && jwtExp(a.token) - Date.now() > 60_000) return a;
    } catch (_) {}
    return null;
  }
  function setAuth(a) { try { localStorage.setItem(AUTH_KEY, JSON.stringify(a)); } catch (_) {} }
  function clearAuth() { try { localStorage.removeItem(AUTH_KEY); } catch (_) {} }

  async function api(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { 'Accept': 'application/json' };
    if (body) headers['Content-Type'] = 'application/json';
    if (auth) {
      const a = getAuth();
      if (!a) throw Object.assign(new Error('Please sign in again.'), { code: 'auth' });
      headers['Authorization'] = `Bearer ${a.token}`;
    }
    const res = await fetch(LIVE.apiBase + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (res.status === 401) { clearAuth(); throw Object.assign(new Error('Your sign-in expired. Please sign in again.'), { code: 'auth' }); }
    if (!res.ok) throw new Error((data && (data.detail || data.message || data.error)) || `Request failed (${res.status})`);
    return data;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = resolve; s.onerror = () => reject(new Error(`Could not load ${src}`));
      document.head.appendChild(s);
    });
  }

  async function activeBooking() {
    const list = await api('/my-bookings');
    return (list || []).filter(b => b.influencer_id === live.influencerId && b.remaining_seconds > 30)
      .sort((a, b) => b.remaining_seconds - a.remaining_seconds)[0] || null;
  }

  function el(tag, attrs = {}, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
    }
    children.forEach(c => n.append(c));
    return n;
  }

  // ════════════════════════════════════════════════════════════════════
  // CHECKOUT
  // ════════════════════════════════════════════════════════════════════
  if (page === 'checkout') {
    const card = $('.checkout-card');
    const durations = $('.checkout-durations');
    const total = $('#order-total');
    // Swap in a clean copy of the pay button so the preview's dialog never opens.
    const previewPay = $('#open-payment');
    const pay = previewPay.cloneNode(true);
    previewPay.replaceWith(pay);
    const result = $('#payment-result');
    const note = $('.pricing-note');
    const fine = card.querySelector('.fine-print');
    let pkg = LIVE.packages.find(p => p.minutes === 5) || LIVE.packages[0];
    let busy = false;

    // Real packages replace the sample ones.
    durations.replaceChildren(...LIVE.packages.map(p => {
      const b = el('button', { 'data-live-duration': String(p.minutes), 'aria-pressed': String(p === pkg), type: 'button' },
        el('span', {}, el('strong', { text: String(p.minutes) }), ` minute${p.minutes === 1 ? '' : 's'}`),
        el('b', { text: `₹${p.price}` }));
      if (p === pkg) b.classList.add('selected');
      b.addEventListener('click', () => {
        pkg = p;
        durations.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('selected', on); x.setAttribute('aria-pressed', String(on)); });
        total.textContent = `₹${p.price}`;
      });
      return b;
    }));
    total.textContent = `₹${pkg.price}`;
    note.textContent = 'Secure payment by Razorpay. Prices in INR.';
    fine.innerHTML = 'Your minutes start when your call connects.<br>Unused bookings stay valid for 30 days.';

    // Sign-in block above the pay button.
    const signin = el('div', { class: 'live-signin' });
    const who = el('p', { class: 'live-who' });
    const gbtn = el('div', { class: 'live-google' });
    const resume = el('a', { class: 'button primary live-resume', href: '#', hidden: '' });
    signin.append(who, gbtn);
    pay.before(signin);
    pay.before(resume);

    function say(msg, ok = false) { result.hidden = !msg; result.textContent = msg || ''; result.dataset.state = ok ? 'success' : 'error'; }

    async function refresh() {
      const a = getAuth();
      if (!a) {
        who.textContent = 'Sign in to book your conversation.';
        gbtn.hidden = false; pay.disabled = true; resume.hidden = true;
        return;
      }
      who.innerHTML = '';
      who.append(`Signed in as ${a.email}. `, Object.assign(el('button', { class: 'text-toggle', type: 'button', text: 'Not you?' }), {
        onclick: () => { clearAuth(); try { window.google && google.accounts.id.disableAutoSelect(); } catch (_) {} refresh(); },
      }));
      gbtn.hidden = true; pay.disabled = busy;
      try {
        const b = await activeBooking();
        if (b) {
          resume.hidden = false;
          resume.textContent = `Continue your call · ${Math.ceil(b.remaining_seconds / 60)} min left`;
          resume.href = `./call.html?id=${encodeURIComponent(id)}&booking=${b.id}`;
        } else resume.hidden = true;
      } catch (e) { if (e.code === 'auth') refresh(); }
    }

    async function onGoogle(resp) {
      try {
        say('Signing you in…', true);
        const data = await api('/auth/google', { method: 'POST', body: { id_token: resp.credential }, auth: false });
        setAuth({ token: data.access_token, email: data.email, userId: data.user_id });
        say('');
        refresh();
      } catch (e) { say(`Sign-in failed: ${e.message}`); }
    }

    loadScript('https://accounts.google.com/gsi/client').then(() => {
      google.accounts.id.initialize({ client_id: LIVE.googleClientId, callback: onGoogle, auto_select: false, ux_mode: 'popup' });
      google.accounts.id.renderButton(gbtn, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 280 });
    }).catch(() => say('Google sign-in could not load. Check your connection and refresh.'));

    pay.addEventListener('click', async () => {
      if (busy) return;
      busy = true; pay.disabled = true; pay.textContent = 'Opening payment…'; say('');
      try {
        const order = await api('/payment/create-order', { method: 'POST', body: {
          duration_minutes: pkg.minutes, influencer_id: live.influencerId, provider_name: 'deepgram', currency: 'INR',
          notes: { source: 'parasocials.co', site_creator: id },
        } });
        await loadScript('https://checkout.razorpay.com/v1/checkout.js');
        const a = getAuth() || {};
        await new Promise((resolve, reject) => {
          const rzp = new Razorpay({
            key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
            name: 'Parasocials', description: `${pkg.minutes} min with ${person.name}`,
            prefill: { email: a.email || '' }, theme: { color: '#1f1f1f' },
            handler: async (r) => {
              try {
                say('Confirming your payment…', true);
                const v = await api('/payment/verify-payment', { method: 'POST', body: {
                  razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature,
                } });
                location.href = `./call.html?id=${encodeURIComponent(id)}${v.booking_id ? `&booking=${v.booking_id}` : ''}`;
                resolve();
              } catch (e) { reject(new Error(`Payment received, but confirmation failed: ${e.message}. Please contact support before paying again.`)); }
            },
            modal: { ondismiss: () => reject(Object.assign(new Error('Payment cancelled.'), { quiet: true })) },
          });
          rzp.on('payment.failed', (r) => reject(new Error((r && r.error && r.error.description) || 'Payment failed.')));
          rzp.open();
        });
      } catch (e) {
        say(e.message);
        if (e.code === 'auth') refresh();
      } finally {
        busy = false; pay.disabled = !getAuth(); pay.textContent = 'Continue to payment';
      }
    });

    refresh();
  }

  // ════════════════════════════════════════════════════════════════════
  // CALL
  // ════════════════════════════════════════════════════════════════════
  if (page === 'call') {
    const stateEl = $('#call-state');
    const line = $('#spoken-line');
    const clock = $('#call-clock');
    const layout = $('.call-layout');
    const ready = $('#ready-message');
    const endBtn = $('#end-call');
    const badge = $('.demo-badge');
    const extrasNote = document.querySelector('.call-extras span');
    const captions = $('#captions');
    const announce = $('#call-announcement');
    let begin = $('#begin-call');

    // Strip the preview's listeners by swapping in clean copies.
    const fresh = node => { const c = node.cloneNode(true); node.replaceWith(c); return c; };
    begin = fresh(begin);
    const muteBtn = fresh($('#mute'));
    const speakerBtn = fresh($('#speaker'));
    const end = fresh(endBtn);

    if (badge) badge.textContent = 'Live';
    if (extrasNote) extrasNote.textContent = 'Live conversation';
    // Captions show what the creator says (the server sends transcripts on request).
    let captionsOn = true, lastCaption = '';
    const fresh2 = captions ? (() => { const c = captions.cloneNode(true); captions.replaceWith(c); return c; })() : null;
    if (fresh2) fresh2.addEventListener('click', () => {
      captionsOn = !captionsOn;
      fresh2.setAttribute('aria-pressed', String(captionsOn));
      fresh2.textContent = captionsOn ? 'Captions on' : 'Captions off';
      line.textContent = captionsOn && lastCaption ? lastCaption : '';
    });
    $('#back-to-profile').href = `./person.html?id=${encodeURIComponent(id)}`;
    line.textContent = `${firstName} is ready for you.`;
    clock.textContent = '--:--';

    // Language picker inside the ready card.
    const readyText = ready.querySelector('p');
    readyText.textContent = 'We’ll ask for your microphone. Pick the language you’d like to talk in.';
    const langWrap = el('div', { class: 'live-langs', role: 'radiogroup', 'aria-label': 'Conversation language' });
    let language = live.languages[0].code;
    live.languages.forEach((l, i) => {
      const b = el('button', { type: 'button', class: 'live-lang' + (i === 0 ? ' selected' : ''), role: 'radio', 'aria-checked': String(i === 0), text: l.name });
      b.addEventListener('click', () => {
        language = l.code;
        langWrap.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('selected', on); x.setAttribute('aria-checked', String(on)); });
      });
      langWrap.append(b);
    });
    readyText.after(langWrap);
    begin.textContent = 'Start the call';
    const errBox = el('p', { class: 'live-error', role: 'alert', hidden: '' });
    begin.after(errBox);

    let booking = null;
    let ws = null, ctx = null, micStream = null, worklet = null, source = null, gain = null;
    let ended = false, connected = false, timerId = null, endsAt = 0;
    let muted = false;
    let agentSpeaking = false, playUntil = 0, sources = [];
    let loudFrames = 0;
    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    function showError(msg) { errBox.hidden = !msg; errBox.textContent = msg || ''; }
    const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    function setSpeaking(on) {
      document.documentElement.dataset.voiceActive = String(on);
      stateEl.textContent = on ? `${firstName} is speaking` : 'Your turn to talk.';
      if (!captionsOn || !lastCaption) line.textContent = on ? `${firstName} is speaking…` : 'Listening…';
    }

    // Booking check before anything else.
    (async () => {
      if (!getAuth()) { location.replace(`./checkout.html?id=${encodeURIComponent(id)}`); return; }
      try {
        booking = await activeBooking();
        if (!booking) { location.replace(`./checkout.html?id=${encodeURIComponent(id)}`); return; }
        clock.textContent = fmt(Math.min(booking.duration_minutes * 60, booking.remaining_seconds));
      } catch (e) {
        if (e.code === 'auth') location.replace(`./checkout.html?id=${encodeURIComponent(id)}`);
        else showError(`Couldn’t check your booking: ${e.message}`);
      }
    })();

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
      src.start(at);
      playUntil = at + audio.duration;
      sources.push(src);
      src.onended = () => { sources = sources.filter(x => x !== src); };
    }

    function finish(reason) {
      if (ended) return;
      ended = true;
      clearInterval(timerId);
      try { ws && ws.readyState === 1 && ws.send(JSON.stringify({ type: 'close' })); } catch (_) {}
      try { ws && ws.close(); } catch (_) {}
      try { micStream && micStream.getTracks().forEach(t => t.stop()); } catch (_) {}
      try { ctx && ctx.close(); } catch (_) {}
      document.documentElement.dataset.voiceActive = 'false';
      if (reason && reason !== 'done') {
        showError(reason);
        stateEl.textContent = 'Call ended.';
        layout.classList.remove('connected', 'connecting');
        ready.hidden = false; begin.disabled = true; begin.textContent = 'Call ended';
        return;
      }
      const theme = document.documentElement.dataset.themePreference || 'auto';
      location.href = `./feedback.html?id=${encodeURIComponent(id)}&run=${runId}&theme=${theme}`;
    }

    begin.addEventListener('click', async () => {
      if (connected || ended) return;
      showError('');
      begin.disabled = true; begin.textContent = 'Connecting…';
      stateEl.textContent = 'Getting your moment ready.';
      layout.classList.add('connecting');
      try {
        // Mic first, so the permission prompt doesn't eat into the call.
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        });
        ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
        await ctx.resume();
        gain = ctx.createGain(); gain.connect(ctx.destination);
        await ctx.audioWorklet.addModule('./pcm-capture-worklet.js');
        source = ctx.createMediaStreamSource(micStream);
        worklet = new AudioWorkletNode(ctx, 'pcm-capture');
        source.connect(worklet);
        // Worklet must be pulled by the graph; route it through a muted gain.
        const sink = ctx.createGain(); sink.gain.value = 0; worklet.connect(sink); sink.connect(ctx.destination);
      } catch (e) {
        layout.classList.remove('connecting');
        begin.disabled = false; begin.textContent = 'Start the call';
        showError(e && e.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in your browser’s site settings, then try again.'
          : `Couldn’t start audio: ${e.message || e}`);
        return;
      }

      const a = getAuth();
      if (!a) { finish('Your sign-in expired. Go back and sign in again; your booking is kept.'); return; }
      ws = new WebSocket(LIVE.wsUrl);
      ws.binaryType = 'arraybuffer';
      const silence = new Int16Array(320).buffer;

      ws.onopen = () => ws.send(JSON.stringify({ token: a.token, influencer_id: live.influencerId, language, transcripts: true }));

      worklet.port.onmessage = ({ data }) => {
        if (!connected || ended || !ws || ws.readyState !== 1) return;
        // Barge-in: if the caller talks over the creator, cut playback and
        // tell the server (its half-duplex gate drops mic audio otherwise).
        const talking = playUntil > ctx.currentTime + 0.05 || agentSpeaking;
        if (talking && !muted && data.rms > 0.045) {
          if (++loudFrames >= 12) { // ~240 ms of clear speech
            loudFrames = 0; stopPlayback(); agentSpeaking = false; setSpeaking(false);
            try { ws.send(JSON.stringify({ type: 'interrupt' })); } catch (_) {}
          }
        } else loudFrames = 0;
        ws.send(muted ? silence : data.pcm);
      };

      ws.onmessage = (ev) => {
        if (typeof ev.data !== 'string') { playPcm(ev.data); return; }
        let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
        if (m.error) { finish(m.error === 'Internal server error' ? 'The call couldn’t start. Please try again in a moment.' : m.error); return; }
        switch (m.type) {
          case 'init_ack': {
            connected = true;
            layout.classList.remove('connecting'); layout.classList.add('connected');
            ready.hidden = true; end.disabled = false;
            const secs = booking ? Math.min(booking.duration_minutes * 60, booking.remaining_seconds) : 300;
            endsAt = Date.now() + secs * 1000;
            clock.textContent = fmt(secs);
            timerId = setInterval(() => {
              const left = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
              clock.textContent = fmt(left);
              if (left <= 0) finish('done');
            }, 250);
            setSpeaking(false);
            announce.textContent = `Connected to ${person.name}${m.language_name ? ` in ${m.language_name}` : ''}.`;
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
            if (m.role === 'assistant' && m.content) {
              lastCaption = m.content;
              if (captionsOn) line.textContent = m.content;
            }
            break;
          case 'timeout': finish('done'); break;
          case 'ended': finish(m.message || 'The call ended.'); break;
          default: break;
        }
      };
      ws.onclose = () => { if (!ended) finish(connected ? 'done' : 'The call couldn’t connect. Please try again.'); };
      ws.onerror = () => {};
    });

    muteBtn.addEventListener('click', () => {
      muted = !muted;
      muteBtn.setAttribute('aria-pressed', String(muted));
      muteBtn.querySelector('span').textContent = muted ? 'Unmute' : 'Mute';
      announce.textContent = muted ? 'Microphone muted.' : 'Microphone on.';
    });
    speakerBtn.addEventListener('click', () => {
      const on = speakerBtn.getAttribute('aria-pressed') !== 'true';
      speakerBtn.setAttribute('aria-pressed', String(on));
      speakerBtn.querySelector('span').textContent = on ? 'Speaker' : 'Sound off';
      if (gain) gain.gain.value = on ? 1 : 0;
    });
    end.addEventListener('click', () => finish('done'));
    window.addEventListener('pagehide', () => { if (!ended) { ended = true; try { ws && ws.close(); } catch (_) {} } });
  }
})();
