import type { MomentView } from '../model.ts'
import type { Story } from '../services/stories.ts'
import type { CoTagCount } from '../store/tags.ts'
import { displaySpan } from './dates.ts'
import { renderMomentLine } from './moment.ts'

/** The story of one tag. No mood statistics (plan decision 7). */
export function renderStory(story: Story): string {
  const { tag } = story
  const label = tag.emoji ? `${tag.emoji} ${tag.name}` : tag.name
  const summary = [
    ...(tag.description ? [tag.description] : []),
    `${countText(story.count)}`,
    ...(story.first ? [`First: ${momentWhen(story.first)}`] : []),
    ...(story.latest ? [`Latest: ${momentWhen(story.latest)}`] : []),
    ...(story.oftenWith.length ? [`Often with: ${coTagText(story.oftenWith)}`] : []),
    ...(story.places.length ? [`Places: ${coTagText(story.places)}`] : []),
  ]
  const moments = story.moments.length
    ? ['## Moments, oldest first', story.moments.map(renderMomentLine).join('\n')]
    : []
  return [`# ${label} (${tag.kind})`, summary.map(bullet).join('\n'), ...moments].join('\n\n')
}

function bullet(line: string): string {
  return `- ${line}`
}

function countText(count: number): string {
  return count === 1 ? '1 moment' : `${count} moments`
}

function momentWhen(moment: MomentView): string {
  return `${displaySpan(moment.occurredOn, moment.endsOn)}, ${moment.title} (${moment.id})`
}

function coTagText(entries: CoTagCount[]): string {
  return entries.map((entry) => `${entry.tag.name} (${entry.count})`).join(', ')
}
