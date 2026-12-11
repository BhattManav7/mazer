// Generates src/assets/static/data/data.json (seeded -> reproducible).
// Run: npm run generate:data            (writes src/assets/static/data/data.json)
//      node scripts/generate-data.mjs <file>   (writes elsewhere, e.g. for tests)
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

let seed = 20261211
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
const int = (a, b) => Math.floor(rnd() * (b - a + 1)) + a
const pick = (arr) => arr[int(0, arr.length - 1)]
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const trend = (n, base, growth, noise) =>
  Array.from({ length: n }, (_, i) => Math.round(base * (1 + growth * i) * (1 + (rnd() - 0.5) * noise)))

const revenueCurrent = trend(12, 42000, 0.07, 0.18)
const revenuePrevious = trend(12, 36000, 0.05, 0.15)
const ordersCurrent = revenueCurrent.map(v => Math.round(v / int(58, 72)))

const customers = [
  ['Aarav Mehta', 1], ['Sofia Rossi', 2], ['Liam Carter', 3], ['Priya Nair', 4],
  ['Noah Becker', 5], ['Emma Laurent', 6], ['Kenji Tanaka', 7], ['Olivia Brooks', 8],
  ['Mateo Silva', 2], ['Hana Kim', 6], ['Lucas Meyer', 5], ['Zara Khan', 4],
  ['Ethan Wright', 3], ['Chloe Dubois', 8], ['Arjun Rao', 1], ['Mia Johansson', 6],
]
const cities = ['New York', 'Berlin', 'Mumbai', 'São Paulo', 'Tokyo', 'London', 'Toronto', 'Sydney']
const products = [
  ['Aero Run Sneakers', 'Footwear', 129], ['Nimbus Headphones', 'Electronics', 249],
  ['Terra Backpack 28L', 'Outdoor', 89], ['Lumen Desk Lamp', 'Home', 59],
  ['Pulse Smartwatch', 'Electronics', 199], ['Cedar Coffee Set', 'Home', 74],
  ['Drift Hoodie', 'Apparel', 64], ['Vista Sunglasses', 'Accessories', 95],
]
const extraProducts = [
  ['Atlas Water Bottle', 'Outdoor', 28], ['Orbit Wireless Charger', 'Electronics', 39],
  ['Loft Throw Blanket', 'Home', 49], ['Stride Trail Shoes', 'Footwear', 139],
  ['Mono Crewneck Tee', 'Apparel', 32], ['Halo Bluetooth Speaker', 'Electronics', 89],
  ['Ridge Trekking Poles', 'Outdoor', 72], ['Opal Leather Wallet', 'Accessories', 54],
]
const productIcons = { Footwear: 'bi-lightning-charge', Electronics: 'bi-headphones', Outdoor: 'bi-tree', Home: 'bi-lamp', Apparel: 'bi-bag', Accessories: 'bi-eyeglasses' }
const catalog = [...products, ...extraProducts].map(([name, category, price], i) => ({
  id: `SKU-${1001 + i}`, name, category, price, icon: productIcons[category],
  stock: i === 2 ? 6 : i === 9 ? 0 : int(14, 220), rating: +(3.8 + rnd() * 1.2).toFixed(1),
  sold: int(180, 1900), reviews: int(24, 640), trend: int(-8, 18),
}))
const statuses = [['Delivered', 'success', 50], ['Shipped', 'info', 20], ['Processing', 'warning', 15], ['Cancelled', 'danger', 8], ['Refunded', 'secondary', 7]]
const bag = statuses.flatMap(([s, , w]) => Array(w).fill(s))
const badge = Object.fromEntries(statuses.map(([s, b]) => [s, b]))
const payments = ['Visa', 'Mastercard', 'PayPal', 'Apple Pay', 'UPI']
const regions = ['North America', 'Europe', 'Asia Pacific', 'Latin America']

const orders = Array.from({ length: 64 }, (_, i) => {
  const [name, face] = pick(customers)
  const [product, category, price] = pick(products)
  const qty = int(1, 3)
  const status = pick(bag)
  const d = new Date(Date.UTC(2026, 11, 10) - i * int(3, 9) * 3600e3 * 2)
  return {
    id: `#LM-${(10482 - i).toString()}`,
    customer: name, face, product, category, qty,
    amount: +(price * qty).toFixed(2),
    status, statusColor: badge[status],
    payment: pick(payments), region: pick(regions),
    date: d.toISOString(),
  }
})

