import type { ClientModule, ClientSurface } from 'claude-code'

import {
  AHEAD,
  BLUE,
  FRIEND,
  GOLD,
  RED,
  SCENE_COLUMNS,
  WHITE,
  draw,
  paintRows,
} from './art'
import type { Look, Picture, Pose } from './art'
import {
  errorScene,
  grillScene,
  laptopScene,
  pourScene,
  shareScene,
  sipScene,
} from './treats'

export const COLUMNS = 13
/** Cells at its left for what it works on: alone, or with its companion. */
export const ALONE = SCENE_COLUMNS
export const TOGETHER = SCENE_COLUMNS + 9

// Tweak these, in milliseconds.
const SWAP_MS = 300 // each hand swap of the six seven
const GREETING_MS = 6700 // the six seven as the header appears
const CLICK_MS = 3000 // the six seven after a click
const DOUBLE_CLICK_MS = 450 // the longest gap between clicks that add up
const DIZZY_MS = 2500
const ANGRY_MS = 3000
const PARTY_MS = 6700
const OUCH_MS = 2500 // holding its head after a failed command
const YAWN_MS = 1800
const YAWN_EVERY_MS = 15_000 // at night, while awake
const SLEEP_AFTER_MS = 60_000
const SNORE_MS = 120_000 // then it sleeps on without moving
export const MATE_AFTER_MS = 120_000 // of work without a pause
const POUR_MS = 2400 // hot water into the mate
const SIP_MS = 3600
const MATE_EVERY_MS = 20_000 // from one round to the next, typing in between
const THANKS_MS = 2000
const GRILL_AFTER_MS = 600_000 // of work: from then on an asado, not mates
const GRILL_MS = 9000
const GRILL_EVERY_MS = 20_000

// How many quick clicks in a row make it dizzy, then angry.
const DIZZY_CLICKS = 5
const ANGRY_CLICKS = 9

const TICK_MS = 75
const ticks = (ms: number) => Math.ceil(ms / TICK_MS)

export type MascotProps = {
  isLive: boolean
  count: number
  hasHat: boolean
  isNight: boolean
  /** Rows of its region: 4, and one more for the hat to hop with it. */
  rows: number
  /** Cells of its region at the left of it: 0, ALONE or TOGETHER. */
  left: number
  /** Whether it waves as it appears. */
  isGreeting: boolean
  /** Whether Claude is at work: it types instead of resting. */
  isWorking: boolean
  /** How long that work has gone on, for a mascot that appears midway. */
  workedMs: number
  /** The last thing to react to; a new `id` plays it. */
  event: MascotEvent | null
}

export type MascotEvent = { id: number; mode: 'six' | 'ouch' }

type Mode =
  | 'greet'
  | 'six'
  | 'flip'
  | 'dizzy'
  | 'angry'
  | 'party'
  | 'ouch'
  | 'yawn'
  | 'rest'
  | 'sleep'

const LENGTH: Record<Mode, number> = {
  greet: ticks(GREETING_MS),
  six: ticks(CLICK_MS) + 6,
  flip: 12,
  dizzy: ticks(DIZZY_MS),
  angry: ticks(ANGRY_MS),
  party: ticks(PARTY_MS),
  ouch: ticks(OUCH_MS),
  yawn: ticks(YAWN_MS),
  rest: ticks(SLEEP_AFTER_MS),
  sleep: ticks(SNORE_MS),
}

// ---- What each mode looks like at each of its ticks.

const HOP = [1, 2, 2, 2, 1, 0]
const FLIP_SCALE = [1, 1, 0.5, -0.5, -1, -1, -1, -0.5, 0.5, 1, 1, 1]
const FLIP_LIFT = [0, 1, 2, 2, 2, 2, 2, 2, 2, 2, 1, 0]
const ROLL: Look[] = [
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
]

const handAt = (step: number) =>
  Math.floor((step * TICK_MS) / SWAP_MS) % 2 === 0 ? 'left' : 'right'

type Shown = Mode | 'type' | 'pour' | 'sip' | 'serve' | 'share' | 'thanks' | 'grill'

/** What it posts as it starts one, to be counted. */
export type MascotTreat = 'mates' | 'asados'

