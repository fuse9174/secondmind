import { useMemo } from 'react'
import { pixels, shadow, sprite, type Species, type Stage } from '@/lib/petSprites'

/** A thin outline in the page colour, so the ink stays readable over dark cards in light mode and light cards in dark mode. */
const HALO = ['2px 0', '-2px 0', '0 2px', '0 -2px'].map((o) => `drop-shadow(${o} 0 var(--background))`).join(' ')
const Z = [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]
const SPARK = [[-3, 4], [-2, 3], [-2, 5], [-1, 4], [17, 2], [18, 1], [18, 3], [19, 2]]

/** The pet: a shadow layer that stays on the ground under a body layer that bobs and hops, both made of 1x1 squares. Ink follows the text colour; the Opacity setting (--panel-a, never below half) fades both. */
export function PetSprite({ species, stage, frame = 0, closed, flip, sleep, cheer, cracked, cell = 4 }: {
  species: Species; stage: Stage; frame?: 0 | 1; closed?: boolean; flip?: boolean; sleep?: boolean; cheer?: boolean; cracked?: boolean; cell?: number
}) {
  const rows = useMemo(() => sprite(species, stage, cracked), [species, stage, cracked])
  const px = pixels(rows, { frame, closed: closed || sleep })
  const size = cell * 24
  const svg = { viewBox: '-4 -4 24 24', width: size, height: size, shapeRendering: 'crispEdges' as const, fill: 'currentColor', 'aria-hidden': true, className: 'absolute inset-0' }
  return (
    <span className="relative block" style={{ width: size, height: size, opacity: 'max(var(--panel-a, 1), 0.5)', transform: flip ? 'scaleX(-1)' : undefined }}>
      <svg {...svg} className={cheer ? 'pet-shadow absolute inset-0' : svg.className}>
        {shadow(stage).map((p) => <rect key={`${p.x}.${p.y}`} x={p.x} y={p.y} width={1} height={1} opacity={0.28} />)}
      </svg>
      <svg {...svg} className={cheer ? 'pet-hop absolute inset-0' : svg.className} style={{ filter: HALO }}>
        {px.map((p) => <rect key={`${p.x}.${p.y}`} x={p.x} y={p.y} width={1} height={1} opacity={p.faint ? 0.35 : 1} />)}
        {sleep && Z.map(([x, y]) => <rect key={`z${x}.${y}`} x={12 + x + frame} y={-3 + y - frame} width={1} height={1} opacity={0.55} />)}
        {cheer && frame === 1 && SPARK.map(([x, y]) => <rect key={`s${x}.${y}`} x={x} y={y} width={1} height={1} />)}
      </svg>
    </span>
  )
}
