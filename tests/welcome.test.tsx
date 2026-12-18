import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const WELCOME = {
  plugin: 'six-seven',
  surface: 'terminal',
  component: 'Welcome',
  requestId: 'site:welcome',
  props: {
    version: '2.1.352',
    model: 'Opus 5.5 with medium effort',
    plan: 'Claude Pro',
    cwd: '/home/me',
    agent: null,
    isLive: true,
  },
} as const

const NOON = new Date(2026, 5, 15, 12).getTime()
const NIGHT = new Date(2026, 5, 15, 3).getTime()
const DECEMBER = new Date(2026, 11, 18, 12).getTime()

const W = 13
const art = (...rows: string[]) => rows.map(row => row.padEnd(W)).join('\n')
const REST = art('', ' ▐▛███▜▌', '▝▜█████▛▘', '  ▘▘ ▝▝')
const LEFT = art('', '▗▟▛███▜▌', ' ▜██████▖', '  ▘▘ ▝▝')
const RIGHT = art('', ' ▐▛███▜▙▖', '▗██████▛', '  ▘▘ ▝▝')

function world(on: On, now: number, count?: number, files = '') {
  const ran: string[][] = []
  mock.clock(on, { now })
  mock.store(on, count === undefined ? {} : { count })
  on('session.info', () => ({ value: { platform: 'linux' } }) as never)
  on('fs.list', () => ({
    value: files
      .split('\n')
      .filter(Boolean)
      .map(name => ({ name, kind: 'file', size: 1, mtimeMs: 0, isLink: false })),
  }) as never)
  on('process.spawn', async function* (_, e) {
    ran.push([...e.argv])
    return { value: { code: 0, signal: null } }
  })
  return ran
}

type Ui = {
  find: (q: { type: string; in?: string; text?: RegExp }) => Promise<{ text: string } | undefined>
}
const look = async (ui: Ui) => {
  const text = (await ui.find({ type: 'Box', in: 'mascot-0' }))?.text ?? ''
  return (text.match(/.{13}/gu) ?? []).join('\n')
}
/** Every frame of a whole snore, joined. */
const snore = async (ui: Ui & { advance: (ms: number) => Promise<void> }) => {
  let all = ''
  for (let i = 0; i < 4; i++) {
    await ui.advance(600)
    all += await look(ui)
  }
  return all
}
const DOWN = { type: 'down', x: 4, y: 1, button: 'left' } as const

test('greets, rests, sleeps, and wakes under the pointer', async ($, on) => {
  world(on, NOON)
  const ui = await $.ui.mount(WELCOME)
  expect(await look(ui)).toBe(LEFT)
  await ui.advance(300)
  expect(await look(ui)).toBe(RIGHT)
  await ui.advance(7000)
  expect(await look(ui)).toBe(REST)
  await ui.advance(62_000)
  expect(await snore(ui)).toMatch(/z[^]*Z/)
  await ui.advance(300_000)
  await ui.pointer({ type: 'move', x: 4, y: 1 })
  expect(await look(ui)).toBe(REST)
  await ui.advance(62_000)
  expect(await snore(ui)).toMatch(/z[^]*Z/)
  await ui.unmount()
})

test('the eyes follow the pointer', async ($, on) => {
  world(on, NOON)
  const ui = await $.ui.mount(WELCOME)
  await ui.advance(7500)
  const seen = new Set<string>()
  for (const [x, y] of [[0, 1], [4, 1], [8, 1], [4, 0], [4, 3]] as const) {
    await ui.pointer({ type: 'move', x, y })
    seen.add(await look(ui))
  }
  expect(seen.size).toBe(5)
  await ui.pointer({ type: 'leave', x: 4, y: 3 })
  expect(await look(ui)).toBe(REST)
  await ui.unmount()
})

test('clicks in a row: six seven, flip, dizzy, angry; all are counted', async ($, on) => {
  const ran = world(on, NOON, 10)
  const ui = await $.ui.mount(WELCOME)
  await ui.advance(7500)
  const shots: string[] = []
  for (let click = 1; click <= 9; click++) {
    await ui.pointer(DOWN)
    await ui.advance(225)
    if ([1, 2, 5, 9].includes(click)) shots.push(await look(ui))
  }
  expect(new Set(shots).size).toBe(4)
  expect(shots[2]).toMatch(/\*/)
  expect(shots[3]).toMatch(/#/)
  expect(await ui.find({ type: 'Text', text: /67 × 19/ })).toBeDefined()
  expect(ran.filter(argv => argv[0] === 'spd-say').length).toBe(1)
  await ui.advance(4000)
  expect(await look(ui)).toMatch(/▘▘ ▝▝/)
  await ui.pointer(DOWN)
  await ui.advance(75 * 6)
  expect(await look(ui)).toBe(LEFT)
  await ui.unmount()
})

test('the 67th click is a party', async ($, on) => {
  world(on, NOON, 66)
  const ui = await $.ui.mount(WELCOME)
  expect(await look(ui)).toBe(LEFT)
  await ui.pointer(DOWN)
  await ui.advance(75)
  expect(await look(ui)).toMatch(/67!/)
  await ui.advance(7000)
  expect(await look(ui)).toBe(REST)
  await ui.unmount()
})

test('an audio file in sounds/ is played', async ($, on) => {
  const ran = world(on, NOON, 0, 'LEEME.txt\nmeme.mp3\n')
  const ui = await $.ui.mount(WELCOME)
  await ui.pointer(DOWN)
  await ui.advance(75)
  const player = ran.find(argv => argv[0] === 'mpv')
  expect(player?.at(-1)).toMatch(/\/sounds\/meme\.mp3$/)
  await ui.unmount()
})

test('a hat in December', async ($, on) => {
  world(on, DECEMBER)
  const ui = await $.ui.mount(WELCOME)
  await ui.advance(7500)
  const hat = await look(ui)
  expect(hat.split('\n').length).toBe(5)
  await ui.unmount()
})

test('yawns at night, now and then', async ($, on) => {
  world(on, NIGHT)
  const ui = await $.ui.mount(WELCOME)
  await ui.advance(6750)
  let yawns = 0
  let was = REST
  for (let i = 0; i < 55 * 4; i++) {
    await ui.advance(250)
    const now = await look(ui)
    if (now !== REST && was === REST) yawns++
    was = now
  }
  expect(yawns >= 3).toBe(true)
  await ui.unmount()
})

test('a copy of the header holds still', async ($, on) => {
  world(on, NOON)
  const ui = await $.ui.mount({ ...WELCOME, props: { ...WELCOME.props, isLive: false } })
  await ui.advance(300)
  expect(await look(ui)).toBe(REST)
  await ui.unmount()
})
