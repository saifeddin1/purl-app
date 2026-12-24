import { useEffect, useState } from 'react'
import { addDays, monday } from '../shared/dates'
import { collectQuest, makeQuests, openSkein, questState, skeinPrize, type Quest } from '../shared/logic'
import { book, bookId, changeProfile, me, profile, toast, useApp } from './store'
import { money, t } from './i18n'
import { Ball, Modal, PatternArt } from './ui'

/** This week's quests are fixed the first time the week is looked at, from Today or from the shop. */
export function useWeekQuests() {
  const s = useApp(), id = bookId(), wk = monday(s.today), key = `${id}:${wk}`
  useEffect(() => { if (!profile().quests[key]) { const q = makeQuests(book(), wk, me().id); changeProfile(p => { p.quests[key] ??= q; const old = Object.keys(p.quests).sort((x, y) => (x.slice(-10) < y.slice(-10) ? -1 : 1)); for (const k of old.slice(0, -20)) delete p.quests[k] }) } }, [key])
}
export function Quests() {
  const s = useApp(), pr = profile(), b = book(), id = bookId(), wk = monday(s.today), [prize, setPrize] = useState<ReturnType<typeof skeinPrize> | null>(null)
  useWeekQuests()
  const lastWk = addDays(wk, -7), open = (w: string) => (pr.quests[`${id}:${w}`] ?? []).map(q => ({ q, w, st: questState(q, w, pr, b, s.today) }))
  const old = open(lastWk).filter(x => x.st.ok && !x.st.collected), days = [0, 1, 2, 3, 4, 5, 6].filter(i => pr.active.includes(addDays(wk, i))).length
  const row = ({ q, w, st }: { q: Quest; w: string; st: ReturnType<typeof questState> }) => <div className="quest" key={w + q.id}>
    <div><b>{t('q_' + q.kind, { g: q.kind === 'cap' ? money(q.goal, b.cur) : q.goal, c: q.cat ? t(q.cat) : '' })}</b>
      <span className="meter"><i style={{ width: Math.min(100, st.n / q.goal * 100) + '%' }} className={st.failed ? 'bad' : ''} /></span><small>{q.kind === 'cap' ? `${money(st.n, b.cur)}. ${t('q_capHint')}` : <bdi dir="ltr">{Math.min(st.n, q.goal)} / {q.goal}</bdi>}</small></div>
    {st.collected ? <small>{t('collected')}</small> : st.failed ? <small>{t('missed')}</small> : <button className="pri" disabled={!st.ok} onClick={() => { changeProfile(p => void collectQuest(p, w, q)); toast(t('tCollect', { n: q.pay })) }}>{t('collect', { n: q.pay })}</button>}</div>
  return <section id="quests" className="panel"><h2>{t('quests')}</h2>{open(wk).map(row)}{old.length > 0 && <><h3>{t('lastQuests')}</h3>{old.map(row)}</>}
    <h3>{t('skein')}</h3><p>{pr.skeins ? t('skeinReady', { n: pr.skeins }) : t('skeinDays', { n: days })}</p><p className="small dimt">{t('skeinHint')}</p>
    {pr.skeins > 0 && <button id="skein" className="pri" onClick={() => { const z = skeinPrize(profile()), d = s.today; changeProfile(p => openSkein(p, d, z)); setPrize(z) }}>{t('openIt')}</button>}
    <Modal open={!!prize} onClose={() => setPrize(null)} title={t('skein')}>{prize && <div className="prize">{prize.kind === 'pattern' ? <PatternArt id={prize.value} look={pr.look} /> : <div className="ball"><Ball c={prize.kind === 'spare' ? '#25887b' : '#3f97d8'} /></div>}<p className="big">{prize.kind === 'pattern' ? t('gotPattern', { p: t('p_' + prize.value) }) : prize.kind === 'spare' ? t('gotSpare') : t('gotStitches', { n: prize.value })}</p><button className="pri" onClick={() => setPrize(null)}>{t('nice')}</button></div>}</Modal>
  </section>
}

