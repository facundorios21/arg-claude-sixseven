import type { ClientModule } from 'claude-code'

import { BLUE, GOLD, RED, WHITE, draw, paintRows } from './art'
import type { Mark, Picture, Pose } from './art'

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

const BREAKDANCE: Move[] = [
  { ticks: 32, pose: toprock },
  { ticks: 32, pose: windmill },
  { ticks: 8, pose: freeze },
  { ticks: 16, pose: toprock },
  { ticks: 40, pose: headspin },
  { ticks: 8, pose: freeze },
]

// Facing one way and gliding the other; at each end, a turn on the spot.
const GLIDE = 24
const glide =
  (way: 1 | -1): Move['pose'] =>
  step => ({
    arms: step % 8 < 4 ? 'rest' : 'tap',
    feet: step % 8 < 4 ? 'slideLeft' : 'slideRight',
    sway: way * (step - GLIDE / 2),
    slide: way * -3,
  })
const spinAt =
  (sway: number): Move['pose'] =>
  step => ({ arms: 'both', sway, slide: SLIDE[step % SLIDE.length] ?? 0 })
const MOONWALK: Move[] = [
  { ticks: GLIDE, pose: glide(-1) },
  { ticks: 16, pose: spinAt(-GLIDE / 2) },
  { ticks: GLIDE, pose: glide(1) },
  { ticks: 16, pose: spinAt(GLIDE / 2) },
]

// It snaps from one pose to the next and holds still in between.
const JOINTS: Pose[] = [
  { arms: 'left', sway: -4, look: { x: -1, y: 0 } },
  { arms: 'out', sway: -4 },
  { arms: 'right', sway: 0, look: { x: 1, y: 0 } },
  { arms: 'hips', sway: 0, look: { x: 0, y: 1 } },
  { arms: 'right', sway: 4, look: { x: 1, y: 0 } },
  { arms: 'out', sway: 4 },
  { arms: 'left', sway: 0, look: { x: -1, y: 0 } },
  { arms: 'both', sway: 0, look: { x: 0, y: -1 } },
]
const ROBOT: Move[] = [
  {
    ticks: JOINTS.length * 5,
    pose: step => ({
      ...(JOINTS[Math.floor(step / 5)] ?? { arms: 'rest' }),
      eyes: 'red',
    }),
  },
]

// One arm, the other, up, up, head, hips, a shake and a jump to the next side.
const STEPS: Pose['arms'][] = ['tap', 'out', 'right', 'both', 'head', 'hips']
const SIDES = [0, 6, 14, -6]
const STEP = 4
const SHAKE = 12
const JUMP = 4
const MACARENA: Move[] = SIDES.map(slide => ({
  ticks: STEPS.length * STEP + SHAKE + JUMP,
  pose: step => {
    const shake = step - STEPS.length * STEP
    if (shake < 0) return { arms: STEPS[Math.floor(step / STEP)] ?? 'rest', slide }
    if (shake < SHAKE) {
      return { arms: 'hips', slide, sway: [-2, 0, 2, 0][shake % 4] ?? 0 }
    }

    return { arms: 'both', slide, lift: [1, 2, 2, 1][shake - SHAKE] ?? 0 }
  },
}))

const DANCES = {
  nenemalo: BREAKDANCE,
  moonwalk: MOONWALK,
  robot: ROBOT,
  macarena: MACARENA,
}
export type DancerProps = { dance: keyof typeof DANCES | 'gol' }

// The run-up, the shot into the top corner, and the celebration.
const KICK = 16
const GOAL = 28
const NET: Mark[] = ['┌───┐', '│╳╳╳│', '│╳╳╳│', '│╳╳╳│'].map((text, row) => ({
  x: 19,
  y: 2 + row,
  text,
  color: 'inactive',
}))
function golAt(step: number): Picture {
  const stride = Math.floor(step / 2) % 2 === 0 ? 'slideLeft' : 'slideRight'
  const ball = (x: number, y: number): Mark => ({ x, y, text: '●', color: WHITE })
  if (step < KICK) {
    return {
      pose: { arms: 'rest', feet: stride, sway: Math.floor(step / 3) },
      marks: [ball(13, 5), ...NET],
    }
  }
  if (step < GOAL) {
    const flown = (step - KICK) / (GOAL - KICK - 1)
    const arc = Math.sin(flown * Math.PI) * 2

    return {
      pose: { arms: 'both', feet: 'slideRight', sway: 5, look: { x: 1, y: 0 } },
      marks: [
        ball(Math.round(13 + flown * 9), Math.round(5 - flown * 2 - arc)),
        ...NET,
      ],
    }
  }

  const party = step - GOAL
  const beat = Math.floor(party / 4)

  return {
    pose: {
      arms: beat % 2 === 0 ? 'both' : 'out',
      feet: stride,
      sway: Math.round(4 + Math.sin(party / 5) * 4),
      lift: party % 8 < 4 ? 1 : 0,
    },
    marks: [
      {
        x: 1,
        y: 0,
        text: `¡G${'O'.repeat(Math.min(1 + Math.floor(party / 2), 12))}L!`,
        color: beat % 2 === 0 ? GOLD : BLUE,
      },
      ball(22, Math.min(3 + Math.floor(party / 3), 5)),
      ...NET,
    ],
  }
}

const notes = (beat: number): Mark[] => [
  { x: 1, y: beat % 4, text: '♪', color: GOLD },
  { x: 3, y: (beat + 2) % 5, text: '♫', color: BLUE },
  { x: 20, y: (beat + 1) % 5, text: '♫', color: RED },
  { x: 22, y: (beat + 3) % 4, text: '♪', color: GOLD },
]
const beeps = (beat: number): Mark[] => [
  beat % 2 === 0
    ? { x: 1, y: 1, text: 'bip', color: BLUE }
    : { x: 20, y: 1, text: 'bop', color: GOLD },
]

function pictureAt(dance: DancerProps['dance'], step: number): Picture {
  if (dance === 'gol') return golAt(step)

  const moves = DANCES[dance]
  let left = step % moves.reduce((sum, move) => sum + move.ticks, 0)
  const move = moves.find(({ ticks }) => {
    if (left < ticks) return true
    left -= ticks

    return false
  })
  const pose = move?.pose(left) ?? { arms: 'rest' }

  return {
    pose: { eyes: 'shades', ...pose, sway: CENTER + (pose.sway ?? 0) },
    marks:
      dance === 'robot'
        ? beeps(Math.floor(step / 5))
        : notes(Math.floor(step / 4)),
  }
}

const started = new WeakSet<object>()

const Dancer: ClientModule<DancerProps, number> = (
  { dance },
  surface,
) => {
  const { Box, Text } = surface.elements

  if (!started.has(surface)) {
    started.add(surface)
    let step = 0
    surface.every(TICK_MS, () => {
      step += 1
      surface.setState(step)
    })
  }

  const still: Picture =
    dance === 'gol'
      ? golAt(GOAL + 20)
      : { pose: { arms: 'rest', eyes: 'shades', sway: CENTER } }
  const picture = surface.isMotionReduced
    ? still
    : pictureAt(dance, surface.state ?? 0)

  return (
    <Box flexDirection="column">
      {paintRows(draw(picture, false, ROWS, COLUMNS), { Text })}
    </Box>
  )
}

export default Dancer
