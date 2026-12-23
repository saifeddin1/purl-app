import { useEffect, useRef } from 'react'
import { COL, type Cat } from '../shared/logic'
import { CREAM } from './knit'
import { warmUp } from './meow'

export type Mood = 'idle' | 'play' | 'sleep' | 'happy' | 'sad'
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** Small movements, each on its own random clock, so the cat never repeats itself. */
function useLife(ref: React.RefObject<SVGSVGElement | null>, mood: Mood) {
  useEffect(() => {
    const svg = ref.current; if (!svg || still()) return
    const timers = new Set<ReturnType<typeof setTimeout>>(), $ = (c: string) => svg.querySelector<SVGElement>('.' + c)
    const move = (c: string, frames: string[], ms: number) => $(c)?.animate(frames.map(transform => ({ transform })), { duration: ms, easing: 'ease-in-out' })
    const often = (lo: number, hi: number, f: () => void) => { const next = () => { const id = setTimeout(() => { timers.delete(id); if (!document.hidden) f(); next() }, rnd(lo, hi)); timers.add(id) }; next() }
    const awake = mood !== 'sleep', O = 'none'
    if (awake) {
      often(1400, 5200, () => { const shut = 'scaleY(.08)'; move('lids', Math.random() < .25 ? [O, shut, O, shut, O] : [O, shut, O], Math.random() < .25 ? 420 : 190) })
      often(2600, 7500, () => { const to = `translate(${rnd(-5, 5)}px,${rnd(-2, 2.5)}px)`; move('gaze', [O, to, to, to, O], rnd(900, 1900)) })
      often(4000, 11000, () => move('muzzle', [O, 'translateY(-1.5px)', O, 'translateY(-1.5px)', O], 460))
    }
    if (mood === 'idle' || mood === 'sad') often(5000, 13000, () => { const to = `rotate(${rnd(4, 8) * (Math.random() < .5 ? -1 : 1)}deg)`; move('head', [O, to, to, O], rnd(1300, 2300)) })
    often(2500, 9000, () => { const left = Math.random() < .5, a = left ? -13 : 13; move(left ? 'earl' : 'earr', [O, `rotate(${a}deg)`, O, `rotate(${a * .6}deg)`, O], 380) })
    if (mood !== 'happy') often(2200, 6500, () => { const a = rnd(8, 20); move('tail', [O, `rotate(${a}deg)`, `rotate(${-a * .4}deg)`, O], rnd(700, 1500)) })
    if (awake && mood !== 'play') often(1200, 6000, () => {
      const h = rnd(10, 46), x = rnd(-8, 12), turn = x * 9
      move('yarn', [O, `translate(${x * .5}px,${-h}px) rotate(${turn * .5}deg)`, `translate(${x}px,0) rotate(${turn}deg)`, `translate(${x}px,${-h * .3}px) rotate(${turn}deg)`, `translate(${x}px,0) rotate(${turn}deg)`, O], 700 + h * 14)
    })
    return () => { timers.forEach(clearTimeout) }
  }, [mood])
  useEffect(() => {
    const talk = (e: Event) => {
      const { ms, open } = (e as CustomEvent<{ ms: number; open: boolean }>).detail, svg = ref.current; if (!svg || still()) return
      if (open) svg.querySelector('.mouth')?.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)', offset: .3 }, { transform: 'scaleY(.75)', offset: .65 }, { transform: 'scaleY(0)' }], { duration: Math.max(260, ms), easing: 'ease-in-out' })
      else svg.querySelector('.body')?.animate([{ transform: 'none' }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: ms / 2, iterations: 2, easing: 'ease-in-out' })
    }
    addEventListener('purl-meow', talk); return () => removeEventListener('purl-meow', talk)
  }, [])
}

