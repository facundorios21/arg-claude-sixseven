import type { CommandRunResult, EngineInterface, Register } from 'claude-code'

import { BLACK, BROWN, GOLD, draw, paintRows } from './art'
import type { Picture } from './art'
import type { DancerProps } from './dancer'
import { COLUMNS, MATE_AFTER_MS, WIDE_COLUMNS } from './mascot'
import type { MascotEvent, MascotProps, MascotTreat } from './mascot'
import type { MinisProps } from './minis'

// The small Claudes: how many at most, and the cells each takes.
const MOST_MINIS = 5
const MINI_WIDTH = 6
const MORE_WIDTH = 4

// Over a prompt that waits on the person. Only still pictures go there.
const SIGN: Picture = {
  pose: { arms: 'right' },
  marks: [
    { x: 9, y: 0, text: ' ? ', color: BLACK, backgroundColor: GOLD },
    { x: 10, y: 1, text: '│', color: BROWN },
    { x: 10, y: 2, text: '│', color: BROWN },
  ],
}

const BEAT = 'base-original.wav'
const AUDIO = /\.(wav|mp3|ogg|oga|opus|flac|m4a)$/i

/** Plays the first audio file in sounds/, else has the system voice say it. */
async function playSound($: EngineInterface) {
  const folder = `${$.plugin.root}/sounds`
  const { stdout } = await $.process.run(['ls', '-1', folder])
  const file = stdout.split('\n').find(name => AUDIO.test(name))

  await $.process.run(
    file
      ? ['mpv', '--no-video', '--no-terminal', '--length=10', `${folder}/${file}`]
      : ['spd-say', '-l', 'en', 'six seven'],
  )
}

// Where in the person's own file the dance starts (0: the file is already cut
// to the chorus), and how long it lasts.
const SONG_START_SECONDS = 0
const DANCE_SECONDS = 14.5
const GOL_SECONDS = 6

type Dance = DancerProps['dance']
const DANCES: Record<Dance, string> = {
  nenemalo: 'Claude se pone las gafas y baila breakdance',
  moonwalk: 'Claude se desliza para atrás con el moonwalk',
  robot: 'Claude baila como un robot',
  macarena: 'Claude baila la macarena',
  gol: 'Claude la clava en el ángulo y lo festeja',
}
const secondsOf = (dance: Dance) =>
  dance === 'gol' ? GOL_SECONDS : DANCE_SECONDS
const DANCE_NAMES = Object.keys(DANCES) as Dance[]

// What /midia counts, from midnight on, in every session together.
type Tally = {
  tasks: number
  agents: number
  failures: number
  mates: number
  asados: number
  dances: number
  goals: number
}
const NOTHING: Tally = {
  tasks: 0,
  agents: 0,
  failures: 0,
  mates: 0,
  asados: 0,
  dances: 0,
  goals: 0,
}

async function today($: EngineInterface): Promise<{ day: string; tally: Tally }> {
  const day = new Date(await $.clock.now()).toDateString()
  const kept = (await $.store.get('today')) as
    | { day?: string; tally?: Partial<Tally> }
    | null
    | undefined

  return {
    day,
    tally: { ...NOTHING, ...(kept?.day === day ? kept.tally : undefined) },
  }
}

// One at a time, so that things that happen together all count.
let saving: Promise<unknown> = Promise.resolve()
function save($: EngineInterface, write: () => Promise<unknown>) {
  saving = saving
    .then(write)
    .catch(error => $.ui.log(`not saved: ${String(error)}`, { to: 'debug' }))

  return saving
}

function tally($: EngineInterface, what: keyof Tally) {
  return save($, async () => {
    const { day, tally } = await today($)
    await $.store.set('today', { day, tally: { ...tally, [what]: tally[what] + 1 } })
  })
}

/** How many subagents are at work now. */
async function agentsAtWork($: EngineInterface): Promise<number> {
  const agents = await $.agent.list().catch(() => [])

  return agents.filter(
    ({ kind, status }) =>
      kind === 'local_agent' &&
      (status === 'pending' || status === 'running' || status === 'waiting'),
  ).length
}

const SIX_SEVEN = /\b67\b|\bsix[\s-]*seven\b/i

