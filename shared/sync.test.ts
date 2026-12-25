import { test } from 'node:test'
import assert from 'node:assert/strict'
import { landed } from './sync'

const data = { sp: [{ id: 'a', a: 12 }] }, json = JSON.stringify(data)
test('a save whose answer was lost is recognised', () => {
  assert.equal(landed({ rev: 4, json, n: 1 }, { rev: 5, data: JSON.parse(json) }), true)
})
test('someone else’s newer copy is not mistaken for ours', () => {
  assert.equal(landed({ rev: 4, json, n: 1 }, { rev: 5, data: { sp: [] } }), false)
  assert.equal(landed({ rev: 4, json, n: 1 }, { rev: 6, data }), false)
  assert.equal(landed(null, { rev: 5, data }), false)
})
