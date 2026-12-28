// Runs one automation pass. Called every minute by instrumentation.ts (header x-automation-loop = SESSION_SECRET), and for
// hosts that sleep (Render free) by a free pinger such as cron-job.org: /api/automations/tick?key=… every few minutes,
// which also wakes the site. The ?key needs AUTOMATION_KEY in the environment; without it only the internal call works.
import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { tick } from '@/features/automation/runner'
import { nudgeCheckouts } from '@/features/push'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const same = (a: string, b: string) => b.length >= 16 && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
  const ok =
    same(new URL(req.url).searchParams.get('key') ?? '', process.env.AUTOMATION_KEY ?? '') ||
    same(req.headers.get('x-automation-loop') ?? '', process.env.SESSION_SECRET ?? '')
  if (!ok) return NextResponse.json({ message: 'Not found' }, { status: 404 })
  await tick(keystoneContext.sudo())
  await nudgeCheckouts((keystoneContext.sudo() as any).prisma).catch((e) => console.error('[push] checkout reminder failed', e.message))
  return NextResponse.json({ ok: true })
}
