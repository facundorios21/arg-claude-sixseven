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

/** The audio files in a folder of the plugin's, by name. */
export async function audioIn($: EngineInterface, folder: string) {
  const entries = await $.fs.list(`${$.plugin.root}/${folder}`)

  return entries
    .map(({ name }) => name)
    .filter(name => AUDIO.test(name))
    .sort()
}

/** Plays a file of the plugin's. Only mpv and ffplay can start partway in. */
export async function play(
  $: EngineInterface,
  file: string,
  { seconds, start = 0 }: { seconds: number; start?: number },
  signal: AbortSignal,
) {
  const path = `${$.plugin.root}/${file}`
  const { platform } = await $.session.info()
  const isWav = /\.wav$/i.test(file)
  // These know nothing of lengths: they are cut off.
  const cut = async (way: (signal: AbortSignal) => Promise<unknown>) => {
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
  const ways: Way[] = [
    () =>
      run(
        $,
        [
          'mpv',
          '--no-video',
          '--no-terminal',
          `--length=${seconds}`,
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
          '-t',
          String(seconds),
          path,
        ],
        signal,
      ),
  ]
  if (platform === 'macos') {
    ways.push(() => cut(end => $.audio.play({ asset: file }, { signal: end })))
  } else if (platform === 'windows') {
    ways.push(() =>
      run($, powershell(isWav ? WAV_SCRIPT : MEDIA_SCRIPT), signal, {
        SIX_SEVEN_FILE: path,
        SIX_SEVEN_MS: String(Math.round(seconds * 1000)),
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

/** Has the system voice say it. */
export async function say(
  $: EngineInterface,
  text: string,
  language: 'en' | 'es',
  signal: AbortSignal,
) {
  const { platform } = await $.session.info()
  const own: Way = () => $.audio.speak(text, { signal })
  const ways: Way[] =
    platform === 'macos'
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

  await firstThatWorks(ways, signal)
}
