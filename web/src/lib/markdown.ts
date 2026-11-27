// Notes are markdown. marked turns them into HTML and the injected sanitizer (DOMPurify in the
// browser) strips anything unsafe, so the result can go into {@html}.
import { marked } from 'marked'

export interface MarkdownRendererDeps {
  sanitize: (html: string) => string
}

export function createMarkdownRenderer(deps: MarkdownRendererDeps) {
  return (note: string): string => {
    const html = marked.parse(note, { async: false, gfm: true, breaks: true })
    return deps.sanitize(html)
  }
}
