// Phone-sized screenshots of the production build, for checking a visual question.
// Usage: pnpm screenshot [--full] <route>...   e.g. pnpm screenshot / /names/people
// Expects `pnpm preview` (wrangler serving web/dist + API with demo data) on PREVIEW_URL.
// Screenshots are expensive to look at: take a few, only when needed (plan section 11).
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const PREVIEW_URL = process.env.PREVIEW_URL ?? 'http://localhost:8787'
const OUT_DIR = process.env.SCREENSHOT_DIR ?? join(import.meta.dirname, '../.screenshots')
// iPhone 13-ish viewport at 1x: enough to judge layout, cheap to look at.
const PHONE_VIEWPORT = { width: 390, height: 844 }
const SETTLE_MS = 400

function fileNameFor(route: string): string {
  const slug = route
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/-+$/, '')
  return `${slug || 'home'}.png`
}

async function main() {
  const args = process.argv.slice(2)
  const fullPage = args.includes('--full')
  const routes = args.filter((arg) => !arg.startsWith('--'))
  if (routes.length === 0) throw new Error('Give at least one route, e.g. pnpm screenshot /')
  await mkdir(OUT_DIR, { recursive: true })
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: PHONE_VIEWPORT })
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    for (const route of routes) {
      await page.goto(new URL(route, PREVIEW_URL).href, { waitUntil: 'networkidle' })
      await page.waitForTimeout(SETTLE_MS)
      const path = join(OUT_DIR, fileNameFor(route))
      await page.screenshot({ path, fullPage })
      process.stdout.write(`${route} -> ${path}\n`)
    }
    for (const text of consoleErrors) process.stdout.write(`console error: ${text}\n`)
  } finally {
    await browser.close()
  }
}

await main()
