import type { CommandRunResult, EngineInterface, Register } from 'claude-code'

import { BLACK, BROWN, GOLD, draw, paint } from './art'
import type { Picture } from './art'
import type { DancerProps, Shot } from './dancer'
import { SHOTS, columnsOf, isGoal } from './dancer'
import { ALONE, COLUMNS, MATE_AFTER_MS, TOGETHER } from './mascot'
import type { MascotEvent, MascotProps, MascotTreat } from './mascot'
import { MINI_ROWS, MINI_WIDTH } from './minis'
import type { MinisProps } from './minis'
import { audioIn, play, say } from './sound'

// The small Claudes: how many at most, and the cells for the count of the rest.
const MOST_MINIS = 5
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
const TANGO_BEAT = 'tango-original.wav'
// A companion joins the mates only where the prompt is this wide.
const COMPANY_COLUMNS = 60
const DESK_COLUMNS = 30 // and it has its laptop out from this many on

/** Plays the first audio file in sounds/, else has the system voice say it. */
async function playSound($: EngineInterface) {
  const [file] = await audioIn($, 'sounds')
  const { signal } = new AbortController()

  await (file
    ? play($, file.path, { seconds: 10 }, signal)
    : say($, 'six seven', 'en', signal))
}

// Where in the person's own file the dance starts (0: the file is already cut
// to the chorus). It lasts as long as the music does.
const SONG_START_SECONDS = 0
const SILENT_SECONDS = 14.5 // a dance with no sound to follow
const HEARD_SECONDS = 2 // music over before this was not heard at all
const MOST_SECONDS = 600
const GOL_SECONDS = 7 // at the least: a longer song of yours goes on
const SHOUT_SECONDS = 2.1 // until the shot is decided: no sound gives it away

