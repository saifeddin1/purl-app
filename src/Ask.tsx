import { useState } from 'react'
import { num } from '../shared/logic'
import { isPrefix } from '../shared/currency'
import { sym, t } from './i18n'
import { book } from './store'
import { Modal } from './ui'

/** An amount box with the currency beside it. */
export function Amount({ id, value, set, label, big }: { id: string; value: string; set: (v: string) => void; label: string; big?: boolean }) {
  const u = <span className="unit">{sym(book().cur)}</span>, pre = isPrefix(sym(book().cur))
  return <div className="amount">{pre && u}<input id={id} inputMode="decimal" autoComplete="off" aria-label={label} placeholder={big ? '0' : label} value={value} onChange={e => set(e.target.value)} />{!pre && u}</div>
}
export interface AskProps { title: string; go: (a: number, n: string) => boolean | void; button: string; note?: { label: string; ph: string }; hint?: string }
/** One question about an amount. It stays open when `go` says the amount can't be used. */
export function Ask({ ask, onClose }: { ask: AskProps | null; onClose: () => void }) { return <Modal open={!!ask} onClose={onClose} title={ask?.title ?? ''}>{ask && <AskForm {...ask} onClose={onClose} />}</Modal> }
export function AskForm({ go, button, note, hint, onClose }: AskProps & { onClose: () => void }) {
  const [v, setV] = useState(''), [n, setN] = useState(''), a = num(v)
  return <form className="form" onSubmit={e => { e.preventDefault(); if (a && go(a, n.trim()) !== false) onClose() }}>
    {hint && <p className="soft">{hint}</p>}<Amount id="ask" value={v} set={setV} label={t('amount')} big />
    {note && <label>{note.label}<input id="askn" maxLength={40} autoComplete="off" placeholder={note.ph} value={n} onChange={e => setN(e.target.value)} /></label>}
    <button className="pri" disabled={!a}>{button}</button></form>
}
