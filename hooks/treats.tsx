import type { Scene } from './art'

// What stands at the mascot's left as it has a mate or tends the asado. Each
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
