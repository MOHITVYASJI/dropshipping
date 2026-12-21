import { headers } from 'next/headers'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { rank } from '@/features/trends/score'
import { SEEDS, suggestions, trendingNow } from '@/features/trends/sources'

export const dynamic = 'force-dynamic'

// Six hours: the sources change slowly and every refresh is ~45 outside requests
const cache = new Map<string, { at: number; data: Awaited<ReturnType<typeof load>> }>()
async function load(seeds: string[]) {
  const [s, trending] = await Promise.all([suggestions(seeds), trendingNow().catch((e) => (console.error('[trends]', e), null))])
  return { ...s, trending }
}

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; refresh?: string }> }) {
  const { q = '', refresh } = await searchParams
  const h = await headers()
  const context = await keystoneContext.withRequest({ headers: { cookie: h.get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  if (!permissions.canManageProducts({ session: context.session } as any)) return <div className="p-8">You do not have access to Trends.</div>

  const topic = q.trim().slice(0, 60)
  const seeds = topic ? [topic, ...SEEDS] : SEEDS
  const hit = cache.get(topic)
  const data = hit && !refresh && Date.now() - hit.at < 6 * 3600_000 ? hit.data : await load(seeds)
  if (!hit || data !== hit.data) cache.set(topic, { at: Date.now(), data })

  const p = (keystoneContext.sudo() as any).prisma
  const mine = await p.product.findMany({ where: { status: 'published' }, select: { title: true, productTags: { select: { value: true } } }, take: 500 }).catch(() => [])
  const shopText = mine.flatMap((x: any) => [x.title, ...(x.productTags ?? []).map((t: any) => t.value)])
  const ideas = rank(data.results, data.trending ?? [], shopText)
  const link = (phrase: string) => `https://trends.google.com/trends/explore?geo=IN&q=${encodeURIComponent(phrase)}`

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold">Trends: what to sell next</h1>
        <p className="text-sm text-muted-foreground">
          What people in India type into Google and Amazon.in right now, ranked. It shows what shoppers look for, not how many there are: check a phrase&apos;s size with the Google Trends link before you stock it.
        </p>
      </div>
      <form className="flex flex-wrap gap-2" action="/dashboard/platform/trends">
        <input name="q" defaultValue={topic} placeholder="Check your own idea, e.g. bamboo bottle" className="min-w-[240px] flex-1 rounded-md border px-3 py-2 text-sm" />
        <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Check</button>
        <button name="refresh" value="1" className="rounded-md border px-4 py-2 text-sm">Refresh</button>
      </form>
      {data.failed.length > 0 && (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Some sources did not answer, so the list is thinner: {data.failed.join('; ')}</p>
      )}
      <section className="rounded-xl border p-4">
        <h2 className="font-semibold">Ideas to list</h2>
        <p className="mb-3 text-xs text-muted-foreground">Score: higher when the phrase is near the top of suggestions, and when both Amazon.in and Google suggest it. &quot;Trending&quot; = it matches a search on Google&apos;s India trending list today.</p>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-3 font-medium">Search phrase</th><th className="pr-3 font-medium">Score</th><th className="pr-3 font-medium">Seen on</th><th className="pr-3 font-medium">In your shop</th><th className="font-medium">Size</th></tr></thead>
          <tbody>
            {ideas.length ? ideas.map((i) => (
              <tr key={i.phrase} className="border-t">
                <td className="py-1.5 pr-3">{i.phrase}{i.trending && <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-700">Trending</span>}</td>
                <td className="pr-3">{Math.round(i.score)}</td>
                <td className="pr-3">{i.sources.map((s) => (s === 'amazon' ? 'Amazon.in' : 'Google')).join(' + ')}</td>
                <td className="pr-3">{i.sold ? 'Have it' : <b className="text-emerald-700">Not yet</b>}</td>
                <td><a className="text-primary underline" href={link(i.phrase)} target="_blank" rel="noreferrer">Google Trends</a></td>
              </tr>
            )) : <tr><td colSpan={5} className="py-3 text-muted-foreground">No data came back. Try Refresh in a minute.</td></tr>}
          </tbody>
        </table>
      </section>
      <section className="rounded-xl border p-4">
        <h2 className="font-semibold">Trending on Google India today</h2>
        <p className="mb-2 text-xs text-muted-foreground">General searches, mostly news. Look for festivals, sports and viral things you can print or gift.</p>
        {data.trending ? <p className="text-sm">{data.trending.slice(0, 25).join(' · ')}</p> : <p className="text-sm text-muted-foreground">The trending feed could not be reached.</p>}
      </section>
      <p className="text-xs text-muted-foreground">Your own numbers (views, cart, searches with no result, bought together) are in Insights. Price and market size need a paid tool; none of the free sources give them honestly.</p>
    </div>
  )
}
