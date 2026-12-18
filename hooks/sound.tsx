import type { EngineInterface } from 'claude-code'

// Sound on Linux, macOS and Windows: what each has to play a file or speak is
// tried in order, and one that is missing or fails gives way to the next.

type Way = () => Promise<unknown>

async function firstThatWorks(ways: Way[], signal: AbortSignal) {
  let failure: unknown = new Error('nothing here plays sound')
  for (const way of ways) {
    if (signal.aborted) return
    try {
      await way()

      return
    } catch (error) {
      failure = error
    }
  }
  if (!signal.aborted) throw failure
}

/** Runs a program to its end, or until the signal. Rejects if it fails. */
async function run(
  $: EngineInterface,
  argv: string[],
  signal: AbortSignal,
  env?: Record<string, string>,
) {
  const child = $.process.spawn({ argv, ...(env && { env }) })
  const stop = () =>
    void child.return(undefined as never).catch(() => undefined)
  signal.addEventListener('abort', stop)
  try {
    for (;;) {
      // Reading to the end is what keeps it alive.
      const piece = await child.next()
      if (!piece.done) continue
      if (piece.value?.code && !signal.aborted) {
        throw new Error(`${argv[0]} exited with ${piece.value.code}`)
      }

      return
    }
  } finally {
    signal.removeEventListener('abort', stop)
  }
}

// Paths and texts reach PowerShell as variables, so nothing needs quoting.
const powershell = (script: string) => [
  'powershell.exe',
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  `$ErrorActionPreference = 'Stop'; ${script}`,
]
const WAV_SCRIPT =
  '(New-Object System.Media.SoundPlayer $env:SIX_SEVEN_FILE).Play(); ' +
  'Start-Sleep -Milliseconds $env:SIX_SEVEN_MS'
// Without a length, to the end of the file.
const WHOLE_WAV_SCRIPT =
  '(New-Object System.Media.SoundPlayer $env:SIX_SEVEN_FILE).PlaySync()'
const WHOLE_MEDIA_SCRIPT =
  'Add-Type -AssemblyName PresentationCore; ' +
  '$player = New-Object System.Windows.Media.MediaPlayer; ' +
  '$player.Open([uri]$env:SIX_SEVEN_FILE); $player.Play(); ' +
  'for ($i = 0; $i -lt 50 -and -not $player.NaturalDuration.HasTimeSpan; $i++) ' +
  '{ Start-Sleep -Milliseconds 100 }; ' +
  "if (-not $player.NaturalDuration.HasTimeSpan) { throw 'cannot play it' }; " +
  'while ($player.Position -lt $player.NaturalDuration.TimeSpan) ' +
  '{ Start-Sleep -Milliseconds 100 }; $player.Close()'
const MEDIA_SCRIPT =
  'Add-Type -AssemblyName PresentationCore; ' +
  '$player = New-Object System.Windows.Media.MediaPlayer; ' +
  '$player.Open([uri]$env:SIX_SEVEN_FILE); $player.Play(); ' +
  'Start-Sleep -Milliseconds $env:SIX_SEVEN_MS; $player.Close()'
const SPEECH_SCRIPT =
  'Add-Type -AssemblyName System.Speech; ' +
  '(New-Object System.Speech.Synthesis.SpeechSynthesizer)' +
  '.Speak($env:SIX_SEVEN_TEXT)'

const AUDIO = /\.(wav|mp3|ogg|oga|opus|flac|m4a)$/i

/** The person's own folder, which no update touches. */
async function ownFolder($: EngineInterface) {
  const get = (value: Promise<string | undefined>) =>
    value.catch(() => undefined)
  const config = await get($.env.get('CLAUDE_CONFIG_DIR'))
  if (config) return `${config}/six-seven`
  const home =
    (await get($.env.get('HOME'))) ?? (await get($.env.get('USERPROFILE')))

  return home && `${home}/.claude/six-seven`
}

