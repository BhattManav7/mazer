/**
 * dashboard.js – renders every widget on index.html from Lumen.api (see api.js).
 * Each widget loads independently: skeleton -> data -> (or) error state with Retry.
 */
;(function () {
  const { api, esc, money, date, empty, widget, orderColumns, ORDER_SEARCH_KEYS, avatar, bindSearch, createGrid, exportOrders } = Lumen
  const $ = (selector, root = document) => root.querySelector(selector)

  // ---- theme-aware chart helpers -----------------------------------------
  const isDark = () => document.documentElement.getAttribute('data-bs-theme') === 'dark'
  const cssVar = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
  const tone = (name) => cssVar('--lm-tone-' + name, '#5b4bdb')
  const ACCENT = cssVar('--lm-accent', '#5b4bdb')
  const PALETTE = [ACCENT, cssVar('--lm-accent-2', '#c04bff'), tone('blue'), tone('green'), tone('orange')]

  const charts = {}   // ApexCharts instances by id, so they can be destroyed and re-drawn
  const redraw = []   // callbacks re-run when the light/dark switch flips

  const chartBase = () => ({
    chart: { fontFamily: 'Nunito, sans-serif', toolbar: { show: false }, foreColor: isDark() ? '#b4b8c9' : '#6b7089', background: 'transparent' },
    theme: { mode: isDark() ? 'dark' : 'light' },
    grid: { borderColor: isDark() ? 'rgba(255,255,255,.08)' : 'rgba(91,75,219,.10)', strokeDashArray: 4 },
    tooltip: { theme: isDark() ? 'dark' : 'light' },
  })

  /** (Re)create an ApexCharts chart under `key`; registers `draw` so it re-themes on dark-mode flips. */
  function mountChart(key, target, options, { register = true } = {}) {
    const draw = () => {
      charts[key]?.destroy()
      target.innerHTML = ''
      charts[key] = new ApexCharts(target, typeof options === 'function' ? options() : options)
      charts[key].render()
    }
    draw()
    if (register) redraw.push(draw)
    return draw
  }

  // ---- hero ---------------------------------------------------------------
  async function renderHero() {
    const [user, kpis] = await Promise.all([Lumen.session.getUser(), api.getKpis()])
    const hour = new Date().getHours()
    const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
    const revenue = kpis.find((k) => k.key === 'revenue')
    $('#hero-title').textContent = `${greeting}, ${user.name.split(' ')[0]} 👋`
    $('#hero-text').textContent = `Revenue is up ${revenue.delta}% on last period. Keep an eye on conversion and low-stock alerts below.`
    $('#hero-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  }

  // ---- KPI cards ----------------------------------------------------------
  function countUp(el, target, { prefix = '', suffix = '', decimals = 0 }) {
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100
    const t0 = performance.now()
    const step = (now) => {
      const progress = duration ? Math.min((now - t0) / duration, 1) : 1
      const eased = 1 - Math.pow(1 - progress, 3)
      el.textContent = prefix + (target * eased).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  async function renderKpis() {
    const kpis = await api.getKpis()
    $('#kpi-row').innerHTML = kpis.map((k) => `
      <div class="col-6 col-xl-3 fade-in">
        <div class="card kpi"><div class="card-body">
          <div class="d-flex justify-content-between align-items-start mb-3">
            <div class="kpi-icon ${esc(k.tone)}"><i class="bi ${esc(k.icon)}"></i></div>
            <span class="delta ${k.delta >= 0 ? 'up' : 'down'}"><i class="bi bi-arrow-${k.delta >= 0 ? 'up' : 'down'}-right"></i> ${Math.abs(k.delta)}%</span>
          </div>
          <div class="kpi-label">${esc(k.label)}</div>
          <div class="kpi-value" data-kpi="${esc(k.key)}">0</div>
          <div class="spark" id="spark-${esc(k.key)}"></div>
        </div></div>
      </div>`).join('')

    kpis.forEach((k) => {
      countUp($(`[data-kpi="${k.key}"]`), k.value, k)
      const low = Math.min(...k.spark), high = Math.max(...k.spark), pad = (high - low) * 0.2   // keep the line off the card edges
      mountChart('spark-' + k.key, $('#spark-' + k.key), () => ({
        chart: { type: 'area', height: 56, sparkline: { enabled: true }, animations: { speed: 900 } },
        series: [{ name: k.label, data: k.spark }], colors: [tone(k.tone)],
        yaxis: { min: low - pad, max: high + pad },
        stroke: { curve: 'smooth', width: 2.5 }, fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0 } },
        tooltip: { theme: isDark() ? 'dark' : 'light', fixed: { enabled: false }, x: { show: false } },
      }))
    })
  }

  // ---- revenue chart (area / bar, 6M / 12M) -------------------------------
  async function renderRevenue() {
    const rev = await api.getRevenue()
    let range = Number($('#range-toggle .active').dataset.range)
    let type = $('#type-toggle .active').dataset.type   // 'area' | 'bar'

    const options = () => {
      const from = 12 - range, bar = type === 'bar', base = chartBase()
      const lastYear = isDark() ? (bar ? '#6f7494' : '#8a8fa8') : (bar ? '#c9cde0' : '#b8bdd3')
      return {
        ...base,
        chart: { ...base.chart, type, height: 320 },
        series: [{ name: 'This year', data: rev.current.slice(from) }, { name: 'Last year', data: rev.previous.slice(from) }],
        xaxis: { categories: rev.labels.slice(from), axisBorder: { show: false }, axisTicks: { show: false } },
        yaxis: { labels: { formatter: (v) => '$' + Math.round(v / 1000) + 'k' } },
        colors: [ACCENT, lastYear],
        stroke: bar ? { show: true, width: 2, colors: ['transparent'] } : { curve: 'smooth', width: [3, 2], dashArray: [0, 5] },
        fill: bar ? { type: 'solid', opacity: 1 } : { type: 'gradient', gradient: { opacityFrom: 0.4, opacityTo: 0.02 } },
        plotOptions: { bar: { columnWidth: range === 6 ? '45%' : '62%', borderRadius: 6, borderRadiusApplication: 'end' } },
        dataLabels: { enabled: false }, legend: { position: 'top', horizontalAlign: 'right' },
        tooltip: { ...base.tooltip, shared: true, intersect: false, y: { formatter: (v) => money(v) } },
      }
    }
    const draw = mountChart('revenue', $('#chart-revenue'), options)

    // `onclick` (not addEventListener) so a data refresh does not stack duplicate handlers
    const pick = (group, attr, apply) => ($(group).onclick = (e) => {
      const button = e.target.closest('button'); if (!button) return
      $(group + ' .active').classList.remove('active'); button.classList.add('active')
      apply(button.dataset[attr]); draw()
    })
    pick('#range-toggle', 'range', (v) => (range = Number(v)))
    pick('#type-toggle', 'type', (v) => (type = v))
  }

  async function renderCategories() {
    const cats = await api.getCategories()
    mountChart('cats', $('#chart-categories'), () => {
      const base = chartBase()
      return {
        ...base, chart: { ...base.chart, type: 'donut', height: 320 },
        series: cats.map((c) => c.value), labels: cats.map((c) => c.name), colors: PALETTE,
        stroke: { width: 3, colors: [isDark() ? '#1e1e2d' : '#fff'] }, legend: { position: 'bottom' }, dataLabels: { enabled: false },
        plotOptions: { pie: { donut: { size: '72%', labels: { show: true, total: { show: true, label: 'Share', formatter: () => '100%' } } } } },
        tooltip: { ...base.tooltip, y: { formatter: (v) => v + '%' } },
      }
    })
  }

  // ---- regions / goals / top products -------------------------------------
  async function renderRegions() {
    const el = $('#regions')
    const regions = await api.getRegions()
    if (!regions.length) return empty(el, 'No regional data yet')
    const total = regions.reduce((sum, r) => sum + r.value, 0)
    el.innerHTML = regions.map((r, i) => `
      <div class="region-row d-flex align-items-center gap-3 fade-in">
        <span class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
        <div class="flex-grow-1"><div class="fw-bold">${esc(r.name)}</div><small class="text-muted">${Math.round((r.value / total) * 100)}% of sales</small></div>
        <div style="width:90px" id="reg-spark-${i}"></div>
        <div class="fw-bold text-end" style="min-width:64px">${money(r.value)}</div>
      </div>`).join('')
    regions.forEach((r, i) => mountChart('reg' + i, $('#reg-spark-' + i), {
      chart: { type: 'line', height: 32, sparkline: { enabled: true } }, series: [{ data: r.series }],
      colors: [PALETTE[i % PALETTE.length]], stroke: { width: 2, curve: 'smooth' }, tooltip: { enabled: false },
    }, { register: false }))
  }

  async function renderGoals() {
    const el = $('#goals')
    const goals = await api.getGoals()
    el.innerHTML = goals.map((g) => `
      <div class="goal fade-in">
        <div class="d-flex justify-content-between mb-1"><span class="fw-bold">${esc(g.label)}</span><span class="fw-bold">${g.value}%</span></div>
        <div class="progress" role="progressbar" aria-valuenow="${g.value}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-bar bg-${esc(g.tone)}" style="width:0" data-w="${g.value}"></div></div>
        <small class="text-muted">${esc(g.caption)}</small>
      </div>`).join('')
    // two frames so the browser paints width:0 first and the CSS transition animates to the target
    requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.progress-bar').forEach((b) => (b.style.width = b.dataset.w + '%'))))
  }

  async function renderTopProducts() {
    const items = await api.getTopProducts()
    $('#top-products').innerHTML = items.map((p, i) => `
      <div class="product-row fade-in">
        <div class="rank">${i + 1}</div>
        <div class="flex-grow-1"><div class="fw-bold">${esc(p.name)}</div><small class="text-muted">${esc(p.category)} · ${money(p.price)}</small></div>
        <div class="text-end"><div class="fw-bold">${p.sold.toLocaleString()}</div>
          <small class="${p.trend >= 0 ? 'text-success' : 'text-danger'}"><i class="bi bi-caret-${p.trend >= 0 ? 'up' : 'down'}-fill"></i> ${Math.abs(p.trend)}%</small></div>
      </div>`).join('')
  }

  // ---- activity + messages -----------------------------------------------
  // Activity text is structured: `parts: [{ t: 'text', b?: true }]` – no markup is stored in data.
  const activityText = (parts) => parts.map((p) => (p.b ? `<b>${esc(p.t)}</b>` : esc(p.t))).join('')

  async function renderActivity() {
    const el = $('#activity')
    const items = await api.getActivity()
    if (!items.length) return empty(el, 'No recent activity')
    el.innerHTML = `<ul class="timeline">${items.map((a) => `
      <li class="fade-in"><div class="tl-icon tone-${esc(a.tone)}"><i class="bi ${esc(a.icon)}"></i></div>
        <div><div>${activityText(a.parts)}</div><small class="text-muted">${esc(a.time)}</small></div></li>`).join('')}</ul>`
  }

  async function renderMessages() {
    const msgs = await api.getMessages()
    $('#messages').innerHTML = msgs.map((m) => `
      <div class="d-flex align-items-center gap-3 py-2 fade-in">
        ${avatar(m.face, 'lg', m.name)}
        <div class="flex-grow-1 text-truncate"><div class="fw-bold">${esc(m.name)} <small class="text-muted fw-normal">${esc(m.handle)}</small></div>
          <small class="text-muted">${esc(m.preview)}</small></div>
        <button class="btn btn-sm btn-outline-primary rounded-pill">Reply</button>
      </div>`).join('')
  }

  // ---- orders preview (shared grid from lib.js) ---------------------------
  let ordersGrid = null

  async function renderOrders() {
    const orders = await api.getOrders()
    const c = orderColumns
    ordersGrid = createGrid({
      el: $('#orders-table'), pagerEl: $('#orders-pager'), infoEl: $('#orders-info'), unit: 'orders',
      rows: orders, size: Number($('#orders-size').value), sortKey: 'date', dir: -1,
      searchKeys: ORDER_SEARCH_KEYS, emptyText: 'No orders match your filters',
      columns: [c.id, c.customer, c.product, c.date, c.amount, c.status],
    })
    const statuses = [...new Set(orders.map((o) => o.status))]
    $('#orders-status').innerHTML = '<option value="">All statuses</option>' + statuses.map((s) => `<option>${esc(s)}</option>`).join('')
    ordersGrid.draw()
  }

  function wireOrders() {   // bound once; always talks to the current grid
    bindSearch('#orders-search', (q) => ordersGrid?.setQuery(q))
    $('#orders-status').addEventListener('change', (e) => { const s = e.target.value; ordersGrid?.setFilter(s ? (o) => o.status === s : null) })
    $('#orders-size').addEventListener('change', (e) => ordersGrid?.setSize(Number(e.target.value)))
    $('#btn-export').addEventListener('click', () => ordersGrid && exportOrders(ordersGrid.rows()))
  }

  // ---- boot ---------------------------------------------------------------
  const widgets = [
    ['#kpi-row', renderKpis], ['#chart-revenue', renderRevenue], ['#chart-categories', renderCategories],
    ['#regions', renderRegions], ['#goals', renderGoals], ['#top-products', renderTopProducts],
    ['#activity', renderActivity], ['#messages', renderMessages], ['#orders-table', renderOrders],
  ]
  const loadAll = () => {
    renderHero().catch((err) => console.error(err))   // decorative: keeps its default text if the data is unavailable
    widgets.forEach(([selector, render]) => widget($(selector), render, 'this widget'))
  }

  wireOrders()
  loadAll()

  $('#btn-refresh').addEventListener('click', () => { redraw.length = 0; Object.values(charts).forEach((c) => c.destroy()); loadAll() })

  // Re-theme charts when the dark-mode switch flips
  new MutationObserver(() => redraw.forEach((fn) => fn())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] })
})()
