import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { yamlFlowList, yamlString } from './yaml.ts'

const AWKWARD_STRINGS = [
  '',
  ' leading',
  'trailing ',
  '.inf',
  '.NaN',
  '..',
  '...',
  '---',
  '-',
  '- item',
  'true',
  'No',
  'OFF',
  'null',
  '~',
  '1e3',
  '0x1F',
  '0o17',
  '1_000',
  '+1',
  '-1',
  '0.5',
  '2019-03-14',
  '2026-11-28T02:14:09Z',
  'a: b',
  'a #comment',
  '#hash',
  '"quoted"',
  "it's",
  'two\nlines',
  'tab\there',
  'back\\slash',
  '[x]',
  '{y}',
  'a, b',
  '*star',
  '&anchor',
  '!tag',
  '%directive',
  '@at',
  '`tick',
  '|',
  '>',
  '?',
  '=',
  '<<',
  'Zoë Müller',
  '日本語',
  '🙂 mochi',
  'é',
]

describe('yamlString and yamlFlowList', () => {
  it.each(AWKWARD_STRINGS)('reads %j back unchanged', (value) => {
    expect(parse(`key: ${yamlString(value)}`)).toEqual({ key: value })
    expect(parse(`key: ${yamlFlowList([value, 'other'])}`)).toEqual({ key: [value, 'other'] })
  })
})
