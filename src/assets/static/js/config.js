/**
 * config.js – single source of truth for constants shared across scripts.
 * Loaded first (see layouts/master.html); creates the one global namespace, `window.Lumen`.
 */
window.Lumen = window.Lumen || {}

Lumen.config = {
  // localStorage keys. `theme` is owned by Mazer's own dark-mode script.
  storage: {
    theme: 'theme',
    accent: 'lumen.accent',
    profile: 'lumen.profile',
    apiBase: 'lumen.apiBase',
  },
  mockUrl: 'assets/static/data/data.json',
  // Artificial delay on the mock so loading skeletons are visible in demos. Set to 0 to disable.
  mockLatencyMs: 450,
}
