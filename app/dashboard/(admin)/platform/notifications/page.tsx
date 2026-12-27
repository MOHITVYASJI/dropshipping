import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { broadcast } from '@/features/push'

export const dynamic = 'force-dynamic'

async function staff() {
  const h = await headers()
  const context = await keystoneContext.withRequest({ headers: { cookie: h.get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  return permissions.canManageSalesChannels({ session: context.session } as any)
}

async function send(form: FormData) {
  'use server'
  if (!(await staff())) return
  const title = String(form.get('title') || '').trim().slice(0, 80)
  const body = String(form.get('body') || '').trim().slice(0, 200)
  const link = String(form.get('url') || '/').trim()
  if (!title || !/^\/(?![\/\\])/.test(link)) redirect('?error=1')
  const { sent, failed } = await broadcast((keystoneContext.sudo() as any).prisma, { title, body, url: link })
  redirect(`?sent=${sent}&failed=${failed}`)
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  if (!(await staff())) return <div className="p-8">You do not have access to Notifications.</div>
  const q = await searchParams
  const count = await (keystoneContext.sudo() as any).prisma.pushSubscription.count()
  const input = 'mt-1 w-full rounded border bg-background p-2 text-sm font-normal'
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-8">
      <h1 className="text-2xl font-bold">Notifications</h1>
      <p className="text-sm text-muted-foreground">{count} phone(s) and browser(s) have allowed notifications. A message goes to all of them at once and cannot be taken back.</p>
      {q.sent !== undefined && <div className="rounded-lg border bg-green-50 p-3 text-sm text-black">Sent to {q.sent}. Failed: {q.failed}.</div>}
      {q.error && <div className="rounded-lg border bg-red-50 p-3 text-sm text-black">Add a title, and a link that starts with / (a page on this website).</div>}
      <form action={send} className="space-y-3 rounded-xl border p-4">
        <label className="block text-sm font-medium">Title<input name="title" required maxLength={80} className={input} placeholder="Weekend sale is live" /></label>
        <label className="block text-sm font-medium">Message<textarea name="body" maxLength={200} rows={3} className={input} placeholder="Up to 40% off on mugs and gifts" /></label>
        <label className="block text-sm font-medium">Page to open<input name="url" defaultValue="/" className={input} placeholder="/products/..." /></label>
        <button className="rounded bg-black px-4 py-2 text-sm text-white">Send to everyone</button>
      </form>
    </div>
  )
}
