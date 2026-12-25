import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_CURRENCIES, checkCurrencies, sayExample, symbolOf, withSymbol } from './currency'
import { parseEntry } from './logic'

test('the three defaults pass their own check', () => {
  assert.deepEqual(checkCurrencies(DEFAULT_CURRENCIES), DEFAULT_CURRENCIES)
})
test('bad lists are refused', () => {
  const c = { code: 'SAR', sym: 'ر.س', name: 'Riyal' }
  for (const v of [null, { list: [], def: 'SAR' }, { list: [c], def: 'TND' }, { list: [c, c], def: 'SAR' }, { list: [{ ...c, code: 'S' }], def: 'S' }, { list: [{ ...c, sym: '<b>' }], def: 'SAR' }, { list: [{ ...c, sym: '' }], def: 'SAR' }])
    assert.equal(checkCurrencies(v), null)
  assert.equal(checkCurrencies({ list: [{ ...c, code: 'sar', name: '' }], def: 'sar' })?.list[0].name, 'SAR')
})
test('symbols sit on the right side, and removed codes still show', () => {
  assert.equal(withSymbol('5', '$'), '$5')
  assert.equal(withSymbol('5', '€'), '5\u00a0€')
  assert.equal(symbolOf('EUR', { list: [], def: '' }, 'en'), '€')
  assert.equal(symbolOf('CHF', DEFAULT_CURRENCIES, 'ar'), 'CHF')
})
test('an Arabic symbol is only used in Arabic', () => {
  assert.equal(symbolOf('TND', DEFAULT_CURRENCIES, 'ar'), 'د.ت')
  for (const l of ['en', 'fr']) assert.equal(symbolOf('TND', DEFAULT_CURRENCIES, l), 'TND')
  assert.equal(symbolOf('USD', DEFAULT_CURRENCIES, 'ar'), '$')
})
test('every example reads back as 12 for a taxi', () => {
  for (const x of ['12 دت تاكسي', '12 د.ت تاكسي', '12د.ت. تاكسي']) assert.deepEqual([parseEntry(x).a, parseEntry(x).n], [12, 'تاكسي'])
  for (const code of ['TND', 'USD', 'EUR', 'SAR', 'GBP', 'CHF']) for (const l of ['en', 'fr', 'ar']) {
    const e = parseEntry(sayExample(code, l))
    assert.deepEqual([e.a, e.n], [12, l === 'ar' ? 'تاكسي' : 'taxi'], `${code} ${l}`)
  }
})
