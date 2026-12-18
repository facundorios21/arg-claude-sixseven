import type { ClientElements, RenderElement } from 'claude-code'

// ---- Drawing: a grid of quadrant pixels, two across and two down per cell.

const SPRITE_WIDTH = 18
const HAT_HEIGHT = 2
const BODY_HEIGHT = 6
const SPRITE_HEIGHT = HAT_HEIGHT + BODY_HEIGHT
const QUADRANTS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'

export const BLACK = '#000000'
// Eyes shut: a thin line, where the cell allows it.
const SHUT = 'shut'
export const RED = '#e03131'
export const WHITE = '#ffffff'
export const GOLD = '#ffd43b'
export const BLUE = '#74c0fc'
export const GREEN = '#69b34c'
export const BROWN = '#a0622d'
export const PINK = '#f783ac'

// The bodies: Claude's own, its mate companion's and Claudia's.
export const CLAUDE = 'claude'
export const FRIEND = '#5c9ded'
export const CLAUDIA = '#e599f7'
const BODIES = [CLAUDE, FRIEND, CLAUDIA]

/** Cells a mate or asado takes between the mascot and whoever is at its left. */
export const SCENE_COLUMNS = 14

const FEET = {
  stand: '  ▘▘ ▝▝  ',
  slideLeft: ' ▘▘  ▝▝  ',
  slideRight: '  ▘▘  ▝▝ ',
} as const
const ARMS = {
  rest: [' ▐█████▌ ', '▝▜█████▛▘'],
  both: ['▗▟█████▙▖', ' ▜█████▛ '],
  left: ['▗▟█████▌ ', ' ▜██████▖'],
  right: [' ▐█████▙▖', '▗██████▛ '],
  tap: [' ▐█████▌ ', '▝▜██████▖'],
  type: [' ▐█████▌ ', '▗██████▛▘'],
  head: ['▐███████▌', ' ▜█████▛ '],
  out: [' ▐█████▌ ', '▀███████▀'],
  hips: [' ▐█████▌ ', ' ▟█████▙ '],
} as const

export type Pixel = string | undefined
export type Look = { x: number; y: number }
export type Pose = {
  arms: keyof typeof ARMS
  feet?: keyof typeof FEET
  eyes?: 'open' | 'closed' | 'red' | 'shades'
  look?: Look
  hasMouth?: boolean
  lift?: number
  sway?: number
  /** Height of the body, from 1 to -1 (upside down). */
  scale?: number
  /** Quarter turns clockwise: 1 on its side, 2 upside down. */
  quarters?: number
  /** Pixels the shades have slid around the body; 14 is out of sight. */
  slide?: number
  /** Whose body it is; Claude's when absent. */
  body?: string
  wears?: 'boina' | 'fedora' | 'dress'
}
export type Mark = {
  x: number
  y: number
  text: string
  color: string
  backgroundColor?: string
}
/** Rows of INKS letters, from the top; a letter is a cell wide, half a one tall. */
export type Scene = string[]
export type Picture = {
  pose: Pose
  marks?: Mark[]
  scene?: Scene
  /** Columns the scene is moved by. */
  sceneX?: number
  /** Someone else in it, placed by its own `sway`; behind unless told. */
  partner?: Pose & { isInFront?: boolean }
}

const INKS: Record<string, string> = {
  T: '#2f7d5b', // the thermos
  t: '#8fd3b0',
  S: '#adb5bd', // steel
  s: '#e9ecef', // silver
  k: '#6c757d',
  W: BLUE,
  w: '#d0ebff',
  g: GREEN,
  G: '#4d8a35',
  b: BROWN,
  B: '#c98a52',
  r: '#e5625e', // raw meat
  o: '#f8e3c4', // bone
  m: '#7a4022', // done
  c: '#c9453f', // a raw chorizo
  C: '#9c3a1c',
  h: '#f08c84', // the shine on it, raw and done
  H: '#d9773f',
  f: GOLD,
  F: '#ff922b',
  e: RED,
  v: '#868e96', // smoke
  D: '#10162f', // a screen, and the code on it
  p: PINK,
  K: '#343a40',
}

export const AHEAD: Look = { x: 0, y: 0 }

function sprite(pose: Pose, hasHat: boolean): Pixel[][] {
  const grid: Pixel[][] = Array.from({ length: SPRITE_HEIGHT }, () =>
    Array<Pixel>(SPRITE_WIDTH).fill(undefined),
  )
  const paint = (x: number, y: number, color: string) => {
    const row = grid[y + HAT_HEIGHT]
    if (row) row[x] = color
  }

  const body = [...ARMS[pose.arms], FEET[pose.feet ?? 'stand']]
  body.forEach((row, cellY) =>
    [...row].forEach((glyph, cellX) => {
      const bits = QUADRANTS.indexOf(glyph)
      for (let bit = 0; bit < 4; bit++) {
        if (bits & (1 << bit)) {
          paint(
            cellX * 2 + (bit % 2),
            cellY * 2 + (bit >> 1),
            pose.body ?? CLAUDE,
          )
        }
      }
    }),
  )

  const { x, y } = pose.look ?? AHEAD
  if (pose.eyes === 'closed') {
    for (const eye of [4, 5, 12, 13]) paint(eye, 1, SHUT)
  } else if (pose.eyes === 'shades') {
    // Only on the body, so they go out of sight past its edges.
    const wear = (x: number, y: number) => {
      const at = x + (pose.slide ?? 0)
      if (at >= 2 && at <= 15) paint(at, y, BLACK)
    }
    for (let frame = 3; frame < 15; frame++) wear(frame, 1)
    for (const lens of [4, 5, 6, 11, 12, 13]) wear(lens, 2)
  } else {
    for (const eye of [5, 12]) {
      paint(eye + x, 1 + y, pose.eyes === 'red' ? RED : BLACK)
    }
  }
  if (pose.hasMouth) {
    for (const mouth of [8, 9]) paint(mouth, 2, BLACK)
  }
  const line = (from: number, to: number, y: number, color: string) => {
    for (let at = from; at <= to; at++) paint(at, y, color)
  }
  if (pose.wears === 'boina') {
    line(5, 14, -1, '#c92a2a')
    line(6, 11, -2, '#c92a2a')
  } else if (pose.wears === 'fedora') {
    line(6, 11, -2, '#adb5bd')
    line(3, 14, -1, '#6c757d')
  } else if (pose.wears === 'dress') {
    // A flower in her hair, and a skirt.
    line(10, 13, -1, RED)
    line(11, 12, -2, GOLD)
    line(2, 15, 3, RED)
  }
  if (hasHat && !pose.wears) {
    for (let hat = 6; hat < 12; hat++) paint(hat, -2, RED)
    for (let brim = 4; brim < 14; brim++) paint(brim, -1, WHITE)
    paint(12, -2, WHITE)
  }

  return grid
}

