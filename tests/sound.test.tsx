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
const RUN = {
  args: '',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 90 },
} as const

/** A system with these programs and no others. */
function system(on: On, platform: string, programs: string[], files: string[]) {
  const tried: string[] = []
  const clock = mock.clock(on)
  mock.store(on)
  on('session.info', () => ({ value: { platform } }) as never)
  on('fs.list', () => ({
    value: files.map(name => ({ name, kind: 'file', size: 1, mtimeMs: 0, isLink: false })),
  }) as never)
  on('process.spawn', async function* (_, e) {
    const [program = ''] = e.argv
    tried.push(program)
    if (!programs.includes(program)) throw new Error(`ENOENT ${program}`)
    return { value: { code: 0, signal: null } }
  })
  on('audio.speak', (_, e) => {
    tried.push(`audio.speak ${e.text}`)
    if (platform !== 'macos') throw new Error('no synthesizer')
    return { value: { via: 'system' } } as never
  })
  return { tried, clock }
}

const CASES = [
  ['linux', ['mpv', 'pw-play'], 'mpv'],
  ['linux', ['ffplay'], 'mpv ffplay'],
  ['linux', ['aplay'], 'mpv ffplay pw-play paplay aplay'],
  ['wsl', ['paplay'], 'mpv ffplay pw-play paplay'],
  ['macos', ['afplay'], 'mpv ffplay afplay'],
  ['windows', ['powershell.exe'], 'mpv ffplay powershell.exe'],
] as const
for (const [platform, programs, expected] of CASES) {
  test(`a dance on ${platform} with ${programs.join(', ') || 'nothing more'}`, async ($, on) => {
    const { tried } = system(on, platform, [...programs], ['tango-original.wav'])
    const ui = await $.ui.mount(BAND)
    await $.command.run({ ...RUN, command: 'tango' })
    await ui.advance(150)
    expect(tried.join(' ')).toBe(expected)
    await ui.unmount()
  })
}

test('aplay is never handed an mp3: it would be noise', async ($, on) => {
  const { tried } = system(on, 'linux', ['aplay'], ['tango.mp3'])
  on('ui.log', () => ({ value: undefined }) as never)
  const ui = await $.ui.mount(BAND)
  await $.command.run({ ...RUN, command: 'tango' })
  await ui.advance(150)
  expect(tried.join(' ')).toBe('mpv ffplay pw-play paplay')
  // With no sound at all, the dance goes on.
  expect(await ui.find({ type: 'Client' })).toBeDefined()
  await ui.unmount()
})

const VOICES = [
  ['linux', ['espeak'], 'spd-say espeak-ng espeak'],
  ['macos', [], 'audio.speak gooool'],
  ['windows', ['powershell.exe'], 'audio.speak gooool powershell.exe'],
] as const
for (const [platform, programs, expected] of VOICES) {
  test(`a goal is shouted on ${platform}`, async ($, on) => {
    const { tried, clock } = system(on, platform, [...programs], [])
    const ui = await $.ui.mount(BAND)
    await $.command.run({ ...RUN, command: 'gol', args: 'angulo' })
    await clock.advance(2500)
    await ui.advance(150)
    expect(tried.join(' ')).toBe(expected)
    await ui.unmount()
  })
}

for (const [where, env, own] of [
  ['linux', { HOME: '/home/me' }, '/home/me/.claude/six-seven'],
  ['windows', { USERPROFILE: 'C:/Users/me' }, 'C:/Users/me/.claude/six-seven'],
  ['linux', { HOME: '/home/me', CLAUDE_CONFIG_DIR: '/cfg' }, '/cfg/six-seven'],
] as const) {
  test(`your songs in ${own} come before the plugin's`, async ($, on) => {
    mock.clock(on)
    mock.store(on)
    mock.env(on, env)
    on('session.info', () => ({ value: { platform: where } }) as never)
    on('fs.list', (_, e) => {
      // As each system spells it.
      const isOwn = (e.path ?? '').replaceAll('\\', '/').endsWith(`${own}/music`)
      return {
        value: (isOwn ? ['tango.mp3'] : ['robot.mp3', 'tango.mp3']).map(name => ({
          name, kind: 'file', size: 1, mtimeMs: 0, isLink: false,
        })),
      } as never
    })
    const played: string[] = []
    on('process.spawn', async function* (_, e) {
      played.push(e.argv.at(-1) ?? '')
      return { value: { code: 0, signal: null } }
    })
    const ui = await $.ui.mount(BAND)
    await $.command.run({ ...RUN, command: 'tango' })
    await ui.advance(150)
    expect(played[0]).toBe(`${own}/music/tango.mp3`)
    // The plugin's folder still serves what yours lacks.
    await $.command.run({ ...RUN, command: 'robot' })
    await ui.advance(150)
    expect(played[1]?.startsWith(own)).toBe(false)
    expect(played[1]).toMatch(/\/music\/robot\.mp3$/)
    await ui.unmount()
  })
}