/** The audio files for `music` or `sounds`, by name: the person's own first. */
export async function audioIn($: EngineInterface, kind: 'music' | 'sounds') {
  const own = await ownFolder($)
  const found: { name: string; path: string }[] = []
  for (const root of [own, $.plugin.root]) {
    if (!root) continue
    const folder = `${root}/${kind}`
    const entries = await $.fs.list(folder).catch(() => [])
    const names = entries.map(({ name }) => name).filter(name => AUDIO.test(name))
    found.push(...names.sort().map(name => ({ name, path: `${folder}/${name}` })))
  }

  return found
}

/** Does it until it ends, the signal aborts or the seconds are over. */
async function within(
  $: EngineInterface,
  seconds: number | undefined,
  signal: AbortSignal,
  way: (signal: AbortSignal) => Promise<unknown>,
) {
  if (seconds === undefined) return way(signal)
  const end = new AbortController()
  const stop = () => end.abort()
  signal.addEventListener('abort', stop)
  const timer = $.clock.after(seconds * 1000, stop)
  try {
    await way(end.signal)
  } finally {
    timer.cancel()
    signal.removeEventListener('abort', stop)
  }
}

/**
 * Plays a file, whole unless told for how long, and resolves
 * as it ends. Only mpv and ffplay can start partway in.
 */
export async function play(
  $: EngineInterface,
  path: string,
  { seconds, start = 0 }: { seconds?: number; start?: number },
  signal: AbortSignal,
) {
  const { platform } = await $.session.info()
  const isWav = /\.wav$/i.test(path)
  // These know nothing of lengths: they are cut off.
  const cut = (way: (signal: AbortSignal) => Promise<unknown>) =>
    within($, seconds, signal, way)
  const ways: Way[] = [
    () =>
      run(
        $,
        [
          'mpv',
          '--no-video',
          '--no-terminal',
          ...(seconds === undefined ? [] : [`--length=${seconds}`]),
          ...(start ? [`--start=${start}`] : []),
          path,
        ],
        signal,
      ),
    () =>
      run(
        $,
        [
          'ffplay',
          '-nodisp',
          '-autoexit',
          '-loglevel',
          'quiet',
          '-ss',
          String(start),
          ...(seconds === undefined ? [] : ['-t', String(seconds)]),
          path,
        ],
        signal,
      ),
  ]
  if (platform === 'macos') {
    ways.push(() => cut(end => run($, ['afplay', path], end)))
  } else if (platform === 'windows') {
    const script =
      seconds === undefined
        ? isWav
          ? WHOLE_WAV_SCRIPT
          : WHOLE_MEDIA_SCRIPT
        : isWav
          ? WAV_SCRIPT
          : MEDIA_SCRIPT
    ways.push(() =>
      run($, powershell(script), signal, {
        SIX_SEVEN_FILE: path,
        SIX_SEVEN_MS: String(Math.round((seconds ?? 0) * 1000)),
      }),
    )
  } else {
    ways.push(
      () => cut(end => run($, ['pw-play', path], end)),
      () => cut(end => run($, ['paplay', path], end)),
    )
    // aplay takes anything else for raw samples: loud noise.
    if (isWav) ways.push(() => cut(end => run($, ['aplay', '-q', path], end)))
  }

  await firstThatWorks(ways, signal)
}

// A voice that hangs holds nothing up.
const VOICE_SECONDS = 5

/** Has the system voice say it. */
export async function say(
  $: EngineInterface,
  text: string,
  language: 'en' | 'es',
  until: AbortSignal,
) {
  const { platform } = await $.session.info()
  await within($, VOICE_SECONDS, until, signal =>
    firstThatWorks(voices($, platform, text, language, signal), signal),
  )
}

function voices(
  $: EngineInterface,
  platform: string | undefined,
  text: string,
  language: string,
  signal: AbortSignal,
): Way[] {
  const own: Way = () => $.audio.speak(text, { signal })

  return platform === 'macos'
    ? [own]
    : platform === 'windows'
      ? [
          own,
          () =>
            run($, powershell(SPEECH_SCRIPT), signal, {
              SIX_SEVEN_TEXT: text,
            }),
        ]
      : [
          () => run($, ['spd-say', '-w', '-l', language, text], signal),
          () => run($, ['espeak-ng', '-v', language, text], signal),
          () => run($, ['espeak', '-v', language, text], signal),
          own,
        ]
}
