import type { Scene } from './art'

// What stands at the mascot's left as it works, has a mate or tends the asado. Each
// letter is a whole cell wide and half a cell tall; see INKS in ./art.

const POUR = [
  '........TTTT..',
  '.....kSTTttTT.',
  '.s...kSTTTTTTT',
  '..s.w...TTTT..',
  '.sgggggs......',
  '.bbbbbbb......',
  '.bBbbbbb......',
  '..bbbbb.......',
]
const SIP = [
  '.kk............',
  '.SS............',
  'TTTT........sss',
  'TttT.......s...',
  'TttT..sggggGs..',
  'TTTT..bbbbbbb..',
  'TTTT..bBbbbbb..',
  'SSSS...bbbbb...',
]

const put = (row: string, at: number, text: string) =>
  row.slice(0, at) + text + row.slice(at + text.length)

// The program it writes, line by line and around again; eight letters across.
const CODE = [
  'pp.sss.f',
  '.WW.gggg',
  '.ff.ss',
  '..WWWW.p',
  '..g.sss',
  '.pp',
  'fff.WW',
  '.ggggg.s',
]
const SHOWN = 4
const COLUMNS = 8
const KEYS = [1, 6, 3, 9, 4, 8, 2, 7]

function laptop(screen: string[], key?: number): Scene {
  const keys = 'KSKSKSKSKSKS'

  return [
    '.kkkkkkkkkk...',
    ...screen.map(line => `.k${line.padEnd(COLUMNS, 'D')}k...`),
    '.kkkkkkkkkk...',
    `.${key === undefined ? keys : put(keys, key, 'W')}.`,
    '.SSSSSSSSSSSS.',
  ]
}

/** The laptop: the code is typed at the bottom line, and scrolls up. */
export function laptopScene(step: number): Scene {
  const typed = Math.floor(step / 2)
  const line = Math.floor(typed / (COLUMNS + 2))
  const at = Math.min(typed % (COLUMNS + 2), COLUMNS)
  const screen = Array.from({ length: SHOWN }, (_, row) => {
    const age = SHOWN - 1 - row
    const code = (CODE[(line - age + CODE.length * 2) % CODE.length] ?? '')
      .replaceAll('.', 'D')
      .padEnd(COLUMNS, 'D')

    return age > 0 ? code : `${code.slice(0, at)}s`.slice(0, COLUMNS)
  })

  return laptop(screen, KEYS[typed % KEYS.length])
}

/** The laptop after a command failed: a cross on a red screen. */
export function errorScene(step: number): Scene {
  const ink = Math.floor(step / 4) % 2 === 0 ? 'e' : 'c'

  return laptop(
    ['..s..s..', '...ss...', '...ss...', '..s..s..'].map(row =>
      row.replaceAll('.', ink),
    ),
  )
}

/** The thermos tips hot water into the mate. */
export function pourScene(step: number): Scene {
  return POUR.map((row, y) => {
    // The stream runs: a lighter drop goes down it.
    if (y === 2 || y === 3) {
      return put(row, 4, Math.floor(step / 2) % 2 === y % 2 ? 'w' : 'W')
    }

    return row
  })
}

/** The mate at its mouth by the straw, the thermos put down beside it. */
export function sipScene(step: number): Scene {
  const puff = Math.floor(step / 6) % 2

  return SIP.map((row, y) =>
    y === 1 ? put(row, 7 + puff, 'v') : y === 2 ? put(row, 8 - puff, 'v') : row,
  )
}

/** The same, handed to the companion at the far side. */
export function shareScene(step: number): Scene {
  return sipScene(step).map(row => [...row].reverse().join(''))
}

// Ribs with their bones, and two chorizos: raw, then done.
const RAW = ['.rrrrrr.ch.ch.', '.rorror.cc.cc.']
const DONE = ['.mmmmmm.CH.CH.', '.mommom.CC.CC.']
const FLAMES = ['.f..F.f..f.F..', '..F.f..F.f..f.', '.F.f..f.F...F.']
const EMBERS = ['.efeefefeefee.', '.feefeefefeef.']
const DONE_AT = 60

/** Meat over the fire; halfway through it is turned over, and done. */
export function grillScene(step: number): Scene {
  const puff = Math.floor(step / 5)
  const flicker = Math.floor(step / 3)
  const isTurning = step >= DONE_AT - 8 && step < DONE_AT
  const [top = '', low = ''] = step < DONE_AT ? RAW : DONE
  const smoke = (at: number) => put('.'.repeat(14), at, 'v')
  const bare = (row: string) => put(row, 1, '......')

  return [
    isTurning ? put('.'.repeat(14), 2, 'rrrrrr') : smoke(3 + (puff % 3)),
    isTurning ? put('.'.repeat(14), 2, 'rorror') : smoke(10 - (puff % 3)),
    isTurning ? bare(top) : top,
    isTurning ? bare(low) : low,
    'SSSSSSSSSSSSSS',
    FLAMES[flicker % FLAMES.length] ?? '',
    EMBERS[puff % EMBERS.length] ?? '',
    'kk..........kk',
  ]
}
