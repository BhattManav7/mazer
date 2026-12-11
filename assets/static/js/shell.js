/**
 * shell.js – behaviour shared by every page (loaded from layouts/master.html).
 *  - Lumen.theme:   accent colour presets, applied from localStorage on every page load
 *  - Lumen.session: the signed-in user (API user + profile edits saved on the Settings page)
 *  - top bar:       user chip, global search jump, reload button
 */
;(function () {
  const { config, esc, avatar } = Lumen
  const KEY = config.storage

  // ---- accent theme -------------------------------------------------------
  const PRESETS = {
    indigo: ['#5b4bdb', '#c04bff'],
    ocean: ['#0b7fd0', '#6366f1'],
    emerald: ['#0e9f6e', '#14b8d4'],
    sunset: ['#f26a1b', '#e8338f'],
    rose: ['#d6204f', '#f06292'],
  }
  Lumen.theme = {
    presets: PRESETS,
    current: () => localStorage.getItem(KEY.accent) || 'indigo',
    apply(name) {
      const [primary, secondary] = PRESETS[name] || PRESETS.indigo
      const root = document.documentElement.style
      root.setProperty('--lm-accent', primary)
      root.setProperty('--lm-accent-2', secondary)
      localStorage.setItem(KEY.accent, name)
    },
  }
  Lumen.theme.apply(Lumen.theme.current())

  // ---- session ------------------------------------------------------------
  const savedProfile = () => JSON.parse(localStorage.getItem(KEY.profile) || 'null') || {}
  Lumen.session = {
    savedProfile,
    /** API user, overridden by anything saved on the Settings page. */
    getUser: async () => ({ ...(await Lumen.api.getUser()), ...savedProfile() }),
  }

  // ---- top bar ------------------------------------------------------------
  const onDashboard = !!document.getElementById('dashboard')

  const chip = document.getElementById('user-chip')
  if (chip) {
    Lumen.session.getUser().then((user) => {
      chip.innerHTML = `${avatar(user.face, 'md', user.name)}
        <div class="d-none d-md-block lh-sm"><div class="fw-bold">${esc(user.name)}</div><small class="text-muted">${esc(user.role)}</small></div>`
    }).catch(() => { chip.innerHTML = '' })
  }

  // Pages with their own search box filter in place (via Lumen.bindSearch); the rest jump to Orders.
  const search = document.getElementById('global-search')
  if (search && !onDashboard && !document.getElementById('page-search')) {
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && search.value.trim()) location.href = 'orders.html?q=' + encodeURIComponent(search.value.trim())
    })
  }

  // The dashboard reloads its widgets in place; other pages just reload.
  const refresh = document.getElementById('btn-refresh')
  if (refresh && !onDashboard) refresh.addEventListener('click', () => location.reload())
})()
