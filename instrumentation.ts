// Abandoned-cart recovery emails, sent from inside the production server process (no separate worker).
// Each cart is claimed once via Cart.abandonedEmailSent, so replicas can run side by side.
const INTERVAL_MS = 15 * 60_000

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return
  warmUp()
  // Automations (Dashboard → Automations): once a minute, ask our own tick route to look for events and run due actions.
  // A request instead of an import: this file is also bundled for the edge runtime, which cannot load the database code.
  const automations = globalThis as unknown as { automationLoop?: boolean }
  if (!automations.automationLoop && process.env.PORT && process.env.SESSION_SECRET) {
    automations.automationLoop = true
    const automationPass = () =>
      fetch(`http://127.0.0.1:${process.env.PORT}/api/automations/tick`, { headers: { 'x-automation-loop': process.env.SESSION_SECRET! }, signal: AbortSignal.timeout(55_000) }).catch(() => {})
    setInterval(() => { void automationPass() }, 60_000).unref?.()
  }
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) return
  const globalState = globalThis as unknown as { abandonedCartLoop?: boolean }
  if (globalState.abandonedCartLoop) return
  globalState.abandonedCartLoop = true

  let running = false
  const pass = async () => {
    if (running) return
    running = true
    try {
      const [{ keystoneContext }, { sendAbandonedCartEmails }] = await Promise.all([
        import('./features/keystone/context'),
        import('./features/keystone/lib/abandoned-cart'),
      ])
      await sendAbandonedCartEmails((keystoneContext.sudo() as any).prisma)
    } catch {
      console.error('[abandoned-cart] pass failed; retrying on the next interval')
    } finally {
      running = false
    }
  }
  setInterval(() => { void pass() }, INTERVAL_MS).unref?.()
  setTimeout(() => { void pass() }, 60_000).unref?.()
}

// Loading the API takes tens of seconds on a small host; do it at startup, not on the first visitor.
function warmUp() {
  const port = process.env.PORT
  if (!port) return
  const origin = `http://127.0.0.1:${port}`
  const started = Date.now()
  const attempt = async (left: number) => {
    try {
      const api = await fetch(`${origin}/api/graphql`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: '{ redirectToInit }' }),
        signal: AbortSignal.timeout(120_000),
      })
      const { errors } = await api.json()
      console.log(`[warm-up] api ${api.status}${errors ? ' with errors' : ''} in ${Date.now() - started}ms`)
      const page = await fetch(`${origin}/dashboard/signin`, { signal: AbortSignal.timeout(120_000) })
      console.log(`[warm-up] sign-in page ${page.status} in ${Date.now() - started}ms`)
    } catch {
      // The server may not be listening yet.
      if (left > 0) setTimeout(() => { void attempt(left - 1) }, 5_000).unref?.()
      else console.error(`[warm-up] failed after ${Date.now() - started}ms`)
    }
  }
  setTimeout(() => { void attempt(12) }, 3_000).unref?.()
}

