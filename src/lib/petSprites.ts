/**
 * Pixel art for the pet, drawn by code so there are no image files.
 * One 16x16 grid per species and stage: `#` ink, `o` eye (ink, can close), `+` faint ink, `.` see-through.
 * The body is a hollow outline, so the page shows through like a 90s LCD toy.
 */
export const SPECIES = ['slime', 'cat', 'bird', 'bunny', 'frog', 'ghost'] as const
export type Species = (typeof SPECIES)[number]
export type Stage = 'egg' | 'baby' | 'child' | 'adult'
export const SIZE = 16

type Grid = string[][]
const blank = (): Grid => Array.from({ length: SIZE }, () => Array<string>(SIZE).fill('.'))
const set = (g: Grid, x: number, y: number, ch: string) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) g[y][x] = ch }
const run = (g: Grid, x: number, y: number, n: number, ch = '#') => { for (let i = 0; i < n; i++) set(g, x + i, y, ch) }
const col = (g: Grid, x: number, y: number, n: number, ch = '#') => { for (let i = 0; i < n; i++) set(g, x, y + i, ch) }

/** Body size per stage: the feet always rest on row 13 and row 14 is left for feet, so a one pixel bob never clips. */
const DIM = { baby: { w: 8, h: 7 }, child: { w: 10, h: 9 }, adult: { w: 12, h: 11 } } as const

/** A hollow box with rounded corners; `wavy` swaps the bottom edge for a ghost hem. */
const hull = (g: Grid, x0: number, y0: number, w: number, h: number, wavy = false) => {
  run(g, x0 + 2, y0, w - 4); set(g, x0 + 1, y0 + 1, '#'); set(g, x0 + w - 2, y0 + 1, '#')
  col(g, x0, y0 + 2, h - 4); col(g, x0 + w - 1, y0 + 2, h - 4)
  if (wavy) { col(g, x0, y0 + h - 2, 1); col(g, x0 + w - 1, y0 + h - 2, 1); for (let x = 0; x < w; x++) set(g, x0 + x, y0 + h - 1, x % 2 === 0 ? '#' : '.'); return }
  set(g, x0 + 1, y0 + h - 2, '#'); set(g, x0 + w - 2, y0 + h - 2, '#'); run(g, x0 + 2, y0 + h - 1, w - 4)
}

const EGG = [
  '..####..',
  '.#....#.',
  '#......#',
  '#..++..#',
  '#......#',
  '#......#',
  '#......#',
  '.#....#.',
  '..####..',
]
const CRACK = [
  '..####..',
  '.#.#..#.',
  '#.#.#..#',
  '#...#..#',
  '#......#',
  '#......#',
  '#......#',
  '.#....#.',
  '..####..',
]
const stamp = (g: Grid, rows: string[], x0: number, y0: number) => rows.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && set(g, x0 + x, y0 + y, c)))

