import { keystoneContext } from '@/features/keystone/context'

// What was bought in the same order, from the newest 3000 order lines. Kept for 10 minutes because every product page asks.
let cache: { at: number; baskets: string[][] } | null = null

export async function loadBaskets(now = Date.now()): Promise<string[][]> {
  if (cache && now - cache.at < 10 * 60_000) return cache.baskets
  const p = (keystoneContext.sudo() as any).prisma
  const items = await p.orderLineItem.findMany({ orderBy: { createdAt: 'desc' }, take: 3000, select: { orderId: true, productVariantId: true } })
  const variants = await p.productVariant.findMany({ where: { id: { in: [...new Set(items.map((i: any) => i.productVariantId).filter(Boolean))] } }, select: { id: true, productId: true } })
  const productOf = new Map<string, string>(variants.map((v: any) => [v.id, v.productId]))
  const byOrder = new Map<string, string[]>()
  for (const i of items) {
    const pid = productOf.get(i.productVariantId)
    if (pid && i.orderId) byOrder.set(i.orderId, [...(byOrder.get(i.orderId) ?? []), pid])
  }
  cache = { at: now, baskets: [...byOrder.values()] }
  return cache.baskets
}
