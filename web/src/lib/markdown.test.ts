import { describe, expect, it } from 'vitest'
import { createMarkdownRenderer } from './markdown.ts'

describe('createMarkdownRenderer', () => {
  it('renders markdown to HTML', () => {
    const render = createMarkdownRenderer({ sanitize: (html) => html })
    expect(render('**bold** and a [link](https://example.com)')).toContain('<strong>bold</strong>')
    expect(render('line one\nline two')).toContain('<br>')
  })

  it('passes everything through the sanitizer', () => {
    const render = createMarkdownRenderer({ sanitize: (html) => `clean(${html.trim()})` })
    expect(render('hi')).toBe('clean(<p>hi</p>)')
  })
})
