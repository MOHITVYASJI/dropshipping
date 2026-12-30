import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSchema, graphql } from 'graphql'
import { allow, limitLogins } from '../features/keystone/security/login-limit'

test('allow counts per key and resets after the window', () => {
  assert.ok(allow('a', 2, 0) && allow('a', 2, 1))
  assert.equal(allow('a', 2, 2), false)
  assert.ok(allow('b', 2, 2))
  assert.ok(allow('a', 2, 16 * 60 * 1000))
})

test('the 11th guess is refused, even aliased in one request and with changed letter case', async () => {
  const schema = buildSchema('type Query { a: Int } type Mutation { authenticateUserWithPassword(email: String!, password: String!): Int }')
  let tried = 0
  ;(schema.getMutationType()!.getFields() as any).authenticateUserWithPassword.resolve = () => ++tried
  limitLogins(schema)
  const source = `mutation { ${Array.from({ length: 12 }, (_, i) => `q${i}: authenticateUserWithPassword(email: "${i % 2 ? 'X@y.z' : 'x@y.z'}", password: "p")`).join(' ')} }`
  const res = await graphql({ schema, source })
  assert.equal(tried, 10)
  assert.equal(res.errors?.length, 2)
})

test('sign-up is limited per visitor address, not for signed-in staff', async () => {
  const schema = buildSchema('type Query { a: Int } type Mutation { createUser: Int }')
  let made = 0
  ;(schema.getMutationType()!.getFields() as any).createUser.resolve = () => ++made
  limitLogins(schema)
  const call = (ip: string, session?: object) =>
    graphql({ schema, source: 'mutation { createUser }', contextValue: { session, req: { headers: { 'x-forwarded-for': ip } } } })
  for (let i = 0; i < 30; i++) await call('1.1.1.1')
  assert.equal((await call('1.1.1.1')).errors?.length, 1)
  await call('2.2.2.2'); await call('1.1.1.1', { itemId: 'admin' })
  assert.equal(made, 32)
})
