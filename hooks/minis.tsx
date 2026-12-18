import type { ClientModule } from 'claude-code'

import { paintRows } from './art'

/** One small Claude for each subagent at work, up to as many as fit. */
export type MinisProps = { shown: number; more: number }

const STEP_MS = 300

const HEADS = ['▐▛█▜▌', '▟▛█▜▌', '▐▛█▜▌', '▐▛█▜▙']
const FEET = [' ▘ ▝ ', ' ▝ ▝ ', ' ▘ ▝ ', ' ▘ ▘ ']

const started = new WeakSet<object>()

const Minis: ClientModule<MinisProps, number> = ({ shown, more }, surface) => {
  const { Box, Text } = surface.elements

  if (!started.has(surface)) {
    started.add(surface)
    let step = 0
    surface.every(STEP_MS, () => {
      step += 1
      surface.setState(step)
    })
  }

  const step = surface.isMotionReduced ? 0 : (surface.state ?? 0)
  // Each one a beat behind its neighbour.
  const row = (frames: string[]) =>
    Array.from({ length: shown }, (_, mini) => ({
      text: `${frames[(step + mini) % frames.length] ?? ''} `,
      color: 'claude',
    }))
  const rest = more > 0 ? [{ text: `+${more}`, color: 'inactive' }] : []

  return (
    <Box flexDirection="column">
      {paintRows([row(HEADS), [...row(FEET), ...rest]], { Text })}
    </Box>
  )
}

export default Minis
