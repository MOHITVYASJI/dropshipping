import test from 'node:test'
import assert from 'node:assert/strict'
import { checkRule, matches, render, safeWebhookUrl, whatsappNumber } from '../features/automation/engine'

test('render fills known placeholders and blanks unknown ones', () => {
  assert.equal(render('Hi {{customer.firstName}}, order #{{ order.number }}{{x.y}}!', { customer: { firstName: 'Asha' }, order: { number: 12 } }), 'Hi Asha, order #12!')
})

test('conditions: numeric and text comparisons, all must hold', () => {
  const p = { order: { totalNumber: 1500, payment: 'Cash on delivery' } }
  assert.ok(matches([{ field: 'order.totalNumber', op: 'gte', value: '1000' }], p))
  assert.ok(!matches([{ field: 'order.totalNumber', op: 'lt', value: '999' }], p))
  assert.ok(matches([{ field: 'order.payment', op: 'contains', value: 'cash' }, { field: 'order.totalNumber', op: 'gt', value: '10' }], p))
  assert.ok(!matches([{ field: 'order.nope', op: 'gt', value: '1' }], p))
})

test('rules: bad input is refused with a reason', () => {
  const ok = { name: 'x', trigger: 'order.placed', actions: [{ type: 'telegram', text: 'hi' }] }
  assert.ok(checkRule(ok).ok)
  assert.ok(!checkRule({ ...ok, trigger: 'nope' }).ok)
  assert.ok(!checkRule({ ...ok, actions: [] }).ok)
  assert.ok(!checkRule({ ...ok, trigger: 'schedule.daily', triggerConfig: { time: '25:00' } }).ok)
  assert.ok(!checkRule({ ...ok, actions: [{ type: 'theme_setting', key: 'Bad Key', value: '1' }] }).ok)
})

test('webhook urls: only public https', () => {
  assert.ok(safeWebhookUrl('https://hooks.zapier.com/x'))
  for (const u of ['http://example.com', 'https://localhost/x', 'https://127.0.0.1', 'https://192.168.1.4/a', 'https://169.254.169.254/latest', 'https://u:p@example.com'])
    assert.throws(() => safeWebhookUrl(u), u)
})

test('whatsapp numbers get the India code', () => {
  assert.equal(whatsappNumber('89895 49544'), '918989549544')
  assert.equal(whatsappNumber('+91 83493 47763'), '918349347763')
  assert.equal(whatsappNumber('08349347763'), '918349347763')
})