export function sprite(species: Species, stage: Stage, cracked = false): string[] {
  const g = blank()
  if (stage === 'egg') {
    stamp(g, cracked ? CRACK : EGG, 4, 5)
    return g.map((r) => r.join(''))
  }
  const { w, h } = DIM[stage]
  const s = stage === 'baby' ? 1 : stage === 'child' ? 2 : 3
  const x0 = (SIZE - w) / 2, y0 = 14 - h, cx = x0 + w / 2 - 1
  const eyeY = species === 'ghost' ? y0 + 4 : species === 'frog' ? y0 + 2 : y0 + 3
  const ex = s === 3 ? 3 : 2
  const eyes = (tall = s === 3) => {
    for (const x of [x0 + ex, x0 + w - 1 - ex]) { set(g, x, eyeY, 'o'); if (tall) set(g, x, eyeY + 1, 'o') }
  }
  hull(g, x0, y0, w, h, species === 'ghost')
  if (species === 'slime') {
    eyes()
    if (s > 1) run(g, cx, y0 + h - 3, 2)
    if (s === 3) { set(g, x0 + 2, y0 + 1, '+'); set(g, x0 + 3, y0 + 1, '+'); run(g, cx - 1, y0 + h - 3, 4) }
  }
  if (species === 'cat') {
    for (const x of [x0 + 2, x0 + w - 3]) { set(g, x, y0 - 1, '#'); if (s > 1) set(g, x, y0 - 2, '#') }
    eyes()
    run(g, cx, y0 + h - 3, 2)
    if (s > 1) { run(g, x0 - 2, y0 + 5, 2, '+'); run(g, x0 + w, y0 + 5, 2, '+') }
    if (s === 3) { col(g, x0 + w, y0 + h - 4, 3); set(g, x0 + w + 1, y0 + h - 5, '#') }
  }
  if (species === 'bird') {
    eyes()
    run(g, cx, y0 + 4, 2)
    if (s > 1) run(g, x0 + 1, y0 + h - 4, s, '+')
    if (s === 3) { set(g, cx, y0 - 1, '#'); set(g, cx + 1, y0 - 2, '#'); set(g, cx - 1, y0 - 2, '#') }
    set(g, x0 + 3, y0 + h, '#'); set(g, x0 + w - 4, y0 + h, '#')
  }
  if (species === 'bunny') {
    const eh = Math.min(s + 1, y0)
    for (const x of [x0 + ex, x0 + w - 1 - ex]) { col(g, x, y0 - eh, eh); col(g, x + (x < cx ? 1 : -1), y0 - eh + 1, eh - 1, '+') }
    eyes()
    set(g, cx, y0 + h - 4, '+'); set(g, cx + 1, y0 + h - 4, '+')
    if (s > 1) run(g, cx, y0 + h - 3, 2)
    if (s === 3) { run(g, x0 + 2, y0 + h, 2); run(g, x0 + w - 4, y0 + h, 2) }
  }
  if (species === 'frog') {
    run(g, x0 + 2, y0 - 1, 2); run(g, x0 + w - 4, y0 - 1, 2)
    eyes(false)
    run(g, x0 + 2, y0 + h - 4, w - 4)
    if (s === 3) { run(g, x0 + 3, y0 + h - 3, w - 6, '+'); run(g, x0 + 1, y0 + h, 3); run(g, x0 + w - 4, y0 + h, 3) }
    else if (s === 2) { set(g, x0 + 2, y0 + h, '#'); set(g, x0 + w - 3, y0 + h, '#') }
  }
  if (species === 'ghost') {
    eyes()
    if (s > 1) run(g, cx, y0 + h - 4, 2)
    if (s === 3) { set(g, x0 + 2, y0 + 6, '+'); set(g, x0 + w - 3, y0 + 6, '+'); col(g, x0 - 1, y0 + 5, 2); col(g, x0 + w, y0 + 5, 2) }
  }
  return g.map((r) => r.join(''))
}

/** Rects to draw: ink pixels plus faint ones, with the eyes optionally closed and the whole figure one pixel lower on frame B. */
export function pixels(rows: string[], o: { frame?: 0 | 1; closed?: boolean } = {}) {
  const out: { x: number; y: number; faint: boolean }[] = []
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c === '.') return
    // closed: a single eye vanishes, a two pixel eye keeps its lower half as a line
    if (c === 'o' && o.closed && rows[y - 1]?.[x] !== 'o') return
    out.push({ x, y: y + (o.frame ?? 0), faint: c === '+' })
  }))
  return out
}

/** The pixel ground shadow: two dithered rows under the feet (rows 16 and 17, one empty row below the feet so it reads as floating), wider for bigger forms. It never moves with the body. */
const HALF = { egg: 3, baby: 3, child: 4, adult: 6 } as const
export function shadow(stage: Stage): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = []
  for (const [y, hw] of [[16, HALF[stage]], [17, HALF[stage] - 1]] as const) for (let x = SIZE / 2 - hw; x < SIZE / 2 + hw; x++) if ((x + y) % 2 === 0) out.push({ x, y })
  return out
}
