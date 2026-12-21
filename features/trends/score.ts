// Turns "what people type into Google and Amazon.in" into a ranked list of product ideas. Search suggestions list the
// most searched phrases first but give no volumes, so the score is only a ranking, never a count of buyers.
export type Source = 'amazon' | 'google'
export type Suggestions = { seed: string; source: Source; phrases: string[] }
export type Idea = { phrase: string; score: number; sources: Source[]; seeds: string[]; trending: boolean; sold: boolean }

const WEIGHT: Record<Source, number> = { amazon: 1.5, google: 1 } // Amazon.in suggestions come from shoppers, Google's from everyone
const clean = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
const words = (s: string) => clean(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2)

/** Stems enough to match "mugs" with "mug" */
const stem = (w: string) => w.replace(/(es|s)$/, '')

export function rank(results: Suggestions[], trendingNow: string[], shopText: string[], limit = 40): Idea[] {
  const sold = new Set(shopText.flatMap(words).map(stem))
  const trending = trendingNow.map((t) => new Set(words(t).map(stem)))
  const seeds = new Set(results.map((r) => clean(r.seed)))
  const by = new Map<string, Idea>()
  for (const { seed, source, phrases } of results) {
    phrases.forEach((raw, i) => {
      const phrase = clean(raw)
      if (!phrase || seeds.has(phrase)) return
      const idea = by.get(phrase) ?? { phrase, score: 0, sources: [], seeds: [], trending: false, sold: false }
      idea.score += (10 - Math.min(i, 9)) * WEIGHT[source]
      if (!idea.sources.includes(source)) idea.sources.push(source)
      if (!idea.seeds.includes(seed)) idea.seeds.push(seed)
      by.set(phrase, idea)
    })
  }
  for (const idea of by.values()) {
    const w = words(idea.phrase).map(stem)
    // On the trending feed when every word of one trending search is in the phrase (or the reverse)
    idea.trending = trending.some((t) => t.size > 0 && ([...t].every((x) => w.includes(x)) || w.every((x) => t.has(x))))
    if (idea.trending) idea.score += 15
    // "Already sold" when half or more of the phrase's words appear in the shop's product titles and tags
    idea.sold = w.length > 0 && w.filter((x) => sold.has(x)).length / w.length >= 0.5
  }
  return [...by.values()].sort((a, b) => b.score - a.score).slice(0, limit)
}