type Dance = DancerProps['dance']
const DANCES: Record<Dance, string> = {
  nenemalo: 'Claude se pone las gafas y baila breakdance',
  moonwalk: 'Claude se desliza para atrás con el moonwalk',
  robot: 'Claude baila como un robot',
  macarena: 'Claude baila la macarena',
  tango: 'Claude baila un tango con Claudia',
  gol: 'Claude patea al arco, y a veces la mete',
}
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
  misses: number
}
const NOTHING: Tally = {
  tasks: 0,
  agents: 0,
  failures: 0,
  mates: 0,
  asados: 0,
  dances: 0,
  goals: 0,
  misses: 0,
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

function countFailure($: EngineInterface) {
  void tally($, 'failures')
  $.ui.invalidate('ui.render')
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
 * Plays the audio file in music/ named after the dance, else the beat the mod
 * ships (the system voice shouts a goal, or laments a miss).
 * The breakdance takes any file that is not another dance's.
 */
async function playMusic(
  $: EngineInterface,
  dance: Dance,
  shot: Shot | undefined,
  signal: AbortSignal,
) {
  const songs = (await audioIn($, 'music')).filter(
    ({ name }) => name !== BEAT && name !== TANGO_BEAT,
  )
  const isFor = ({ name }: { name: string }, other: Dance) =>
    name.toLowerCase().startsWith(other)
  const song =
    songs.find(song => isFor(song, dance)) ??
    (dance === 'nenemalo'
      ? songs.find(song => !DANCE_NAMES.some(other => isFor(song, other)))
      : undefined)

  if (shot && !(song && isGoal(shot))) {
    return say($, isGoal(shot) ? 'gooool' : 'uuuuh', 'es', signal)
  }

  return play(
    $,
    song?.path ??
      `${$.plugin.root}/music/${dance === 'tango' ? TANGO_BEAT : BEAT}`,
    { start: song ? SONG_START_SECONDS : 0 },
    signal,
  )
}

let dances = 0
let stopDance: (() => void) | undefined
let dancing: Dance = 'nenemalo'
let shooting: Shot | undefined

// The one asked for by name, else any but the last one.
function pickShot(asked: string): Shot {
  const plain = (name: string) => name.trim().toLowerCase().replace('ñ', 'n')
  const named = SHOTS.find(shot => plain(shot) === plain(asked))
  if (named) return named
  const others = SHOTS.filter(shot => shot !== shooting)

  return others[Math.floor(Math.random() * others.length)] ?? 'angulo'
}

// Its own command again cuts it short; another dance's takes over.
async function dance(
  $: EngineInterface,
  name: Dance,
  args = '',
): Promise<CommandRunResult> {
  if (stopDance) {
    stopDance()
    if (dancing === name) {
      return { text: 'Se cortó la música.', isTextDisplayOnly: true }
    }
  }
  dancing = name
  const shot = name === 'gol' ? pickShot(args) : undefined
  shooting = shot ?? shooting

  const music = new AbortController()
  const stop = () => {
    if (stopDance !== stop) return
    stopDance = undefined
    timer.cancel()
    shout?.cancel()
    music.abort()
    $.ui.invalidate('ui.render')
  }
  let timer = $.clock.after(MOST_SECONDS * 1000, stop)
  stopDance = stop
  dances += 1
  void tally($, !shot ? 'dances' : isGoal(shot) ? 'goals' : 'misses')

  const begun = await $.clock.now()
  // It leaves with the music; a goal, not before its celebration is over.
  const sound = () =>
    void playMusic($, name, shot, music.signal)
      .catch(error => $.ui.log(`no music: ${String(error)}`, { to: 'debug' }))
      .then(async () => {
        const elapsed = ((await $.clock.now()) - begun) / 1000
        if (stopDance !== stop) return
        const least = shot
          ? GOL_SECONDS
          : elapsed < HEARD_SECONDS
            ? SILENT_SECONDS
            : 0
        timer.cancel()
        if (elapsed >= least) stop()
        else timer = $.clock.after((least - elapsed) * 1000, stop)
      })
  const shout = shot ? $.clock.after(SHOUT_SECONDS * 1000, sound) : undefined
  if (!shot) sound()
  $.ui.invalidate('ui.render')

  return {
    text: shot ? 'Acomoda la pelota, toma carrera…' : '♪ ¡A bailar! ♪',
    isTextDisplayOnly: true,
  }
}

export const register: Register = on => {
  let greeting = 0
  let isChatting = false
  let event: MascotEvent | null = null
  let workingSince: number | undefined
  let isWaiting = false // on the person, for a permission or an answer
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
      })
    }
    await $.command.register({
      name: 'mascota',
      description: 'Muestra u oculta al Claude que acompaña la charla',
      immediate: true,
    })
    await $.command.register({
      name: 'midia',
      description: 'Cuenta lo que hizo Claude hoy',
      immediate: true,
    })
    greeting += 1
    isChatting = false
    $.ui.invalidate('ui.render')

    return next(e)
  })

  // It joins with the first message, as the header is about to scroll away.
  on('prompt.submit', async ($, e, next) => {
    // What is typed in the desktop app comes in as its host's own.
    const isTyped =
      ['composer', 'sdk', 'bridge'].includes(e.origin.kind) &&
      !e.isMeta &&
      !e.command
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
      react('ouch')
      countFailure($)
    }

    return ran
  })
  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.isError) {
      react('ouch')
      countFailure($)
    }

    return ran
  })

  // The desktop's own prompts take no sign, so there the companion holds it.
  on('session.state', ($, e, next) => {
    const was = isWaiting
    isWaiting = e.status === 'waiting'
    if (was !== isWaiting) $.ui.invalidate('ui.render')

    return next(e)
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
          {paint(draw(SIGN, hasHat, 4, 13), { Box, Text }, false)}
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
          {paint(draw(SIGN, hasHat, 4, 13), { Box, Text }, false)}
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
        line('🥅', tally.misses, 'gol errado', 'goles errados'),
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
  on('command.run', { command: 'tango' }, $ => dance($, 'tango'))
  on('command.run', { command: 'gol' }, ($, e) => dance($, 'gol', e.args))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const isDesktop = e.surface === 'desktop'
    if ((!isDesktop && e.surface !== 'terminal') || e.props.hasSurvey) {
      return next(e)
    }

    // Everything stands at the right end of the band.
    const { Box, Client, Text } = $.ui.resolve(e)
    const { bodyColumns, isWorking } = e.props
    const bandWidth = isDesktop ? '100%' : bodyColumns
    const now = await $.clock.now()
    workingSince = isWorking ? (workingSince ?? now) : undefined
    if (!isWorking) isWide = false
    if (!stopDance) {
      const isShown =
        // The desktop shows no header with a mascot, so it is there at once.
        (isChatting || isDesktop) &&
        e.props.maxRows >= (isDesktop ? 4 : 8) &&
        (await $.store.get('isHidden')) !== true
      if (!isShown) {
        return next(e)
      }

      const shared = await mascotProps($)
      if (isDesktop && isWaiting) {
        return (
          <Box mono flexDirection="row" justifyContent="flex-end" width={bandWidth}>
            {paint(draw(SIGN, shared.hasHat, 4, COLUMNS), { Box, Text }, true)}
          </Box>
        )
      }

      // A prompt or a dance takes it off the screen: it picks up from there.
      const workedMs = workingSince === undefined ? 0 : now - workingSince
      if (workedMs >= MATE_AFTER_MS) isWide = true
      const left =
        !isWorking || bodyColumns < DESK_COLUMNS
          ? 0
          : isWide && bodyColumns >= COMPANY_COLUMNS
            ? TOGETHER
            : ALONE
      const width = COLUMNS + left
      const props: MascotProps = {
        ...shared,
        isDesktop,
        isLive: true,
        rows: 4,
        isGreeting: isDesktop && !isWorking && dances === 0,
        isWorking,
        left,
        workedMs,
        event,
      }
      const agents = await agentsAtWork($)
      const room = Math.floor((bodyColumns - width - 1 - MORE_WIDTH) / MINI_WIDTH)
      const shown = Math.max(0, Math.min(agents, room, MOST_MINIS))
      const minis: MinisProps = { shown, more: agents - shown, isDesktop }

      return (
        <Box
          mono
          flexDirection="row"
          justifyContent="flex-end"
          alignItems="flex-end"
          columnGap={1}
          width={bandWidth}
        >
          {shown > 0 ? (
            <Client
              key="minis"
              module="./minis.tsx"
              props={minis}
              width={shown * MINI_WIDTH + (minis.more > 0 ? MORE_WIDTH : 0)}
              height={MINI_ROWS}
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
      <Box mono flexDirection="row" justifyContent="flex-end" width={bandWidth}>
        <Client
          key={`dancer-${dances}`}
          module="./dancer.tsx"
          props={
            {
              isDesktop,
              dance: dancing,
              ...(shooting && { shot: shooting }),
            } satisfies DancerProps
          }
          width={columnsOf(dancing)}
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
      isDesktop: false,
      isLive,
      rows,
      isGreeting: true,
      isWorking: false,
      left: 0,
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
