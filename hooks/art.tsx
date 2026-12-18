import type { ClientElements, RenderElement } from 'claude-code'

// ---- Drawing: a grid of quadrant pixels, two across and two down per cell.

const SPRITE_WIDTH = 18
const HAT_HEIGHT = 2
const BODY_HEIGHT = 6
const SPRITE_HEIGHT = HAT_HEIGHT + BODY_HEIGHT
const QUADRANTS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'

export const BLACK = '#000000'
export const RED = '#e03131'
export const WHITE = '#ffffff'
export const GOLD = '#ffd43b'
export const BLUE = '#74c0fc'

const FEET = '  ▘▘ ▝▝  '
const ARMS = {
  rest: [' ▐█████▌ ', '▝▜█████▛▘', FEET],
  both: ['▗▟█████▙▖', ' ▜█████▛ ', FEET],
  left: ['▗▟█████▌ ', ' ▜██████▖', FEET],
  right: [' ▐█████▙▖', '▗██████▛ ', FEET],
  tap: [' ▐█████▌ ', '▝▜██████▖', FEET],
  head: ['▐███████▌', ' ▜█████▛ ', FEET],
} as const

type Pixel = string | undefined
export type Look = { x: number; y: number }
export type Pose = {
  arms: keyof typeof ARMS
  eyes?: 'open' | 'closed' | 'red' | 'shades'
  look?: Look
  hasMouth?: boolean
  lift?: number
  sway?: number
  /** Height of the body, from 1 to -1 (upside down). */
  scale?: number
  /** Width of the body, from 1 to -1 (mirrored). */
  widthScale?: number
  /** Degrees turned clockwise. */
  turn?: number
}
type Mark = { x: number; y: number; text: string; color: string }
export type Picture = { pose: Pose; marks?: Mark[] }

export const AHEAD: Look = { x: 0, y: 0 }

function sprite(pose: Pose, hasHat: boolean): Pixel[][] {
  const grid: Pixel[][] = Array.from({ length: SPRITE_HEIGHT }, () =>
    Array<Pixel>(SPRITE_WIDTH).fill(undefined),
  )
  const paint = (x: number, y: number, color: string) => {
    const row = grid[y + HAT_HEIGHT]
    if (row) row[x] = color
  }

  ARMS[pose.arms].forEach((row, cellY) =>
    [...row].forEach((glyph, cellX) => {
      const bits = QUADRANTS.indexOf(glyph)
      for (let bit = 0; bit < 4; bit++) {
        if (bits & (1 << bit)) {
          paint(cellX * 2 + (bit % 2), cellY * 2 + (bit >> 1), 'claude')
        }
      }
    }),
  )

  const { x, y } = pose.look ?? AHEAD
  if (pose.eyes === 'closed') {
    for (const eye of [4, 5, 12, 13]) paint(eye, 1, BLACK)
  } else if (pose.eyes === 'shades') {
    for (let frame = 3; frame < 15; frame++) paint(frame, 1, BLACK)
    for (const lens of [4, 5, 6, 11, 12, 13]) paint(lens, 2, BLACK)
  } else {
    for (const eye of [5, 12]) {
      paint(eye + x, 1 + y, pose.eyes === 'red' ? RED : BLACK)
    }
  }
  if (pose.hasMouth) {
    for (const mouth of [8, 9]) paint(mouth, 2, BLACK)
  }
  if (hasHat) {
    for (let hat = 6; hat < 12; hat++) paint(hat, -2, RED)
    for (let brim = 4; brim < 14; brim++) paint(brim, -1, WHITE)
    paint(12, -2, WHITE)
  }

  return grid
}

type Cell = { text: string; color?: string; backgroundColor?: string }

function cellOf(pixels: Pixel[]): Cell {
  const painted = pixels.filter(pixel => pixel !== undefined)
  const color = painted.includes('claude') ? 'claude' : painted[0]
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

/** The picture on a canvas of cells, the sprite standing at its bottom. */
export function draw(
  { pose, marks = [] }: Picture,
  hasHat: boolean,
  rows: number,
  columns: number,
): Cell[][] {
  const art = sprite(pose, hasHat)
  const { lift = 0, sway = 0, scale = 1, widthScale = 1, turn = 0 } = pose
  // Where the sprite's grid starts on the canvas, the hat's rows included.
  const top = rows * 2 - SPRITE_HEIGHT - lift
  const center = HAT_HEIGHT + (BODY_HEIGHT - 1) / 2
  const middle = (SPRITE_WIDTH - 1) / 2
  const cos = Math.cos((turn * Math.PI) / 180)
  const sin = Math.sin((turn * Math.PI) / 180)
  const pixel = (x: number, y: number) => {
    // Back from the canvas to the sprite; a pixel is twice as tall as wide.
    const dx = x - sway - middle
    const dy = (y - top - center) * 2
    const across = (dx * cos + dy * sin) / widthScale
    const down = (dy * cos - dx * sin) / 2 / scale

    return art[Math.round(center + down)]?.[Math.round(middle + across)]
  }

  const cells = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const x = column * 2
      const y = row * 2

      return cellOf([
        pixel(x, y),
        pixel(x + 1, y),
        pixel(x, y + 1),
        pixel(x + 1, y + 1),
      ])
    }),
  )
  for (const { x, y, text, color } of marks) {
    ;[...text].forEach((glyph, index) => {
      const row = cells[y]
      if (row?.[x + index]?.text === ' ') row[x + index] = { text: glyph, color }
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
