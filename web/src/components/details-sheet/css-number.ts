// Reads a design token's number as the browser has it: "900ms" -> 900, ".9s" -> 900,
// "36px" -> 36, "2.5deg" -> 2.5. The built CSS is minified, and the minifier rewrites
// "900ms" into the shorter ".9s" (dev CSS keeps "900ms"), so seconds scale up to
// milliseconds here or the sheet's fall would take 0.9ms in the built app.
export function tokenNumber(value: string, fallback: number): number {
  const match = /^\s*(-?\d*\.?\d+)\s*(ms|s|px|deg)?\s*$/.exec(value)
  const parsed = match === null ? Number.NaN : Number.parseFloat(match[1] ?? '')
  if (Number.isNaN(parsed)) return fallback
  return match?.[2] === 's' ? parsed * 1000 : parsed
}
