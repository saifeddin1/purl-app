import { COL, type Cat, type Wool } from '../shared/logic'
import { app, book } from './store'
import { t } from './i18n'

/** Colours a new wool can take: bright enough to read in a scarf, apart from the six built-in ones. */
export const PALETTE = ['#e2456f', '#f07c3a', '#c9a227', '#7cb342', '#1e88a8', '#3949ab', '#8e24aa', '#6d4c41', '#546e7a', '#ec407a', '#26a69a', '#5c6bc0']
export const MAX_WOOLS = 20
export const wools = (): Wool[] => (app().user ? book().wools ?? [] : [])
export const liveWools = () => wools().filter(w => !w.off)
/** The name and colour a purchase shows: its own wool if it has one, else the built-in one. */
export function wool(i: { c: Cat; k?: string }) { const w = i.k ? wools().find(x => x.id === i.k) : undefined; return { key: w ? w.id : i.c, name: w?.n ?? t(i.c), color: w?.color ?? COL[i.c] } }
