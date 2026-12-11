/** customers.js – the Customers page: summary tiles, tier chips, searchable table, detail modal, CSV export. */
;(function () {
  const { api, esc, money, date, avatar, widget, hide, bindSearch, createGrid, downloadCsv } = Lumen
  const $ = (selector) => document.querySelector(selector)
  const TIERS = ['All', 'VIP', 'Gold', 'Standard']
  const CSV_FIELDS = ['id', 'name', 'email', 'city', 'orders', 'spent', 'tier', 'joined']
  let grid = null, orders = []

  const tile = (label, value) => `<div class="col-6 col-xl-3 fade-in"><div class="stat-tile"><div class="l">${label}</div><div class="v">${value}</div></div></div>`

  const columns = [
    { key: 'name', label: 'Customer', render: (c) => `<div class="d-flex align-items-center gap-2 text-nowrap">${avatar(c.face, 'md')}<div><b>${esc(c.name)}</b><small class="text-muted d-block">${esc(c.email)}</small></div></div>` },
    { key: 'city', label: 'City', cls: hide.md },
    { key: 'orders', label: 'Orders', cls: hide.sm },
    { key: 'spent', label: 'Total spent', render: (c) => `<b>${money(c.spent)}</b>` },
    { key: 'tier', label: 'Tier', render: (c) => `<span class="tier ${esc(c.tier)}">${esc(c.tier)}</span>` },
    { key: 'joined', label: 'Joined', cls: hide.md, render: (c) => `<span class="text-nowrap">${date(c.joined)}</span>` },
  ]

  async function load() {
    const [customers, allOrders] = await Promise.all([api.getCustomers(), api.getOrders()])
    orders = allOrders
    const lifetime = customers.reduce((sum, c) => sum + c.spent, 0)
    $('#tiles').innerHTML = [
      tile('Total customers', customers.length),
      tile('VIP customers', customers.filter((c) => c.tier === 'VIP').length),
      tile('Lifetime value', money(lifetime)),
      tile('Avg. per customer', money(lifetime / customers.length)),
    ].join('')

    const count = (t) => (t === 'All' ? customers.length : customers.filter((c) => c.tier === t).length)
    $('#tier-chips').innerHTML = TIERS.map((t) => `<button class="chip ${t === 'All' ? 'active' : ''}" data-t="${t}">${t}<span class="count">${count(t)}</span></button>`).join('')

    grid = createGrid({
      el: $('#grid'), pagerEl: $('#pager'), infoEl: $('#info'), rows: customers, size: 8, sortKey: 'spent', dir: -1,
      searchKeys: ['name', 'email', 'city', 'tier', 'id'], emptyText: 'No customers match your search',
      onRowClick: showCustomer, columns,
    })
    grid.draw()
  }

  function showCustomer(c) {
    const recent = orders.filter((o) => o.customer === c.name).slice(0, 5)
    $('#cust-title').textContent = c.name
    $('#cust-body').innerHTML = `
      <div class="d-flex align-items-center gap-3 mb-4">
        ${avatar(c.face, 'xl')}
        <div><div class="fw-bold fs-5">${esc(c.name)} <span class="tier ${esc(c.tier)} ms-1">${esc(c.tier)}</span></div>
          <div class="text-muted">${esc(c.email)} · ${esc(c.city)}</div></div>
      </div>
      <div class="row g-3 mb-4">
        <div class="col-4"><div class="stat-tile"><div class="l">Orders</div><div class="v">${c.orders}</div></div></div>
        <div class="col-4"><div class="stat-tile"><div class="l">Spent</div><div class="v">${money(c.spent)}</div></div></div>
        <div class="col-4"><div class="stat-tile"><div class="l">Since</div><div class="v fs-6">${date(c.joined)}</div></div></div>
      </div>
      <h6 class="mb-2">Recent orders</h6>
      ${recent.length ? recent.map((o) => `<div class="d-flex justify-content-between align-items-center py-2 border-top">
        <div><b>${esc(o.id)}</b> <span class="text-muted">· ${esc(o.product)}</span></div>
        <div class="d-flex align-items-center gap-3"><b>${money(o.amount, 2)}</b><span class="badge-soft ${esc(o.statusColor)}">${esc(o.status)}</span></div></div>`).join('') : '<p class="text-muted">No orders yet.</p>'}`
    bootstrap.Modal.getOrCreateInstance($('#cust-modal')).show()
  }

  bindSearch('#page-search', (q) => grid?.setQuery(q))
  $('#tier-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip'); if (!chip || !grid) return
    $('#tier-chips .active')?.classList.remove('active'); chip.classList.add('active')
    const tier = chip.dataset.t
    grid.setFilter(tier === 'All' ? null : (c) => c.tier === tier)
  })
  $('#btn-export').addEventListener('click', () => grid && downloadCsv('customers.csv', grid.rows(), CSV_FIELDS))

  widget($('#grid'), load)
})()