function pictureAt(mode: Shown, step: number, look: Look): Picture {
  const beat = Math.floor(step / 2)

  switch (mode) {
    case 'greet':
      return { pose: { arms: handAt(step), look } }
    case 'six': {
      const lift = HOP[step]

      return lift === undefined
        ? { pose: { arms: handAt(step - HOP.length), look } }
        : { pose: { arms: 'both', look, lift } }
    }
    case 'flip':
      return {
        pose: {
          arms: 'both',
          scale: FLIP_SCALE[step] ?? 1,
          lift: FLIP_LIFT[step] ?? 0,
        },
      }
    case 'dizzy':
      return {
        pose: {
          arms: 'rest',
          look: ROLL[beat % 4] ?? AHEAD,
          sway: [0, 1, 2, 1][beat % 4] ?? 0,
        },
        marks: [0, 4, 8].map(offset => ({
          x: (beat + offset) % 12,
          y: 0,
          text: '*',
          color: GOLD,
        })),
      }
    case 'angry':
      return {
        pose: { arms: 'both', eyes: 'red', sway: step % 2 },
        marks: [{ x: 10, y: 0, text: beat % 4 < 2 ? '#!' : '!#', color: RED }],
      }
    case 'party':
      return {
        pose: { arms: handAt(step), look, lift: beat % 4 === 0 ? 1 : 0 },
        marks: [
          { x: 10, y: 1, text: '67!', color: GOLD },
          ...[GOLD, RED, BLUE, WHITE].map((color, index) => ({
            x: (index * 5 + beat * 3) % COLUMNS,
            y: (index + beat) % 4,
            text: '*',
            color,
          })),
        ],
      }
    case 'ouch':
      return {
        pose: {
          arms: 'head',
          eyes: 'closed',
          hasMouth: true,
          sway: beat % 4 < 2 ? 0 : 2,
        },
        marks: [{ x: 11, y: 1, text: '!!', color: RED }],
      }
    case 'type':
      return {
        pose: {
          arms: beat % 2 === 0 ? 'type' : 'rest',
          look: look === AHEAD ? { x: -1, y: 1 } : look,
        },
        scene: laptopScene(step),
      }
    case 'serve':
    case 'pour':
      return {
        pose: { arms: 'left', look: { x: -1, y: 0 } },
        scene: pourScene(step),
      }
    case 'sip':
      return { pose: { arms: 'rest', eyes: 'closed' }, scene: sipScene(step) }
    case 'share':
      return {
        pose: { arms: 'rest', look: { x: -1, y: 0 } },
        scene: shareScene(step),
        sceneX: -1,
      }
    case 'thanks':
      return { pose: { arms: 'rest', look: { x: -1, y: 0 } } }
    case 'grill':
      return {
        // It tends the fire, an arm up now and then.
        pose: {
          arms: step % 24 < 6 ? 'left' : 'rest',
          look: { x: -1, y: 1 },
        },
        scene: grillScene(step),
      }
    case 'yawn':
      return { pose: { arms: 'both', eyes: 'closed', hasMouth: true } }
    case 'sleep': {
      const snore = Math.floor(step / 8) % 4

      return {
        pose: { arms: 'rest', eyes: 'closed' },
        marks: [
          { x: 10, y: 2, text: 'z', color: 'inactive' },
          { x: 11, y: 1, text: 'z', color: 'inactive' },
          { x: 12, y: 0, text: 'Z', color: 'inactive' },
        ].slice(0, snore),
      }
    }
    case 'rest':
      return { pose: { arms: 'rest', look } }
  }
}

// What the companion says as it hands the mate back. "Gracias" means no more
// for now, so it sits the next round out.
const WORDS = ['¡rico!', '¡qué rico!', 'gracias']
const ROUNDS = WORDS.length + 1

