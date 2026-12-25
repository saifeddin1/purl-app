import { visit } from './route'
import { useRef, useState } from 'react'
import { daysBetween } from '../shared/dates'
import { CATS, COL, care, current, num, round, uid, type Cat, type Goal, type Period } from '../shared/logic'
import { cushionOf, deposit, fromDays, lasts, openNote, partsOf, takeOut, undoMove, useCushion, usualPace } from '../shared/lasting'
import { act, app, book, changeBook, changeProfile, profile, toast, useApp } from './store'
import { Basket, type Change } from './Extras'
import { dShort, money, n2, sym, t, tn } from './i18n'
import { Ask, type AskProps } from './Ask'
import { CatArt } from './cat'
import { canSpare, untilText } from './Lasting'
import { knitPhoto, paintGoal } from './pix'
import { Knit, Modal, RowMenu, Seg } from './ui'

const nameOf = (g: Goal) => (g.who ? t('forWho', { w: g.who }) : g.n)
const Parts = ({ n, done, c }: { n: number; done: number; c: string }) => <div className="parts" role="img" aria-label={t('partsDone', { a: done, n })}>{Array.from({ length: n }, (_, i) => <i key={i} style={i < done ? { background: c } : undefined} />)}</div>
/** Puts money into a goal or the cushion, pays the small reward once a day, and says where the money came from. */
function put(a: number, goal?: Goal) {
  const s = app(), b = book(), p = current(b, s.today), off = p ? fromDays(b, p, a) : 0; if (!canSpare(b, p, off)) return false
  const id = uid(), k = p?.start ?? '', d = s.today, was = goal ? partsOf(goal).done : 0
  act(q => void deposit(q, k, d, a, goal?.id, id)); changeProfile(q => void care(q, goal ? 'part' : 'cushion', d))
  const now = goal && book().goals.find(x => x.id === goal.id), amount = money(a, b.cur)
  toast(now && partsOf(now).done > was ? t('tPart') : t(off > 0 ? 'tFromDays' : 'tAdded', { a: amount }), () => changeBook(q => undoMove(q, k, id)))
}

export function Goals() {
  const s = useApp(), b = book(), p = current(b, s.today), preset = new URLSearchParams(location.search).get('t') ?? ''
  const [show, setShow] = useState(!!preset), [open, setOpen] = useState<string | null>(null), g = b.goals.find(x => x.id === open)
  const month = p ? round(b.goals.flatMap(g => g.adds).filter(x => x.d >= p.start && x.d <= p.end).reduce((a, x) => a + x.a, 0)) : 0
  // The basket lives here now, so a purchase made from it goes into the open month without Today's animation.
  const change: Change = (f, msg, undo, logged) => {
    const key = p!.start; act(d => { const q = d.periods[key]; if (q) f(q, d) }, logged)
    toast(msg, undo && (() => changeBook(d => { const q = d.periods[key]; if (q) undo(q, d) })))
  }
  const close = () => { setShow(false); if (preset) visit('/goals', true) }
  return <div className="page">
    <h1>{t('goals')}</h1>
    <CushionCard p={p} />
    {p && p.save > 0 && !p.tight && b.goals.length > 0 && <p className="small soft">{t('monthSave', { a: money(month, b.cur), b: money(p.save, b.cur) })}</p>}
    {b.goals.map(g => { const x = partsOf(g), left = x.n - x.done, m = (n: number) => money(n, b.cur); return <button key={g.id} className="goalcard panel" onClick={() => setOpen(g.id)}><Art g={g} />
      <span><b className="big">{nameOf(g)}</b><small>{g.who && <>{g.n}. </>}{p?.tight && left ? t('resting') : left ? tn('partsLeft', left, { a: m(x.have), b: m(g.target) }) : t('goalDone')}</small><Parts n={x.n} done={x.done} c={COL[g.c]} /></span></button> })}
    <button className={b.goals.length ? 'text' : 'line'} id="addgoal" onClick={() => setShow(true)}>{t(b.goals.length ? 'forAdd' : 'forFirst')}</button>
    {p && <Basket change={change} />}
    <Modal open={show} onClose={close} title={t('newGoal')}><GoalForm preset={preset} done={id => { close(); if (id) setOpen(id) }} /></Modal>
    <Modal open={!!g} onClose={() => setOpen(null)} title={g ? nameOf(g) : ''}>{g && <GoalView g={g} p={p} onGone={() => setOpen(null)} />}</Modal>
  </div>
}
const Art = ({ g, label }: { g: Goal; label?: string }) => { const base = profile().look.base, x = partsOf(g), f = g.pix ? x.done / x.n : Math.max(0, Math.min(1, x.have / g.target)); return <Knit className="goalart" label={label} deps={[f, g.c, g.pix, base]} draw={(cv, w) => paintGoal(cv, w, g, f, base)} /> }

