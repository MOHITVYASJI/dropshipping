// Bazzimar AI: understands a shopping question (English or Hinglish), picks real products from the catalog and writes
// the answer. Works with fixed rules on its own; with AI_API_KEY set, a hosted language model writes the answer.
// shortcut: the rules read Latin script only (not Devanagari); the language model handles other scripts.
import type { Product } from '@/features/theme-engine/sdk'

const WHO: [string, RegExp, string[]][] = [
  ['sister', /\b(sister|sis|behan|behen|bahan|bahen|didi)\b/, ['jewel', 'personalised', 'mug', 'art', 'decor', 'gift']],
  ['mother', /\b(mother|mom|mum|mummy|maa|mother's)\b/, ['personalised', 'decor', 'jewel', 'mug', 'art', 'gift']],
  ['wife', /\b(wife|girlfriend|gf|biwi|patni)\b/, ['jewel', 'personalised', 'gift', 'decor', 'art']],
  ['brother', /\b(brother|bro|bhai|bhaiya)\b/, ['t-shirt', 'wallet', 'earbuds', 'phone', 'mug']],
  ['father', /\b(father|dad|papa|pitaji)\b/, ['wallet', 'mug', 't-shirt', 'personalised']],
  ['husband', /\b(husband|boyfriend|bf|pati)\b/, ['wallet', 't-shirt', 'earbuds', 'personalised']],
  ['friend', /\b(friend|dost|yaar|saheli)\b/, ['mug', 't-shirt', 'gadget', 'gift', 'art']],
  ['child', /\b(kid|kids|child|baccha|bache|son|daughter|beta|beti)\b/, ['art', 'toy', 'mug', 'gift']],
]
const HER = ['sister', 'mother', 'wife']
const HIM = ['brother', 'father', 'husband']

const WHAT: [RegExp, string[]][] = [
  [/\b(t[- ]?shirts?|tees?|hoodies?|polo)\b/, ['t-shirt', 'tshirt', 'tee', 'hoodie', 'polo']],
  [/\b(mugs?|cups?|coffee|bottles?|drinkware)\b/, ['mug', 'cup', 'bottle', 'drinkware']],
  [/\b(phones?|mobile|earbuds?|earphones?|headphones?|charger|gadgets?|electronics?)\b/, ['phone', 'earbud', 'charger', 'gadget', 'headphone']],
  [/\b(jewel(le)?ry|earrings?|necklace|bracelet|ring)\b/, ['jewel', 'earring', 'necklace', 'bracelet']],
  [/\b(art|painting|portrait|sketch|drawing|handmade)\b/, ['art', 'portrait', 'painting', 'sketch', 'handmade']],
  [/\b(decor|lamps?|lights?|lighting)\b/, ['decor', 'lamp', 'light']],
  [/\b(wallets?|purse)\b/, ['wallet', 'purse']],
  [/\b(kurtas?|kurtis?|dress|saree)\b/, ['kurta', 'kurti', 'dress', 'saree']],
]

const HELP: [RegExp, string, string][] = [
  [/\b(track|where is my order|my order|order status|order kaha)\b/, 'You can see your order and its status in your account: /account', 'Apna order aur uska status account me dekh sakte ho: /account'],
  [/\b(return|refund|exchange|replace|wapas)\b/, 'Returns and refunds are explained here: /policies/returns', 'Return aur refund ki jaankari yahan hai: /policies/returns'],
  [/\b(deliver|delivery|shipping|kab aayega|kitne din)\b/, 'Delivery details are here: /policies/shipping', 'Delivery ki jaankari yahan hai: /policies/shipping'],
  [/\b(cod|cash on delivery|payment|pay|upi)\b/, 'Cash on Delivery is available. You choose the payment method at checkout.', 'Cash on Delivery available hai. Payment ka tarika checkout pr chunte ho.'],
  [/\b(contact|whatsapp|customer care|support|complaint|shikayat)\b/, 'Our team can help you here: /customer-service', 'Hamari team yahan madad karegi: /customer-service'],
]

export type Wish = { who?: string; occasion?: string; min?: number; max?: number; terms: string[]; boosts: string[]; hinglish: boolean }

const num = (n: string, k?: string) => Number(n.replace(/,/g, '')) * (k ? 1000 : 1)

/** Reads the conversation oldest first, so a later message ("under 500") adds to what was said before */
export function understand(messages: string[]): Wish {
  const wish: Wish = { terms: [], boosts: [], hinglish: false }
  for (const message of messages) {
    const t = ' ' + message.toLowerCase().replace(/\d+\s*(years?|yrs?|saal|sal)\b( old)?/g, ' ') + ' '
    const who = WHO.find(([, re]) => re.test(t))
    if (who) { wish.who = who[0]; wish.boosts = who[2] }
    wish.occasion = t.match(/\b(birthday|bday|janamdin|anniversary|wedding|shaadi|shadi|rakhi|raksha bandhan|diwali|valentine)/)?.[1] ?? wish.occasion
    const terms = WHAT.filter(([re]) => re.test(t)).flatMap(([, words]) => words)
    if (terms.length) wish.terms = terms
    const max = t.match(/(?:under|below|less than|upto|up to|within|max|budget|₹|rs\.?|inr)\D{0,8}?(\d[\d,]*)\s*(k\b)?/) ?? t.match(/(\d[\d,]*)\s*(k)?\s*(?:rs\b|rupees?|rupaye|rupay|₹)?\s*(?:tak|ke andar|se kam|ke under|under|budget)/)
    const min = t.match(/(?:above|more than|over)\s*(?:₹|rs\.?)?\s*(\d[\d,]*)\s*(k\b)?/) ?? t.match(/(\d[\d,]*)\s*(k)?\s*(?:se zyada|se jyada|se upar)/)
    if (min) { wish.min = num(min[1]!, min[2]); wish.max = undefined }
    else if (max) { wish.max = num(max[1]!, max[2]); wish.min = undefined }
    if (/\b(hai|hain|kya|mujhe|meri|mera|mere|ke|ki|ko|chahiye|liye|tak|sakte|sakta|du|doon|dikhao|batao|usko|uske)\b/.test(t)) wish.hinglish = true
  }
  return wish
}

const rupees = (p: Product) => p.priceRange.minVariantPrice.amountMinor / 100
const haystack = (p: Product) => `${p.title} ${p.tags.join(' ')} ${p.collectionHandles.join(' ')} ${p.description}`.toLowerCase()
const has = (text: string, word: string) => new RegExp(`\\b${word}`).test(text)

/** The best matches for the wish: `matched` is false when nothing fit and these are only the closest or popular ones */
export function recommend(products: Product[], wish: Wish, limit = 8) {
  const scored = products.filter((p) => p.availableForSale).map((p) => {
    const text = haystack(p)
    const title = p.title.toLowerCase()
    let score = wish.terms.some((w) => has(text, w)) ? 20 : 0
    score += wish.boosts.filter((w) => has(text, w)).length * 3
    if (wish.who && HER.includes(wish.who) && /\b(men|mens|men's|boys?)\b/.test(title)) score -= 30
    if (wish.who && HIM.includes(wish.who) && /\b(women|womens|women's|girls?|ladies)\b/.test(title)) score -= 30
    score += Number(p.customFields?._rating ?? 0) / 5
    return { p, score }
  })
  const inBudget = scored.filter(({ p }) => (!wish.max || rupees(p) <= wish.max) && (!wish.min || rupees(p) >= wish.min))
  const best = (list: typeof scored) => list.filter((x) => x.score > -20).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.p)
  // For a person without a product type: only what suits them, as long as that still leaves a choice
  const suited = inBudget.filter((x) => x.score >= 3)
  const wanted = wish.terms.length ? inBudget.filter((x) => x.score >= 20) : wish.who && suited.length >= 3 ? suited : inBudget
  if (wanted.length) return { products: best(wanted), matched: true }
  // Nothing fits: the cheapest ones if the budget was the problem, otherwise what is popular
  const rest = inBudget.length ? inBudget : [...scored].sort((a, b) => rupees(a.p) - rupees(b.p)).slice(0, limit)
  return { products: best(rest), matched: false }
}

export function answer(products: Product[], messages: string[]): { reply: string; products: Product[] } {
  const last = (messages.at(-1) ?? '').toLowerCase()
  const wish = understand(messages)
  const say = (english: string, hinglish: string) => (wish.hinglish ? hinglish : english)

  const about = products.find((p) => last.includes(p.title.toLowerCase()))
  if (about) {
    const price = `₹${rupees(about).toLocaleString('en-IN')}`
    const info = about.description.slice(0, 220)
    return { reply: say(`${about.title} is ${price}. ${info}\nTap the card to see photos and buy.`, `${about.title} ${price} ka hai. ${info}\nPhotos dekhne aur kharidne ke liye card pr tap karo.`), products: [about] }
  }
  const shopping = understand([last])
  const isShopping = shopping.who || shopping.terms.length || shopping.max || shopping.min || shopping.occasion || /\b(gift|buy|suggest|show|dikhao|chahiye|khareed|kharid|product)\b/.test(last)
  if (!isShopping) {
    const help = HELP.find(([re]) => re.test(last))
    if (help) return { reply: say(help[1], help[2]), products: [] }
    if (/\b(thanks|thank you|shukriya|dhanyavad)\b/.test(last)) return { reply: say('Happy to help. Anything else?', 'Khushi hui madad karke. Aur kuch chahiye?'), products: [] }
    return { reply: say('Tell me who it is for, the occasion and your budget. For example: "birthday gift for my sister under 800".', 'Batao kiske liye chahiye, kis occasion pr aur budget kitna hai. Jaise: "behan ke birthday ke liye 800 tak gift".'), products: [] }
  }

  const found = recommend(products, wish)
  if (!found.products.length) return { reply: say('Our products are being added. Please check again soon.', 'Products abhi add ho rahe hain. Thodi der me dobara dekhna.'), products: [] }
  const who = wish.who ? say(` for your ${wish.who}`, ` aapke ${wish.who} ke liye`) : ''
  const budget = wish.max ? say(` under ₹${wish.max}`, ` ₹${wish.max} tak`) : wish.min ? say(` above ₹${wish.min}`, ` ₹${wish.min} se upar`) : ''
  const next = !wish.max && !wish.min ? say('\nWhat is your budget?', '\nAapka budget kitna hai?') : ''
  const reply = found.matched
    ? say(`Here are some good picks${who}${budget}.`, `Ye rahe kuch achhe options${who}${budget}.`) + next
    : say(`I did not find an exact match${budget}. These are the closest we have.`, `Exact match nahi mila${budget}. Hamare paas sabse kareebi ye hain.`)
  return { reply, products: found.products }
}

/** A hosted model (any OpenAI-style API) writes the answer, choosing only from the products found by the rules. */
export async function askModel(products: Product[], messages: string[], fetcher: typeof fetch = fetch) {
  const key = process.env.AI_API_KEY
  if (!key) return null
  const wish = understand(messages)
  // The rules' picks first, then the rest of the shop, so the model has choices when the rules misread
  const list = [...new Set([...recommend(products, wish, 20).products, ...products.filter((p) => p.availableForSale)])].slice(0, 30)
  const catalog = list.map((p, i) => `${i + 1}. ${p.title} | ₹${rupees(p)} | ${p.description.slice(0, 80)}`).join('\n')
  try {
    const res = await fetcher(`${process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1'}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'openai/gpt-oss-20b',
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `You are Bazzimar AI, the shop assistant of an Indian online shop. Reply in the customer's language and script (Hinglish for Hinglish), under 60 words, plain text. Recommend only products from the list, and only those that fit. Never invent products, prices, discounts, delivery times or policies; for those point to /policies/shipping, /policies/returns or /customer-service. Politely decline topics unrelated to shopping. Answer as JSON: {"reply": string, "picks": number[]} with at most 8 list numbers.\n\nProducts:\n${catalog}` },
          ...messages.map((content) => ({ role: 'user', content })),
        ],
      }),
    })
    if (!res.ok) throw new Error(`model API answered ${res.status}`)
    const out = JSON.parse((await res.json()).choices[0].message.content)
    if (typeof out.reply !== 'string' || !out.reply.trim()) throw new Error('model sent no reply')
    const picks: Product[] = (Array.isArray(out.picks) ? out.picks : []).map((n: unknown) => list[Number(n) - 1]).filter(Boolean)
    return { reply: out.reply.slice(0, 700), products: [...new Set(picks)].slice(0, 8) }
  } catch (e) {
    console.error('assistant model failed, using rules:', (e as Error).message)
    return null
  }
}
