/**
 * lib.js – helpers shared by every page, added to the `Lumen` namespace:
 * formatters, UI states, avatar, reusable order columns, search binding, the data grid and CSV export.
 */
;(function () {
  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c])
  const money = (n, d = 0) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
  const date = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const stars = (r) => { const f = Math.round(r); return '★'.repeat(f) + '☆'.repeat(5 - f) }
  const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms) } }

  const avatar = (face, size = 'md', alt = '') =>
    `<div class="avatar avatar-${size}"><img src="assets/static/images/faces/${esc(face)}.jpg" alt="${esc(alt)}"></div>`

  // ---- UI states ----------------------------------------------------------
  const empty = (el, msg, icon = 'bi-inbox') => { el.innerHTML = `<div class="state-box"><i class="bi ${icon}"></i>${esc(msg)}</div>` }
  const error = (el, err, retry, what = 'data') => {
    el.innerHTML = `<div class="state-box"><i class="bi bi-wifi-off"></i><p class="mb-2">Couldn't load ${esc(what)}.<br><small class="text-muted">${esc(err.message)}</small></p><button class="btn btn-sm btn-primary">Retry</button></div>`
    el.querySelector('button').addEventListener('click', retry)
  }

  /** Run `loader`; if it throws, show an error state with a Retry button inside `el`. */
  async function widget(el, loader, what) {
    try { await loader() } catch (err) { console.error(err); error(el, err, () => widget(el, loader, what), what) }
  }

  /** Bootstrap helpers: hide a table column below a breakpoint. */
  const hide = { sm: 'd-none d-sm-table-cell', md: 'd-none d-md-table-cell' }

  // ---- order table columns, shared by the dashboard preview and the Orders page ----
  const orderColumns = {
    id: { key: 'id', label: 'Order', render: (o) => `<b class="text-nowrap">${esc(o.id)}</b>` },
    customer: { key: 'customer', label: 'Customer', render: (o) => `<div class="d-flex align-items-center gap-2 text-nowrap">${avatar(o.face, 'sm')}${esc(o.customer)}</div>` },
    product: { key: 'product', label: 'Product', cls: hide.sm, render: (o) => `${esc(o.product)}<small class="text-muted d-block">×${o.qty} · ${esc(o.category)}</small>` },
    date: { key: 'date', label: 'Date', cls: hide.md, render: (o) => `<span class="text-nowrap">${date(o.date)}</span>` },
    amount: { key: 'amount', label: 'Amount', render: (o) => `<b>${money(o.amount, 2)}</b>` },
    status: { key: 'status', label: 'Status', render: (o) => `<span class="badge-soft ${esc(o.statusColor)}">${esc(o.status)}</span>` },
  }
  const ORDER_SEARCH_KEYS = ['id', 'customer', 'product', 'category', 'region', 'payment', 'status']
  const ORDER_CSV_FIELDS = ['id', 'customer', 'product', 'category', 'qty', 'amount', 'status', 'payment', 'region', 'date']

  // ---- search: keep the page's own search box and the top-bar box in sync ----
  function bindSearch(pageInputSelector, onChange, ms = 200) {
    const inputs = [document.querySelector(pageInputSelector), document.getElementById('global-search')].filter(Boolean)
    const run = debounce((value) => { inputs.forEach((i) => (i.value = value)); onChange(value) }, ms)
    inputs.forEach((i) => i.addEventListener('input', (e) => run(e.target.value)))
  }

  // ---- CSV ----------------------------------------------------------------
  function downloadCsv(name, rows, fields) {
    const cell = (v) => `"${String(v).replace(/"/g, '""')}"`
    const csv = [fields.join(','), ...rows.map((r) => fields.map((f) => cell(r[f])).join(','))].join('\n')
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: name })
    a.click(); URL.revokeObjectURL(a.href)
  }
  const exportOrders = (rows) => downloadCsv('orders.csv', rows, ORDER_CSV_FIELDS)

  /**
   * Generic client-side data grid: search + filter + sort + pagination.
   * opts: { el, pagerEl, infoEl, rows, columns:[{key,label,render?(row),cls?,sortable?}], searchKeys:[],
   *         size, sortKey, dir, onRowClick(row), emptyText, unit }
   * Safe to call again on the same elements (e.g. after a data refresh): handlers are assigned, not stacked.
   */
  function createGrid(opts) {
    const st = { q: '', filter: null, sortKey: opts.sortKey, dir: opts.dir ?? 1, page: 1, size: opts.size || 8, view: [] }
    const cols = opts.columns

    const compute = () => {
      const q = st.q.trim().toLowerCase()
      const rows = opts.rows.filter((r) => (!st.filter || st.filter(r)) && (!q || opts.searchKeys.map((k) => r[k]).join(' ').toLowerCase().includes(q)))
      if (st.sortKey) rows.sort((a, b) => (a[st.sortKey] > b[st.sortKey] ? 1 : a[st.sortKey] < b[st.sortKey] ? -1 : 0) * st.dir)
      return rows
    }

    const pagerButton = (p, label, disabled, active) =>
      `<li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}"><a class="page-link" href="#" data-page="${p}">${label}</a></li>`

    function drawPager(pages) {
      let html = pagerButton(st.page - 1, '‹', st.page === 1)
      for (let p = 1; p <= pages; p++) {
        if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) html += pagerButton(p, p, false, p === st.page)
        else if (Math.abs(p - st.page) === 2) html += '<li class="page-item disabled"><span class="page-link">…</span></li>'
      }
      opts.pagerEl.innerHTML = html + pagerButton(st.page + 1, '›', st.page === pages)
    }

    function drawTable(slice, start) {
      const head = cols.map((c) => {
        const on = st.sortKey === c.key
        const hidden = c.cls ? ' ' + c.cls : ''
        if (c.sortable === false) return `<th class="${hidden}">${c.label}</th>`
        const sort = on ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'
        const icon = on ? (st.dir > 0 ? 'arrow-up' : 'arrow-down') : 'arrow-down-up'
        return `<th class="sortable${hidden}" data-key="${c.key}" aria-sort="${sort}">${c.label}<i class="bi bi-${icon}"></i></th>`
      }).join('')
      const body = slice.map((r, i) => `<tr class="${opts.onRowClick ? 'clickable' : ''}" data-i="${start + i}">${cols.map((c) => `<td class="${c.cls || ''}">${c.render ? c.render(r) : esc(r[c.key])}</td>`).join('')}</tr>`).join('')
      opts.el.innerHTML = `<table class="table orders-table align-middle"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
    }

    function draw() {
      const rows = (st.view = compute())
      const pages = Math.max(1, Math.ceil(rows.length / st.size))
      st.page = Math.min(st.page, pages)
      const start = (st.page - 1) * st.size
      const slice = rows.slice(start, start + st.size)
      if (!rows.length) {
        empty(opts.el, opts.emptyText || 'Nothing matches your filters', 'bi-search')
        opts.pagerEl.innerHTML = ''; opts.infoEl.textContent = '0 results'
        return
      }
      drawTable(slice, start)
      opts.infoEl.textContent = `Showing ${start + 1}–${start + slice.length} of ${rows.length}${opts.unit ? ' ' + opts.unit : ''}`
      drawPager(pages)
    }

    opts.el.onclick = (e) => {
      const th = e.target.closest('th[data-key]')
      if (th) { st.dir = st.sortKey === th.dataset.key ? -st.dir : 1; st.sortKey = th.dataset.key; return draw() }
      const tr = e.target.closest('tr[data-i]')
      if (tr && opts.onRowClick) opts.onRowClick(st.view[Number(tr.dataset.i)])
    }
    opts.pagerEl.onclick = (e) => {
      e.preventDefault()
      const a = e.target.closest('a[data-page]')
      if (!a || a.parentElement.classList.contains('disabled')) return
      st.page = Number(a.dataset.page); draw()
    }

    return {
      draw, state: st, rows: () => st.view,
      setQuery: (q) => { st.q = q; st.page = 1; draw() },
      setFilter: (fn) => { st.filter = fn; st.page = 1; draw() },
      setSize: (n) => { st.size = n; st.page = 1; draw() },
    }
  }

  Object.assign(Lumen, {
    esc, money, date, stars, debounce, avatar, empty, error, widget, hide,
    orderColumns, ORDER_SEARCH_KEYS, exportOrders, bindSearch, downloadCsv, createGrid,
  })
})()
