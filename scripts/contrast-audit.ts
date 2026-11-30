// The WCAG AA contrast audit for the app's text colours (mo-chi 4.2, part 3): checks every
// pair in scripts/contrast-pairs.ts against web/src/styles/tokens.css as it stands, prints a
// table (pair, where, ratio, PASS/FAIL at AA), and exits non-zero when any pair fails, so a
// later gate can run it. It changes nothing: the shop's values are Jasper's to tune.
// Usage: pnpm contrast:audit
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  aaThreshold,
  type Colour,
  compositeOver,
  contrastRatio,
  createTokenResolver,
  formatHex,
  parseColour,
  parseTokenSheet,
  passesAa,
} from './colour.ts'
import { CONTRAST_PAIRS, type ContrastPair } from './contrast-pairs.ts'

const TOKENS_PATH = join(import.meta.dirname, '../web/src/styles/tokens.css')

interface PairResult {
  pair: ContrastPair
  /** The text as painted: composited over its background, alpha flattened. */
  painted: Colour | undefined
  background: Colour | undefined
  ratio: number | undefined
  passes: boolean
}

async function main() {
  const css = await readFile(TOKENS_PATH, 'utf8')
  const resolve = createTokenResolver(parseTokenSheet(css))
  const results = CONTRAST_PAIRS.map((pair) => auditPair(pair, resolve))
  printTable(results)
  const failures = results.filter((result) => !result.passes)
  if (failures.length > 0) {
    process.stdout.write(`\n${failures.length} of ${results.length} pairs fail AA.\n`)
    process.exitCode = 1
  } else {
    process.stdout.write(`\nAll ${results.length} pairs pass AA.\n`)
  }
}

function auditPair(
  pair: ContrastPair,
  resolve: ReturnType<typeof createTokenResolver>,
): PairResult {
  const text = parseColour(pair.text, resolve)
  const background = parseColour(pair.background, resolve)
  if (!text || !background) {
    return { pair, painted: undefined, background, ratio: undefined, passes: false }
  }
  // The browser paints the text over its background, whatever the text's alpha.
  const painted = compositeOver(text, background)
  const ratio = contrastRatio(painted, background)
  return { pair, painted, background, ratio, passes: passesAa(ratio, pair.size) }
}

function printTable(results: readonly PairResult[]) {
  const columns = [
    { title: 'Pair', width: 34 },
    { title: 'Where', width: 68 },
    { title: 'Ratio', width: 6 },
    { title: 'AA', width: 10 },
    { title: 'Text on background', width: 24 },
  ]
  const head = columns.map((column) => column.title.padEnd(column.width)).join(' ')
  process.stdout.write(`${head}\n${'-'.repeat(head.length)}\n`)
  for (const result of results) {
    const threshold = aaThreshold(result.pair.size)
    const ratio = result.ratio === undefined ? '—' : result.ratio.toFixed(2)
    const verdict =
      result.ratio === undefined
        ? 'ERROR'
        : result.passes
          ? `pass (${threshold})`
          : `FAIL (${threshold})`
    const swatch =
      result.painted && result.background
        ? `${formatHex(result.painted)} on ${formatHex(result.background)}`
        : 'unresolved'
    const cells = [result.pair.pair, result.pair.where, ratio, verdict, swatch]
    const row = cells
      .map((cell, index) =>
        (cell ?? '').slice(0, columns[index]?.width ?? 0).padEnd(columns[index]?.width ?? 0),
      )
      .join(' ')
    process.stdout.write(`${row}\n`)
  }
  for (const result of results) {
    if (result.ratio === undefined) {
      process.stdout.write(
        `\nERROR: could not resolve "${result.pair.pair}" — text "${result.pair.text}" or background "${result.pair.background}" is not a colour tokens.css can give us.\n`,
      )
    }
  }
}

await main()
