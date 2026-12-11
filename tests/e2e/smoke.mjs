// Browser smoke test: drives the BUILT app (npm run build && npm run preview) in real Chrome.
//   npm run test:e2e                      (expects http://localhost:4173)
//   BASE_URL=... CHROME_PATH=... npm run test:e2e
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const BASE = process.env.BASE_URL || 'http://localhost:4173/'
const CHROME = process.env.CHROME_PATH || undefined
const browser = await chromium.launch(CHROME ? { executablePath: CHROME } : { channel: 'chrome' })
const problems = []
let passed = 0

async function check(name, fn) {
  try { await fn(); passed++; console.log('  ok  ', name) } catch (e) { problems.push(name); console.log('  FAIL', name, '\n      ', e.message.split('\n')[0]) }
}
async function open(url, { width = 1440, height = 900, storage = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true })
  await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, { theme: 'light', ...storage })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(`${url}: ${e.message}`))
  await page.goto(BASE + url); await page.waitForTimeout(3200)
  return page
}
const count = (p, sel) => p.$$eval(sel, (e) => e.length)
const text = async (p, sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ').trim()

await check('dashboard renders KPIs, charts and a paginated orders table', async () => {
  const p = await open('index.html')
  assert.equal(await count(p, '#kpi-row .kpi'), 4)
  assert.equal(await count(p, '#kpi-row .apexcharts-canvas'), 4)
  assert.equal(await count(p, '#chart-categories .apexcharts-pie-area'), 5)
  assert.equal(await text(p, '#orders-info'), 'Showing 1–8 of 64 orders')
})
await check('dashboard revenue chart switches Area/Bar and 6M/12M', async () => {
  const p = await open('index.html')
  await p.click('#type-toggle [data-type="bar"]'); await p.waitForTimeout(1200)
  assert.equal(await count(p, '#chart-revenue .apexcharts-bar-area'), 24)
  await p.click('#range-toggle [data-range="6"]'); await p.waitForTimeout(1200)
  assert.equal(await count(p, '#chart-revenue .apexcharts-bar-area'), 12)
})
await check('dashboard orders table: search, filter, sort, page', async () => {
  const p = await open('index.html')
  await p.fill('#orders-search', 'hoodie'); await p.waitForTimeout(500)
  assert.match(await text(p, '#orders-info'), /of \d+ orders/)
  await p.fill('#orders-search', ''); await p.selectOption('#orders-status', 'Cancelled'); await p.waitForTimeout(200)
  assert.equal(await text(p, '#orders-info'), 'Showing 1–7 of 7 orders')
  await p.selectOption('#orders-status', ''); await p.click('th[data-key="amount"]'); await p.waitForTimeout(200)
  assert.equal(await text(p, '#orders-table tbody tr td:nth-child(5)'), '$59.00')
})
await check('orders page: chips, modal and CSV export', async () => {
  const p = await open('orders.html')
  assert.equal(await text(p, '#info'), 'Showing 1–12 of 64')
  await p.click('#status-chips [data-s="Cancelled"]'); assert.equal(await text(p, '#info'), 'Showing 1–7 of 7')
  await p.click('#status-chips [data-s="All"]'); await p.click('#grid tbody tr'); await p.waitForTimeout(700)
  assert.ok(await p.isVisible('#order-modal .modal-body dl'))
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btn-export')])
  assert.equal(dl.suggestedFilename(), 'orders.csv')
})
await check('products page: 16 cards, category filter, sort', async () => {
  const p = await open('products.html')
  assert.equal(await count(p, '#grid .product-card'), 16)
  await p.click('#cat-chips [data-c="Electronics"]'); assert.equal(await count(p, '#grid .product-card'), 4)
  await p.selectOption('#sort', 'price-asc'); assert.equal(await text(p, '#grid .product-card h5'), 'Orbit Wireless Charger')
})
await check('customers page: tiles, tier filter, modal', async () => {
  const p = await open('customers.html')
  assert.equal(await count(p, '#tiles .stat-tile'), 4)
  await p.click('#tier-chips [data-t="VIP"]'); assert.equal(await text(p, '#info'), 'Showing 1–7 of 7')
  await p.click('#grid tbody tr'); await p.waitForTimeout(700)
  assert.ok(await p.isVisible('#cust-modal .modal-body'))
})
await check('settings: accent persists to the dashboard, profile validates', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const p = await ctx.newPage(); await p.goto(BASE + 'settings.html'); await p.waitForTimeout(2500)
  await p.click('#swatches [data-n="sunset"]')
  await p.fill('#p-email', 'nope'); await p.click('#profile-form button[type=submit]')
  assert.equal(await count(p, '#profile-form :invalid'), 1)
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(2500)
  assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--lm-accent').trim()), '#f26a1b')
  await ctx.close()
})
await check('a real API base URL is honoured (network intercepted)', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const calls = new Set()
  await ctx.route('https://fake.api/**', (route) => { calls.add(new URL(route.request().url()).pathname); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }) })
  await ctx.addInitScript(() => localStorage.setItem('lumen.apiBase', 'https://fake.api'))
  const p = await ctx.newPage(); await p.goto(BASE + 'orders.html'); await p.waitForTimeout(2500)
  assert.ok(calls.has('/orders'), 'orders page did not call GET /orders')
  await ctx.close()
})
await check('a failed data load shows an error with a working Retry', async () => {
  const ctx = await browser.newContext(); let fail = true
  await ctx.route('**/assets/static/data/data.json', (r) => (fail ? r.fulfill({ status: 500, body: 'x' }) : r.continue()))
  const p = await ctx.newPage(); await p.goto(BASE + 'products.html'); await p.waitForTimeout(2500)
  assert.equal(await count(p, '#grid button'), 1)
  fail = false; await p.click('#grid button'); await p.waitForTimeout(2500)
  assert.equal(await count(p, '#grid .product-card'), 16)
  await ctx.close()
})
await check('no page scrolls sideways on a 360px phone', async () => {
  for (const page of ['index', 'orders', 'products', 'customers', 'settings']) {
    const p = await open(page + '.html', { width: 360, height: 740 })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${page} overflows`)
  }
})

await browser.close()
console.log(`\n${passed} passed, ${problems.length} problem(s)`)
if (problems.length) { console.log(problems.join('\n')); process.exit(1) }