/** What both mascots show alike: the clicks so far, the season, the hour. */
async function mascotProps($: EngineInterface) {
  const now = new Date(await $.clock.now())

  return {
    count: Number((await $.store.get('count')) ?? 0),
    hasHat: now.getMonth() === 11,
    isNight: now.getHours() < 6,
  }
}

/**
 * The audio file in music/ named after the dance, else the beat the mod ships
 * (a goal is shouted by the system voice).
 * The breakdance takes any file that is not another dance's.
 */
async function danceMusic($: EngineInterface, dance: Dance): Promise<string[]> {
  const folder = `${$.plugin.root}/music`
  const { stdout } = await $.process.run(['ls', '-1', folder])
  const songs = stdout
    .split('\n')
    .filter(name => AUDIO.test(name) && name !== BEAT)
  const isFor = (name: string, other: Dance) =>
    name.toLowerCase().startsWith(other)
  const song =
    songs.find(name => isFor(name, dance)) ??
    (dance === 'nenemalo'
      ? songs.find(name => !DANCE_NAMES.some(other => isFor(name, other)))
      : undefined)

  if (dance === 'gol' && !song) return ['spd-say', '-w', '-l', 'es', 'gooool']

  return [
    'mpv',
    '--no-video',
    '--no-terminal',
    `--length=${secondsOf(dance)}`,
    ...(song ? [`--start=${SONG_START_SECONDS}`] : []),
    `${folder}/${song ?? BEAT}`,
  ]
}

let dances = 0
let stopDance: (() => void) | undefined
let dancing: Dance = 'nenemalo'

// Its own command again cuts it short; another dance's takes over.
async function dance(
  $: EngineInterface,
  name: Dance,
): Promise<CommandRunResult> {
  if (stopDance) {
    stopDance()
    if (dancing === name) {
      return { text: 'Se cortó la música.', isTextDisplayOnly: true }
    }
  }
  dancing = name

  let music: AsyncGenerator<unknown, unknown> | undefined
  const stop = () => {
    if (stopDance !== stop) return
    stopDance = undefined
    timer.cancel()
    void music?.return(undefined).catch(() => undefined)
    $.ui.invalidate('ui.render')
  }
  const timer = $.clock.after(secondsOf(name) * 1000, stop)
  stopDance = stop
  dances += 1
  void tally($, name === 'gol' ? 'goals' : 'dances')

  void (async () => {
    const argv = await danceMusic($, name)
    if (stopDance !== stop) return
    const playing = $.process.spawn({ argv })
    music = playing
    for await (const _ of playing) {
      // Reading to the end is what keeps the player alive.
    }
  })().catch(error =>
    $.ui.log(`no music: ${String(error)}`, { to: 'debug' }),
  )
  $.ui.invalidate('ui.render')

  return {
    text: name === 'gol' ? '¡Goooool!' : '♪ ¡A bailar! ♪',
    isTextDisplayOnly: true,
  }
}

