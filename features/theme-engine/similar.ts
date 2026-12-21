// "You may also like": the products most like this one. A shared collection counts most, then the same brand,
// then each shared tag; products often bought in the same order as this one come first; products with no match still fill the row (newest first, as the catalog is ordered).
type Item = { id: string; vendor: string; tags: string[]; collectionHandles: string[] }

export function similarProducts<T extends Item>(all: T[], product: Item, limit = 12, together = new Map<string, number>()): T[] {
  const tags = new Set(product.tags)
  const collections = new Set(product.collectionHandles)
  const score = (p: T) =>
    3 * p.collectionHandles.filter((c) => collections.has(c)).length + (product.vendor && p.vendor === product.vendor ? 2 : 0) + p.tags.filter((t) => tags.has(t)).length + 4 * (together.get(p.id) ?? 0)
  return all
    .filter((p) => p.id !== product.id)
    .map((p, order) => ({ p, s: score(p), order }))
    .sort((a, b) => b.s - a.s || a.order - b.order) // equal scores keep the catalog's newest-first order
    .slice(0, limit)
    .map((x) => x.p)
}
