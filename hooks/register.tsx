import type { CommandRunResult, EngineInterface, Register } from 'claude-code'

import type { DancerProps } from './dancer'
import type { MascotEvent, MascotProps } from './mascot'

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

type Dance = DancerProps['dance']
const DANCES: Record<Dance, string> = {
  nenemalo: 'Claude se pone las gafas y baila breakdance',
  moonwalk: 'Claude se desliza para atrás con el moonwalk',
  robot: 'Claude baila como un robot',
  macarena: 'Claude baila la macarena',
}
const DANCE_NAMES = Object.keys(DANCES) as Dance[]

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
 * The audio file in music/ named after the dance, else the beat the mod ships.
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

  return [
    'mpv',
    '--no-video',
    '--no-terminal',
    `--length=${DANCE_SECONDS}`,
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
  const timer = $.clock.after(DANCE_SECONDS * 1000, stop)
  stopDance = stop
  dances += 1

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

  return { text: '♪ ¡A bailar! ♪', isTextDisplayOnly: true }
}

export const register: Register = on => {
  let greeting = 0
  let isChatting = false
  let event: MascotEvent | null = null

  // The companion above the prompt reacts to what happens in the chat.
  const react = (mode: MascotEvent['mode']) => {
    event = { id: (event?.id ?? 0) + 1, mode }
  }
  let saving: Promise<unknown> = Promise.resolve()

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
      react('ouch')
      $.ui.invalidate('ui.render')
    }

    return ran
  })

  on('turn.complete', ($, e, next) => {
    if (e.reason === 'answer' && !e.agentId) {
      react('six')
      $.ui.invalidate('ui.render')
    }

    return next(e)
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

  // The mascot posts each click, with how many came in a row.
  on('ui.message', async ($, e, next) => {
    const data = e.data as { clicks?: unknown } | null
    if (typeof data?.clicks !== 'number') {
      return next(e)
    }

    if (data.clicks === 1) {
      playSound($).catch(error =>
        $.ui.log(`no sound: ${String(error)}`, { to: 'debug' }),
      )
    }

    // One at a time, so quick clicks all count.
    const saved = saving.then(async () => {
      const count = Number((await $.store.get('count')) ?? 0) + 1
      await $.store.set('count', count)
    })
    saving = saved.catch(() => undefined)
    await saved
    $.ui.invalidate('ui.render')

    return next(e)
  })

  // The dance is a band above the prompt, so it shows at any point of a chat.
  on('command.run', { command: 'nenemalo' }, $ => dance($, 'nenemalo'))
  on('command.run', { command: 'moonwalk' }, $ => dance($, 'moonwalk'))
  on('command.run', { command: 'robot' }, $ => dance($, 'robot'))
  on('command.run', { command: 'macarena' }, $ => dance($, 'macarena'))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.hasSurvey) {
      return next(e)
    }

    const { Client } = $.ui.resolve(e)
    if (!stopDance) {
      const isShown =
        isChatting &&
        e.props.maxRows >= 8 &&
        (await $.store.get('isHidden')) !== true
      if (!isShown) {
        return next(e)
      }

      const props: MascotProps = {
        ...(await mascotProps($)),
        isLive: true,
        rows: 4,
        isGreeting: false,
        isWorking: e.props.isWorking,
        event,
      }

      return (
        <Client
          key={`companion-${greeting}`}
          module="./mascot.tsx"
          props={props}
          width={13}
          height={4}
        />
      )
    }

    return (
      <Client
        key={`dancer-${dances}`}
        module="./dancer.tsx"
        props={{ dance: dancing } satisfies DancerProps}
        width={24}
        height={6}
      />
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
