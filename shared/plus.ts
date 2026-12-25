/** Purl Plus: what it costs and who has it. Nothing here takes payment; Plus is given by hand from the admin page. */
export const PLANS = ['month', 'year', 'founder'] as const
export type Plan = (typeof PLANS)[number]
/** Prices are set per currency. Any other currency is shown the dollar prices. */
export const PRICES: Record<string, Record<Plan, number>> = {
  TND: { month: 6.9, year: 59, founder: 149 },
  USD: { month: 3.99, year: 29.99, founder: 99 },
  EUR: { month: 3.99, year: 29.99, founder: 99 },
}
export const priceIn = (cur: string) => (PRICES[cur] ? { cur, p: PRICES[cur] } : { cur: 'USD', p: PRICES.USD })
/** Founders keep Plus for life. */
export const FOREVER = '9999-12-31'
export const hasPlus = (until: string | null | undefined, today: string) => !!until && until >= today