function companionAt(
  mode: Shown,
  step: number,
  round: number,
): Pick<Picture, 'partner' | 'marks'> {
  const pose = (): Pose => {
    switch (mode) {
      case 'share':
        return { arms: 'rest', eyes: 'closed' }
      case 'six':
      case 'party':
        return { arms: handAt(step) }
      case 'grill':
        // Applause for the cook, once the meat is done.
        return step >= 80 && step % 8 < 4
          ? { arms: 'both', look: { x: 1, y: 0 } }
          : { arms: 'rest', look: { x: 1, y: 1 } }
      case 'thanks':
        return { arms: 'right', look: { x: 1, y: 0 } }
      default:
        return { arms: 'rest', look: { x: 1, y: 0 } }
    }
  }
  const word = mode === 'thanks' ? WORDS[round % ROUNDS] : undefined

  return {
    partner: {
      ...pose(),
      body: FRIEND,
      wears: 'boina',
      sway: -TOGETHER * 2,
    },
    ...(word && { marks: [{ x: 9 - TOGETHER, y: 0, text: word, color: GOLD }] }),
  }
}

// ---- What each instance is doing: kept beside it, as its timer moves it on.

type Surface = ClientSurface<number>
type Life = {
  mode: Mode
  step: number
  look: Look
  clicks: number
  sinceClick: number
  sinceYawn: number
  count: number
  isNight: boolean
  isWorking: boolean
  /** Cells of its region to the left of the mascot. */
  left: number
  /** Ticks at work without a pause. */
  worked: number
  eventId: number | undefined
  frames: number
  stop?: () => void
}

const lives = new WeakMap<Surface, Life>()

function start(life: Life, mode: Mode) {
  life.mode = mode
  life.step = 0
}

function advance(life: Life) {
  life.step += 1
  life.sinceClick += 1
  life.sinceYawn += 1
  if (life.isWorking) life.worked += 1

  if (life.step >= LENGTH[life.mode]) {
    if (life.mode === 'sleep') {
      life.stop?.()
      life.stop = undefined
    } else {
      const isIdle = life.mode === 'rest' && !life.isWorking
      start(life, isIdle ? 'sleep' : 'rest')
    }
  }
  if (
    life.isNight &&
    life.mode === 'rest' &&
    life.sinceYawn >= ticks(YAWN_EVERY_MS)
  ) {
    // A yawn does not put off falling asleep.
    life.sinceYawn = 0
  }
}

const roundOf = (life: Life) =>
  Math.max(
    0,
    Math.floor(
      (life.worked - ticks(MATE_AFTER_MS)) / ticks(MATE_EVERY_MS),
    ),
  )

/** At work: typing and, once it has been a while, a mate or an asado. */
function working(life: Life): [Shown, number] {
  const grilling = life.worked - ticks(GRILL_AFTER_MS)
  if (grilling >= 0) {
    const turn = grilling % ticks(GRILL_EVERY_MS)

    return turn < ticks(GRILL_MS) ? ['grill', turn] : ['type', life.step]
  }
  const since = life.worked - ticks(MATE_AFTER_MS)
  const step = since % ticks(MATE_EVERY_MS)
  if (since < 0) return ['type', life.step]

  const drinks = life.left === TOGETHER && roundOf(life) % ROUNDS < WORDS.length
  const turns: [Shown, number][] = [
    ['pour', ticks(POUR_MS)],
    ['sip', ticks(SIP_MS)],
    ...(drinks
      ? ([
          ['serve', ticks(POUR_MS)],
          ['share', ticks(SIP_MS)],
          ['thanks', ticks(THANKS_MS)],
        ] as [Shown, number][])
      : []),
  ]
  let left = step
  for (const [mode, length] of turns) {
    if (left < length) return [mode, left]
    left -= length
  }

  return ['type', life.step]
}

/** The mode on screen: work, or at night a yawn, shows over the resting pose. */
function shown(life: Life): [Shown, number] {
  if (life.isWorking && life.mode === 'rest') return working(life)

  return life.isNight &&
    life.mode === 'rest' &&
    life.sinceYawn < LENGTH.yawn
    ? ['yawn', life.sinceYawn]
    : [life.mode, life.step]
}

function pictureOf(life: Life): Picture {
  const [mode, step] = shown(life)
  const picture = pictureAt(mode, step, life.look)
  // Its region may have no room for it.
  if (life.left === 0) return { ...picture, scene: undefined }
  // The laptop stays on its desk whatever else happens during the work.
  if (!picture.scene && life.isWorking && mode !== 'thanks') {
    picture.scene =
      mode === 'ouch' ? errorScene(step) : laptopScene(life.worked)
  }
  if (life.left !== TOGETHER) return picture
  const { partner, marks = [] } = companionAt(mode, step, roundOf(life))

  return { ...picture, partner, marks: [...(picture.marks ?? []), ...marks] }
}

