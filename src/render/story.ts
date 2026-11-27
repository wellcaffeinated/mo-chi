import type { Counted, Story } from '../contracts.ts'
import type { MomentView } from '../model.ts'
import { displayDate } from './dates.ts'
import { renderMomentLine } from './moment.ts'
import { namedLabel } from './names.ts'

/** The story of one person, place, mood or tag. No mood statistics (plan decision 7). */
export function renderStory(story: Story): string {
  const { subject } = story
  const description = 'description' in subject.item ? subject.item.description : ''
  const summary = [
    ...(description ? [description] : []),
    countText(story.count),
    ...(story.first ? [`First: ${momentWhen(story.first)}`] : []),
    ...(story.latest ? [`Latest: ${momentWhen(story.latest)}`] : []),
    ...(story.oftenWith.length ? [`Often with: ${countedText(story.oftenWith)}`] : []),
    ...(story.places.length ? [`Places: ${countedText(story.places)}`] : []),
  ]
  const moments = story.moments.length
    ? ['## Moments, oldest first', story.moments.map(renderMomentLine).join('\n')]
    : []
  return [
    `# ${namedLabel(subject)} (${subject.kind})`,
    summary.map(bullet).join('\n'),
    ...moments,
  ].join('\n\n')
}

function bullet(line: string): string {
  return `- ${line}`
}

function countText(count: number): string {
  return count === 1 ? '1 moment' : `${count} moments`
}

function momentWhen(moment: MomentView): string {
  return `${displayDate(moment.occurredOn)}, ${moment.title} (${moment.id})`
}

function countedText(entries: Counted<{ name: string }>[]): string {
  return entries.map((entry) => `${entry.item.name} (${entry.count})`).join(', ')
}