export function CatArt({ mood, scarf }: { mood: Mood; scarf: Cat[] | null }) {
  const f = '#e8963f', d = '#b96a1f', ink = '#3a1a12', shut = mood === 'sleep' || mood === 'happy', s = scarf?.map(c => COL[c]), ref = useRef<SVGSVGElement>(null)
  useLife(ref, mood)
  useEffect(warmUp, [])
  return <svg ref={ref} viewBox="0 0 200 150" className={'catart ' + mood} aria-hidden="true">
    <ellipse cx="100" cy="141" rx="82" ry="7" fill="#14233d26" />
    <path className="tail" d="M146 128q34 2 32-26q-1-16-14-16" fill="none" stroke={f} strokeWidth="13" strokeLinecap="round" />
    <g className="body"><path d="M58 140q-6-52 42-54q50 2 46 54z" fill={f} /><path d="M78 140q0-30 22-30t22 30z" fill="#fbe3c3" />
      <path d="M132 100l12 4M134 112l11 3M66 100l-11 4M65 112l-10 3" stroke={d} strokeWidth="5" strokeLinecap="round" /></g>
    <g className="head"><g className="earl"><path d="M58 40l-3-31 25 15z" fill={f} /><path d="M62 31l-2-14 12 8z" fill="#f3b7a4" /></g><g className="earr"><path d="M142 40l3-31-25 15z" fill={f} /><path d="M138 31l2-14-12 8z" fill="#f3b7a4" /></g>
      <ellipse cx="100" cy="54" rx="46" ry="37" fill={f} /><path d="M100 18v13M88 20l2 11M112 20l-2 11" stroke={d} strokeWidth="5" strokeLinecap="round" /><ellipse cx="100" cy="68" rx="20" ry="15" fill="#fbe3c3" />
      {shut ? <path d="M72 53q8 8 16 0M112 53q8 8 16 0" fill="none" stroke={ink} strokeWidth="3.5" strokeLinecap="round" /> : <g className="lids"><g className="gaze"><ellipse cx="80" cy="52" rx={mood === 'play' ? 8 : 6} ry="8" fill={ink} /><ellipse cx="120" cy="52" rx={mood === 'play' ? 8 : 6} ry="8" fill={ink} /><circle cx="82.500" cy="48.500" r="2.500" fill="#fff" /><circle cx="122.500" cy="48.500" r="2.500" fill="#fff" /></g></g>}
      {mood === 'sad' && <path d="M69 43l17-6M131 43l-17-6" stroke={ink} strokeWidth="3.500" strokeLinecap="round" />}
      <g className="muzzle"><path d="M95 62h10l-5 6z" fill="#b5523f" /><path d={mood === 'sad' ? 'M100 68v3M91 77q9-9 18 0' : 'M100 68q-1 7-9 6M100 68q1 7 9 6'} fill="none" stroke={ink} strokeWidth="2.500" strokeLinecap="round" />
        <g className="mouth"><path d="M92 73q8-3 16 0q-1 13-8 13t-8-13z" fill={ink} /><ellipse cx="100" cy="82" rx="4" ry="3" fill="#d9705c" /></g>
        <path d="M58 64l-17-3M58 71l-16 3M142 64l17-3M142 71l16 3" stroke={d} strokeWidth="2" strokeLinecap="round" /></g></g>
    {s && <g><path d="M60 82q40 22 80 0l3 13q-43 22-86 0z" fill={s[0]} /><path d="M66 90q34 16 68 0" fill="none" stroke={s[1] ?? CREAM} strokeWidth="4" /><path d="M118 98l15-5 8 36-17 3z" fill={s[0]} /><path d="M121 110l16-4M123 120l16-4" stroke={s[1] ?? CREAM} strokeWidth="4" /><path d="M125 132v7M131 131v7M138 129v7" stroke={s[2] ?? s[0]} strokeWidth="2.500" strokeLinecap="round" /></g>}
    <g className="yarn"><circle cx="38" cy="122" r="17" fill={s?.[0] ?? COL.fun} /><path d="M24 116q14 2 20 20M30 109q15 5 19 22M22 126q10-15 28-15" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2" /></g>
    <path className="paw" d="M70 132q-10 0-12 8h22q-1-8-10-8" fill="#fbe3c3" /><path d="M130 132q10 0 12 8h-22q1-8 10-8" fill="#fbe3c3" />
    {mood === 'sleep' && <text x="150" y="28" fontSize="20" fontWeight="800" fill="currentColor" fontFamily="Bricolage Grotesque">z z</text>}
  </svg>
}
