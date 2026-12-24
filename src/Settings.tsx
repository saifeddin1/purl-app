import { visit } from './route'
import { useEffect, useRef, useState } from 'react'
import { ITEMS, current, readBackup, setPayday } from '../shared/logic'
import { api, book, changeBook, changeProfile, info, logout, me, profile, set, toast, useApp } from './store'
import { LANGS, dShort, errText, money, t } from './i18n'
import { CatName } from './Today'
import { meow, quiet, setQuiet } from './meow'
import { CurrencyPick, LinkBox, Seg, copy, saveFile } from './ui'
import { setTheme, theme, type Theme } from './theme'

let install: any = null
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; set({}) })
const script = (u: string) => `// Purl widget for Scriptable (iPhone)
const w = new ListWidget(); w.backgroundColor = new Color("#d5e1ec"); w.refreshAfterDate = new Date(Date.now() + 15 * 60000)
const ink = new Color("#14233d"), text = (s, f) => { const x = w.addText(String(s)); x.font = f; x.textColor = ink; x.minimumScaleFactor = 0.5; x.lineLimit = 1 }
try {
  const d = await new Request("${u}").loadJSON()
  text("Purl", Font.semiboldSystemFont(13)); w.addSpacer()
  text(d.ready ? d.left : "–", Font.heavyRoundedSystemFont(40)); text(d.cur, Font.semiboldSystemFont(14)); w.addSpacer()
  text("Streak " + d.streak, Font.systemFont(13))
} catch (e) { text("Purl can't reach your server", Font.systemFont(13)) }
Script.setWidget(w); if (!config.runsInWidget) await w.presentSmall(); Script.complete()`

