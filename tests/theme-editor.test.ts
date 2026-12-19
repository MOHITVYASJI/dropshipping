import test from 'node:test'
import assert from 'node:assert/strict'
import { Liquid } from 'liquidjs'
import { checkDocument, checkFile, checkMenus } from '../features/theme-engine/editor'
import { ThemeDefinition } from '../features/theme-engine/sdk'
import { readFileSync } from 'node:fs'

const definition = ThemeDefinition.parse(JSON.parse(readFileSync('themes/shopeeasy/theme.json', 'utf8')))
const liquid = new Liquid()

test('document: unknown sections are dropped, bad shapes rejected', () => {
  const r = checkDocument(definition, { settings: {}, pages: { home: { sections: [
    { id: 'a', type: 'hero-carousel', settings: {} }, { id: 'b', type: 'not-a-section', settings: {} } ] } } })
  assert.ok(r.ok && r.document.pages.home!.sections.map((s) => s.type).join() === 'hero-carousel')
  assert.equal(checkDocument(definition, { pages: 1 }).ok, false)
})

test('menus: javascript: links and unknown menus are refused', () => {
  assert.equal(checkMenus({ 'main-menu': { title: 'M', items: [{ title: 'x', type: 'http', url: 'javascript:alert(1)' }] } }).ok, false)
  assert.equal(checkMenus({ evil: { title: 'M', items: [] } }).ok, false)
  assert.equal(checkMenus({ 'main-menu': { title: 'M', items: [{ title: 'Mugs', type: 'collection', handle: 'mugs' }] } }).ok, true)
})

test('files: path, size and Liquid syntax are checked', () => {
  const parse = (s: string) => liquid.parse(s)
  assert.equal(checkFile({}, 'sections/faq.liquid', '<p>{{ x }}</p>', parse).ok, true)
  assert.equal(checkFile({}, '../etc/passwd', 'x', parse).ok, false)
  assert.equal(checkFile({}, 'assets/a.js', 'x', parse).ok, false)
  assert.equal(checkFile({}, 'sections/faq.liquid', '{% if %}', parse).ok, false)
  assert.equal(checkFile({}, 'sections/faq.liquid', 'x'.repeat(300_000), parse).ok, false)
})
