// The few YAML shapes the export front matter needs: scalars and flow lists of scalars.

const PLAIN_SCALAR = /^[\p{L}\p{N}_./][\p{L}\p{N} '’.&()/@_+-]*$/u
// '.inf', '.nan' and runs of dots would read back as numbers or document markers.
const DOT_KEYWORDS = /^\.+(inf|nan)?$/i
const RESERVED_WORDS = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', '~'])

/** Plain when that reads back as the same string, otherwise a double-quoted (JSON) string. */
export function yamlString(value: string): string {
  const isPlain =
    PLAIN_SCALAR.test(value) &&
    value === value.trim() &&
    !DOT_KEYWORDS.test(value) &&
    !RESERVED_WORDS.has(value.toLowerCase()) &&
    Number.isNaN(Number(value))
  return isPlain ? value : JSON.stringify(value)
}

export function yamlFlowList(values: string[]): string {
  return `[${values.map(yamlString).join(', ')}]`
}
