// Supplier product push: one JSON/CSV shape for any supplier platform. New items become DRAFT products (never published
// automatically); a repeat push of the same supplier+sku updates only price and stock. Images are stored as the supplier's URL.
import { createHash } from 'node:crypto'

export type Item = { supplier: string; sku: string; title: string; price: number; mrp?: number; stock: number; description: string; images: string[]; tags: string[]; category: string }

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const list = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[|,]/) : []).map(str).filter(Boolean)

export function parseItems(raw: unknown): { items: Item[]; errors: string[] } {
  const rows = Array.isArray(raw) ? raw : []
  const items: Item[] = []
  const errors: string[] = []
  rows.slice(0, 200).forEach((r: any, i) => {
    const price = Number(r?.price)
    const mrp = r?.mrp === undefined || r?.mrp === '' ? undefined : Number(r.mrp)
    const bad = !str(r?.sku) ? 'sku missing' : !str(r?.title) ? 'title missing' : !(price > 0) ? 'price must be above 0' : mrp !== undefined && !(mrp >= price) ? 'mrp must be at least price' : ''
    if (bad) return void errors.push(`row ${i + 1}: ${bad}`)
    items.push({
      supplier: str(r.supplier) || 'supplier', sku: str(r.sku), title: str(r.title), price, mrp,
      stock: Math.max(0, Math.floor(Number(r.stock) || 0)), description: str(r.description),
      images: list(r.images).filter((u) => /^https?:\/\//i.test(u)).slice(0, 8), tags: list(r.tags).slice(0, 10), category: str(r.category),
    })
  })
  return { items, errors }
}

// RFC 4180 subset: quoted fields, doubled quotes, commas and newlines inside quotes. First row is the header.
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()))
  if (!head) return []
  const keys = head.map((h) => h.trim().toLowerCase())
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])))
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
const doc = (t: string) => (t || ' ').split(/\n+/).map((p) => ({ type: 'paragraph', children: [{ text: p }] }))

export async function pushItems(prisma: any, items: Item[]) {
  const [region, currency] = await Promise.all([prisma.region.findFirst({ where: { code: 'in' } }), prisma.currency.findFirst({ where: { code: 'inr' } })])
  let created = 0, updated = 0
  for (const it of items) {
    const externalId = `${it.supplier}:${it.sku}`
    const paise = Math.round(it.price * 100), compare = it.mrp ? Math.round(it.mrp * 100) : null
    const old = await prisma.product.findFirst({ where: { externalId }, select: { id: true, productVariants: { select: { id: true, prices: { select: { id: true } } } } } })
    if (old) {
      const v = old.productVariants[0]
      if (v) {
        await prisma.productVariant.update({ where: { id: v.id }, data: { inventoryQuantity: it.stock } })
        if (v.prices[0]) await prisma.moneyAmount.update({ where: { id: v.prices[0].id }, data: { amount: paise, compareAmount: compare } })
      }
      updated++
      continue
    }
    const tags = []
    for (const value of it.tags) tags.push((await prisma.productTag.findFirst({ where: { value } })) ?? (await prisma.productTag.create({ data: { value } })))
    const col = it.category && (await prisma.productCollection.findFirst({ where: { handle: slug(it.category) } }) ?? (await prisma.productCollection.create({ data: { title: it.category, handle: slug(it.category) } })))
    await prisma.product.create({
      data: {
        title: it.title, handle: `${slug(it.title)}-${createHash('sha1').update(externalId).digest('hex').slice(0, 5)}`, externalId, status: 'draft',
        sellerName: it.supplier, description: doc(it.description),
        productVariants: { create: { title: 'Default', sku: it.sku, inventoryQuantity: it.stock, allowBackorder: false, manageInventory: true, prices: { create: { amount: paise, compareAmount: compare, regionId: region?.id, currencyId: currency?.id } } } },
        productImages: { create: it.images.map((imagePath, order) => ({ imagePath, altText: it.title, order })) },
        productTags: { connect: tags.map((t: any) => ({ id: t.id })) },
        ...(col && { productCollections: { connect: [{ id: col.id }] } }),
      },
    })
    created++
  }
  return { created, updated }
}
