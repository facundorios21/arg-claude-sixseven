import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  plugin: 'six-seven',
  surface: 'desktop',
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
const QUADRANTS = /[▘▝▀▖▌▞▛▗▚▐▜▄▙▟█▂]/

function world(on: On) {
  const ran: string[][] = []
  mock.clock(on, { now: new Date(2026, 5, 15, 12).getTime() })
  mock.store(on)
  on('session.info', () => ({ value: { platform: 'windows' } }) as never)
  on('session.state', (_, e) => ({ status: e.status }))
  on('fs.list', () => ({ value: [] }) as never)
  on('tool.call', () => ({ isError: true, result: 'Exit code 1', text: 'Exit code 1' }))
  on('process.spawn', async function* (_, e) {
    ran.push([...e.argv])
    return { value: { code: 0, signal: null } }
  })

  return ran
}

test('on the desktop it is there at once, drawn with boxes', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  const art = await ui.find({ type: 'Box', in: 'companion-0' })
  expect(art).toBeDefined()
  expect(QUADRANTS.test(art?.text ?? '')).toBe(false)

  await ui.redraw(WORKING)
  await ui.advance(1500)
  await $.tool.call({ tool: 'PowerShell', command: 'exit 1' } as never)
  await ui.advance(150)
  const ouch = (await ui.find({ type: 'Box', in: 'companion-0' }))?.text ?? ''
  expect(ouch).toMatch(/!!/)
  expect(QUADRANTS.test(ouch)).toBe(false)
  await ui.unmount()
})

test('a click on the desktop is heard and counted', async ($, on) => {
  const ran = world(on)
  const ui = await $.ui.mount(BAND)
  await ui.advance(7500)
  await ui.pointer({ type: 'down', x: 4, y: 1, button: 'left', in: 'companion-0' } as never)
  await ui.advance(225)
  expect(ran.length > 0).toBe(true)
  await ui.unmount()
})

test('it dances on the desktop', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  for (const command of ['nenemalo', 'moonwalk', 'robot', 'macarena', 'tango', 'gol']) {
    await $.command.run({
      command,
      args: '',
      origin: { kind: 'composer' },
      presentation: { isFullscreen: false, columns: 90 },
    } as never)
    const art = await ui.find({ type: 'Client' })
    expect(art).toBeDefined()
    await ui.advance(1000)
  }
  await ui.unmount()
})

test('it holds a sign while the desktop waits on the person', async ($, on) => {
  world(on)
  const ui = await $.ui.mount(BAND)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  await ui.redraw(BAND.props)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /\?/ })).toBeDefined()
  await $.session.state({ status: 'busy' } as never)
  await ui.redraw(WORKING)
  expect(await ui.find({ type: 'Client' })).toBeDefined()
  await ui.unmount()
})

test('where no module can draw, nothing is drawn', async ($, on) => {
  world(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'mobile' })
  expect(await ui.find({ type: 'Box' })).toBeUndefined()
  await ui.unmount()
})