// ---------- the cushion ----------
export const CushionArt = () => <div className="cushart" aria-hidden="true"><svg viewBox="0 0 314 178"><path d="M62 118q95-20 190 0q18-8 22 4q-8 12-4 26q2 14-18 10q-95 14-190 0q-20 4-18-10q4-14-4-26q4-12 22-4z" fill="#25887b" /><path d="M66 130q91-16 182 0M66 146q91 12 182 0" fill="none" stroke="#fff8ef" strokeWidth="3" strokeDasharray="7 6" strokeLinecap="round" /></svg><div><CatArt mood="sleep" scarf={null} /></div></div>
function CushionCard({ p }: { p?: Period }) {
  const s = useApp(), b = book(), c = cushionOf(b, p ? usualPace(b, p, s.today) : 0), m = (n: number) => money(n, b.cur), [ask, setAsk] = useState<AskProps | null>(null), [used, setUsed] = useState<{ a: number; n: string } | null>(null)
  const need = () => setAsk({ title: t('needHow'), button: t('useIt'), note: { label: t('needFor'), ph: t('needPh') }, hint: t('inHand', { a: m(c.have) }), go: (v, n) => {
    const a = Math.min(v, c.have), id = uid(), d = s.today; act(q => void useCushion(q, d, a, n.slice(0, 40), id)); setUsed({ a, n })
  } }), w = p ? lasts(b, p, s.today) : null
  return <section className="panel" id="cushion"><CushionArt />
    <div className="row between nowrap cushhead"><div><h2>{c.days ? tn('cush', c.days) : t('cushEmpty')}</h2><p className="soft small">{c.full ? t('cushFull', { a: m(c.have) }) : c.days ? tn('cushMore', c.goal - c.days, { a: m(c.have), b: m(c.target) }) : t('cushFirst', { a: m(c.have), b: m(c.target) })}</p></div><RowMenu title={t('cushion')} acts={[{ label: t('otherAmount'), run: () => setAsk({ title: t('cushion'), button: t('add'), go: a => put(a) }) }]} /></div>
    <Parts n={c.goal} done={Math.min(c.goal, c.days)} c="#25887b" />
    <div className="halves"><button className="pri" id="cushadd" onClick={() => void put(c.step)}>{t('addN', { a: m(c.step) })}</button><button className="line" id="need" disabled={c.have <= 0} onClick={need}>{t('needIt')}</button></div>
    <Ask ask={ask} onClose={() => setAsk(null)} />
    <Modal open={!!used} onClose={() => setUsed(null)} title={t('cushion')}>{used && <><CushionArt /><p className="big">{t('itWasFor')}</p><p>{used.n ? t('cushPaidFor', { n: used.n, a: m(used.a) }) : t('cushPaid', { a: m(used.a) })}</p>
      <div className="panel sort">{w?.until && <div><span>{t('stillLasts')}</span><b>{untilText(w)}</b></div>}<div><span>{t('borrowed')}</span><b dir="ltr">{m(0)}</b></div></div>
      <p className="soft small">{t('startAgain', { a: m(1) })}</p><a className="btn pri wide" href="/today">{t('backToday')}</a></>}</Modal></section>
}

