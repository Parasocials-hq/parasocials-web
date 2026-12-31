// Production ("live") settings. Creators listed under `creators` get real
// sign-in, Razorpay payment and a real voice call; every other creator keeps
// the design preview.
window.PARASOCIALS_LIVE = {
  // Backend (FastAPI on AWS). Local pages talk to it too: its CORS allows
  // http://localhost:<any port>.
  apiBase: 'https://api.parasocials.co',
  wsUrl: 'wss://api.parasocials.co/ws/voice',

  // Public OAuth client id (it is meant to be embedded in web pages). The
  // site's origin must be listed under "Authorized JavaScript origins" in
  // Google Cloud Console for sign-in to work.
  googleClientId: '783497152481-datgf7bqjloktfr7uqcctevijelu3375.apps.googleusercontent.com',

  // Phone (OTP) sign-in through Firebase Authentication. These values are
  // public by design (Firebase web config). null = the phone option is
  // hidden. The backend needs FIREBASE_PROJECT_ID set to the same project.
  firebase: null,
  // WhatsApp OTP sign-in (backend /auth/otp/*, Meta WhatsApp Cloud API).
  // Turn on once the backend has its WhatsApp credentials.
  whatsappOtp: false,

  // Sessions on the pricing page. The backend's price list
  // (config.package_prices) is the source of truth: the amount actually
  // charged comes back from /payment/create-order.
  packages: [
    { minutes: 1, price: 19, label: 'Quick hi' },
    { minutes: 3, price: 59, label: 'Catch up' },
    { minutes: 5, price: 99, label: 'Real talk' },
    { minutes: 10, price: 189, label: 'Bestie mode', badge: 'Sweet spot', highlight: true },
    { minutes: 15, price: 279, label: 'Long chat' },
    { minutes: 20, price: 379, label: 'Deep dive' },
    { minutes: 30, price: 569, label: 'All in' },
  ],
  // 'link': pay on Razorpay's own page (Payment Link). 'checkout': the
  // in-page pop-up, which only works once www.parasocials.co is added
  // to the Razorpay account's registered websites.
  payMode: 'link',

  // Offered in the last seconds of a call, added to the same call.
  topups: [5, 10],

  // site id (creators-data.js / URL) → backend influencer_id, languages and
  // a few conversation starters per language.
  creators: {
    'sreemukhi': {
      influencerId: 'sreemukhi',
      keepsake: true,  // after-call note from relationship memory
      // Flow v3 (flowv3.js): pick a role instead of minutes, pay first and
      // sign in after, she "rings" you, a phone-call screen, a 30-second
      // stay-longer card and her voice-note card after the call.
      flowV3: true,
      // Pricing modes, highest price first ("Make Sreemukhi your…"). The
      // backend picks the matching opener from the booked minutes
      // (sreemukhi_persona.py STICKINESS roles).
      roles: [
        { m: 20, e: '🌙', name: 'Evening Talks', cta: 'Evening talks with her' },
        { m: 15, e: '🍵', name: 'Gossip Partner', cta: 'Make her my Gossip Partner' },
        { m: 10, e: '🫶', name: 'Muchatlu Friend', cta: 'Make her my Muchatlu Friend' },
        { m: 5, e: '💞', name: 'Life Companion', cta: 'Make her my Life Companion' },
        { m: 3, e: '💘', name: 'Love Guru', cta: 'Make her my Love Guru', tag: 'Sreemukhi’s choice' },
        { m: 1, e: '👋', name: 'Just 😉', cta: 'Just say hi to her' },
      ],
      // Wishes (wish.html + backend wishes.py): paid voice-note cards to share.
      wishes: [
        { kind: 'birthday', e: '🎂', name: 'Birthday Wish', price: 19, blurb: 'She wishes your friend, TV-show style' },
        { kind: 'roast', e: '🔥', name: 'Roast My Friend', price: 59, blurb: 'About a minute of her roasting them' },
        { kind: 'message', e: '💌', name: 'Personalised Message', price: 59, blurb: 'Your words, in her voice' },
      ],
      // Price-test batch links for the top-fan DM test. prices must match
      // the backend's config.offer_prices (that is what charges); trial must
      // match config.offer_free_trial.
      // Link: https://www.parasocials.co/checkout.html?id=sreemukhi&o=<code>&f=<fan no>
      //   a7k  batch 1: today's modes and prices
      //   b3m  batch 2: one package, 30 min for Rs 50, pick a mode
      //   c9p  batch 3: 2 free minutes, then 30 min for Rs 50 with mode choice
      offers: {
        a7k: { prices: { 1: 19, 3: 59, 5: 99, 10: 189, 15: 279, 20: 379 } },
        b3m: { prices: { 30: 50 }, style: 'modes' },
        c9p: { prices: { 30: 50 }, style: 'modes', trial: 2 },
      },
      defaultMinutes: 3,
      color: '#ff5fa2',
      tagline: 'Anchor · Actor · Your loudest cheerleader',
      languages: [{ code: 'te', name: 'తెలుగు' }, { code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }],
      // Story cards: languages offered and the name as written in each.
      share: { langs: ['te', 'hi', 'en'], names: { te: 'శ్రీముఖి', hi: 'श्रीमुखी', en: 'Sreemukhi' } },
      starters: {
        te: ['బిగ్ బాస్ లో బెస్ట్ మెమరీ ఏంటి?', 'నాకు ఒక కాన్ఫిడెన్స్ టిప్ ఇవ్వు', 'షూటింగ్ లో ఫన్నీ మూమెంట్?'],
        en: ['What was Bigg Boss really like?', 'Give me one confidence tip', 'Funniest moment on set?'],
        hi: ['शूटिंग का सबसे मज़ेदार किस्सा?', 'मुझे एक कॉन्फिडेंस टिप दो', 'आपका फेवरेट गाना कौन सा है?'],
      },
    },
    'swaroop': {
      influencerId: 'swaroop_bevara',
      keepsake: true,  // after-call note from relationship memory (Swaroop v2)
      scorecard: true,  // 3 and 5 minute calls open as a mock round and end with a shareable scorecard
      packageOverrides: {
        3: { label: 'Know your score', highlight: true },
        5: { label: 'Know your score', highlight: true },
        10: { highlight: false, badge: null },
      },
      defaultMinutes: 3,
      color: '#7c5cff',
      tagline: 'Tech careers, real talk, no fluff',
      languages: [{ code: 'te', name: 'తెలుగు' }, { code: 'en', name: 'English' }],
      share: { langs: ['te', 'hi', 'en'], names: { te: 'స్వరూప్', hi: 'स्वरूप', en: 'Swaroop' } },
      starters: {
        te: ['అన్నా, DSA చేయాలా leka development?', 'Resume లో ఏ projects పెట్టాలి?', 'Backlogs ఉన్నా job వస్తుందా?'],
        en: ['How do I land my first tech job?', 'Which project should I build?', 'Is AI coming for our jobs?'],
      },
    },
    'brahmanandam': {
      influencerId: 'brahmanandam',
      keepsake: true,  // after-call note from relationship memory
      color: '#f2b705',
      tagline: 'Comedy legend · Padma Shri · Meme king',
      languages: [{ code: 'te', name: 'తెలుగు' }, { code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }],
      share: { langs: ['te', 'hi', 'en'], names: { te: 'బ్రహ్మానందం', hi: 'ब्रह्मानंदम', en: 'Brahmanandam' } },
      starters: {
        te: ['మీ memes చూసి మీరేమనుకుంటారు?', 'lecturer నుంచి actor ఎలా అయ్యారు?', 'నాకు ఒక life advice ఇవ్వండి'],
        en: ['What do you think of your memes?', 'How did a lecturer become an actor?', 'Give me one life advice'],
        hi: ['आपको अपने memes कैसे लगते हैं?', 'आप actor कैसे बने?', 'मुझे एक life advice दीजिए'],
      },
    },
    'vaishnavi-chaitanya': {
      influencerId: 'vaishnavi_chaitanya',
      keepsake: true,  // after-call note from relationship memory
      shareSlug: 'vaishnavi',
      color: '#e8507a',
      tagline: 'From YouTube to Baby · Hyderabad girl',
      languages: [{ code: 'te', name: 'తెలుగు' }, { code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }],
      share: { langs: ['te', 'hi', 'en'], names: { te: 'వైష్ణవి', hi: 'वैष्णवी', en: 'Vaishnavi' } },
      starters: {
        te: ['Baby shooting ఎలా జరిగింది?', 'YouTube నుంచి heroine ఎలా అయ్యావు?', 'trolls ని ఎలా handle చేస్తావు?'],
        en: ['How was shooting Baby?', 'How did you go from YouTube to films?', 'How do you handle trolls?'],
        hi: ['Baby की shooting कैसी थी?', 'YouTube से films तक कैसे पहुँचीं?', 'trolls को कैसे handle करती हो?'],
      },
    },
    'hebah-patel': {
      influencerId: 'hebah_patel',
      keepsake: true,  // after-call note from relationship memory
      shareSlug: 'hebah',
      color: '#3fb6a8',
      tagline: 'Kumari forever · Bombay girl · Gym rat',
      languages: [{ code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }, { code: 'te', name: 'తెలుగు' }],
      share: { langs: ['en', 'hi', 'te'], names: { en: 'Hebah', hi: 'हेबा', te: 'హెబా' } },
      starters: {
        en: ['How did you get into films?', 'How do you stay so fit?', 'Bombay or Hyderabad?'],
        hi: ['Films में कैसे आईं?', 'इतनी fit कैसे रहती हो?', 'Bombay या Hyderabad?'],
        te: ['మీకు తెలుగు ఎంత వచ్చు?', 'Kumari 21F memories చెప్పండి', 'Hyderabad లో ఏం ఇష్టం?'],
      },
    },
    'bhagyashree-mote': {
      influencerId: 'bhagyashree_mote',
      shareSlug: 'bhagyashree',
      color: '#ff8a3d',
      tagline: 'Actor · Filmmaker · Marathi at heart',
      languages: [{ code: 'mr', name: 'मराठी' }, { code: 'en', name: 'English' }],
      share: { langs: ['mr', 'hi', 'en'], names: { mr: 'भाग्यश्री', hi: 'भाग्यश्री', en: 'Bhagyashree' } },
      starters: {
        mr: ['तुमचा पहिला शूटिंगचा दिवस कसा होता?', 'अभिनय कसा शिकायचा?', 'तुमचा आवडता मराठी चित्रपट?'],
        en: ['How did you get into acting?', 'Favourite role so far?', 'Tips for facing the camera?'],
      },
    },
  },
};
