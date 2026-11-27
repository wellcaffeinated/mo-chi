import type { MomentView, Page } from '../model.ts'
import { renderMomentFull, renderMomentLine } from './moment.ts'

export type Detail = 'list' | 'full'

/** "Showing 21–40 of 45 moments." */
export function renderPageHeader(page: Page<unknown>): string {
  if (page.total === 0) return 'No moments found.'
  if (page.items.length === 0) {
    return `No moments at offset ${page.offset}; there are ${page.total} in total.`
  }
  const first = page.offset + 1
  const last = page.offset + page.items.length
  return `Showing ${first}–${last} of ${page.total} moments.`
}

/** Header, then one list line per moment (or each moment in full form), as given. */
export function renderMomentPage(page: Page<MomentView>, options: { detail: Detail }): string {
  const header = renderPageHeader(page)
  if (page.items.length === 0) return header
  const body =
    options.detail === 'full'
      ? page.items.map((moment) => renderMomentFull(moment)).join('\n')
      : page.items.map(renderMomentLine).join('\n')
  return `${header}\n\n${body}`
}
