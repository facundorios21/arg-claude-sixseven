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
const WORKING = { ...BAND.props, isWorking: true }
const say = (text: string) =>
  ({ text, wait: false, origin: { kind: 'composer' } }) as const
const MASCOTA = {
  command: 'mascota',
  args: '',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 90 },
} as const

function world(on: On) {
  mock.clock(on, { now: new Date(2026, 5, 15, 12).getTime() })
  mock.store(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_, e) =>
    'command' in e && e.command === 'false'
      ? { isError: true, result: 'Exit code 1', text: 'Exit code 1' }
      : { result: {} },
  )
}

type Ui = {
  find: (q: { type: string; in?: string }) => Promise<{ text: string } | undefined>
}
const look = async (ui: Ui) =>
  ((await ui.find({ type: 'Box', in: 'companion-0' }))?.text.match(/.{13}/gu) ?? []).join('\n')

test('joins with the first message, types, and reacts', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()

  await $.prompt.submit(say('hola, son 1670'))
  const rest = await look(ui)
  expect(rest).toMatch(/▐▛███▜▌/)

  await ui.redraw(WORKING)
  const typing = await look(ui)
  expect(typing).toMatch(/▀▀▀/)
  await ui.advance(100_000)
  expect(await look(ui)).toMatch(/▀▀▀/)

  await $.tool.call({ tool: 'Bash', command: 'true' })
  expect(await look(ui)).toMatch(/▀▀▀/)
  await $.tool.call({ tool: 'Bash', command: 'false' })
  expect(await look(ui)).toMatch(/!!/)
  await ui.advance(2600)
  expect(await look(ui)).toMatch(/▀▀▀/)

  await ui.redraw(BAND.props)
  expect(await look(ui)).toBe(rest)
  await $.turn.complete({ reason: 'aborted' } as never)
  expect(await look(ui)).toBe(rest)
  await $.turn.complete({ reason: 'answer' } as never)
  await ui.advance(450)
  expect(await look(ui)).toMatch(/▗▟▛███▜▌/)
  await ui.advance(5000)
  expect(await look(ui)).toBe(rest)

  await $.prompt.submit(say('dale 67!'))
  await ui.advance(450)
  expect(await look(ui)).toMatch(/▗▟▛███▜▌/)
  await ui.unmount()
})

test('it sleeps when nothing happens, and work wakes it', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await ui.advance(400_000)
  expect(await look(ui)).toMatch(/▐▀███▀▌/)
  await ui.redraw(WORKING)
  expect(await look(ui)).toMatch(/▀▀▀/)
  const before = await look(ui)
  await ui.advance(150)
  expect((await look(ui)) === before).toBe(false)
  await ui.unmount()
})

test('two minutes into the work it pours a mate, sips it and types on', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await ui.redraw(WORKING)
  await ui.advance(115_000)
  expect(await look(ui)).toMatch(/▀▀▀/)
  await ui.advance(6000)
  expect(await look(ui)).toMatch(/▄██[^]*▜█▛/)
  await ui.advance(2500)
  expect(await look(ui)).toMatch(/~[^]*▜██▛/)
  await ui.advance(5000)
  expect(await look(ui)).toMatch(/▀▀▀/)
  await ui.advance(13_500)
  expect(await look(ui)).toMatch(/▄██[^]*▜█▛/)

  // A new task starts over.
  await ui.redraw(BAND.props)
  await ui.redraw(WORKING)
  await ui.advance(10_000)
  expect(await look(ui)).toMatch(/▀▀▀/)
  await ui.unmount()
})

test('/mascota hides it and brings it back', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await $.command.run(MASCOTA)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  await $.command.run(MASCOTA)
  expect(await ui.find({ type: 'Client' })).toBeDefined()
  await ui.unmount()
})
