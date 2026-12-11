// Data integrity tests – run with `npm test` (Node's built-in runner, no dependencies).
// They protect the contract between data.json, the generator and every page that reads it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const dataFile = path.join(root, 'src/assets/static/data/data.json')
const data = JSON.parse(readFileSync(dataFile, 'utf8'))

test('data.json is exactly what the seeded generator produces', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'lumen-'))
  try {
    const out = path.join(dir, 'data.json')
    execFileSync(process.execPath, [path.join(root, 'scripts/generate-data.mjs'), out], { stdio: 'ignore' })
    // Git on Windows may check files out with CRLF line endings, so compare content, not line endings.
    const normalize = (file) => readFileSync(file, 'utf8').split(String.fromCharCode(13, 10)).join(String.fromCharCode(10))
    assert.ok(normalize(out) === normalize(dataFile), 'data.json is stale or hand-edited; run `npm run generate:data`')
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('every resource the API layer asks for exists', () => {
  const keys = ['user', 'kpis', 'revenue', 'categories', 'regions', 'goals', 'topProducts', 'activity', 'messages', 'orders', 'products', 'customers', 'meta']
  for (const key of keys) assert.ok(key in data, `missing key: ${key}`)
})

test('revenue series line up', () => {
  const { labels, current, previous, orders } = data.revenue
  for (const series of [current, previous, orders]) assert.equal(series.length, labels.length)
  assert.equal(labels.length, 12)
})

test('KPIs carry what the dashboard renders', () => {
  for (const k of data.kpis) {
    assert.ok(k.key && k.label && k.icon && k.tone, `incomplete KPI ${k.key}`)
    assert.equal(typeof k.value, 'number'); assert.equal(typeof k.delta, 'number')
    assert.ok(k.spark.length > 1, `KPI ${k.key} needs a sparkline`)
  }
})

test('orders are unique, consistent with the catalogue, and priced correctly', () => {
  const ids = new Set(data.orders.map((o) => o.id))
  assert.equal(ids.size, data.orders.length, 'duplicate order ids')
  const price = new Map(data.products.map((p) => [p.name, p]))
  for (const o of data.orders) {
    const product = price.get(o.product)
    assert.ok(product, `order ${o.id} references unknown product ${o.product}`)
    assert.equal(product.category, o.category)
    assert.equal(o.amount, +(product.price * o.qty).toFixed(2), `order ${o.id} amount`)
    assert.ok(['success', 'info', 'warning', 'danger', 'secondary'].includes(o.statusColor))
  }
})

test('customer totals are derived from their orders', () => {
  const dead = new Set(['Cancelled', 'Refunded'])
  for (const c of data.customers) {
    const mine = data.orders.filter((o) => o.customer === c.name)
    assert.equal(c.orders, mine.length, `${c.name} order count`)
    assert.equal(c.spent, Math.round(mine.filter((o) => !dead.has(o.status)).reduce((sum, o) => sum + o.amount, 0)), `${c.name} spent`)
    assert.equal(c.tier, c.spent > 900 ? 'VIP' : c.spent > 450 ? 'Gold' : 'Standard', `${c.name} tier`)
  }
  assert.equal(new Set(data.customers.map((c) => c.id)).size, data.customers.length)
})

test('product catalogue is sane and contains stock edge cases for the UI', () => {
  for (const p of data.products) {
    assert.ok(p.price > 0 && p.rating >= 1 && p.rating <= 5 && p.stock >= 0, `product ${p.id}`)
  }
  assert.ok(data.products.some((p) => p.stock === 0), 'no out-of-stock product to exercise the UI')
  assert.ok(data.products.some((p) => p.stock > 0 && p.stock <= 10), 'no low-stock product to exercise the UI')
})

test('activity text is structured data, never markup', () => {
  for (const item of data.activity) {
    assert.ok(Array.isArray(item.parts) && item.parts.length > 0)
    for (const part of item.parts) {
      assert.equal(typeof part.t, 'string')
      assert.ok(!/[<>]/.test(part.t), `markup found in activity text: ${part.t}`)
    }
  }
})

test('avatars referenced by the data exist (faces 1-8)', () => {
  const faces = [data.user.face, ...data.messages.map((m) => m.face), ...data.customers.map((c) => c.face), ...data.orders.map((o) => o.face)]
  for (const f of faces) assert.ok(Number.isInteger(f) && f >= 1 && f <= 8, `face ${f}`)
})
