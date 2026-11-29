// Production ("live") settings. Creators listed under `creators` get real
// Google sign-in, Razorpay payment and a real voice call; every other
// creator keeps the design preview.
window.PARASOCIALS_LIVE = {
  // Backend (FastAPI on AWS). Local pages talk to it too: its CORS allows
  // http://localhost:<any port>.
  apiBase: 'https://api.parasocials.co',
  wsUrl: 'wss://api.parasocials.co/ws/voice',

  // Public OAuth client id (it is meant to be embedded in web pages). The
  // site's origin must be listed under "Authorized JavaScript origins" in
  // Google Cloud Console for sign-in to work.
  googleClientId: '783497152481-datgf7bqjloktfr7uqcctevijelu3375.apps.googleusercontent.com',

  // Durations offered on checkout, with display prices in rupees. The
  // backend's price list (config.package_prices) is the source of truth:
  // the amount actually charged comes back from /payment/create-order.
  packages: [
    { minutes: 1, price: 19 },
    { minutes: 5, price: 99 },
    { minutes: 10, price: 189 },
    { minutes: 20, price: 379 },
  ],

  // site id (creators-data.js / URL) → backend influencer_id + languages
  creators: {
    'sreemukhi': {
      influencerId: 'sreemukhi',
      languages: [{ code: 'te', name: 'తెలుగు' }, { code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }],
    },
    'swaroop': {
      influencerId: 'swaroop_bevara',
      languages: [{ code: 'te', name: 'తెలుగు' }, { code: 'en', name: 'English' }],
    },
    'bhagyashree-mote': {
      influencerId: 'bhagyashree_mote',
      languages: [{ code: 'mr', name: 'मराठी' }, { code: 'en', name: 'English' }],
    },
  },
};
