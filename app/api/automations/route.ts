// Dashboard → Automations talks to this route (staff only): list, save, switch on/off, delete, test and "check now".
import type { IncomingMessage } from 'node:http'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { TRIGGERS, checkRule } from '@/features/automation/engine'
import { runActions, samplePayload, tick } from '@/features/automation/runner'

export const dynamic = 'force-dynamic'
const bad = (message: string, status = 400) => NextResponse.json({ message }, { status })

async function staff(req: Request) {
  const context = await keystoneContext.withRequest({ headers: { cookie: req.headers.get('cookie') || '' }, method: req.method, url: '/api/automations' } as IncomingMessage)
  return context.session?.itemId && (await permissions.canManageSalesChannels({ session: context.session })) ? keystoneContext.sudo() : null
}

export async function GET(req: Request) {
  const sudo = await staff(req)
  if (!sudo) return bad('Not allowed', 403)
  const p = (sudo as any).prisma
  const [rules, runs] = await Promise.all([
    p.automation.findMany({ orderBy: { createdAt: 'asc' } }),
    p.automationRun.findMany({ orderBy: { createdAt: 'desc' }, take: 40, select: { id: true, status: true, detail: true, runAt: true, createdAt: true, automationId: true } }),
  ])
  return NextResponse.json({
    rules, runs: runs.map((r: any) => ({ ...r, automation: { name: rules.find((x: any) => x.id === r.automationId)?.name } })), triggers: TRIGGERS,
    setup: { telegram: !!process.env.TELEGRAM_BOT_TOKEN, email: !!(process.env.SMTP_HOST && process.env.SMTP_FROM), loop: process.env.NODE_ENV === 'production' },
  })
}

export async function POST(req: Request) {
  const sudo = await staff(req)
  if (!sudo) return bad('Not allowed', 403)
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) return bad('Forbidden', 403)
  const body = await req.json().catch(() => null)
  if (!body) return bad('Bad request')
  const p = (sudo as any).prisma

  switch (body.action) {
    case 'save': {
      const checked = checkRule(body.rule)
      if (!checked.ok) return bad(checked.error)
      const { rule } = checked
      const data = { name: rule.name, trigger: rule.trigger, triggerConfig: rule.triggerConfig, conditions: rule.conditions, actions: rule.actions, delayMinutes: rule.delayMinutes }
      const saved = body.id
        ? await p.automation.update({ where: { id: String(body.id) }, data })
        : await p.automation.create({ data: { ...data, enabled: false, cursor: new Date() } })
      return NextResponse.json({ id: saved.id })
    }
    case 'toggle':
      // Switching on starts from now: events from while it was off are not replayed
      await p.automation.update({ where: { id: String(body.id) }, data: { enabled: !!body.enabled, ...(body.enabled ? { cursor: new Date() } : {}) } })
      return NextResponse.json({ ok: true })
    case 'delete':
      await p.automationRun.deleteMany({ where: { automationId: String(body.id) } })
      await p.automation.delete({ where: { id: String(body.id) } })
      return NextResponse.json({ ok: true })
    case 'test': {
      const checked = checkRule(body.rule)
      if (!checked.ok) return bad(checked.error)
      return NextResponse.json(await runActions(sudo, checked.rule.actions, samplePayload(checked.rule.trigger), true))
    }
    case 'check':
      await tick(sudo)
      return NextResponse.json({ ok: true })
    default:
      return bad('Unknown action')
  }
}
