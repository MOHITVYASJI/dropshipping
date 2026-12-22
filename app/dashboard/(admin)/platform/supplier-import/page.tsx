import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { parseCsv, parseItems, pushItems } from '@/features/supplier/push'

export const dynamic = 'force-dynamic'

async function staff() {
  const h = await headers()
  const context = await keystoneContext.withRequest({ headers: { cookie: h.get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  return permissions.canManageProducts({ session: context.session } as any)
}

async function upload(form: FormData) {
  'use server'
  if (!(await staff())) return
  const file = form.get('file')
  const text = file instanceof File ? (await file.text()).slice(0, 2_000_000) : ''
  const supplier = String(form.get('supplier') || '').trim()
  const rows = parseCsv(text).map((r) => ({ ...r, supplier: r.supplier || supplier }))
  const { items, errors } = parseItems(rows)
  const { created, updated } = await pushItems((keystoneContext.sudo() as any).prisma, items)
  redirect(`?created=${created}&updated=${updated}&errors=${encodeURIComponent(errors.slice(0, 5).join('; '))}`)
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  if (!(await staff())) return <div className="p-8">You do not have access to Supplier import.</div>
  const q = await searchParams
  const keySet = (process.env.SUPPLIER_PUSH_KEY ?? '').length >= 16
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-8">
      <h1 className="text-2xl font-bold">Supplier import</h1>
      <p className="text-sm text-muted-foreground">Products from any supplier land here as <b>drafts</b>. Check price and photos, then publish from Products. Pushing the same supplier and SKU again updates only price and stock.</p>
      {q.created !== undefined && <div className="rounded-lg border bg-green-50 p-3 text-sm">Added {q.created}, updated {q.updated}.{q.errors ? ` Skipped: ${q.errors}` : ''}</div>}
      <form action={upload} className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">1. Upload a CSV</h2>
        <p className="text-xs text-muted-foreground">Columns: sku, title, price, mrp, stock, description, images (URLs separated by |), tags (comma separated), category. Max 200 rows per file.</p>
        <input name="supplier" placeholder="Supplier name, e.g. dropshipindia" className="w-full rounded border p-2 text-sm" />
        <input name="file" type="file" accept=".csv,text/csv" required className="text-sm" />
        <button className="rounded bg-black px-4 py-2 text-sm text-white">Import as drafts</button>
      </form>
      <section className="space-y-2 rounded-xl border p-4 text-sm">
        <h2 className="font-semibold">2. Push from another platform</h2>
        <p>{keySet ? 'Key is set.' : 'Not active yet: add an environment variable SUPPLIER_PUSH_KEY (16+ random characters) in Render.'} Any tool that can send a webhook (Zapier, Make, n8n, a supplier panel) can POST here with the header <code>Authorization: Bearer YOUR_KEY</code>:</p>
        <pre className="overflow-x-auto rounded bg-muted p-3 text-xs">{`POST /api/supplier/push
{"products":[{"supplier":"dropshipindia","sku":"DI-101","title":"Photo Mug 325ml","price":299,"mrp":499,"stock":50,
  "description":"...","images":["https://.../a.jpg"],"tags":["photo mug"],"category":"Mugs"}]}`}</pre>
        <p className="text-xs text-muted-foreground">Images are used from the supplier&apos;s link. Use them only if the supplier allows it, and replace them with your own photos when you can.</p>
      </section>
    </div>
  )
}
