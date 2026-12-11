/** settings.js – the Settings page: mode, accent, validated profile form, data source, data tools. */
;(function () {
  const { api, config, esc, theme, session } = Lumen
  const KEY = config.storage
  const $ = (selector) => document.querySelector(selector)
  const say = (html, cls) => { $('#api-result').className = 'small mt-2 ' + cls; $('#api-result').innerHTML = html }

  // ---- appearance: mode ---------------------------------------------------
  // setTheme() comes from Mazer's dark.js (also used by the sidebar switch).
  const setMode = (mode) => {
    setTheme(mode, true)
    document.body.classList.toggle('dark', mode === 'dark'); document.body.classList.toggle('light', mode === 'light')
    const sidebarSwitch = $('#toggle-dark'); if (sidebarSwitch) sidebarSwitch.checked = mode === 'dark'
    $('#mode-seg .active')?.classList.remove('active')
    $(`#mode-seg [data-mode="${mode}"]`).classList.add('active')
  }
  setMode(document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light')
  $('#mode-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode) })

  // ---- appearance: accent -------------------------------------------------
  const drawSwatches = () => {
    $('#swatches').innerHTML = Object.entries(theme.presets).map(([name, [from, to]]) =>
      `<button type="button" class="swatch ${theme.current() === name ? 'active' : ''}" data-n="${name}" title="${name}" aria-label="${name} accent" style="background:linear-gradient(135deg,${from},${to})"></button>`).join('')
  }
  drawSwatches()
  $('#swatches').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (b) { theme.apply(b.dataset.n); drawSwatches() } })

  // ---- profile form (client-side validation) ------------------------------
  const form = $('#profile-form')
  api.getUser().then((user) => {
    const profile = { name: user.name, email: user.handle.replace('@', '') + '@example.com', role: user.role, ...session.savedProfile() }
    $('#p-name').value = profile.name || ''; $('#p-email').value = profile.email || ''; $('#p-role').value = profile.role || ''
    $('#p-digest').checked = profile.digest !== false
  })
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    form.classList.add('was-validated')
    if (!form.checkValidity()) return
    const profile = { ...session.savedProfile(), name: $('#p-name').value.trim(), email: $('#p-email').value.trim(), role: $('#p-role').value, digest: $('#p-digest').checked }
    localStorage.setItem(KEY.profile, JSON.stringify(profile))
    const saved = $('#p-saved'); saved.hidden = false; setTimeout(() => (saved.hidden = true), 2500)
    $('#user-chip .fw-bold').textContent = profile.name
    $('#user-chip small').textContent = profile.role
  })
  $('#p-reset').addEventListener('click', () => { localStorage.removeItem(KEY.profile); location.reload() })

  // ---- data source --------------------------------------------------------
  const paintSource = () => {
    const live = api.mode() === 'api'
    $('#mode-pill').className = 'mode-pill ' + (live ? 'api' : 'mock')
    $('#mode-pill').innerHTML = live ? '<i class="bi bi-cloud-check"></i> Live API' : '<i class="bi bi-file-earmark-code"></i> Mock JSON'
    $('#api-url').value = api.base() || ''
  }
  paintSource()
  const cleanUrl = () => $('#api-url').value.trim().replace(/\/$/, '')
  const isHttpUrl = (v) => { try { return /^https?:$/.test(new URL(v).protocol) } catch { return false } }

  $('#api-save').addEventListener('click', () => {
    const url = cleanUrl()
    if (!isHttpUrl(url)) return say('Enter a full http(s) URL.', 'text-danger')
    localStorage.setItem(KEY.apiBase, url); say('Saved. Reloading with the live API…', 'text-success'); setTimeout(() => location.reload(), 600)
  })
  $('#api-mock').addEventListener('click', () => {
    localStorage.removeItem(KEY.apiBase); say('Switched back to mock data. Reloading…', 'text-success'); setTimeout(() => location.reload(), 600)
  })
  $('#api-test').addEventListener('click', async () => {
    const url = cleanUrl()
    if (!isHttpUrl(url)) return say('Enter a full http(s) URL first.', 'text-danger')
    say('Testing…', 'text-muted')
    try {
      const t0 = performance.now(); const res = await fetch(url + '/kpis')
      if (!res.ok) throw new Error('HTTP ' + res.status)
      say(`<i class="bi bi-check-circle-fill"></i> Reachable – ${Math.round(performance.now() - t0)} ms`, 'text-success')
    } catch (err) { say(`<i class="bi bi-x-circle-fill"></i> Could not reach it (${esc(err.message)}). Check the URL and CORS.`, 'text-danger') }
  })

  // ---- data tools ---------------------------------------------------------
  Promise.all([api.getOrders(), api.getProducts(), api.getCustomers()]).then(([orders, products, customers]) => {
    $('#data-stats').innerHTML = [['Orders', orders.length], ['Products', products.length], ['Customers', customers.length]]
      .map(([label, n]) => `<div class="col-4"><div class="stat-tile"><div class="l">${label}</div><div class="v">${n}</div></div></div>`).join('')
  }).catch(() => { $('#data-stats').innerHTML = '<div class="col-12 text-danger small">Could not load data.</div>' })

  $('#dl-json').addEventListener('click', async () => {
    const data = await api.getAll()
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: 'lumen-data.json' })
    a.click(); URL.revokeObjectURL(a.href)
  })
  $('#reset-all').addEventListener('click', () => { Object.values(KEY).forEach((k) => localStorage.removeItem(k)); location.reload() })
})()