// ---------- one goal ----------
function GoalView({ g, p, onGone }: { g: Goal; p?: Period; onGone: () => void }) {
  const s = useApp(), b = book(), x = partsOf(g), m = (n: number) => money(n, b.cur), left = round(g.target - x.have), full = x.done === x.n, note = openNote(g), days = g.by ? daysBetween(s.today, g.by) : 0, [ask, setAsk] = useState<AskProps | null>(null)
  const out = (v: number) => { const a = Math.min(v, x.have), id = uid(), k = p?.start ?? '', d = s.today; if (!a) return; act(q => void takeOut(q, k, d, a, g.id, id)); toast(t('tTaken', { a: m(a) }), () => changeBook(q => undoMove(q, k, id))) }
  return <><Art g={g} label={`${nameOf(g)}: ${t('partsDone', { a: x.done, n: x.n })}`} />
    <div className="row between nowrap"><div>{g.who && <p>{g.n}</p>}<b aria-live="polite">{t('saved', { a: m(x.have), b: m(g.target) })}</b></div>
      <RowMenu title={nameOf(g)} acts={[{ label: t('takeOut'), run: () => setAsk({ title: t('takeOut'), button: t('takeOut'), go: out }) }, { label: t('deleteGoal'), danger: true, run: () => { onGone(); changeBook(d => { d.goals = d.goals.filter(z => z.id !== g.id) }); toast(t('goalGone'), () => changeBook(d => void d.goals.push(g))) } }]} /></div>
    <Parts n={x.n} done={x.done} c={COL[g.c]} />
    {!full && g.by && <p className="soft small">{days <= 0 ? t('goalLate', { a: m(left) }) : t('perMonth', { a: m(left / Math.max(1, days / 30.4)), d: dShort(g.by) })}</p>}
    {note && <section className="daynote"><small>{t(note.last && full ? 'noteLast' : 'noteDay1')}</small><p>{note.text}</p></section>}
    {full ? <p className="big">{t('goalDone')}</p> : <>{p?.tight && <p className="soft small">{t('resting')}</p>}<button className={p?.tight ? 'line wide' : 'pri wide'} id="knitpart" onClick={() => void put(x.next, g)}>{t('addPart', { a: m(x.next) })}</button><button className="text" onClick={() => setAsk({ title: nameOf(g), button: t('add'), go: a => put(Math.min(a, left), g) })}>{t('otherAmount')}</button></>}
    <Ask ask={ask} onClose={() => setAsk(null)} /></>
}
function GoalForm({ preset, done }: { preset: string; done: (id?: string) => void }) {
  const s = useApp(), b = book(), base = profile().look.base, [who, setWho] = useState(''), [n, setN] = useState(''), [target, setT] = useState(preset), [by, setBy] = useState(''), [c, setC] = useState<Cat>('food'), [parts, setParts] = useState<'5' | '10'>('10'), [notes, setNotes] = useState(['', '', '']), [pix, setPix] = useState<Goal['pix']>(), file = useRef<HTMLInputElement>(null), a = num(target)
  return <form className="form" id="newgoal" onSubmit={e => {
    e.preventDefault(); if (!a || !n.trim()) return
    const l = notes.map(x => x.trim()).filter(Boolean), g: Goal = { id: uid(), n: n.trim().slice(0, 40), target: a, c, parts: +parts, adds: [], ...(by ? { by } : {}), ...(who.trim() ? { who: who.trim().slice(0, 40) } : {}), ...(l.length ? { notes: l } : {}), ...(pix ? { pix } : {}) }
    changeBook(d => void d.goals.push(g)); done(g.id)
  }}><label>{t('whoL')}<input id="gwho" maxLength={40} autoComplete="off" placeholder={t('whoPh')} value={who} onChange={e => setWho(e.target.value)} /></label>
    <label>{t('goalName')}<input id="gname" maxLength={40} autoComplete="off" placeholder={t('goalPh')} value={n} onChange={e => setN(e.target.value)} /></label>
    <div className="two eq"><label>{t('target')} ({sym(b.cur)})<input id="gtarget" inputMode="decimal" placeholder="0" value={target} onChange={e => setT(e.target.value)} /></label><label>{t('by')}<input id="gby" type="date" min={s.today} value={by} onChange={e => setBy(e.target.value)} /></label></div>
    <fieldset><legend>{t('partsQ')}</legend><Seg label={t('partsQ')} value={parts} options={(['5', '10'] as const).map(k => [k, a ? `${k} · ${t('partsEach', { a: n2(a / +k) })}` : k])} pick={setParts} /></fieldset>
    <fieldset><legend>{t('photoL')}</legend>{pix && <Knit className="goalart small" label={t('photoKnit')} deps={[pix, base]} draw={(cv, w) => paintGoal(cv, w, { c, pix }, 1, base)} />}
      <div className="row"><button type="button" className="line" onClick={() => file.current?.click()}>{t(pix ? 'photoOther' : 'photoAdd')}</button>{pix && <button type="button" className="text" onClick={() => setPix(undefined)}>{t('remove')}</button>}</div><small>{t('photoHint')}</small>
      <input ref={file} id="gphoto" type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setPix(await knitPhoto(f)) } catch { toast(t('photoNo')) } }} /></fieldset>
    <fieldset><legend>{t('wool')}</legend><div className="row">{CATS.map(k => <button type="button" key={k} className="dot" style={{ background: COL[k] }} aria-label={t(k)} aria-pressed={c === k} onClick={() => setC(k)} />)}</div></fieldset>
    <details><summary>{t('notesL')}</summary><small>{t('notesHint')}</small>{notes.map((x, i) => <input key={i} maxLength={120} aria-label={t('noteN', { n: i + 1 })} placeholder={i ? t('noteN', { n: i + 1 }) : t('noteEx')} value={x} onChange={e => setNotes(notes.map((y, j) => (j === i ? e.target.value : y)))} />)}</details>
    <div className="row"><button className="pri" disabled={!a || !n.trim()}>{t('startGoal')}</button><button type="button" className="line" onClick={() => done()}>{t('cancel')}</button></div></form>
}
