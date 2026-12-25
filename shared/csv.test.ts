import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toCsv } from './csv'
import { newBook } from './logic'

test('purchases become a spreadsheet Excel can open', () => {
  const b = newBook()
  b.periods.x = { start: '2026-12-01', end: '2026-12-31', from: '2026-12-01', income: 0, bills: [], save: 0, already: 0, done: [], mend: [], paid: [], pics: {},
    sp: [{ id: 'b', d: '2026-12-03', a: 4.5, c: 'cafe', n: 'قهوة, "big"' }, { id: 'a', d: '2026-12-02', a: 12, c: 'food', n: '=1+1' }] }
  const s = toCsv(b, ['Date', 'Amount', 'Currency', 'Wool', 'Note'], s => s.c.toUpperCase())
  assert.equal(s, '\uFEFFDate,Amount,Currency,Wool,Note\r\n2026-12-02,12.00,TND,FOOD,\'=1+1\r\n2026-12-03,4.50,TND,CAFE,"قهوة, ""big"""\r\n')
})
