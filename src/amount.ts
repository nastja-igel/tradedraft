/** Parse a typed amount: '250', '250,5' or '250.50' → 250.5. Returns null when the text is not a positive amount with at most two decimals. */
export function parseAmount(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(trimmed)) return null
  const n = Number(trimmed.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}
