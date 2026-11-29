(function () {
  const valid = ['light', 'dark'];
  let preference = 'light';
  try { const saved = localStorage.getItem('parasocials-theme'); if (valid.includes(saved)) preference = saved; } catch (_) {}
  const linkedPreference = new URLSearchParams(location.search).get('theme');
  if (valid.includes(linkedPreference)) preference = linkedPreference;
  function apply() {
    const resolved = preference;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = preference;
    document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.setAttribute('href', `./assets/brand/favicon-${resolved}.svg`);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#161b14' : '#f5f2e8');
    document.querySelectorAll('.theme-button').forEach(button => {
      button.setAttribute('aria-label', `Theme: ${preference}. Click to change.`);
      button.setAttribute('title', `Theme: ${preference}. Click for next theme.`);
      const label = button.querySelector('[data-theme-label]');
      if (label) label.textContent = preference[0].toUpperCase() + preference.slice(1);
    });
  }
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.querySelectorAll('.theme-button').forEach(button => button.addEventListener('click', () => {
      preference = valid[(valid.indexOf(preference) + 1) % valid.length];
      try { localStorage.setItem('parasocials-theme', preference); } catch (_) {}
      apply();
    }));
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const raw = link.getAttribute('href');
    if (!raw || !raw.startsWith('./') || !raw.includes('.html')) return;
    const url = new URL(raw, location.href);
    url.searchParams.set('theme', preference);
    link.href = url.href;
  }, true);
})();
