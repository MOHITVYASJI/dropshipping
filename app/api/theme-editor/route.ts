// The dashboard's theme editor talks to this route (staff only): theme state, the layout draft, publishing, menus and
// edited Liquid files. Reads and writes the one OnlineStore row; the storefront renders its draft in the editor's preview.
import type { IncomingMessage } from 'node:http'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NextResponse } from 'next/server'
import { keystoneContext } from '@/features/keystone/context'
import { permissions } from '@/features/keystone/access'
import { THEME_CODE_FOLDERS, defaultDocument } from '@/features/theme-engine/sdk'
import { findTheme, themes } from '@/features/theme-engine/runtime/theme'
import { checkDocument, checkFile, checkMenus } from '@/features/theme-engine/editor'

export const dynamic = 'force-dynamic'

async function staff(req: Request) {
  const context = await keystoneContext.withRequest({
    headers: { cookie: req.headers.get('cookie') || '' },
    method: req.method,
    url: '/api/theme-editor',
  } as IncomingMessage)
  const ok = !!context.session?.itemId && (await permissions.canManageSalesChannels({ session: context.session }))
  return ok ? keystoneContext.sudo() : null
}

const bad = (message: string, status = 400) => NextResponse.json({ message }, { status })

async function row(sudo: ReturnType<typeof keystoneContext.sudo>) {
  const [first] = await sudo.db.OnlineStore.findMany({ take: 1 })
  return first ?? (await sudo.db.OnlineStore.createOne({ data: { themeId: '', enabled: false } }))
}

const baseFiles = (dir: string) =>
  THEME_CODE_FOLDERS.flatMap((folder) =>
    readdirSync(join(dir, folder)).filter((f) => f.endsWith('.liquid')).map((f) => `${folder}/${f}`),
  ).sort()

export async function GET(req: Request) {
  const sudo = await staff(req)
  if (!sudo) return bad('Not allowed', 403)
  const store: any = await row(sudo)
  const theme = findTheme(store.themeId) ?? themes()[0]!
  const url = new URL(req.url)
  const file = url.searchParams.get('file')
  if (file) {
    if (!baseFiles(theme.dir).includes(file)) return bad('Unknown file', 404)
    const edited = (store.draftFiles ?? store.files ?? {})[file] as string | undefined
    return NextResponse.json({ original: readFileSync(join(theme.dir, file), 'utf8'), edited: edited ?? null })
  }
  const [collections, pages] = await Promise.all([
    sudo.prisma.productCollection.findMany({ select: { handle: true, title: true }, orderBy: { title: 'asc' }, take: 200 }),
    sudo.prisma.contentPage.findMany({ select: { handle: true, title: true }, orderBy: { title: 'asc' }, take: 200 }).catch(() => []),
  ])
  const files = (store.draftFiles ?? store.files ?? {}) as Record<string, string>
  return NextResponse.json({
    themes: themes().map((t) => ({ id: t.id, name: t.definition.name })),
    themeId: theme.id,
    enabled: !!store.enabled,
    definition: theme.definition,
    defaults: defaultDocument(theme.definition),
    document: store.draftDocument ?? store.document ?? defaultDocument(theme.definition),
    unpublished:
      JSON.stringify(store.draftDocument ?? store.document ?? null) !== JSON.stringify(store.document ?? null) ||
      JSON.stringify(store.draftFiles ?? store.files ?? {}) !== JSON.stringify(store.files ?? {}),
    menus: store.menus ?? {},
    files: baseFiles(theme.dir).map((path) => ({ path, edited: path in files })),
    collections,
    pages,
  })
}

export async function POST(req: Request) {
  const sudo = await staff(req)
  if (!sudo) return bad('Not allowed', 403)
  const origin = req.headers.get('origin')
  if (origin && new URL(origin).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) return bad('Forbidden', 403)
  const body = await req.json().catch(() => null)
  if (!body || typeof body.action !== 'string') return bad('Bad request')
  const store: any = await row(sudo)
  const theme = findTheme(store.themeId) ?? themes()[0]!
  const update = (data: Record<string, unknown>) =>
    sudo.db.OnlineStore.updateOne({ where: { id: store.id }, data: data as any })
  const version = (store.filesVersion ?? 0) + 1

  switch (body.action) {
    case 'draft': {
      const checked = checkDocument(theme.definition, body.document)
      if (!checked.ok) return bad(checked.error)
      await update({ themeId: theme.id, draftDocument: checked.document })
      return NextResponse.json({ ok: true })
    }
    case 'publish': {
      await update({
        themeId: theme.id,
        document: store.draftDocument ?? store.document ?? defaultDocument(theme.definition),
        files: store.draftFiles ?? store.files ?? {},
        filesVersion: version,
        enabled: true,
      })
      return NextResponse.json({ ok: true })
    }
    case 'discard':
      await update({ draftDocument: null, draftFiles: null, filesVersion: version })
      return NextResponse.json({ ok: true })
    case 'theme': {
      const next = findTheme(String(body.themeId))
      if (!next) return bad('Unknown theme')
      // A new theme starts from its own defaults, live at once: its sections and settings are not the old theme's
      await update({
        themeId: next.id,
        document: defaultDocument(next.definition),
        draftDocument: null,
        files: {},
        draftFiles: null,
        filesVersion: version,
      })
      return NextResponse.json({ ok: true })
    }
    case 'enable':
      await update({ enabled: !!body.enabled })
      return NextResponse.json({ ok: true })
    case 'menus': {
      const checked = checkMenus(body.menus)
      if (!checked.ok) return bad(checked.error)
      await update({ menus: checked.menus })
      return NextResponse.json({ ok: true })
    }
    case 'file': {
      const files = { ...((store.draftFiles ?? store.files ?? {}) as Record<string, string>) }
      if (body.reset) delete files[body.path]
      else {
        const checked = checkFile(files, body.path, body.content, (s) => theme.liquid.parse(s))
        if (!checked.ok) return bad(checked.error)
        files[body.path] = body.content
      }
      await update({ draftFiles: files, filesVersion: version })
      return NextResponse.json({ ok: true })
    }
    default:
      return bad('Unknown action')
  }
}
