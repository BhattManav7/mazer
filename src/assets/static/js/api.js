/**
 * api.js – the single data-access layer (exposed as `Lumen.api`).
 *
 * Every page asks THIS file for data; nothing else calls fetch() for app data.
 * By default it reads the mock file (config.mockUrl). To use a real backend, set
 * `window.LUMEN_API_BASE` or save a URL on the Settings page; each function then calls
 *   GET {base}/<endpoint>
 * and must return the same JSON shape as the matching key in data.json.
 */
;(function () {
  const { config } = Lumen
  const API_BASE = window.LUMEN_API_BASE || localStorage.getItem(config.storage.apiBase) || null

  // function name -> [endpoint, key in data.json (defaults to the endpoint)]
  const RESOURCES = {
    getUser: ['user'],
    getKpis: ['kpis'],
    getRevenue: ['revenue'],
    getCategories: ['categories'],
    getRegions: ['regions'],
    getGoals: ['goals'],
    getTopProducts: ['top-products', 'topProducts'],
    getActivity: ['activity'],
    getMessages: ['messages'],
    getOrders: ['orders'],
    getProducts: ['products'],
    getCustomers: ['customers'],
    getMeta: ['meta'],
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  let mockCache = null

  async function loadMock() {
    if (!mockCache) {
      const res = await fetch(config.mockUrl, { cache: 'no-cache' })
      if (!res.ok) throw new Error(`Could not load ${config.mockUrl} (HTTP ${res.status})`)
      mockCache = await res.json()
    }
    if (config.mockLatencyMs) await sleep(config.mockLatencyMs)
    return mockCache
  }

  async function get(endpoint, mockKey = endpoint) {
    if (API_BASE) {
      const res = await fetch(`${API_BASE}/${endpoint}`)
      if (!res.ok) throw new Error(`GET /${endpoint} failed (HTTP ${res.status})`)
      return res.json()
    }
    return (await loadMock())[mockKey]
  }

  const api = Object.fromEntries(
    Object.entries(RESOURCES).map(([name, [endpoint, key]]) => [name, () => get(endpoint, key)])
  )

  /** Every resource in one object keyed like data.json (works for the mock and a real API). */
  api.getAll = async () =>
    Object.fromEntries(
      await Promise.all(Object.values(RESOURCES).map(async ([endpoint, key = endpoint]) => [key, await get(endpoint, key)]))
    )
  api.mode = () => (API_BASE ? 'api' : 'mock')
  api.base = () => API_BASE

  Lumen.api = api
})()
