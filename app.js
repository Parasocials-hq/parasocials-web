(function () {
  'use strict';
  const people = window.PARASOCIALS_CREATORS;
  const params = new URLSearchParams(location.search);
  const slug = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, '').replace(/\.html$/, ''));
  const aliases = { bhagyashree: 'bhagyashree-mote', vaishnavi: 'vaishnavi-chaitanya', hebah: 'hebah-patel' };
  // /<creator>?v=1|2|3 picks a persona version for testing; call.js sends it.
  try {
    const v = params.get('v');
    if ((v === '1' || v === '2' || v === '3') && slug) sessionStorage.setItem(`ps_variant:${aliases[slug] || slug}`, `v${v}`);
  } catch (_) { /* storage blocked */ }
  const wanted = params.get('id') || aliases[slug] || slug;
  const id = Object.hasOwn(people, wanted) ? wanted : Object.keys(people)[0];
  const person = people[id];
  const page = document.body.dataset.page;
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  document.querySelectorAll('[data-person-name]').forEach(node => { node.textContent = person.name; });
  document.querySelectorAll('[data-person-photo]').forEach(node => { node.src = `./assets/${person.photo}`; node.alt = `${person.name} portrait`; });
  document.querySelectorAll('[data-person-tag]').forEach(node => { node.textContent = person.category; });
  document.querySelectorAll('[data-person-bio]').forEach(node => { node.textContent = person.bio; });
  const topicList = document.querySelector('[data-person-topics]');
  if (topicList) topicList.replaceChildren(...person.topics.map(topic => { const span = document.createElement('span'); span.textContent = topic; return span; }));

  const track = (e, d) => { try { window.psTrack && window.psTrack(e, d); } catch (_) {} };
  if (page === 'explore') {
    let category = 'all';
    const stored = read('parasocials-saved', []);
    const saved = new Set(Array.isArray(stored) ? stored.filter(key => Object.hasOwn(people, key)) : []);
    function filter() {
      const query = document.querySelector('#search').value.trim().toLowerCase();
      let visible = 0;
      document.querySelectorAll('.person-card').forEach(card => {
        const key = card.querySelector('[data-save]').dataset.save;
        const matches = (category === 'all' || category === card.dataset.category || (category === 'saved' && saved.has(key))) && card.dataset.search.includes(query);
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.querySelector('#empty').hidden = visible !== 0;
    }
    document.querySelectorAll('[data-save]').forEach(button => {
      const key = button.dataset.save;
      const render = () => {
        button.setAttribute('aria-pressed', String(saved.has(key)));
        button.setAttribute('aria-label', `${saved.has(key) ? 'Unsave' : 'Save'} ${people[key].name}`);
        button.textContent = saved.has(key) ? '♥' : '♡';
      };
      render();
      button.addEventListener('click', () => { saved.has(key) ? saved.delete(key) : saved.add(key); write('parasocials-saved', [...saved]); render(); filter(); track('creator_saved', { creator_id: key, saved: saved.has(key) ? 'yes' : 'no' }); });
    });
    document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
      category = button.dataset.filter;
      track('explore_filter', { category });
      document.querySelectorAll('[data-filter]').forEach(item => { item.classList.toggle('selected', item === button); item.setAttribute('aria-pressed', String(item === button)); });
      filter();
    }));
    let searchTimer;
    document.querySelector('#search').addEventListener('input', e => {
      filter();
      clearTimeout(searchTimer);
      const q = e.target.value.trim().toLowerCase().slice(0, 40);
      if (q) searchTimer = setTimeout(() => track('search', { search_term: q, results: document.querySelectorAll('.person-card:not([hidden])').length }), 1200);
    });
  }

  if (page === 'person') {
    const start = document.querySelector('.start-session');
    start.href = `./checkout.html?id=${id}`;
    // Only creators set up in live-config take calls; the rest say so here
    // instead of leading to a dead end.
    const LIVE_IDS = ['sreemukhi', 'swaroop', 'bhagyashree-mote', 'bhagyashree', 'brahmanandam', 'vaishnavi-chaitanya', 'vaishnavi', 'hebah-patel', 'hebah'];
    if (!LIVE_IDS.includes(id)) start.addEventListener('click', e => {
      e.preventDefault();
      track('coming_soon_click', { creator_id: id });
      if (document.querySelector('.coming-soon')) return;
      const note = document.createElement('p');
      note.className = 'coming-soon'; note.setAttribute('role', 'status');
      note.textContent = `Coming soon. ${person.name.split(' ')[0]} isn’t taking calls yet — check back in a few days.`;
      start.insertAdjacentElement('afterend', note);
    });
  }

  if (page === 'call') {
    const bonus = params.get('bonus') === '1';
    const requested = Number(params.get('minutes'));
    const minutes = bonus ? 2 : [5, 10, 20].includes(requested) ? requested : 5;
    const total = minutes * 60;
    const run = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const clock = document.querySelector('#call-clock');
    const state = document.querySelector('#call-state');
    const line = document.querySelector('#spoken-line');
    const start = document.querySelector('#begin-call');
    const end = document.querySelector('#end-call');
    const layout = document.querySelector('.call-layout');
    let connected = false, ended = false, startedAt = 0, interval = null, connection = null;
    document.querySelector('#back-to-profile').href = `./person.html?id=${id}`;
    function time(seconds) { return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`; }
    clock.textContent = time(total);
    function finish() {
      if (ended || !connected) return;
      ended = true;
      clearInterval(interval);
      document.documentElement.dataset.voiceActive = 'false';
      const theme = document.documentElement.dataset.themePreference || 'auto';
      location.href = `./feedback.html?id=${id}&run=${run}${bonus ? '&bonus=1' : ''}&theme=${theme}`;
    }
    function tick() {
      const elapsed = Math.min(total, Math.floor((Date.now() - startedAt) / 1000));
      clock.textContent = time(Math.max(0, total - elapsed));
      const turn = Math.floor(elapsed / 7) % person.lines.length;
      line.textContent = person.lines[turn];
      state.textContent = elapsed % 10 < 6 ? `${person.name.split(' ')[0]} is speaking` : 'Your space to talk.';
      document.documentElement.dataset.voiceActive = String(elapsed % 10 < 6);
      if (elapsed >= total) finish();
    }
    start.addEventListener('click', () => {
      if (connected || connection) return;
      start.disabled = true;
      start.textContent = 'Connecting…';
      state.textContent = 'Getting your moment ready.';
      layout.classList.add('connecting');
      connection = setTimeout(() => {
        connected = true; startedAt = Date.now();
        layout.classList.remove('connecting');layout.classList.add('connected');
        document.querySelector('#ready-message').hidden = true;
        end.disabled = false;
        tick(); interval = setInterval(tick, 250);
      }, 850);
    });
    document.querySelector('#mute').addEventListener('click', event => {
      const button = event.currentTarget, muted = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(muted));
      button.querySelector('span').textContent = muted ? 'Unmute' : 'Mute';
      document.querySelector('#call-announcement').textContent = muted ? 'Microphone muted in preview.' : 'Microphone unmuted in preview. No audio is recorded.';
    });
    document.querySelector('#speaker').addEventListener('click', event => {
      const button = event.currentTarget, enabled = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(enabled));
      button.querySelector('span').textContent = enabled ? 'Speaker' : 'Sound off';
      document.querySelector('#call-announcement').textContent = enabled ? 'Speaker enabled in preview.' : 'Speaker disabled in preview.';
    });
    const captions = document.querySelector('#captions');
    captions.addEventListener('click', () => {
      const visible = captions.getAttribute('aria-pressed') !== 'true';
      captions.setAttribute('aria-pressed', String(visible));captions.textContent = visible ? 'Captions on' : 'Captions off';
      line.style.visibility = visible ? 'visible' : 'hidden';
    });
    end.addEventListener('click', finish);
    window.addEventListener('pagehide', () => {clearInterval(interval);clearTimeout(connection);document.documentElement.dataset.voiceActive='false';});
  }

  if (page === 'feedback') {
    const form = document.querySelector('#feedback-form');
    const bonus = params.get('bonus') === '1';
    const run = params.get('run') || 'sample';
    const completedKey = `parasocials-feedback-${run}`;
    document.querySelector('#again-link').href = `./person.html?id=${id}`;
    document.querySelector('#bonus-link').href = `./call.html?id=${id}&minutes=2&bonus=1`;
    if (bonus) { document.querySelector('.bonus-sculpture').hidden = true; document.querySelector('#feedback-submit').textContent = 'Share feedback'; }
    function success() {
      form.classList.add('submitted');
      form.querySelector('.feedback-success').hidden = false;
      if (bonus) { form.querySelector('.feedback-success h2').textContent = 'Thanks for the conversation.'; document.querySelector('#bonus-link').hidden = true; }
    }
    if (read(completedKey, false)) success();
    form.addEventListener('submit', event => { event.preventDefault(); write(completedKey, true); success(); });
  }
  const creatorForm = document.querySelector('#creator-form');
  if (creatorForm) creatorForm.addEventListener('submit', async event => {
    event.preventDefault();
    const message = document.querySelector('#creator-message');
    const config = window.PARASOCIALS_FORM_CONFIG || { mode: 'local', emailEndpoint: '', notificationEmail: '', fields: ['name', 'email', 'social'], localStorageKey: 'parasocials-creator-leads' };
    const formData = new FormData(creatorForm);
    const submission = { ...Object.fromEntries(config.fields.map(field => [field, String(formData.get(field) || '').trim()])), submittedAt: new Date().toISOString(), source: location.href };
    const drafts = (() => { try { return JSON.parse(localStorage.getItem(config.localStorageKey) || '[]'); } catch (_) { return []; } })();
    drafts.push(submission);
    try { localStorage.setItem(config.localStorageKey, JSON.stringify(drafts)); } catch (_) {}
    // Applications go to the Parasocials backend (stored with the others,
    // reviewed by the team). The copy kept on this device is only a backup.
    try {
      const api = (window.PARASOCIALS_LIVE && window.PARASOCIALS_LIVE.apiBase) || 'https://api.parasocials.co';
      const response = await fetch(`${api}/applications`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ name: submission.name, social_handle: submission.social || '-', known_for: `Email: ${submission.email || '-'} · from ${location.hostname}` }) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      message.textContent = 'Thank you! We’ve got your details and will reach out soon.';
    } catch (_) { message.textContent = 'Couldn’t send that just now. Please check your internet and try again.'; message.hidden = false; return; }
    message.hidden = false;
    track('creator_application_submit');
    creatorForm.reset();
  });
})();
