// Phone-sized smoke test of the web app, end to end: add a moment, its moment page, its person's story page, delete.
// Usage: pnpm smoke
// Expects `pnpm preview` on PREVIEW_URL, serving freshly seeded demo data
// (pnpm db:migrate && pnpm seed:demo). Stops at the first problem with a non-zero exit.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Browser, chromium, type Page } from 'playwright'
import { createPlaceholderPhoto } from './placeholder-photo.ts'

const PREVIEW_URL = process.env.PREVIEW_URL ?? 'http://localhost:8787'
const PHONE_VIEWPORT = { width: 390, height: 844 }
const STEP_TIMEOUT_MS = 10_000
const ADD_GOAL_SECONDS = 30
const SMOKE_TITLE = 'Smoke test picnic'
const SMOKE_MOOD = 'happy'
const SMOKE_PLACE = 'Smoke Test Park'
const SMOKE_PERSON = 'Maya Chen'
const SMOKE_PERSON_SLUG = 'maya-chen'
const SMOKE_TAG = 'smoketest'

interface Step {
  name: string
  run: (page: Page, context: SmokeContext) => Promise<void>
}

interface SmokeContext {
  photoPath: string
}

class SmokeFailure extends Error {}

function check(condition: boolean, message: string): void {
  if (!condition) throw new SmokeFailure(message)
}

function say(line: string): void {
  process.stdout.write(`${line}\n`)
}

function card(page: Page, title: string) {
  return page.getByTestId('moment-card').filter({ hasText: title })
}

async function addMoment(page: Page, context: SmokeContext) {
  await page.goto(`${PREVIEW_URL}/moments/new`)
  await page.getByLabel('Title').fill(SMOKE_TITLE)
  await page
    .locator('.moods .chip')
    .filter({ hasText: new RegExp(`\\b${SMOKE_MOOD}$`) })
    .click()

  await page.locator('#names-place').fill(SMOKE_PLACE)
  await page.locator('#names-place').press('Enter')
  await page.locator('#names-person').fill('Maya')
  // The names fields are Ark UI comboboxes: suggestions are options, not buttons.
  await page.getByRole('option', { name: SMOKE_PERSON, exact: true }).click()
  await page.locator('#names-tag').fill(SMOKE_TAG)
  await page.locator('#names-tag').press('Enter')
  await page.locator('input[type=file]').setInputFiles(context.photoPath)
  await page.getByRole('button', { name: 'Save' }).click()

  await page.getByRole('heading', { level: 1, name: SMOKE_TITLE }).waitFor()
  const photos = await page.getByTestId('moment-photo').count()
  check(photos === 1, `expected 1 photo on the detail page, saw ${photos}`)
  const people = await page.getByTestId('moment-person').allInnerTexts()
  check(
    people.some((text) => text.includes(SMOKE_PERSON)),
    `expected ${SMOKE_PERSON} on the detail page, saw [${people.join(', ')}]`,
  )
  await page.getByRole('link', { name: `📍 ${SMOKE_PLACE}` }).waitFor()
  await page.getByRole('link', { name: new RegExp(`${SMOKE_MOOD}$`) }).waitFor()
  await page.getByRole('img', { name: 'mood: wonderful' }).waitFor()
}

async function personStory(page: Page) {
  await page.getByTestId('moment-person').filter({ hasText: SMOKE_PERSON }).click()
  await page.getByRole('heading', { level: 2, name: SMOKE_PERSON }).waitFor()
  await page.getByRole('heading', { name: 'Often with' }).waitFor()
  await card(page, SMOKE_TITLE).first().waitFor()
}

async function deleteMoment(page: Page) {
  await card(page, SMOKE_TITLE).first().click()
  await page.getByRole('heading', { level: 1, name: SMOKE_TITLE }).waitFor()
  await page.getByRole('link', { name: 'Edit' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete this mochi' }).click()
  await page.waitForURL(`${PREVIEW_URL}/`)
  await page.waitForLoadState('networkidle')

  await page.goto(`${PREVIEW_URL}/stories/person/${SMOKE_PERSON_SLUG}`)
  await page.getByRole('heading', { level: 2, name: SMOKE_PERSON }).waitFor()
  await page.waitForLoadState('networkidle')
  const left = await card(page, SMOKE_TITLE).count()
  check(left === 0, 'the smoke moment is still on its person page after deleting it')
}

const STEPS: Step[] = [
  { name: 'add a moment with a photo', run: addMoment },
  { name: 'story page of the person', run: personStory },
  { name: 'clean up', run: deleteMoment },
]

async function runSteps(page: Page, context: SmokeContext, consoleErrors: string[]) {
  for (const [index, step] of STEPS.entries()) {
    const label = `${index + 1}. ${step.name}`
    const started = performance.now()
    try {
      await step.run(page, context)
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : String(caught)
      throw new SmokeFailure(`step ${label}: ${reason}`)
    }
    check(
      consoleErrors.length === 0,
      `browser console errors during step ${label}:\n  ${consoleErrors.join('\n  ')}`,
    )
    const seconds = (performance.now() - started) / 1000
    const note = step.run === addMoment ? ` (goal: under ${ADD_GOAL_SECONDS}s for a person)` : ''
    say(`ok   ${label}  ${seconds.toFixed(1)}s${note}`)
  }
  say('ok   no browser console errors')
}

async function main() {
  const scratch = await mkdtemp(join(tmpdir(), 'mo-chi-smoke-'))
  const photoPath = join(scratch, 'smoke.png')
  await writeFile(photoPath, createPlaceholderPhoto({ seed: 1, caption: SMOKE_TITLE }))
  let browser: Browser | undefined
  try {
    browser = await chromium.launch()
    const page = await browser.newPage({ viewport: PHONE_VIEWPORT })
    page.setDefaultTimeout(STEP_TIMEOUT_MS)
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(`${message.text()} (${message.location().url})`)
      }
    })
    page.on('pageerror', (error) => consoleErrors.push(error.message))
    await runSteps(page, { photoPath }, consoleErrors)
  } finally {
    await browser?.close()
    await rm(scratch, { recursive: true, force: true })
  }
}

try {
  await main()
} catch (caught) {
  const message = caught instanceof Error ? caught.message : String(caught)
  say(`FAIL ${message}`)
  process.exitCode = 1
}
