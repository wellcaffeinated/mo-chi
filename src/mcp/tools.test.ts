// biome-ignore-all lint/style/useNamingConvention: MCP argument names are snake_case
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestServices, resetDatabase, TEST_AUTHOR } from '../../test/services.ts'
import { silentLogger } from '../log.ts'
import { createTools } from './tools.ts'

let services: ReturnType<typeof createTestServices>

beforeEach(async () => {
  await resetDatabase()
  services = createTestServices()
})

function toolDeps() {
  return { services, author: TEST_AUTHOR, logger: silentLogger, publicUrl: 'https://mo-chi.test' }
}

async function callTool(name: string, args: unknown) {
  const tools = createTools(toolDeps())
  const tool = tools.find((candidate) => candidate.name === name)
  if (!tool) throw new Error(`no tool ${name}`)
  const result = await tool.handle(args)
  const [content] = result.content
  return { text: content?.type === 'text' ? content.text : '', isError: result.isError === true }
}

async function addMaya() {
  return callTool('add_moment', {
    title: 'Met Maya at the gym',
    date: '2019-03-14',
    place: 'Joe Rockheads',
    people: ['Maya'],
    moods: ['excited'],
    tags: ['climbing'],
  })
}

describe('add_moment', () => {
  it('saves the moment, writes as the caller via mcp, and names what it created', async () => {
    const { text, isError } = await addMaya()
    expect(isError).toBe(false)
    expect(text).toContain('title: Met Maya at the gym')
    expect(text).toContain('date: 2019-03-14')
    expect(text).toContain('place: Joe Rockheads')
    expect(text).toContain('moods: [excited]')
    expect(text).toContain('author: sarah@example.com')
    expect(text).toContain('source: mcp')
    expect(text).toContain(
      'Created new people "Maya"; places "Joe Rockheads"; moods "excited"; tags "climbing".',
    )
  })

  it('reports a bad date as an error result that says how to fix it', async () => {
    const { text, isError } = await callTool('add_moment', { title: 'x', date: '14/03/2019' })
    expect(isError).toBe(true)
    expect(text).toContain('Use YYYY, YYYY-MM or YYYY-MM-DD')
  })

  it('reports missing arguments', async () => {
    const { text, isError } = await callTool('add_moment', { title: 'x' })
    expect(isError).toBe(true)
    expect(text).toContain('Invalid arguments. date:')
  })

  it('says to add only when asked', async () => {
    const tools = createTools(toolDeps())
    const add = tools.find((tool) => tool.name === 'add_moment')
    expect(add?.description).toContain('only when the person asks you to record it')
  })
})

describe('update_moment', () => {
  it('changes fields and adds or removes single names', async () => {
    await addMaya()
    const [moment] = (await services.moments.find({})).items
    const { text, isError } = await callTool('update_moment', {
      id: moment?.id,
      title: 'Gym night',
      place: null,
      add: { people: ['Sam'] },
      remove: { tags: ['climbing'] },
    })
    expect(isError).toBe(false)
    expect(text).toContain('title: Gym night')
    expect(text).toContain('place: null')
    expect(text).toContain('people: [Maya, Sam]')
    expect(text).toContain('tags: []')
    expect(text).toContain('Created new people "Sam".')
  })

  it('answers an unknown id with an error pointing at find_moments', async () => {
    const { text, isError } = await callTool('update_moment', { id: 'm_nopeaaaa' })
    expect(isError).toBe(true)
    expect(text).toContain('find_moments')
  })
})

describe('find_moments', () => {
  it('lists matching moments with a header', async () => {
    await addMaya()
    const { text } = await callTool('find_moments', { people: ['maya'], place: 'joe rockheads' })
    expect(text).toContain('Showing 1–1 of 1 moments.')
    expect(text).toContain('- 2019-03-14 · **Met Maya at the gym**')
    expect(text).toContain('Joe Rockheads · Maya · excited · #climbing')
  })

  it('renders full moments when asked', async () => {
    await addMaya()
    const { text } = await callTool('find_moments', { query: 'gym', detail: 'full' })
    expect(text).toContain('---\nid: m_')
  })

  it('says so when nothing matches', async () => {
    const { text } = await callTool('find_moments', { query: 'zzz' })
    expect(text).toBe('No moments found.')
  })

  it('tells an unknown person apart from no moments', async () => {
    const { text, isError } = await callTool('find_moments', { people: ['Nobody'] })
    expect(isError).toBe(true)
    expect(text).toContain('list_names')
  })
})

