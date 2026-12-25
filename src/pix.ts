import { PIX, type Goal } from '../shared/logic'
import { baseColor, paintGrid, CREAM } from './knit'
import { isDark } from './theme'
import { COL } from '../shared/logic'

/** Turns a photo into 28 by 35 stitches in at most 16 colours. It all happens in the browser: the photo is not sent or kept. */
export async function knitPhoto(f: File): Promise<NonNullable<Goal['pix']>> {
  const url = URL.createObjectURL(f)
  try {
    const img = new Image(); img.src = url; await img.decode()
    const side = Math.min(img.naturalWidth, img.naturalHeight); if (!side) throw new Error('empty')
    // Going down in halves keeps faces readable, a single big step does not.
    let cv = document.createElement('canvas'), n = Math.min(side, 1120); cv.width = cv.height = n
    // A tall picture is cropped a little above its middle, where faces usually are.
    cv.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) * .35, side, side, 0, 0, n, n)
    while (n > 140) { const c = document.createElement('canvas'); n = Math.round(n / 2); c.width = c.height = n; c.getContext('2d')!.drawImage(cv, 0, 0, n, n); cv = c }
    const end = document.createElement('canvas'); end.width = PIX.w; end.height = PIX.h; const g = end.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, PIX.w, PIX.h); g.filter = 'contrast(1.15) saturate(1.2)'; g.drawImage(cv, 0, 0, PIX.w, PIX.h)
    const px = g.getImageData(0, 0, PIX.w, PIX.h).data, dots = Array.from({ length: PIX.w * PIX.h }, (_, i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]])
    return reduce(dots)
  } finally { URL.revokeObjectURL(url) }
}
const far = (a: number[], b: number[]) => 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2
/** Picks 16 wools that fit the picture best: start far apart, then settle. */
function reduce(dots: number[][]) {
  const wool = [dots[Math.floor(dots.length / 2)]]
  while (wool.length < 16) { let best = dots[0], d = -1; for (const x of dots) { const q = Math.min(...wool.map(w => far(x, w))); if (q > d) { d = q; best = x } } if (d <= 0) break; wool.push(best) }
  const near = (x: number[]) => wool.reduce((k, w, i) => (far(x, w) < far(x, wool[k]) ? i : k), 0)
  for (let r = 0; r < 8; r++) { const sum = wool.map(() => [0, 0, 0, 0]); for (const x of dots) { const q = sum[near(x)]; q[0] += x[0]; q[1] += x[1]; q[2] += x[2]; q[3]++ } sum.forEach((q, i) => { if (q[3]) wool[i] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]] }) }
  return { p: wool.map(w => '#' + w.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')), s: dots.map(x => near(x).toString(16)).join('') }
}
/** A goal as knitting, from the bottom up. `f` is how much of it is done. */
export function paintGoal(cv: HTMLCanvasElement, W: number, g: Pick<Goal, 'c' | 'pix'>, f: number, base: string) {
  const bare = isDark() ? '#33435f' : '#cfdae5', b = baseColor(base), { w, h } = PIX, x = g.pix
  if (x) { const from = h - Math.round(h * f); return paintGrid(cv, W, w, h, (c, r) => (r >= from ? x.p[parseInt(x.s[r * w + c], 16)] ?? bare : bare)) }
  const n = Math.round(w * h * f); paintGrid(cv, W, w, h, (c, r) => { const i = (h - 1 - r) * w + c, edge = r < 1 || r > h - 2 || c < 1 || c > w - 2; return i >= n ? bare : (c + r) % 12 === 0 || (c - r + 48) % 12 === 0 ? CREAM : edge ? b : COL[g.c] })
}
