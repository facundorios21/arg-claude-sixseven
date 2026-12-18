import type { ClientModule } from 'claude-code'

import { BLACK, CLAUDE, GOLD, cellOf, paintRows } from './art'
import type { Pixel } from './art'

/** One small Claude for each subagent at work, up to as many as fit. */
export type MinisProps = { shown: number; more: number }

const STEP_MS = 300

/** Cells each one takes, the gap after it included, and the rows of them all. */
export const MINI_WIDTH = 7
export const MINI_ROWS = 3

// Half a cell wide and half a one tall each: # body, o eyes, H helmet.
const STAND = [
  '..............',
  '..HHHHHHHH....',
  '..########....',
  '..#o####o#....',
  '.##########...',
  '..#.#..#.#....',
]
// At work: one arm, a hop, the other arm.
const FRAMES = [
  STAND,
  [...STAND.slice(0, 4), '..#########...', '..#.#..#.#....'],
  [...STAND.slice(1), '..............'],
  [...STAND.slice(0, 4), '.#########....', '..#.#..#.#....'],
]
const INK: Record<string, Pixel> = { '#': CLAUDE, o: BLACK, H: GOLD }

const started = new WeakSet<object>()

const Minis: ClientModule<MinisProps, number> = ({ shown, more }, surface) => {
  const { Box, Text } = surface.elements

  if (!started.has(surface)) {
    started.add(surface)
    let step = 0
    surface.every(STEP_MS, () => {
      step += 1
      surface.setState(step)
    })
  }

  const step = surface.isMotionReduced ? 0 : (surface.state ?? 0)
  const rows = Array.from({ length: MINI_ROWS }, (_, row) =>
    Array.from({ length: shown * MINI_WIDTH }, (_, column) => {
      // Each one a beat behind its neighbour.
      const mini = Math.floor(column / MINI_WIDTH)
      const frame = FRAMES[(step + mini) % FRAMES.length] ?? STAND
      const x = (column % MINI_WIDTH) * 2
      const pixel = (dx: number, dy: number) => INK[frame[row * 2 + dy]?.[x + dx] ?? '']

      return cellOf([pixel(0, 0), pixel(1, 0), pixel(0, 1), pixel(1, 1)])
    }),
  )
  if (more > 0) rows.at(-1)?.push({ text: `+${more}`, color: 'inactive' })

  return <Box flexDirection="column">{paintRows(rows, { Text })}</Box>
}

export default Minis
