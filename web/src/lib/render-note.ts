// A moment's note as safe HTML: Markdown through marked, then DOMPurify. Shared by the moment
// page and the details sheet. DOMPurify needs a browser, so this is not unit tested; the
// renderer it is built from is (markdown.test.ts).
import DomPurify from 'dompurify'
import { createMarkdownRenderer } from './markdown.ts'

export const renderNote = createMarkdownRenderer({ sanitize: (html) => DomPurify.sanitize(html) })
