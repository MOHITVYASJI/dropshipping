import { GraphQLError, type GraphQLSchema } from 'graphql'
import { clientSourceFromHeaders } from '../lib/internal-origin'
import { verifiedInternalIdentity } from './internalIdentity'

// The visitor behind a request: signed by our own server actions, or the proxy's header for direct calls
function visitor(req: any): string | null {
  if (!req?.headers) return null
  return verifiedInternalIdentity(req.headers, req.socket?.remoteAddress, String(process.env.SESSION_SECRET || ''), Date.now())
    ?? clientSourceFromHeaders({ get: (name) => String(req.headers[name] || '') || null })
}

function tooMany(context: any): never {
  context?.res?.setHeader?.('Retry-After', String(WINDOW / 1000))
  throw new GraphQLError('Too many attempts. Please try again after 15 minutes.')
}

// Stops password guessing and reset-mail flooding. Keyed by email because sign-in requests arrive from our own server
// (no visitor IP), so someone who knows an email can also lock it for 15 minutes.
// shortcut: counts live in this process's memory, move them to the database if the shop runs more than one instance.
const WINDOW = 15 * 60 * 1000
const hits = new Map<string, { n: number; until: number }>()

export function allow(key: string, max: number, now = Date.now()) {
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k)
  const h = hits.get(key)
  if (!h || h.until <= now) { hits.set(key, { n: 1, until: now + WINDOW }); return true }
  return ++h.n <= max
}

export const forget = (key: string) => hits.delete(key)

export function limitLogins(schema: GraphQLSchema) {
  const fields: any = schema.getMutationType()?.getFields()
  for (const [name, max] of [['authenticateUserWithPassword', 10], ['sendUserPasswordResetLink', 3]] as const) {
    const field = fields?.[name]
    if (!field?.resolve || field.limited) continue
    const resolve = field.resolve
    field.limited = true
    field.resolve = async (root: any, args: any, context: any, info: any) => {
      const key = `${name}:${String(args.email).trim().toLowerCase()}`
      const who = visitor(context?.req)
      if (!allow(key, max) || (who && !allow(`${name}:ip:${who}`, max * 5))) tooMany(context)
      const result = await resolve(root, args, context, info)
      if (result?.sessionToken) forget(key)
      return result
    }
  }

  // Sign-up and guest checkout: per visitor only, and generous because Indian mobile networks share addresses
  const signup = fields?.createUser
  if (signup?.resolve && !signup.limited) {
    const resolve = signup.resolve
    signup.limited = true
    signup.resolve = async (root: any, args: any, context: any, info: any) => {
      const who = context?.session ? null : visitor(context?.req)
      if (who && !allow(`createUser:ip:${who}`, 30)) tooMany(context)
      return resolve(root, args, context, info)
    }
  }
}
