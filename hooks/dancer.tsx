import type { ClientModule } from 'claude-code'

import {
  BLUE,
  CLAUDIA,
  FRIEND,
  GOLD,
  PINK,
  RED,
  WHITE,
  draw,
  paintRows,
} from './art'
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
export type DancerProps = {
  dance: keyof typeof DANCES | 'tango' | 'gol'
  /** Which shot a `gol` is. */
  shot?: Shot
}
/** Cells each one takes: room for two, or for a goal. */
export const columnsOf = (dance: DancerProps['dance']) =>
  dance === 'tango' || dance === 'gol' ? WIDE_COLUMNS : COLUMNS

// The run-up, the shot, and what comes of it.
const KICK = 16
const GOAL = 28
const WIDE_COLUMNS = 32
const NET: Mark[] = ['┌───┐', '│╳╳╳│', '│╳╳╳│', '│╳╳╳│'].map((text, row) => ({
  x: 27,
  y: 2 + row,
  text,
  color: 'inactive',
}))

type Spot = [x: number, y: number]
type Play = {
  isGoal: boolean
  shout: string
  /** Where the ball ends its flight, and how high it bows on the way. */
  to: Spot
  arc: number
  /** Where it comes to rest, after bouncing off. */
  rest: Spot
  hasKeeper?: boolean
  isOverhead?: boolean
}
const PLAYS = {
  angulo: { isGoal: true, shout: 'GOL', to: [30, 3], arc: 2, rest: [30, 5] },
  // Upside down in the air, the ball behind its head.
  chilena: {
    isGoal: true,
    shout: 'DE CHILENA',
    to: [29, 4],
    arc: 0,
    rest: [29, 5],
    isOverhead: true,
  },
  // The keeper jumps, and it goes in under its feet.
  caño: {
    isGoal: true,
    shout: 'DE CAÑO',
    to: [29, 5],
    arc: 0,
    rest: [30, 5],
    hasKeeper: true,
  },
  palo: { isGoal: false, shout: '¡PALO!', to: [26, 2], arc: 1, rest: [15, 5] },
  atajada: {
    isGoal: false,
    shout: '¡LA ATAJÓ!',
    to: [16, 3],
    arc: 1,
    rest: [16, 3],
    hasKeeper: true,
  },
  tribuna: {
    isGoal: false,
    shout: '¡A LA TRIBUNA!',
    to: [31, -1],
    arc: 0,
    rest: [31, -1],
  },
} satisfies Record<string, Play>
export type Shot = keyof typeof PLAYS
export const SHOTS = Object.keys(PLAYS) as Shot[]
export const isGoal = (shot: Shot) => PLAYS[shot].isGoal

function golAt(shot: Shot, step: number): Picture {
  const { shout, to, arc, rest, hasKeeper, isOverhead, ...play }: Play =
    PLAYS[shot]
  const stride = Math.floor(step / 2) % 2 === 0 ? 'slideLeft' : 'slideRight'
  const ball = (x: number, y: number): Mark => ({
    x: Math.round(x),
    y: Math.round(y),
    text: '●',
    color: WHITE,
  })
  const keeper = (pose: Pose): Pick<Picture, 'partner'> =>
    hasKeeper
      ? { partner: { body: FRIEND, wears: 'boina', ...pose, sway: 34 } }
      : {}
  const from: Spot = isOverhead ? [9, 0] : [13, 5]

  if (step < KICK) {
    const run = step / (KICK - 1)

    return {
      pose: { arms: 'rest', feet: stride, sway: Math.floor(step / 3) },
      // For an overhead kick it is lobbed up first.
      marks: [
        isOverhead ? ball(13 - run * 4, 5 - run * 5) : ball(...from),
        ...NET,
      ],
      ...keeper({ arms: step % 8 < 4 ? 'out' : 'hips', look: { x: -1, y: 0 } }),
    }
  }
  if (step < GOAL) {
    const flown = (step - KICK) / (GOAL - KICK - 1)

    return {
      pose: isOverhead
        ? {
            arms: 'both',
            quarters: [3, 2, 2, 1][Math.floor((step - KICK) / 3)] ?? 0,
            sway: 5,
            lift: 2,
          }
        : { arms: 'both', feet: 'slideRight', sway: 5, look: { x: 1, y: 0 } },
      marks: [
        ball(
          from[0] + flown * (to[0] - from[0]),
          from[1] + flown * (to[1] - from[1]) - Math.sin(flown * Math.PI) * arc,
        ),
        ...NET,
      ],
      ...keeper({
        arms: 'both',
        look: { x: -1, y: 0 },
        lift: shot === 'caño' ? ([0, 2, 2, 2][Math.floor(flown * 4)] ?? 2) : 0,
      }),
    }
  }

  const after = step - GOAL
  const beat = Math.floor(after / 4)
  const rolled = Math.min(after / 9, 1)
  const landed = ball(
    to[0] + rolled * (rest[0] - to[0]),
    to[1] + rolled * (rest[1] - to[1]),
  )
  if (!play.isGoal) {
    return {
      pose: {
        arms: 'head',
        eyes: 'closed',
        hasMouth: true,
        sway: 5 + ([0, 1, 2, 1][beat % 4] ?? 0),
      },
      marks: [{ x: 1, y: 0, text: shout, color: RED }, landed, ...NET],
      ...keeper({ arms: beat % 2 === 0 ? 'both' : 'out' }),
    }
  }

  return {
    pose: {
      arms: beat % 2 === 0 ? 'both' : 'out',
      feet: stride,
      sway: Math.round(4 + Math.sin(after / 5) * 4),
      lift: after % 8 < 4 ? 1 : 0,
    },
    marks: [
      {
        x: 1,
        y: 0,
        text:
          shout === 'GOL'
            ? `¡G${'O'.repeat(Math.min(1 + Math.floor(after / 2), 12))}L!`
            : after < 24
              ? `¡${shout}!`
              : `¡G${'O'.repeat(Math.min(Math.floor((after - 22) / 2), 12))}L!`,
        color: beat % 2 === 0 ? GOLD : BLUE,
      },
      landed,
      ...NET,
    ],
    ...keeper({ arms: 'head', eyes: 'closed', hasMouth: true }),
  }
}