export function Settings() {
  const s = useApp(), pr = profile(), b = book(), file = useRef<HTMLInputElement>(null), [text, setText] = useState(''), [ready, setReady] = useState<ReturnType<typeof readBackup>>(null), [old, setOld] = useState(''), [nw, setNw] = useState(''), [del, setDel] = useState(''), [sound, setSound] = useState(() => !quiet()), [look, setLook] = useState<Theme>(theme)
  const run = (f: () => Promise<unknown>) => (e?: { preventDefault(): void }) => { e?.preventDefault(); f().catch(x => toast(errText(x))) }
  const load = (v: string) => { const r = readBackup(v); if (!r) return toast(t('importBad')); setReady(r) }
  const u = me().widget, apiUrl = `${location.origin}/api/widget/${u}`
  const payday = (d: number) => { const day = Math.min(28, Math.max(1, d)), today = s.today; if (day === b.payday) return; changeBook(x => setPayday(x, day, today)); const p = current(book(), today); toast(p ? t('paydaySaved', { d: dShort(p.end) }) : t('planSaved')) }
  const owned = ITEMS.filter(i => i.kind === 'bg' && pr.owned.includes(i.id))
  return <div className="page settings">
    <h1>{t('settings')}</h1>
    <section className="panel" id="appearance"><h2>{t('appearance')}</h2>
      <Seg label={t('themeGroup')} value={look} options={[['light', t('themeL')], ['dark', t('themeD')], ['auto', t('themeA')]]} pick={v => { setLook(v); setTheme(v) }} />
      <p className="label">{t('bg')}</p>
      <div className="swatches" role="radiogroup" aria-label={t('bg')}>{owned.map(i => <button key={i.id} type="button" role="radio" className="dot" aria-checked={pr.look.bg === i.id} aria-label={t('i_' + i.id)} title={t('i_' + i.id)} style={{ background: i.color }} onClick={() => changeProfile(p => { p.look.bg = i.id })} />)}</div>
      {owned.length < ITEMS.filter(i => i.kind === 'bg').length && <a href="/shop">{t('moreColours')}</a>}
    </section>
    <section className="panel" id="money"><h2>{t('moneySet')}</h2>
      <p className="label">{t('currency')}</p>
      <CurrencyPick value={b.cur} pick={c => changeBook(d => { d.cur = c })} />
      <p className="soft small">{t('curHint', { x: money(85.89, b.cur) })}</p>
      <div className="row between nowrap line-top"><div><p className="label">{t('paydayQ')}</p><p className="soft small">{t('paydayHint')}</p></div>
        <div className="stepper"><button type="button" aria-label={t('dayMinus')} disabled={b.payday <= 1} onClick={() => payday(b.payday - 1)}>−</button><output id="spay">{b.payday}</output><button type="button" aria-label={t('dayPlus')} disabled={b.payday >= 28} onClick={() => payday(b.payday + 1)}>+</button></div></div>
    </section>
    <section className="panel"><h2>{t('theCat')}</h2><CatName key={pr.cat} /><label className="tick"><input id="catsound" type="checkbox" checked={sound} onChange={e => { setQuiet(!e.target.checked); setSound(e.target.checked); if (e.target.checked) meow('happy') }} />{t('catSounds')}</label></section>
    <section className="panel"><h2>{t('language')}</h2><div className="row">{LANGS.map(([k, n]) => <button key={k} className={pr.lang === k ? 'pri' : 'line'} aria-pressed={pr.lang === k} lang={k} onClick={() => changeProfile(p => { p.lang = k })}>{n}</button>)}</div></section>
    <section className="panel list-rows">
      <details><summary>{t('w_name')}</summary><p className="soft">{t('w_again')}</p><button className="line" id="replay" onClick={() => { changeProfile(p => { p.tour = [] }); visit('/today') }}>{t('w_show')}</button></details>
      <details id="widget"><summary>{t('widget')}</summary><p className="soft">{t('widgetHint')}</p>{u ? <><LinkBox id="widgetlink" url={`${location.origin}/w/${u}`} /><p>{t('widgetHow')}</p><div className="row"><button className="line" onClick={() => copy(script(apiUrl))}>{t('widgetScript')}</button><button className="text" onClick={run(async () => { await api('DELETE', '/widget'); set({ user: { ...me(), widget: null } }) })}>{t('widgetOff')}</button></div></> : <button className="pri" id="widgeton" onClick={run(async () => { const r = await api('POST', '/widget', {}); set({ user: { ...me(), widget: r.widget } }) })}>{t('widgetOn')}</button>}
        {install && <button className="line" onClick={() => { install.prompt(); install = null; set({}) }}>{t('installApp')}</button>}</details>
      <details><summary>{t('backup')}</summary><p className="soft">{t('backupHint')}</p><div className="row"><button className="pri" id="export" onClick={() => saveFile(new Blob([JSON.stringify({ purl: 1, name: info().name, book: b }, null, 1)], { type: 'application/json' }), `purl-${s.today}.json`)}>{t('export')}</button><button className="line" onClick={() => file.current?.click()}>{t('import')}</button><input ref={file} id="ifile" type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) load(await f.text()) }} /></div>
        <label>{t('pasteOld')}<textarea id="paste" rows={2} dir="ltr" value={text} onChange={e => { setText(e.target.value); setReady(null) }} /></label>
        {ready ? <div className="invite"><p>{t('importSure', { b: info().name })}</p><button className="pri" id="doimport" onClick={() => { const x = ready.book; changeBook(d => { Object.assign(d, structuredClone(x)) }); setReady(null); setText(''); toast(t('imported', { n: Object.keys(x.periods).length })) }}>{t('importIt')}</button></div> : text.trim() && <button className="line" id="readpaste" onClick={() => load(text)}>{t('importIt')}</button>}</details>
      <details><summary>{t('changePw')}</summary><form className="form" onSubmit={run(async () => { await api('POST', '/password', { password: old, next: nw }); setOld(''); setNw(''); toast(t('pwChanged')) })}><input hidden readOnly autoComplete="username" value={me().email} /><label>{t('oldPw')}<input id="oldpw" type="password" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} /></label><label>{t('newPw')}<input id="newpw" type="password" autoComplete="new-password" value={nw} onChange={e => setNw(e.target.value)} /><small>{t('pwHint')}</small></label><div><button className="pri">{t('changePw')}</button></div></form></details>
      <details><summary className="hot">{t('deleteAcc')}</summary><form className="form" onSubmit={run(async () => { await api('POST', '/delete-account', { password: del }); set({ user: null }); visit('/') })}><p>{t('deleteHint')}</p><label>{t('password')}<input id="delpw" type="password" autoComplete="current-password" value={del} onChange={e => setDel(e.target.value)} /></label><div><button className="line hot">{t('deleteAcc')}</button></div></form></details>
    </section>
    <section className="panel"><h2>{t('account')}</h2><p><bdi>{me().email}</bdi></p><button className="line" id="logout" onClick={() => logout()}>{t('logout')}</button></section>
  </div>
}
