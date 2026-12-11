/** orders.js – the Orders page: status chips, search, sortable paginated table, detail modal, CSV export. */
;(function () {
  const { api, esc, money, date, avatar, widget, hide, orderColumns, ORDER_SEARCH_KEYS, bindSearch, createGrid, exportOrders } = Lumen
  const $ = (selector) => document.querySelector(selector)
  let grid = null

  const columns = () => {
    const c = orderColumns
    return [
      c.id, c.customer, c.product,
      { key: 'region', label: 'Region', cls: hide.md, render: (o) => `<span class="text-nowrap">${esc(o.region)}</span>` },
      { key: 'payment', label: 'Payment', cls: hide.md },
      c.date, c.amount, c.status,
    ]
  }

  async function load() {
    const orders = await api.getOrders()
    const statuses = ['All', ...new Set(orders.map((o) => o.status))]
    const count = (s) => (s === 'All' ? orders.length : orders.filter((o) => o.status === s).length)
    $('#status-chips').innerHTML = statuses.map((s) => `<button class="chip ${s === 'All' ? 'active' : ''}" data-s="${esc(s)}">${esc(s)}<span class="count">${count(s)}</span></button>`).join('')

    grid = createGrid({
      el: $('#grid'), pagerEl: $('#pager'), infoEl: $('#info'), rows: orders,
      size: Number($('#size').value), sortKey: 'date', dir: -1,
      searchKeys: ORDER_SEARCH_KEYS, emptyText: 'No orders match your filters',
      onRowClick: showOrder, columns: columns(),
    })
    const q = new URLSearchParams(location.search).get('q')   // set by the global search on other pages
    if (q) { $('#page-search').value = q; $('#global-search').value = q; grid.state.q = q }
    grid.draw()
  }

  function showOrder(o) {
    $('#order-title').textContent = `Order ${o.id}`
    $('#order-body').innerHTML = `
      <div class="d-flex align-items-center gap-3 mb-4">
        ${avatar(o.face, 'xl')}
        <div><div class="fw-bold fs-5">${esc(o.customer)}</div><span class="badge-soft ${esc(o.statusColor)}">${esc(o.status)}</span></div>
      </div>
      <dl class="detail-grid mb-0">
        <div><dt>Product</dt><dd>${esc(o.product)}</dd></div><div><dt>Category</dt><dd>${esc(o.category)}</dd></div>
        <div><dt>Quantity</dt><dd>${o.qty}</dd></div><div><dt>Amount</dt><dd>${money(o.amount, 2)}</dd></div>
        <div><dt>Payment</dt><dd>${esc(o.payment)}</dd></div><div><dt>Region</dt><dd>${esc(o.region)}</dd></div>
        <div><dt>Placed on</dt><dd>${date(o.date)}</dd></div>
      </dl>`
    bootstrap.Modal.getOrCreateInstance($('#order-modal')).show()
  }

  // Wired once; `grid` is assigned by load() (which can run again on Retry).
  bindSearch('#page-search', (q) => grid?.setQuery(q))
  $('#size').addEventListener('change', (e) => grid?.setSize(Number(e.target.value)))
  $('#status-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip'); if (!chip || !grid) return
    $('#status-chips .active')?.classList.remove('active'); chip.classList.add('active')
    const status = chip.dataset.s
    grid.setFilter(status === 'All' ? null : (o) => o.status === status)
  })
  $('#btn-export').addEventListener('click', () => grid && exportOrders(grid.rows()))

  widget($('#grid'), load)
})()