type Cell = { text: string; color?: string; backgroundColor?: string }

/** One cell from its four pixels: the top two, then the bottom two. */
export function cellOf(pixels: Pixel[]): Cell {
  if (pixels.includes(SHUT)) {
    const [lid, other, ...line] = pixels
    if (lid && lid === other && lid !== SHUT && line.every(it => it === SHUT)) {
      return { text: '▂', color: BLACK, backgroundColor: lid }
    }

    return cellOf(pixels.map(pixel => (pixel === SHUT ? BLACK : pixel)))
  }
  const painted = pixels.filter(pixel => pixel !== undefined)
  const color = BODIES.find(body => painted.includes(body)) ?? painted[0]
  if (color === undefined) return { text: ' ' }

  // Two colors at most fit in a cell; one with a gap in it has a single one.
  const isFull = painted.length === 4
  const other = isFull ? painted.find(pixel => pixel !== color) : undefined
  const bits = pixels.reduce(
    (sum, pixel, bit) =>
      (isFull ? pixel === color : pixel !== undefined)
        ? sum | (1 << bit)
        : sum,
    0,
  )

  return {
    text: QUADRANTS[bits] ?? ' ',
    color,
    ...(other !== undefined && { backgroundColor: other }),
  }
}

/** Where each pixel of the canvas falls on a sprite standing at its bottom. */
function stand(pose: Pose, hasHat: boolean, rows: number, left: number) {
  const art = sprite(pose, hasHat)
  const { lift = 0, sway = 0, scale = 1, quarters = 0 } = pose
  // Where the sprite's grid starts on the canvas, the hat's rows included.
  const top = rows * 2 - SPRITE_HEIGHT - lift
  const center = HAT_HEIGHT + (BODY_HEIGHT - 1) / 2
  const middle = (SPRITE_WIDTH - 1) / 2
  const isOnSide = quarters % 2 === 1
  const side = quarters % 4 >= 2 ? -1 : 1

  return (x: number, y: number): Pixel => {
    // Back from the canvas to the sprite.
    const dx = (x - left * 2 - sway - middle) * side
    if (isOnSide) {
      // A pixel is twice as tall as wide, so on its side each row of the
      // sprite is two pixels wide, and each pair of columns one pixel tall.
      const row = art[Math.round(center - dx / 2)]
      const pair = 4 + (y - top - 3) * side
      const [one, two] = [row?.[pair * 2], row?.[pair * 2 + 1]]

      return one === BLACK || one === SHUT ? BLACK : (two ?? one)
    }
    const down = ((y - top - center) * side) / scale

    return art[Math.round(center + down)]?.[Math.round(middle + dx)]
  }
}

/**
 * The picture on a canvas of cells, the sprite standing at its bottom, `left`
 * cells in. The scene stands right before it.
 */
export function draw(
  { pose, marks = [], scene, sceneX = 0, partner }: Picture,
  hasHat: boolean,
  rows: number,
  columns: number,
  left = 0,
): Cell[][] {
  const own = stand(pose, hasHat, rows, left)
  const other = partner && stand(partner, hasHat, rows, left)
  const [front, back] = partner?.isInFront ? [other, own] : [own, other]
  const sceneAt = left - SCENE_COLUMNS + sceneX
  const dot = (x: number, y: number) =>
    front?.(x, y) ??
    back?.(x, y) ??
    INKS[scene?.[y]?.[(x >> 1) - sceneAt] ?? '']

  const cells = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const x = column * 2
      const y = row * 2

      return cellOf([
        dot(x, y),
        dot(x + 1, y),
        dot(x, y + 1),
        dot(x + 1, y + 1),
      ])
    }),
  )
  for (const { x, y, text, ...style } of marks) {
    ;[...text].forEach((glyph, index) => {
      const row = cells[y]
      const at = left + x + index
      if (row?.[at]?.text === ' ') row[at] = { text: glyph, ...style }
    })
  }

  return cells
}

/** One Text per row of cells. */
export function paintRows(
  cells: Cell[][],
  { Text }: Pick<ClientElements, 'Text'>,
): RenderElement[] {
  return cells.map(row => (
    <Text>
      {row.map(({ text, ...style }) => (
        <Text {...style}>{text}</Text>
      ))}
    </Text>
  ))
}
