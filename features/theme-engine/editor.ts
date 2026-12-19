// What the dashboard's theme editor may save. Everything here is pure so it can be tested; the route
// (app/api/theme-editor) checks staff access and does the reads and writes.
import {
  MAX_THEME_FILE_BYTES,
  MAX_THEME_FILES,
  ThemeDocument,
  ThemeFilePath,
  resolveDocument,
  type ThemeDefinition,
} from './sdk'

export const MENU_TYPES = ['frontpage', 'catalog', 'search', 'collection', 'product', 'page', 'http'] as const
export type MenuItemInput = { title: string; type: (typeof MENU_TYPES)[number]; handle?: string; url?: string }
export type MenusInput = Record<string, { title: string; items: MenuItemInput[] }>

const MENU_HANDLES = new Set(['main-menu', 'footer'])
const SAFE_URL = /^(\/(?!\/)|https?:\/\/|mailto:|tel:)/i

/** The merchant's page layout, checked against the theme: known section types only, settings go through resolveSettings at render time */
export function checkDocument(definition: ThemeDefinition, input: unknown): { ok: true; document: ThemeDocument } | { ok: false; error: string } {
  const parsed = ThemeDocument.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid layout' }
  const pages = Object.fromEntries(
    Object.entries(parsed.data.pages).map(([page, { sections }]) => [
      page,
      { sections: sections.filter((s) => s.type in definition.sections) },
    ]),
  )
  return { ok: true, document: resolveDocument(definition, { ...parsed.data, pages }) }
}

export function checkMenus(input: unknown): { ok: true; menus: MenusInput } | { ok: false; error: string } {
  if (typeof input !== 'object' || !input) return { ok: false, error: 'Invalid menus' }
  const menus: MenusInput = {}
  for (const [handle, raw] of Object.entries(input as Record<string, any>)) {
    if (!MENU_HANDLES.has(handle)) return { ok: false, error: `Unknown menu "${handle}"` }
    const items: MenuItemInput[] = []
    for (const item of Array.isArray(raw?.items) ? raw.items.slice(0, 30) : []) {
      const title = String(item?.title ?? '').trim().slice(0, 60)
      const type = item?.type
      if (!title) return { ok: false, error: 'Every menu link needs a title' }
      if (!MENU_TYPES.includes(type)) return { ok: false, error: `"${title}": unknown link type` }
      const out: MenuItemInput = { title, type }
      if (type === 'http') {
        const url = String(item.url ?? '').trim()
        if (!SAFE_URL.test(url)) return { ok: false, error: `"${title}": the link must start with /, https://, mailto: or tel:` }
        out.url = url.slice(0, 500)
      } else if (type === 'collection' || type === 'product' || type === 'page') {
        out.handle = String(item.handle ?? '').trim().slice(0, 200)
        if (!out.handle) return { ok: false, error: `"${title}": pick what it links to` }
      }
      items.push(out)
    }
    menus[handle] = { title: String(raw?.title ?? handle).slice(0, 60), items }
  }
  return { ok: true, menus }
}

/** One edited Liquid file: a path inside the theme's code folders, small, and it must parse */
export function checkFile(
  files: Record<string, string>,
  path: unknown,
  content: unknown,
  parse: (source: string) => unknown,
): { ok: true } | { ok: false; error: string } {
  const p = ThemeFilePath.safeParse(path)
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? 'Bad file path' }
  if (typeof content !== 'string') return { ok: false, error: 'No content' }
  if (Buffer.byteLength(content) > MAX_THEME_FILE_BYTES) return { ok: false, error: 'File is too large' }
  if (!(p.data in files) && Object.keys(files).length >= MAX_THEME_FILES) return { ok: false, error: 'Too many edited files' }
  try {
    parse(content)
  } catch (e) {
    return { ok: false, error: `Liquid error: ${(e as Error).message}`.slice(0, 300) }
  }
  return { ok: true }
}
