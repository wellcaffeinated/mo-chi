// The two lines in the middle of the wall's controls: the journey's season line and how long
// ago it is, or the baskets' title and count.
import { seasonLine } from '../../lib/seasons.ts'
import { agoLine } from './ago-line.ts'
import type { WallView } from './group-choices.ts'

export interface ReadoutLines {
  title: string
  detail: string
}

export function readoutLines(options: {
  view: WallView
  /** The date in the middle of the screen, as a decimal year. */
  middleYear: number
  today: number
  mochiCount: number
}): ReadoutLines {
  if (options.view === 'baskets') {
    return { title: 'The shop wall', detail: `${options.mochiCount} mochi in all` }
  }
  return {
    title: seasonLine(options.middleYear),
    detail: agoLine(options.middleYear, options.today),
  }
}
