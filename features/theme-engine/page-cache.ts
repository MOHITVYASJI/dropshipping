// Visitors get the last rendered copy of a page at once, and the page is rebuilt in the background when the copy is
// older than FRESH_MS. A small free server (0.1 CPU) needs seconds to render one page; this makes most clicks instant.
// shortcut: in-memory, per server process, at most MAX_PAGES copies; a shared cache is only needed with several servers.
export type Snapshot = { at: number; status: number; type: string; body: string }

const FRESH_MS = 10_000
const STALE_MS = 5 * 60_000
const MAX_PAGES = 150

const pages = new Map<string, Snapshot>()
const rebuilding = new Set<string>()

/** `render` makes a fresh copy; `now` is injectable for tests. Returns the copy to send and where it came from. */
export async function cachedPage(key: string, render: () => Promise<Snapshot | null>, now = Date.now()) {
  const hit = pages.get(key)
  if (hit && now - hit.at < FRESH_MS) return { page: hit, from: 'hit' as const }
  if (hit && now - hit.at < STALE_MS) {
    if (!rebuilding.has(key)) {
      rebuilding.add(key)
      void render()
        .then((fresh) => (fresh ? store(key, fresh) : pages.delete(key)))
        .catch(() => pages.delete(key))
        .finally(() => rebuilding.delete(key))
    }
    return { page: hit, from: 'stale' as const }
  }
  const fresh = await render()
  if (fresh) store(key, fresh)
  return { page: fresh, from: 'miss' as const }
}

function store(key: string, page: Snapshot) {
  pages.delete(key)
  pages.set(key, page)
  if (pages.size > MAX_PAGES) pages.delete(pages.keys().next().value!)
}

export const clearPageCache = () => pages.clear()