describe('get_story', () => {
  it('tells the story of a person', async () => {
    await addMaya()
    const { text } = await callTool('get_story', { name: 'Maya' })
    expect(text).toContain('# Maya (person)')
    expect(text).toContain('- 1 moment')
    expect(text).toContain('- First: Thu 14 Mar 2019, Met Maya at the gym')
  })

  it('tells the story of a mood', async () => {
    await addMaya()
    const { text } = await callTool('get_story', { name: 'excited', kind: 'mood' })
    expect(text).toContain('# excited (mood)')
  })
})

describe('list_names', () => {
  it('groups names by kind, or lists one kind', async () => {
    await addMaya()
    const { text } = await callTool('list_names', {})
    expect(text).toBe(
      [
        '## People\n- Maya (1 moment)',
        '## Places\n- Joe Rockheads (1 moment)',
        '## Moods\n- excited (no valence, 1 moment)',
        '## Tags\n- #climbing (1 moment)',
      ].join('\n\n'),
    )
    expect((await callTool('list_names', { kind: 'tag' })).text).toBe(
      '## Tags\n- #climbing (1 moment)',
    )
  })
})

describe('update_name', () => {
  it('describes a person and sets a mood valence', async () => {
    await addMaya()
    const person = await callTool('update_name', {
      kind: 'person',
      name: 'Maya',
      description: 'Climbing partner',
    })
    expect(person.text).toBe('**Maya** (person)\ndescription: Climbing partner')
    const mood = await callTool('update_name', { kind: 'mood', name: 'excited', valence: 4 })
    expect(mood.text).toBe('**excited** (mood)\nvalence: +4')
  })

  it('refuses a field the kind does not have', async () => {
    await addMaya()
    const { text, isError } = await callTool('update_name', {
      kind: 'person',
      name: 'Maya',
      lat: 1,
    })
    expect(isError).toBe(true)
    expect(text).toBe('lat is only for place, not a person.')
  })

  it('merges a misspelling into the right name', async () => {
    await addMaya()
    await callTool('add_moment', { title: 'Again', date: '2019-04', people: ['Mya'] })
    const { text } = await callTool('update_name', {
      kind: 'person',
      name: 'Mya',
      merge_into: 'Maya',
    })
    expect(text).toContain('Merged person "Mya" into "Maya"')
    expect((await callTool('list_names', { kind: 'person' })).text).toBe(
      '## People\n- Maya (2 moments)',
    )
  })
})

describe('upload_attachment', () => {
  async function momentId() {
    const { moment } = await services.moments.add(
      { title: 'Cottage', date: '2020-07' },
      TEST_AUTHOR,
    )
    return moment.id
  }

  const photoArgs = { filename: 'cottage.jpg', content_type: 'image/jpeg', size_bytes: 1234 }

  it('returns the upload url, expiry, curl command and the no-further-call note', async () => {
    const { text, isError } = await callTool('upload_attachment', {
      moment_id: await momentId(),
      ...photoArgs,
      caption: 'Dock',
    })
    expect(isError).toBe(false)
    const url = text.match(/https:\/\/mo-chi\.test\/u\/[A-Za-z0-9_-]{43}/)?.[0]
    expect(url).toBeDefined()
    expect(text).toMatch(/Expires at: 2026-11-28T12:\d\d:\d\d\.000Z/)
    expect(text).toContain(
      `curl -sS -X PUT -H 'Content-Type: image/jpeg' --data-binary '@/path/to/photo' '${url}'`,
    )
    expect(text).toContain('completes the attachment. No further tool call is needed.')
  })

  it('says the token is single use and expires in 15 minutes', async () => {
    const tool = createTools(toolDeps()).find((candidate) => candidate.name === 'upload_attachment')
    expect(tool?.description).toContain('single use and expires in 15 minutes')
  })

  it('tells the caller to convert HEIC', async () => {
    const { text, isError } = await callTool('upload_attachment', {
      moment_id: await momentId(),
      ...photoArgs,
      content_type: 'image/heic',
    })
    expect(isError).toBe(true)
    expect(text).toContain('Convert the photo to JPEG')
  })

  it('rejects a photo over the size limit and an unknown moment', async () => {
    const tooBig = await callTool('upload_attachment', {
      moment_id: await momentId(),
      ...photoArgs,
      size_bytes: 20 * 1024 * 1024 + 1,
    })
    expect(tooBig).toMatchObject({ isError: true })
    expect(tooBig.text).toContain('20 MB limit')
    const unknown = await callTool('upload_attachment', { moment_id: 'm_nothere', ...photoArgs })
    expect(unknown.text).toContain('No moment with id m_nothere')
  })
})
