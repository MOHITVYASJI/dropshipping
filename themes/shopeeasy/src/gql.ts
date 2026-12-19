// Same-origin GraphQL for the signed-in buyer (wishlist, likes, comments). The session cookie travels with it.
export async function gql<T = any>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/graphql', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  if (json.errors?.length) throw new Error(json.errors[0].message)
  return json.data
}

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
export const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

/** Send the buyer to sign in and bring them back here afterwards (the account page returns them: see ReturnAfterLogin) */
export function signIn() {
  try {
    sessionStorage.setItem('fk_return', location.pathname + location.search + location.hash)
  } catch {
    /* no storage: they just land on the account page */
  }
  location.href = '/account'
}