export const register: Register = on => {
  let greeting = 0
  let isChatting = false
  let event: MascotEvent | null = null
  let workingSince: number | undefined
  let isWide = false // from the first mate of the work until it ends

  // The companion above the prompt reacts to what happens in the chat.
  const react = (mode: MascotEvent['mode']) => {
    event = { id: (event?.id ?? 0) + 1, mode }
  }

  // A new session, /clear or a resume shows the header anew: a new key mounts
  // the mascot again, and it greets as it mounts.
  on('session.start', async ($, e, next) => {
    for (const name of DANCE_NAMES) {
      await $.command.register({
        name,
        description: DANCES[name],
        immediate: true,
        isTerminalOnly: true,
      })
    }
    await $.command.register({
      name: 'mascota',
      description: 'Muestra u oculta al Claude que acompaña la charla',
      immediate: true,
      isTerminalOnly: true,
    })
    await $.command.register({
      name: 'midia',
      description: 'Cuenta lo que hizo Claude hoy',
      immediate: true,
      isTerminalOnly: true,
    })
    greeting += 1
    isChatting = false
    $.ui.invalidate('ui.render')

    return next(e)
  })

  // It joins with the first message, as the header is about to scroll away.
  on('prompt.submit', async ($, e, next) => {
    const isTyped = e.origin.kind === 'composer' && !e.isMeta && !e.command
    if (isTyped) {
      isChatting = true
      if (SIX_SEVEN.test(e.text)) react('six')
      $.ui.invalidate('ui.render')
    }

    return next(e)
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.isError) {
      void tally($, 'failures')
      react('ouch')
      $.ui.invalidate('ui.render')
    }

    return ran
  })

  on('turn.complete', ($, e, next) => {
    if (e.reason === 'answer' && !e.agentId) {
      void tally($, 'tasks')
      react('six')
      $.ui.invalidate('ui.render')
    }

    return next(e)
  })

  // The band is off the screen while a prompt waits on the person, so the sign
  // goes over the prompt itself: a permission, or a question Claude asks.
  on('ui.render', { component: 'Ask' }, async ($, e, next) => {
    const asked = await next(e)
    if ((await $.store.get('isHidden')) === true) return asked
    const { Box, Text } = $.ui.resolve(e)
    const { hasHat } = await mascotProps($)

    return (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="flex-end">
          <Box flexDirection="column">
            {paintRows(draw(SIGN, hasHat, 4, 13), { Text })}
          </Box>
        </Box>
        {asked}
      </Box>
    )
  })
  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const asked = await next(e)
    if (e.surface !== 'terminal' || (await $.store.get('isHidden')) === true) {
      return asked
    }
    const { Box, Text } = $.ui.resolve(e)
    const { hasHat } = await mascotProps($)

    return (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="flex-end">
          <Box flexDirection="column">
            {paintRows(draw(SIGN, hasHat, 4, 13), { Text })}
          </Box>
        </Box>
        {asked}
      </Box>
    )
  })

  // A small Claude joins for each subagent, and leaves as it reports.
  on('agent.spawn', async ($, e, next) => {
    const spawned = await next(e)
    if (!('deny' in spawned && spawned.deny)) {
      void tally($, 'agents')
      $.ui.invalidate('ui.render')
    }

    return spawned
  })
  on('agent.report', async ($, e, next) => {
    const report = await next(e)
    // It is listed as at work until its report is in.
    $.clock.after(500, () => $.ui.invalidate('ui.render'))

    return report
  })

  on('command.run', { command: 'midia' }, async $ => {
    await saving
    const { tally } = await today($)
    const line = (icon: string, count: number, one: string, many: string) =>
      `${icon} ${count} ${count === 1 ? one : many}`

    return {
      text: [
        'Hoy Claude:',
        line('✅', tally.tasks, 'tarea terminada', 'tareas terminadas'),
        line('👥', tally.agents, 'subagente lanzado', 'subagentes lanzados'),
        line('💥', tally.failures, 'comando fallido', 'comandos fallidos'),
        line('🧉', tally.mates, 'mate', 'mates'),
        line('🔥', tally.asados, 'vuelta de asado', 'vueltas de asado'),
        line('🕺', tally.dances, 'baile', 'bailes'),
        line('⚽', tally.goals, 'gol', 'goles'),
      ].join('\n'),
      isTextDisplayOnly: true,
    }
  })

  on('command.run', { command: 'mascota' }, async $ => {
    const isHidden = (await $.store.get('isHidden')) !== true
    await $.store.set('isHidden', isHidden)
    if (!isHidden) isChatting = true
    $.ui.invalidate('ui.render')

    return {
      text: isHidden
        ? 'Claude se fue a descansar. /mascota lo trae de vuelta.'
        : 'Claude te acompaña.',
      isTextDisplayOnly: true,
    }
  })

  // The mascot posts each mate, and each click with how many came in a row.
  on('ui.message', async ($, e, next) => {
    const data = e.data as { clicks?: unknown; treat?: MascotTreat } | null
    if (data?.treat === 'mates' || data?.treat === 'asados') {
      isWide = true
      $.ui.invalidate('ui.render')
      await tally($, data.treat)

      return next(e)
    }
    if (typeof data?.clicks !== 'number') {
      return next(e)
    }

    if (data.clicks === 1) {
      playSound($).catch(error =>
        $.ui.log(`no sound: ${String(error)}`, { to: 'debug' }),
      )
    }

    await save($, async () => {
      const count = Number((await $.store.get('count')) ?? 0) + 1
      await $.store.set('count', count)
    })
    $.ui.invalidate('ui.render')

    return next(e)
  })

  // The dance is a band above the prompt, so it shows at any point of a chat.
  on('command.run', { command: 'nenemalo' }, $ => dance($, 'nenemalo'))
  on('command.run', { command: 'moonwalk' }, $ => dance($, 'moonwalk'))
  on('command.run', { command: 'robot' }, $ => dance($, 'robot'))
  on('command.run', { command: 'macarena' }, $ => dance($, 'macarena'))
  on('command.run', { command: 'gol' }, $ => dance($, 'gol'))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.hasSurvey) {
      return next(e)
    }

    // Everything stands at the right end of the band.
    const { Box, Client } = $.ui.resolve(e)
    const { bodyColumns, isWorking } = e.props
    const now = await $.clock.now()
    workingSince = isWorking ? (workingSince ?? now) : undefined
    if (!isWorking) isWide = false
    if (!stopDance) {
      const isShown =
        isChatting &&
        e.props.maxRows >= 8 &&
        (await $.store.get('isHidden')) !== true
      if (!isShown) {
        return next(e)
      }

      // A prompt or a dance takes it off the screen: it picks up from there.
      const workedMs = workingSince === undefined ? 0 : now - workingSince
      if (workedMs >= MATE_AFTER_MS) isWide = true
      const width = isWide ? WIDE_COLUMNS : COLUMNS
      const props: MascotProps = {
        ...(await mascotProps($)),
        isLive: true,
        rows: 4,
        isGreeting: false,
        isWorking,
        isWide,
        workedMs,
        event,
      }
      const agents = await agentsAtWork($)
      const room = Math.floor((bodyColumns - width - 1 - MORE_WIDTH) / MINI_WIDTH)
      const shown = Math.max(0, Math.min(agents, room, MOST_MINIS))
      const minis: MinisProps = { shown, more: agents - shown }

      return (
        <Box
          flexDirection="row"
          justifyContent="flex-end"
          alignItems="flex-end"
          columnGap={1}
          width={bodyColumns}
        >
          {shown > 0 ? (
            <Client
              key="minis"
              module="./minis.tsx"
              props={minis}
              width={shown * MINI_WIDTH + (minis.more > 0 ? MORE_WIDTH : 0)}
              height={2}
            />
          ) : (
            ''
          )}
          <Client
            key={`companion-${greeting}`}
            module="./mascot.tsx"
            props={props}
            width={width}
            height={4}
          />
        </Box>
      )
    }

    return (
      <Box flexDirection="row" justifyContent="flex-end" width={bodyColumns}>
        <Client
          key={`dancer-${dances}`}
          module="./dancer.tsx"
          props={{ dance: dancing } satisfies DancerProps}
          width={24}
          height={6}
        />
      </Box>
    )
  })

  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    if (e.surface !== 'terminal') {
      return next(e)
    }

    const { version, model, plan, cwd, agent, isLive } = e.props
    const { Box, Client, Text } = $.ui.resolve(e)
    const shared = await mascotProps($)
    const { count, hasHat } = shared
    const rows = hasHat ? 5 : 4
    const props: MascotProps = {
      ...shared,
      isLive,
      rows,
      isGreeting: true,
      isWorking: false,
      isWide: false,
      workedMs: 0,
      event: null,
    }
    const billing = [model, plan].filter(Boolean).join(' · ')
    const place = [agent ? `@${agent}` : '', cwd].filter(Boolean).join(' · ')

    return (
      <Box flexDirection="row" columnGap={1}>
        <Client
          key={`mascot-${greeting}`}
          module="./mascot.tsx"
          props={props}
          width={13}
          height={rows}
        />
        <Box flexDirection="column" paddingTop={rows - 3}>
          <Text wrap="truncate">
            <Text bold>Claude Code</Text> <Text dimColor>v{version}</Text>
            {count > 0 ? <Text dimColor> · 67 × {count}</Text> : ''}
          </Text>
          <Text dimColor wrap="truncate">{billing}</Text>
          <Text dimColor wrap="truncate">{place}</Text>
        </Box>
      </Box>
    )
  })
}
