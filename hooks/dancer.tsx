import type { ClientModule } from 'claude-code'

import { BLUE, GOLD, RED, draw, paintRows } from './art'
import type { Picture, Pose } from './art'

const TICK_MS = 75
const COLUMNS = 24
const ROWS = 6
const CENTER = 15 // pixels from the left edge to the sprite, standing still

// Each move, for how many ticks (eight to a beat), in order and around again.
type Move = { ticks: number; pose: (step: number) => Pose }

const toprock: Move['pose'] = step => {
  const beat = Math.floor(step / 4)

  return {
    arms: beat % 2 === 0 ? 'left' : 'right',
    sway: [-5, 0, 5, 0][beat % 4] ?? 0,
    lift: step % 4 < 2 ? 1 : 0,
  }
}
// Around by quarter turns, two ticks each: any angle between them blurs.
const windmill: Move['pose'] = step => ({
  arms: 'both',
  quarters: Math.floor(step / 2) % 4,
  sway: Math.round(Math.sin(step / 5) * 5),
})
// On its head the body keeps its width: the shades go around it, and behind.
const SLIDE = [0, 4, 9, 14, 14, -14, -9, -4]
const headspin: Move['pose'] = step => ({
  arms: 'both',
  quarters: 2,
  slide: SLIDE[step % SLIDE.length] ?? 0,
})
// Still, upside down on one hand.
const freeze: Move['pose'] = () => ({ arms: 'left', quarters: 2, lift: 1 })

const MOVES: Move[] = [
  { ticks: 32, pose: toprock },
  { ticks: 32, pose: windmill },
  { ticks: 8, pose: freeze },
  { ticks: 16, pose: toprock },
  { ticks: 40, pose: headspin },
  { ticks: 8, pose: freeze },
]
const ROUND = MOVES.reduce((sum, move) => sum + move.ticks, 0)

function pictureAt(step: number): Picture {
  let left = step % ROUND
  const move = MOVES.find(({ ticks }) => {
    if (left < ticks) return true
    left -= ticks

    return false
  })
  const pose = move?.pose(left) ?? { arms: 'rest' }
  const beat = Math.floor(step / 4)

  return {
    pose: { ...pose, eyes: 'shades', sway: CENTER + (pose.sway ?? 0) },
    marks: [
      { x: 1, y: beat % 4, text: '♪', color: GOLD },
      { x: 3, y: (beat + 2) % 5, text: '♫', color: BLUE },
      { x: 20, y: (beat + 1) % 5, text: '♫', color: RED },
      { x: 22, y: (beat + 3) % 4, text: '♪', color: GOLD },
    ],
  }
}

const started = new WeakSet<object>()

const Dancer: ClientModule<null, number> = (_, surface) => {
  const { Box, Text } = surface.elements

  if (!started.has(surface)) {
    started.add(surface)
    let step = 0
    surface.every(TICK_MS, () => {
      step += 1
      surface.setState(step)
    })
  }

  const still: Picture = {
    pose: { arms: 'rest', eyes: 'shades', sway: CENTER },
  }
  const picture = surface.isMotionReduced
    ? still
    : pictureAt(surface.state ?? 0)

  return (
    <Box flexDirection="column">
      {paintRows(draw(picture, false, ROWS, COLUMNS), { Text })}
    </Box>
  )
}

export default Dancer