const keyOf = (life: Life) => JSON.stringify(pictureOf(life))

function redraw(surface: Surface, life: Life) {
  life.frames += 1
  surface.setState(life.frames)
}

function run(surface: Surface, life: Life) {
  life.stop ??= surface.every(TICK_MS, () => {
    const before = keyOf(life)
    const [was] = shown(life)
    advance(life)
    const [now] = shown(life)
    if (now !== was && (now === 'pour' || now === 'grill')) {
      const treat: MascotTreat = now === 'pour' ? 'mates' : 'asados'
      surface.post({ treat })
    }
    if (keyOf(life) !== before) redraw(surface, life)
  })
}

function click(surface: Surface, life: Life) {
  life.clicks =
    life.sinceClick <= ticks(DOUBLE_CLICK_MS) ? life.clicks + 1 : 1
  life.sinceClick = 0
  surface.post({ clicks: life.clicks })

  if (life.mode !== 'party') {
    const mode =
      life.clicks >= ANGRY_CLICKS
        ? 'angry'
        : life.clicks >= DIZZY_CLICKS
          ? 'dizzy'
          : life.clicks >= 2
            ? 'flip'
            : 'six'
    // More clicks keep a flip, a daze or a rage going.
    if (mode === 'six' || mode !== life.mode) start(life, mode)
    else if (mode !== 'flip') life.step %= 8
  }
}

function lookAt(x: number, y: number, rows: number): Look {
  const row = y - (rows - 3)

  return {
    x: x < 3 ? -1 : x > 5 ? 1 : 0,
    y: row < 0 ? -1 : row > 0 ? 1 : 0,
  }
}

const Mascot: ClientModule<MascotProps, number> = (props, surface) => {
  const { Box, Text } = surface.elements
  let life = lives.get(surface)

  if (!life) {
    const born: Life = {
      mode: props.isGreeting ? 'greet' : 'rest',
      step: 0,
      look: AHEAD,
      clicks: 0,
      sinceClick: Infinity,
      sinceYawn: ticks(YAWN_EVERY_MS),
      count: props.count,
      isNight: props.isNight,
      isWorking: props.isWorking,
      left: props.left,
      worked: ticks(props.workedMs),
      eventId: props.event?.id,
      frames: 0,
    }
    life = born
    lives.set(surface, born)

    if (props.isLive) {
      run(surface, born)
      surface.onPointer(event => {
        born.look =
          event.type === 'leave' ? AHEAD : lookAt(event.x - born.left, event.y, props.rows)
        if (event.type === 'down' && event.button === 'left') {
          click(surface, born)
        } else if (born.mode === 'sleep' && event.type !== 'leave') {
          start(born, 'rest')
        } else if (born.mode === 'rest') {
          born.step = 0
        }
        run(surface, born)
        redraw(surface, born)
      })
    }
  }

  life.isNight = props.isNight
  life.left = props.left
  if (props.count !== life.count) {
    life.count = props.count
    if (props.count > 0 && props.count % 67 === 0) start(life, 'party')
  }

  if (props.isWorking !== life.isWorking) {
    life.isWorking = props.isWorking
    life.worked = 0
    // Work wakes it; when work ends, its minute awake starts over.
    if (life.mode === 'rest' || life.mode === 'sleep') start(life, 'rest')
  }
  if (props.event && props.event.id !== life.eventId) {
    life.eventId = props.event.id
    if (life.mode !== 'party') start(life, props.event.mode)
  }
  if (props.isLive && life.mode !== 'sleep') run(surface, life)

  const isStill = !props.isLive || surface.isMotionReduced
  const picture = isStill
    ? pictureAt('rest', 0, AHEAD)
    : pictureOf(life)

  const cells = draw(
    picture,
    props.hasHat,
    props.rows,
    COLUMNS + life.left,
    life.left,
  )

  return <Box flexDirection="column">{paintRows(cells, { Text })}</Box>
}

export default Mascot
