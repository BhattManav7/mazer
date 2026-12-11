/** products.js – the Products page: category chips, search, five sort modes, stock flags. */
;(function () {
  const { api, esc, money, empty, stars, widget, bindSearch } = Lumen
  const $ = (selector) => document.querySelector(selector)
  const state = { all: [], category: 'All', query: '', sort: 'sold' }

  const SORTERS = {
    sold: (a, b) => b.sold - a.sold,
    rating: (a, b) => b.rating - a.rating,
    stock: (a, b) => a.stock - b.stock,
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
  }
  const LOW_STOCK = 10

  const stockFlag = (p) =>
    p.stock === 0 ? '<span class="badge-soft danger stock-flag">Out of stock</span>'
      : p.stock <= LOW_STOCK ? `<span class="badge-soft warning stock-flag">Only ${p.stock} left</span>` : ''

  const card = (p) => `
    <div class="col-12 col-sm-6 col-xl-4 col-xxl-3 fade-in"><div class="card product-card">
      <div class="thumb">${stockFlag(p)}<i class="bi ${esc(p.icon)}"></i></div>
      <div class="card-body">
        <small class="text-muted">${esc(p.category)} · ${esc(p.id)}</small>
        <h5 class="mb-1 mt-1">${esc(p.name)}</h5>
        <div class="mb-3"><span class="stars">${stars(p.rating)}</span> <small class="text-muted">${p.rating} (${p.reviews})</small></div>
        <div class="d-flex justify-content-between align-items-end">
          <div class="fs-4 fw-bold">${money(p.price)}</div>
          <div class="text-end"><small class="text-muted d-block">${p.sold.toLocaleString()} sold</small>
            <small class="${p.trend >= 0 ? 'text-success' : 'text-danger'}"><i class="bi bi-caret-${p.trend >= 0 ? 'up' : 'down'}-fill"></i> ${Math.abs(p.trend)}%</small></div>
        </div>
      </div></div></div>`

  function draw() {
    const q = state.query.trim().toLowerCase()
    const items = state.all
      .filter((p) => (state.category === 'All' || p.category === state.category) && (!q || `${p.name} ${p.category} ${p.id}`.toLowerCase().includes(q)))
      .sort(SORTERS[state.sort])
    if (!items.length) return empty($('#grid'), 'No products match your search', 'bi-search')
    $('#grid').innerHTML = items.map(card).join('')
  }

  async function load() {
    state.all = await api.getProducts()
    const categories = ['All', ...new Set(state.all.map((p) => p.category))]
    const count = (c) => (c === 'All' ? state.all.length : state.all.filter((p) => p.category === c).length)
    $('#cat-chips').innerHTML = categories.map((c) => `<button class="chip ${c === 'All' ? 'active' : ''}" data-c="${esc(c)}">${esc(c)}<span class="count">${count(c)}</span></button>`).join('')
    draw()
  }

  bindSearch('#page-search', (q) => { state.query = q; draw() })
  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; draw() })
  $('#cat-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip'); if (!chip) return
    $('#cat-chips .active')?.classList.remove('active'); chip.classList.add('active')
    state.category = chip.dataset.c; draw()
  })

  widget($('#grid'), load)
})()
