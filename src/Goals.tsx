import { visit } from './route'
import { useRef, useState } from 'react'
import { CATS, COL, care, current, num, round, uid, type Cat, type Goal, type Period } from '../shared/logic'
import { cushionOf, deposit, fromDays, goalPace, goalPlan, openNote, partsOf, takeOut, undoMove, useCushion, usualPace } from '../shared/lasting'
import { act, app, book, changeBook, changeProfile, me, profile, toast, useApp } from './store'
import { hasPlus } from '../shared/plus'
import { Basket, type Change } from './Extras'
import { dShort, money, n2, sym, t, tn } from './i18n'
import { Ask, AskForm, type AskProps } from './Ask'
import { CatArt } from './cat'
import { canSpare } from './Lasting'
import { knitPhoto, paintGoal } from './pix'
import { Knit, Modal, RowMenu, Seg, Split, Tip } from './ui'

/** A plan is never money saved, so it is said as a sentence and never drawn on the parts. */
const planText = (p: NonNullable<ReturnType<typeof goalPlan>>, g: Goal, cur: string) => (p.late ? t('goalLate', { a: money(p.left, cur) }) : t('perMonth', { a: money(p.each, cur), d: dShort(g.by!) }))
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
  // The basket lives here now, so a purchase made from it goes into the open month without Today's animation.
  const change: Change = (f, msg, undo, logged) => {
    const key = p!.start; act(d => { const q = d.periods[key]; if (q) f(q, d) }, logged)
    toast(msg, undo && (() => changeBook(d => { const q = d.periods[key]; if (q) undo(q, d) })))
  }
  const close = () => { setShow(false); if (preset) visit('/goals', true) }
  return <div className="page wide2">
    <h1>{t('goals')}</h1>
    <Split a={<>{b.goals.map(g => { const x = partsOf(g), left = x.n - x.done, m = (n: number) => money(n, b.cur); return <button key={g.id} className="goalcard panel" onClick={() => setOpen(g.id)}><Art g={g} />
      <span><b className="big">{nameOf(g)}</b>{g.who && <small>{g.n}</small>}<small>{left ? t('saved', { a: m(x.have), b: m(g.target) }) : t('goalDone')}</small>{(() => { const pl = goalPlan(g, s.today, b.payday); return pl && <small>{planText(pl, g, b.cur)}</small> })()}{left > 0 && <Parts n={x.n} done={x.done} c={COL[g.c]} />}</span><i className="go" aria-hidden="true">›</i></button> })}
    <button className="line" id="addgoal" onClick={() => setShow(true)}>{t('newGoal')}</button></>} b={<><CushionCard p={p} />{p && <Basket change={change} />}</>} />
    <Modal open={show} onClose={close} title={t('newGoal')}><GoalForm preset={preset} done={id => { close(); setOpen(id) }} /></Modal>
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
  } })
  return <section className="panel" id="cushion"><CushionArt />
    <div className="row between nowrap cushhead"><div><h2>{c.days ? tn('cush', c.days) : t('cushion')}</h2><p className="soft small">{t('saved', { a: m(c.have), b: m(c.target) })}</p></div><RowMenu title={t('cushion')} acts={[{ label: t('otherAmount'), run: () => setAsk({ title: t('cushion'), button: t('add'), go: a => put(a) }) }]} /></div>
    <Parts n={c.goal} done={Math.min(c.goal, c.days)} c="#25887b" />
    <div className="halves"><button className="pri" id="cushadd" onClick={() => void put(c.step)}>{t('addN', { a: m(c.step) })}</button><button className="line" id="need" disabled={c.have <= 0} onClick={need}>{t('needIt')}</button></div>
    <Ask ask={ask} onClose={() => setAsk(null)} />
    <Modal open={!!used} onClose={() => setUsed(null)} title={t('cushion')}>{used && <><CushionArt /><p className="big">{used.n ? t('cushPaidFor', { n: used.n, a: m(used.a) }) : t('cushPaid', { a: m(used.a) })}</p>
      <a className="btn pri wide" href="/today">{t('backToday')}</a></>}</Modal></section>
}

