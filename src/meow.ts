// The cat's voice: short recordings in src/sounds. The start of the file name decides when a sound may play:
//   touch-*  when the cat is touched
//   happy-*  when the cat is touched, or a row is finished
//   upset-*  when a day goes over budget
const files = Object.entries(import.meta.glob<string>('./sounds/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => ({ name: path.slice(9, -4), url }))
const START = { touch: ['touch-', 'happy-'], happy: ['happy-'], upset: ['upset-'] }

const KEY = 'purl-cat-quiet'
export const quiet = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export const setQuiet = (v: boolean) => { try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { /* private mode */ } }

const loaded = new Map<string, HTMLAudioElement>()
const load = (url: string) => { let a = loaded.get(url); if (!a) { a = new Audio(url); a.preload = 'auto'; loaded.set(url, a) } return a }
/** Fetches the recordings early, so the first touch answers at once. */
export const warmUp = () => { if (!quiet()) files.forEach(f => load(f.url)) }

let now: HTMLAudioElement | null = null, last = ''
/** Plays a random sound, never the same one twice in a row, and tells the drawn cat to move its mouth. */
export function meow(kind: keyof typeof START) {
  const all = files.filter(f => START[kind].some(p => f.name.startsWith(p))), other = all.filter(f => f.name !== last), pool = other.length ? other : all, f = pool[Math.floor(Math.random() * pool.length)]
  const mouth = (sec: number) => dispatchEvent(new CustomEvent('purl-meow', { detail: { name: f?.name ?? '', ms: Math.min(3000, sec * 1000), open: !f?.name.includes('purr') } }))
  if (f) last = f.name
  if (!f || quiet()) return mouth(.6)
  now?.pause()
  const a = now = load(f.url); a.currentTime = 0
  a.play().then(() => mouth(a.duration || .6)).catch(() => { /* interrupted by the next sound, or blocked by the browser */ })
}
