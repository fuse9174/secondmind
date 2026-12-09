import { useMemo } from 'react'
import { pixels, sprite, type Species, type Stage } from '@/lib/petSprites'

/** A thin outline in the page colour, so the ink stays readable over dark cards in light mode and light cards in dark mode. */
const HALO = ['2px 0', '-2px 0', '0 2px', '0 -2px'].map((o) => `drop-shadow(${o} 0 var(--background))`).join(' ')
const Z = [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]
const SPARK = [[-3, 4], [-2, 3], [-2, 5], [-1, 4], [17, 2], [18, 1], [18, 3], [19, 2]]

/** The pet as an SVG of 1x1 squares: ink follows the text colour, so it works in light and dark. */
export function PetSprite({ species, stage, frame = 0, closed, flip, sleep, cheer, cracked, cell = 4, className }: {
  species: Species; stage: Stage; frame?: 0 | 1; closed?: boolean; flip?: boolean; sleep?: boolean; cheer?: boolean; cracked?: boolean; cell?: number; className?: string
}) {
  const rows = useMemo(() => sprite(species, stage, cracked), [species, stage, cracked])
  const px = pixels(rows, { frame, closed: closed || sleep })
  return (
    <svg viewBox="-4 -4 24 24" width={cell * 24} height={cell * 24} shapeRendering="crispEdges" fill="currentColor" aria-hidden className={className} style={{ ...(flip && { transform: 'scaleX(-1)' }), filter: HALO }}>
      {px.map((p) => <rect key={`${p.x}.${p.y}`} x={p.x} y={p.y} width={1} height={1} opacity={p.faint ? 0.35 : 1} />)}
      {sleep && Z.map(([x, y]) => <rect key={`z${x}.${y}`} x={12 + x + frame} y={-3 + y - frame} width={1} height={1} opacity={0.55} />)}
      {cheer && frame === 1 && SPARK.map(([x, y]) => <rect key={`s${x}.${y}`} x={x} y={y} width={1} height={1} />)}
    </svg>
  )
}
