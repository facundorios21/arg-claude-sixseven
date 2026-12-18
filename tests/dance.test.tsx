import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  plugin: 'six-seven',
  surface: 'terminal',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 12,
    bodyColumns: 90,
    scroll: { offset: 0, bodyRows: 12 },
    view: {},
  },
} as const

function world(on: On, files: string) {
  const played: string[][] = []
  const clock = mock.clock(on)
  on('session.info', () => ({ value: { platform: 'linux' } }) as never)
  on('fs.list', () => ({
    value: files
      .split('\n')
      .filter(Boolean)
      .map(name => ({ name, kind: 'file', size: 1, mtimeMs: 0, isLink: false })),
  }) as never)
  on('process.spawn', async function* (_, e) {
    played.push([...e.argv])
    return { value: { code: 0, signal: null } }
  })
  return { played, clock }
}
const RUN = {
  command: 'nenemalo',
  args: '',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 90 },
} as const

test('/nenemalo dances to the song from its start, then leaves', async ($, on) => {
  const { played, clock } = world(on, 'LEEME.txt\nbase-original.wav\nnene.mp3\n')
  const ui = await $.ui.mount(BAND)
  const art = async (key: string) =>
    (await ui.find({ type: 'Box', in: key }))?.text
  expect(await ui.find({ type: 'Client' })).toBeUndefined()

  expect((await $.command.run(RUN)).text).toMatch(/bailar/)
  expect(await ui.find({ type: 'Client' })).toBeDefined()
  const shots = new Set<string | undefined>()
  for (let i = 0; i < 136; i++) {
    shots.add(await art('dancer-1'))
    await ui.advance(75)
  }
  expect(shots.size > 30).toBe(true)
  expect(played[0]?.at(-1)).toMatch(/\/music\/nene\.mp3$/)

  await clock.advance(14_500)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  await ui.unmount()
})

test('with no song, the beat plays; running it again stops', async ($, on) => {
  const { played } = world(on, 'LEEME.txt\nbase-original.wav\n')
  const ui = await $.ui.mount(BAND)
  await $.command.run(RUN)
  expect(await ui.find({ type: 'Client' })).toBeDefined()
  expect(played[0]?.at(-1)).toMatch(/base-original\.wav$/)
  expect((await $.command.run(RUN)).text).toMatch(/cortó/)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  await ui.unmount()
})

test('a dance lasts as long as its song', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('session.info', () => ({ value: { platform: 'linux' } }) as never)
  on('fs.list', () => ({
    value: [{ name: 'tango.mp3', kind: 'file', size: 1, mtimeMs: 0, isLink: false }],
  }) as never)
  let argv: readonly string[] = []
  let end = () => {}
  on('process.spawn', async function* (_, e) {
    argv = e.argv
    await new Promise<void>(resolve => (end = resolve))
    return { value: { code: 0, signal: null } }
  })
  const ui = await $.ui.mount(BAND)
  for (const seconds of [5, 95]) {
    await $.command.run({ ...RUN, command: 'tango' })
    await ui.advance(75)
    expect(argv.some(arg => arg.startsWith('--length'))).toBe(false)
    await clock.advance(seconds * 1000)
    expect(await ui.find({ type: 'Client' })).toBeDefined()
    end()
    await ui.advance(75)
    await clock.advance(1)
    expect(await ui.find({ type: 'Client' })).toBeUndefined()
  }
  await ui.unmount()
})

test('each dance has its command, moves and song', async ($, on) => {
  const { played } = world(on, 'base-original.wav\nmacarena.mp3\nnene.mp3\n')
  const ui = await $.ui.mount(BAND)
  const songs = { moonwalk: 'base-original.wav', robot: 'base-original.wav', macarena: 'macarena.mp3', nenemalo: 'nene.mp3' }
  let dances = 0
  for (const [command, song] of Object.entries(songs)) {
    // Each one takes over from the one before.
    expect((await $.command.run({ ...RUN, command })).text).toMatch(/bailar/)
    dances += 1
    const shots = new Set<string | undefined>()
    for (let i = 0; i < 40; i++) {
      shots.add((await ui.find({ type: 'Box', in: `dancer-${dances}` }))?.text)
      await ui.advance(75)
    }
    expect(shots.has(undefined)).toBe(false)
    expect(shots.size > 7).toBe(true)
    expect(played.at(-1)?.at(-1)?.endsWith(`/music/${song}`)).toBe(true)
  }
  await ui.unmount()
})

test('/gol: the run-up, the shot, the shout, and it leaves', async ($, on) => {
  const { played, clock } = world(on, 'base-original.wav\n')
  const ui = await $.ui.mount(BAND)
  const art = async () =>
    (await ui.find({ type: 'Box', in: 'dancer-1' }))?.text ?? ''
  const { text } = await $.command.run({ ...RUN, command: 'gol', args: 'angulo' })
  expect(text).toMatch(/Acomoda/)
  expect(await art()).toMatch(/●/)
  expect((await art()).includes('¡G')).toBe(false)
  await clock.advance(1500)
  expect(played.length).toBe(0)
  await clock.advance(1000)
  expect(played[0]?.at(-1)).toBe('gooool')
  await ui.advance(75 * 50)
  expect(await art()).toMatch(/¡GO+L!/)
  await clock.advance(6000)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  await ui.unmount()
})

test('/gol by name: each shot ends its own way, and is counted', async ($, on) => {
  mock.store(on)
  const { played, clock } = world(on, 'gol.mp3\n')
  const ui = await $.ui.mount(BAND)
  const ENDS = {
    chilena: /¡DE CHILENA!/,
    cano: /¡DE CAÑO!/,
    palo: /¡PALO!/,
    atajada: /¡LA ATAJÓ!/,
    tribuna: /¡A LA TRIBUNA!/,
  }
  let shots = 0
  for (const [args, end] of Object.entries(ENDS)) {
    await $.command.run({ ...RUN, command: 'gol', args })
    shots += 1
    await ui.advance(75 * 32)
    const box = await ui.find({ type: 'Box', in: `dancer-${shots}` })
    expect(box?.text ?? '').toMatch(end)
    await clock.advance(2500)
    // The song is for goals alone.
    expect(played.at(-1)?.at(-1)).toMatch(shots <= 2 ? /gol\.mp3$/ : /^uuuuh$/)
    await clock.advance(5000)
  }
  const { text } = await $.command.run({ ...RUN, command: 'midia' })
  expect(text).toMatch(/2 goles\n/)
  expect(text).toMatch(/3 goles errados/)
  await ui.unmount()
})

test('/tango: two dance it, to its own beat or your song', async ($, on) => {
  const { played } = world(on, 'base-original.wav\ntango-original.wav\n')
  const ui = await $.ui.mount(BAND)
  await $.command.run({ ...RUN, command: 'tango' })
  const art = (await ui.find({ type: 'Box', in: 'dancer-1' }))?.text ?? ''
  expect(art).toMatch(/♥/)
  expect(art.match(/▘▘/g)?.length).toBe(2)
  expect(played[0]?.at(-1)).toMatch(/tango-original\.wav$/)
  await ui.unmount()
})