// ---------- one goal ----------
/** Plus: what each week needs, where the goal is heading at your own pace, and a fairer date when that comes after the chosen one. */
function AtPace({ g }: { g: Goal }) {
  const s = useApp(), b = book(), x = goalPace(g, s.today); if (!x || (!x.week && !x.finish)) return null
  return <div className="pace">{x.week > 0 && <p className="soft small">{t('perWeek', { a: money(x.week, b.cur) })}</p>}
    {x.finish && <p className="small">{t('atPace', { d: dShort(x.finish) + (x.finish.slice(0, 4) !== s.today.slice(0, 4) ? ' ' + x.finish.slice(0, 4) : '') })}</p>}
    {x.late && <button className="text" id="movedate" onClick={() => { const old = g.by, to = x.finish!; changeBook(d => { const z = d.goals.find(q => q.id === g.id); if (z) z.by = to }); toast(t('dateMoved', { d: dShort(to) }), () => changeBook(d => { const z = d.goals.find(q => q.id === g.id); if (z) z.by = old })) }}>{t('moveDate', { d: dShort(x.finish!) })}</button>}</div>
}
function GoalView({ g, p, onGone }: { g: Goal; p?: Period; onGone: () => void }) {
  const s = useApp(), b = book(), x = partsOf(g), m = (n: number) => money(n, b.cur), left = round(g.target - x.have), full = x.done === x.n, note = openNote(g), plan = goalPlan(g, s.today, b.payday), [ask, setAsk] = useState<AskProps | null>(null)
  const out = (v: number) => { const a = Math.min(v, x.have), id = uid(), k = p?.start ?? '', d = s.today; if (!a) return; act(q => void takeOut(q, k, d, a, g.id, id)); toast(t('tTaken', { a: m(a) }), () => changeBook(q => undoMove(q, k, id))) }
  return <><Art g={g} label={`${nameOf(g)}: ${t('partsDone', { a: x.done, n: x.n })}`} />
    <div className="row between nowrap"><div>{g.who && <p>{g.n}</p>}<b aria-live="polite">{t('saved', { a: m(x.have), b: m(g.target) })}</b></div>
      <RowMenu title={nameOf(g)} acts={[{ label: t('takeOut'), run: () => setAsk({ title: t('takeOut'), button: t('takeOut'), go: out }) }, { label: t('deleteGoal'), danger: true, run: () => { onGone(); changeBook(d => { d.goals = d.goals.filter(z => z.id !== g.id) }); toast(t('goalGone'), () => changeBook(d => void d.goals.push(g))) } }]} /></div>
    <Parts n={x.n} done={x.done} c={COL[g.c]} />
    {plan && <p className="soft small">{planText(plan, g, b.cur)}</p>}
    {!full && hasPlus(me().plus, s.today) && <AtPace g={g} />}
    {note && <section className="daynote"><small>{t(note.last && full ? 'noteLast' : 'noteDay1')}</small><p dir="auto">{note.text}</p></section>}
    {ask ? <><h3>{ask.title}</h3><AskForm {...ask} onClose={() => setAsk(null)} /><button className="text" onClick={() => setAsk(null)}>{t('back')}</button></> : full ? <p className="big">{t('goalDone')}</p> : <>{p?.tight && <p className="soft small">{t('resting')}</p>}<button className={p?.tight ? 'line wide' : 'pri wide'} id="knitpart" onClick={() => void put(x.next, g)}>{t('addPart', { a: m(x.next) })}</button><button className="text" onClick={() => setAsk({ title: t('otherAmount'), button: t('add'), go: a => put(Math.min(a, left), g) })}>{t('otherAmount')}</button></>}</>
}
function GoalForm({ preset, done }: { preset: string; done: (id: string) => void }) {
  const s = useApp(), b = book(), base = profile().look.base, [who, setWho] = useState(''), [n, setN] = useState(''), [target, setT] = useState(preset), [by, setBy] = useState(''), [c, setC] = useState<Cat>('food'), [parts, setParts] = useState<'5' | '10'>('10'), [notes, setNotes] = useState(['', '', '']), [pix, setPix] = useState<Goal['pix']>(), file = useRef<HTMLInputElement>(null), a = num(target)
  return <form className="form" id="newgoal" onSubmit={e => {
    e.preventDefault(); if (!a || !n.trim()) return
    const l = notes.map(x => x.trim()).filter(Boolean), g: Goal = { id: uid(), n: n.trim().slice(0, 40), target: a, c, parts: +parts, adds: [], ...(by ? { by } : {}), ...(who.trim() ? { who: who.trim().slice(0, 40) } : {}), ...(l.length ? { notes: l } : {}), ...(pix ? { pix } : {}) }
    changeBook(d => void d.goals.push(g)); done(g.id)
  }}><label>{t('whoL')}<input id="gwho" maxLength={40} autoComplete="off" placeholder={t('whoPh')} value={who} onChange={e => setWho(e.target.value)} /></label>
    <label>{t('goalName')}<input id="gname" maxLength={40} autoComplete="off" placeholder={t('goalPh')} value={n} onChange={e => setN(e.target.value)} /></label>
    <div className="two eq"><label>{t('target')} ({sym(b.cur)})<input id="gtarget" inputMode="decimal" placeholder="0" value={target} onChange={e => setT(e.target.value)} /></label><label>{t('by')}<input id="gby" type="date" min={s.today} value={by} onChange={e => setBy(e.target.value)} /></label></div>
    <fieldset><legend>{t('partsQ')}</legend><Seg label={t('partsQ')} value={parts} options={(['5', '10'] as const).map(k => [k, a ? <bdi dir="ltr">{k} × {n2(a / +k)}</bdi> : k])} pick={setParts} /></fieldset>
    <fieldset><legend className="tiprow">{t('photoL')}<Tip>{t('photoHint')}</Tip></legend>{pix && <Knit className="goalart small" label={t('photoKnit')} deps={[pix, base]} draw={(cv, w) => paintGoal(cv, w, { c, pix }, 1, base)} />}
      <div className="row"><button type="button" className="line" onClick={() => file.current?.click()}>{t(pix ? 'photoOther' : 'photoAdd')}</button>{pix && <button type="button" className="text" onClick={() => setPix(undefined)}>{t('remove')}</button>}</div>
      <input ref={file} id="gphoto" type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setPix(await knitPhoto(f)) } catch { toast(t('photoNo')) } }} /></fieldset>
    <fieldset><legend>{t('wool')}</legend><div className="row">{CATS.map(k => <button type="button" key={k} className="dot" style={{ background: COL[k] }} aria-label={t(k)} aria-pressed={c === k} onClick={() => setC(k)} />)}</div></fieldset>
    <details><summary>{t('notesL')}</summary>{notes.map((x, i) => <input key={i} maxLength={120} aria-label={t('noteN', { n: i + 1 })} placeholder={i ? t('noteN', { n: i + 1 }) : t('noteEx')} value={x} onChange={e => setNotes(notes.map((y, j) => (j === i ? e.target.value : y)))} />)}</details>
    <button className="pri wide" disabled={!a || !n.trim()}>{t('startGoal')}</button></form>
}
