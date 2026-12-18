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
  const clock = mock.clock(on, { now: new Date(2026, 5, 15, 12).getTime() })
  mock.store(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_, e) =>
    'command' in e && e.command === 'false'
      ? { isError: true, result: 'Exit code 1', text: 'Exit code 1' }
      : { result: {} },
  )

  return clock
}

type Ui = {
  find: (q: { type: string; in?: string }) => Promise<{ text: string } | undefined>
}
// Four rows, wider from the first mate of the work until it ends.
const look = async (ui: Ui) => {
  const cells = [...((await ui.find({ type: 'Box', in: 'companion-0' }))?.text ?? '')]
  const width = cells.length / 4

  return [0, 1, 2, 3]
    .map(row => cells.slice(row * width, (row + 1) * width).join(''))
    .join('\n')
}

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
  expect(await look(ui)).toMatch(/▐▂███▂▌/)
  await ui.redraw(WORKING)
  expect(await look(ui)).toMatch(/▀▀▀/)
  const before = await look(ui)
  await ui.advance(150)
  expect((await look(ui)) === before).toBe(false)
  await ui.unmount()
})

test('two minutes into the work a round of mate, then it types on', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await ui.redraw(WORKING)
  await ui.advance(115_000)
  expect(await look(ui)).toMatch(/█▀{8}█/)
  await ui.advance(6000)
  expect(await look(ui)).toMatch(/▄▄▄█▀▀█▄/)
  await ui.advance(2500)
  expect(await look(ui)).toMatch(/█▀▀█[^]*▄▀▀▀/)
  // Then one for its companion, who says so.
  await ui.advance(3500)
  expect(await look(ui)).toMatch(/▄▄▄█▀▀█▄/)
  await ui.advance(2500)
  expect(await look(ui)).toMatch(/▀▀▀▄/)
  await ui.advance(3000)
  expect(await look(ui)).toMatch(/¡rico!/)
  await ui.advance(2000)
  expect(await look(ui)).toMatch(/█▀{8}█/)
  await ui.advance(7000)
  expect(await look(ui)).toMatch(/▄▄▄█▀▀█▄/)
  // After a "gracias" it sits the next round out.
  await ui.advance(31_500)
  expect(await look(ui)).toMatch(/gracias/)
  await ui.advance(15_000)
  expect(await look(ui)).toMatch(/█▀{8}█/)

  // The end of the work is still celebrated.
  await $.turn.complete({ reason: 'answer' } as never)
  await ui.redraw(BAND.props)
  await ui.advance(150)
  expect(await look(ui)).toMatch(/▗▟▛███▜▙▖/)

  // A new task starts over.
  await ui.redraw(WORKING)
  await ui.advance(10_000)
  expect(await look(ui)).toMatch(/█▀{8}█/)
  await ui.unmount()
})

test('a command that fails at work turns the laptop red', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await ui.redraw(WORKING)
  await ui.advance(1500)
  const typing = await look(ui)
  await $.tool.call({ tool: 'Bash', command: 'false' })
  await ui.advance(150)
  // It holds its head, and the laptop is still there.
  expect(await look(ui)).toMatch(/█▀{8}█[^]*▂/)
  expect((await look(ui)) === typing).toBe(false)
  await ui.advance(3000)
  expect((await look(ui)).includes('▂')).toBe(false)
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

test('ten minutes into the work the mates give way to an asado', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await ui.redraw(WORKING)
  // In short hops: the posts of a single advance fold into the last one.
  for (let i = 0; i < 301; i++) await ui.advance(2000)
  expect(await look(ui)).toMatch(/█▀██▀█[^]*▀{14}/)
  await ui.advance(10_000)
  expect(await look(ui)).toMatch(/█▀{8}█/)
  const { text } = await $.command.run({ ...MASCOTA, command: 'midia' })
  expect(text).toMatch(/🧉 24 mates/)
  expect(text).toMatch(/🔥 1 vuelta de asado/)
  await ui.unmount()
})

test('a sign over a prompt that waits on the person', async ($, on) => {
  world(on)
  const ASKS = [
    { component: 'Ask', requestId: 'site:ask:t1', props: { tool: 'Bash', input: { command: 'ls' }, tool_use_id: 't1' } },
    { component: 'AskUserQuestion', requestId: 't2', props: { tool: 'AskUserQuestion', questions: [] } },
  ] as const
  for (const ask of ASKS) {
    const ui = await $.ui.mount({ plugin: 'six-seven', surface: 'terminal', ...ask } as never)
    expect(await ui.find({ type: 'Text', text: /^ \? $|^\?$/ })).toBeDefined()
    await ui.unmount()
  }
})

test('with little room it has its mate alone', async ($, on) => {
  world(on)
  const narrow = { ...WORKING, bodyColumns: 50 }
  const ui = await $.ui.mount({ ...BAND, props: narrow })
  await $.prompt.submit(say('hola'))
  await ui.redraw(narrow)
  await ui.advance(121_000)
  expect((await look(ui)).split('\n')[0]?.length).toBe(27)
  await ui.advance(6000)
  expect(await look(ui)).toMatch(/█▀{8}█/)
  await ui.unmount()
})

test('a mascot back from a prompt goes on from where the work was', async ($, on) => {
  const clock = world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await ui.redraw(WORKING)
  await ui.unmount()
  await clock.advance(121_000)
  const again = await $.ui.mount({ ...BAND, props: WORKING })
  expect(await look(again)).toMatch(/▄▄▄█▀▀█▄/)
  await again.unmount()
})

test('a small Claude for each subagent at work', async ($, on) => {
  world(on)
  let running = 0
  on('agent.list', () => ({
    value: Array.from({ length: running + 1 }, (_, i) => ({
      id: `a${i}`,
      description: '',
      type: 'Explore',
      kind: 'local_agent',
      status: i < running ? 'running' : 'completed',
    })) as never,
  }))
  const ui = await $.ui.mount(BAND)
  const minis = async () =>
    (await ui.find({ type: 'Box', in: 'minis' }).catch(() => undefined))?.text ?? ''
  const heads = async () => (await minis()).match(/▛██▜|▙██▟/g)?.length ?? 0
  await $.prompt.submit(say('hola'))
  expect(await heads()).toBe(0)
  running = 2
  await ui.redraw(WORKING)
  expect(await heads()).toBe(2)
  running = 8
  await ui.redraw(BAND.props)
  expect(await heads()).toBe(5)
  expect(await minis()).toMatch(/\+3/)
  running = 0
  await ui.redraw(WORKING)
  expect(await heads()).toBe(0)
  await ui.unmount()
})

test('/midia counts the day', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.prompt.submit(say('hola'))
  await $.tool.call({ tool: 'Bash', command: 'false' })
  await $.tool.call({ tool: 'Bash', command: 'false' })
  await $.turn.complete({ reason: 'answer' } as never)
  const { text } = await $.command.run({ ...MASCOTA, command: 'midia' })
  expect(text).toMatch(/1 tarea terminada/)
  expect(text).toMatch(/2 comandos fallidos/)
  expect(text).toMatch(/0 goles/)
  await ui.unmount()
})