const data = {
  meta: { generatedAt: new Date('2026-12-11T00:00:00Z').toISOString(), currency: 'USD', note: 'Synthetic data – see scripts/generate-data.mjs' },
  user: { name: 'Manav R.', handle: '@manav', role: 'Store Admin', face: 1 },
  kpis: [
    { key: 'revenue',   label: 'Total Revenue',   value: revenueCurrent.reduce((a, b) => a + b, 0), prefix: '$', delta: 12.4, icon: 'bi-cash-stack',  tone: 'purple', spark: revenueCurrent },
    { key: 'orders',    label: 'Orders',          value: ordersCurrent.reduce((a, b) => a + b, 0),  delta: 8.1,  icon: 'bi-bag-check',   tone: 'blue',   spark: ordersCurrent },
    { key: 'customers', label: 'New Customers',   value: 4318, delta: 5.6,  icon: 'bi-people',      tone: 'green',  spark: trend(12, 280, 0.04, 0.3) },
    { key: 'conversion',label: 'Conversion Rate', value: 3.82, suffix: '%', decimals: 2, delta: -0.9, icon: 'bi-bullseye', tone: 'red', spark: trend(12, 36, 0.0, 0.25) },
  ],
  revenue: { labels: months, current: revenueCurrent, previous: revenuePrevious, orders: ordersCurrent },
  categories: [
    { name: 'Electronics', value: 34 }, { name: 'Apparel', value: 22 }, { name: 'Home', value: 18 },
    { name: 'Footwear', value: 15 }, { name: 'Outdoor', value: 11 },
  ],
  regions: regions.map((name, i) => ({ name, value: [5820, 4410, 3975, 1620][i], series: trend(8, 100, 0.05, 0.4) })),
  goals: [
    { label: 'Annual revenue target', value: 82, caption: '$696K of $850K', tone: 'primary' },
    { label: 'Customer retention',    value: 68, caption: '68% of 75% goal',   tone: 'success' },
    { label: 'Fulfilment SLA (<48h)', value: 91, caption: '91% on time',       tone: 'info' },
  ],
  topProducts: products.slice(0, 5).map(([name, category, price], i) => ({ name, category, price, sold: [1840, 1522, 1290, 980, 764][i], trend: [14, 9, -3, 6, 11][i] })),
  // `parts` carries bold segments explicitly, so no markup is ever stored in the data
  activity: [
    { icon: 'bi-bag-plus', tone: 'primary', parts: [{ t: 'New order ' }, { t: '#LM-10482', b: true }, { t: ' from Aarav Mehta' }], time: '2 min ago' },
    { icon: 'bi-arrow-repeat', tone: 'warning', parts: [{ t: 'Refund requested on ' }, { t: '#LM-10471', b: true }], time: '18 min ago' },
    { icon: 'bi-truck', tone: 'info', parts: [{ t: '#LM-10465', b: true }, { t: ' handed to courier' }], time: '1 hr ago' },
    { icon: 'bi-star-fill', tone: 'success', parts: [{ t: 'Nimbus Headphones got a 5★ review' }], time: '3 hr ago' },
    { icon: 'bi-exclamation-triangle', tone: 'danger', parts: [{ t: 'Low stock: Terra Backpack 28L (6 left)' }], time: 'Yesterday' },
  ],
  messages: customers.slice(0, 3).map(([name, face], i) => ({ name, face, handle: '@' + name.split(' ')[0].toLowerCase(), preview: ['Where is my parcel?', 'Can I change the size?', 'Thanks, received!'][i] })),
  products: catalog,
  customers: customers.map(([name, face], i) => {
    const mine = orders.filter(o => o.customer === name && o.status !== 'Cancelled' && o.status !== 'Refunded')
    const spent = Math.round(mine.reduce((a, o) => a + o.amount, 0))
    return {
      id: `CUS-${2001 + i}`, name, face, email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com',
      city: pick(cities), orders: orders.filter(o => o.customer === name).length, spent,
      tier: spent > 900 ? 'VIP' : spent > 450 ? 'Gold' : 'Standard',
      joined: new Date(Date.UTC(2024, int(0, 11), int(1, 28))).toISOString(),
    }
  }),
  orders,
}

const here = path.dirname(fileURLToPath(import.meta.url))
const out = path.resolve(process.argv[2] || path.join(here, '../src/assets/static/data/data.json'))
writeFileSync(out, JSON.stringify(data, null, 2))
console.log('wrote', out, `(${orders.length} orders)`)
