import test from 'node:test'
import assert from 'node:assert/strict'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// Needs two databases with the same schema: COPY_TEST_FROM and COPY_TEST_TO (target empty). Skipped otherwise.
const { COPY_TEST_FROM: from, COPY_TEST_TO: to } = process.env
const client = (u: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString: u }) } as any)

test('copyAll moves every row and refuses a second run', { skip: !from || !to }, async () => {
  const { copyAll } = await import('../scripts/copy-db.mjs')
  const [src, dst] = [client(from!), client(to!)]
  const first: any = await copyAll(src, dst)
  assert.ok(first.rows > 0)
  const second: any = await copyAll(src, dst)
  assert.match(second.skipped, /already/)
  await src.$disconnect(); await dst.$disconnect()
})
