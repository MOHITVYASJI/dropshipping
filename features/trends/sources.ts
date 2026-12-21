import type { Source, Suggestions } from './score'

// Free public endpoints, no keys. Each call may fail (blocked network, format change): the page shows which sources worked.
export const SEEDS = [
  'custom t-shirt', 'couple t-shirt', 'oversized t-shirt', 'personalised mug', 'photo mug', 'personalised gift', 'birthday gift for', 'anniversary gift',
  'led photo lamp', 'customised cushion', 'name keychain', 'phone case', 'hoodie', 'smart watch', 'wireless earbuds', 'led strip lights',
  'kitchen gadgets', 'pet accessories', 'home decor', 'minimalist jewellery', 'wall art', 'sketch portrait',
]

const get = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; ShopeeasyTrends/1.0)' } })
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
  return res
}
const list = (body: unknown): string[] => (Array.isArray(body) && Array.isArray(body[1]) ? body[1].filter((x): x is string => typeof x === 'string') : [])

const URLS: Record<Source, (q: string) => string> = {
  google: (q) => `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=in&q=${encodeURIComponent(q)}`,
  // mkt=44571 is the Amazon.in marketplace
  amazon: (q) => `https://completion.amazon.com/search/complete?search-alias=aps&client=amazon-search-ui&mkt=44571&q=${encodeURIComponent(q)}`,
}

/** Searches Google's trending feed for India lists (news and shopping), as plain text */
export async function trendingNow(): Promise<string[]> {
  const xml = await (await get('https://trends.google.com/trending/rss?geo=IN')).text()
  return [...xml.matchAll(/<item>[\s\S]*?<title>([^<]+)<\/title>/g)].map((m) => m[1]!.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'"))
}

/** What each source suggests for each seed; `failed` lists the sources that returned nothing at all */
export async function suggestions(seeds: string[]) {
  const jobs = seeds.flatMap((seed) => (['amazon', 'google'] as Source[]).map((source) => ({ seed, source })))
  const out: Suggestions[] = []
  const errors = new Map<Source, string>()
  let next = 0
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < jobs.length) {
        const { seed, source } = jobs[next++]!
        try {
          out.push({ seed, source, phrases: list(await (await get(URLS[source](seed))).json()) })
        } catch (e) {
          errors.set(source, e instanceof Error ? e.message : String(e))
        }
      }
    }),
  )
  const worked = new Set(out.filter((o) => o.phrases.length).map((o) => o.source))
  return { results: out, failed: (['amazon', 'google'] as Source[]).filter((s) => !worked.has(s)).map((s) => `${s}: ${errors.get(s) ?? 'no suggestions came back'}`) }
}
