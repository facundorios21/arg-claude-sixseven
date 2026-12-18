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
const windmill: Move['pose'] = step => ({
  arms: 'both',
  turn: (step * 45) % 360,
  lift: 2,
  sway: Math.round(Math.sin(step / 5) * 6),
})
const headspin: Move['pose'] = step => ({
  arms: 'both',
  turn: 180,
  lift: 2,
  widthScale: [1, 0.6, 0.25, -0.6, -1, -0.6, -0.25, 0.6][step % 8] ?? 1,
})
const freeze: Move['pose'] = () => ({ arms: 'left', turn: 135, lift: 2 })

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
