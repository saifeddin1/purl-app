/** The currencies people can pick. The admin decides the list; a book only stores the code. */
export interface Currency { code: string; sym: string; name: string }
export interface Currencies { list: Currency[]; def: string }

export const DEFAULT_CURRENCIES: Currencies = {
  list: [{ code: 'TND', sym: 'د.ت', name: 'Tunisian dinar' }, { code: 'USD', sym: '$', name: 'US dollar' }, { code: 'EUR', sym: '€', name: 'Euro' }],
  def: 'TND',
}

/** Returns a cleaned copy, or null if it can't be used. */
export function checkCurrencies(v: unknown): Currencies | null {
  const x = v as Currencies | null
  if (!x || !Array.isArray(x.list) || !x.list.length || x.list.length > 12) return null
  const list: Currency[] = []
  for (const c of x.list) {
    const code = String(c?.code ?? '').trim().toUpperCase(), sym = String(c?.sym ?? '').trim(), name = String(c?.name ?? '').trim().slice(0, 40)
    if (!/^[A-Z]{3,4}$/.test(code) || !sym || sym.length > 4 || /[<>&"'\p{C}]/u.test(sym) || list.some(o => o.code === code)) return null
    list.push({ code, sym, name: name || code })
  }
  const def = String(x.def ?? '').toUpperCase()
  return list.some(c => c.code === def) ? { list, def } : null
}

/** A symbol written in Arabic, such as د.ت, is for Arabic readers. Everyone else reads the code. */
export const shownAs = (code: string, sym: string, lang: string) => (lang !== 'ar' && /\p{Script=Arabic}/u.test(sym) ? code : sym)
/** A code the admin has removed still shows as something sensible. */
export const symbolOf = (code: string, all: Currencies, lang: string) => shownAs(code, all.list.find(c => c.code === code)?.sym ?? DEFAULT_CURRENCIES.list.find(c => c.code === code)?.sym ?? code, lang)
/** Dollar and pound signs go before the number, everything else after it. */
export const isPrefix = (sym: string) => sym === '$' || sym === '£'
export const withSymbol = (n: string, sym: string) => (isPrefix(sym) ? sym + n : `${n}\u00a0${sym}`)

// ---------- the typed or spoken example, such as "12 dinars taxi" ----------
const WORDS: Record<string, [en: string, fr: string, ar: string]> = { TND: ['dinars', 'dinars', 'دينار'], USD: ['dollars', 'dollars', 'دولار'], EUR: ['euros', 'euros', 'يورو'], SAR: ['riyals', 'riyals', 'ريال'], GBP: ['pounds', 'pounds', 'جنيه'] }
/** A currency without a word of its own is left out: "12 taxi" still reads correctly. */
export function sayExample(code: string, lang: string) {
  const i = lang === 'ar' ? 2 : lang === 'fr' ? 1 : 0
  return ['12', WORDS[code]?.[i], lang === 'ar' ? 'تاكسي' : 'taxi'].filter(Boolean).join(' ')
}
