// Marking an order delivered sends the buyer's browser a "rate your purchase" notification.
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import type { IncomingMessage } from 'node:http'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { notifyDelivered } from '@/features/push'

async function staff() {
  const context = await keystoneContext.withRequest({ headers: { cookie: (await headers()).get('cookie') || '' }, method: 'GET', url: '/' } as IncomingMessage)
  return permissions.canManageOrders({ session: context.session } as any)
}

export async function DeliveredButton({ id }: { id: string }) {
  const prisma = (keystoneContext.sudo() as any).prisma
  const order = await prisma.order.findUnique({ where: { id }, select: { deliveredAt: true, status: true } })
  if (!order || order.status === 'canceled' || !(await staff())) return null

  async function markDelivered() {
    'use server'
    if (!(await staff())) return
    const db = (keystoneContext.sudo() as any).prisma
    // Claimed once, so the buyer is told once
    const claim = await db.order.updateMany({ where: { id, deliveredAt: null, status: { not: 'canceled' } }, data: { deliveredAt: new Date() } })
    if (claim.count === 1) await notifyDelivered(db, id).catch((e) => console.error('[push] delivery notice failed', e.message))
    revalidatePath(`/dashboard/platform/orders/${id}`)
  }

  return (
    <div className="px-4 pt-3 md:px-6">
      {order.deliveredAt ? (
        <p className="text-sm font-medium text-emerald-600">Delivered on {new Date(order.deliveredAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
      ) : (
        <form action={markDelivered}>
          <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Mark delivered</button>
        </form>
      )}
    </div>
  )
}