// ---- The tango, with Claudia: hand in hand, sixteen pixels apart.

const APART = 16
const HOME = 4 // where Claude stands as the tango starts
const FAR = 26
const CLAUDIA_LOOKS = { body: CLAUDIA, wears: 'dress' } as const
// Slow, slow, quick, quick, slow: ticks at which each step lands.
const PACE = [0, 8, 16, 20, 24]

// Whole cells only: in between, a skirt and a hat lose their colors.
const snap = (sway: number) => Math.round(sway / 2) * 2

/** How far along a walk of two phrases, from 0 to 1, and on which foot. */
function walk(step: number): { way: number; foot: number } {
  const phrase = Math.floor(step / 32)
  const landed = PACE.filter(at => at <= step % 32).length + phrase * PACE.length

  return { way: landed / (PACE.length * 2), foot: landed % 2 }
}

type Pair = { he: Pose; she: Pose & { isInFront?: boolean } }
const inHold = (sway: number, foot: number): Pair => ({
  he: {
    arms: 'right',
    feet: foot ? 'slideRight' : 'slideLeft',
    look: { x: 1, y: 0 },
    sway,
  },
  she: {
    arms: 'left',
    feet: foot ? 'slideLeft' : 'slideRight',
    look: { x: -1, y: 0 },
    sway: sway + APART,
  },
})
const TANGO: { ticks: number; pair: (step: number) => Pair }[] = [
  {
    ticks: 64,
    pair: step => {
      const { way, foot } = walk(step)

      return inHold(snap(HOME + way * (FAR - HOME)), foot)
    },
  },
  // The corte: dead still, both facing you.
  {
    ticks: 12,
    pair: () => ({
      he: { arms: 'right', eyes: 'closed', sway: FAR },
      she: { arms: 'left', eyes: 'closed', sway: FAR + APART },
    }),
  },
  // She goes around him, in front and then behind.
  {
    ticks: 40,
    pair: step => {
      const turn = (step / 40) * Math.PI * 4
      const side = Math.cos(turn)
      const sway = snap(FAR - 4 - (step / 40) * 4)

      return {
        he: {
          arms: 'both',
          look: { x: Math.round(side), y: 0 },
          sway,
        },
        she: {
          arms: side > 0 ? 'left' : 'right',
          look: { x: -Math.round(side), y: 0 },
          feet: step % 8 < 4 ? 'slideLeft' : 'slideRight',
          sway: sway + snap(side * APART),
          isInFront: Math.sin(turn) > 0,
        },
      }
    },
  },
  // The quebrada: she leans all the way back, and he over her.
  {
    ticks: 20,
    pair: () => ({
      he: { arms: 'right', look: { x: 1, y: 1 }, sway: FAR - 8 },
      she: { arms: 'both', eyes: 'closed', quarters: 1, sway: FAR + APART - 14 },
    }),
  },
  {
    ticks: 56,
    pair: step => {
      const { way, foot } = walk(step)

      return inHold(snap(FAR - 8 - way * (FAR - 8 - HOME)), foot)
    },
  },
]

function tangoAt(step: number): Picture {
  let left = step % TANGO.reduce((sum, { ticks }) => sum + ticks, 0)
  const figure = TANGO.find(({ ticks }) => {
    if (left < ticks) return true
    left -= ticks

    return false
  })
  const { he, she } = figure?.pair(left) ?? inHold(HOME, 0)
  const beat = Math.floor(step / 8)

  return {
    pose: { ...he, wears: 'fedora' },
    partner: { ...she, ...CLAUDIA_LOOKS },
    marks: [
      { x: 1, y: beat % 3, text: '♪', color: GOLD },
      { x: 15, y: beat % 2, text: '♥', color: PINK },
      { x: 30, y: (beat + 1) % 3, text: '♫', color: RED },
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

function pictureAt({ dance, shot }: DancerProps, step: number): Picture {
  if (dance === 'gol') return golAt(shot ?? 'angulo', step)
  if (dance === 'tango') return tangoAt(step)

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
  { dance, shot },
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
      ? golAt(shot ?? 'angulo', GOAL + 20)
      : dance === 'tango'
        ? tangoAt(0)
        : { pose: { arms: 'rest', eyes: 'shades', sway: CENTER } }
  const picture = surface.isMotionReduced
    ? still
    : pictureAt({ dance, shot }, surface.state ?? 0)

  return (
    <Box flexDirection="column">
      {paintRows(draw(picture, false, ROWS, columnsOf(dance)), { Text })}
    </Box>
  )
}

export default Dancer
