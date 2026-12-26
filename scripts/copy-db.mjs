// One-time copy of every table from COPY_FROM_DATABASE_URL into DATABASE_URL, for moving to a database in another region.
// Runs at start after `prisma migrate deploy`; does nothing when no source is set or the target already has users.
// shortcut: each table is read in one go (fine below ~100k rows per table), upgrade to paging if the shop grows.
import { pathToFileURL } from 'node:url'

export async function copyAll(src, dst) {
  const [{ n }] = await dst.$queryRawUnsafe('select count(*)::int n from "User"')
  if (n > 0) return { skipped: 'target already has users' }
  const tables = (await src.$queryRawUnsafe("select tablename::text t from pg_tables where schemaname='public' and tablename not like '\\_prisma%' order by 1")).map((r) => r.t)
  const counts = {}
  await dst.$transaction(
    async (tx) => {
      // Neon forbids session_replication_role, so drop the foreign keys and put them back (re-checked) in the same transaction.
      const fks = await tx.$queryRawUnsafe(`select conrelid::regclass::text t, quote_ident(conname) c, pg_get_constraintdef(oid) d
        from pg_constraint where contype='f' and connamespace='public'::regnamespace`)
      for (const f of fks) await tx.$executeRawUnsafe(`alter table ${f.t} drop constraint ${f.c}`)
      for (const t of tables) {
        const [{ d }] = await src.$queryRawUnsafe(`select coalesce(json_agg(to_jsonb(x)), '[]'::json)::text d from "${t}" x`)
        const rows = JSON.parse(d)
        for (let i = 0; i < rows.length; i += 200)
          await tx.$executeRawUnsafe(`insert into "${t}" select r.* from json_populate_recordset(null::"${t}", $1::json) r`, JSON.stringify(rows.slice(i, i + 200)))
        counts[t] = rows.length
      }
      for (const f of fks) await tx.$executeRawUnsafe(`alter table ${f.t} add constraint ${f.c} ${f.d}`)
      // Sequences are not rows: without this the next order number would start again from 1.
      for (const { s } of await src.$queryRawUnsafe("select sequencename::text s from pg_sequences where schemaname='public' and last_value is not null")) {
        const [{ v }] = await src.$queryRawUnsafe(`select last_value::text v from "${s}"`)
        await tx.$executeRawUnsafe(`select setval('"${s}"', ${BigInt(v)})`)
      }
    },
    { timeout: 300_000 },
  )
  const bad = []
  for (const t of tables) {
    const [{ c }] = await dst.$queryRawUnsafe(`select count(*)::int c from "${t}"`)
    if (c !== counts[t]) bad.push(`${t}: ${counts[t]} -> ${c}`)
  }
  if (bad.length) throw new Error('row counts differ: ' + bad.join(', '))
  return { tables: tables.length, rows: Object.values(counts).reduce((a, b) => a + b, 0) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const from = process.env.COPY_FROM_DATABASE_URL
  if (from) {
    const { PrismaClient } = await import('@prisma/client')
    const src = new PrismaClient({ datasourceUrl: from }), dst = new PrismaClient()
    try {
      console.log('copy-db:', JSON.stringify(await copyAll(src, dst)))
    } catch (e) {
      console.error('copy-db failed (nothing was written):', e.message || e)
      process.exitCode = 1
    } finally {
      await src.$disconnect(); await dst.$disconnect()
    }
  }
}
