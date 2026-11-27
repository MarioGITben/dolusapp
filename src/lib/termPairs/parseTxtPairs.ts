import type { TermDefinitionPair } from './types.ts'

function isAllCapsLine(line: string): boolean {
  const letters = line.replace(/[^a-zA-Z]/g, '')
  return letters.length >= 2 && letters === letters.toUpperCase()
}

function isLikelyTerm(term: string): boolean {
  const clean = term.trim()
  const words = clean.split(/\s+/)
  if (!clean || clean.length > 80 || words.length > 8) return false
  if (/[_=;{}]/.test(clean) || /\b(?:select|references|foreign key)\s*\(/i.test(clean)) {
    return false
  }
  if (/[.!?]$/.test(clean)) return false
  return !/^(?:what|why|how|where|when)\b|^(?:example|basic syntax|key benefits|introduction|conclusion|overview)\b/i.test(
    clean.replace(/:$/, ''),
  )
}

/**
 * TXT glossary patterns (order matters for regex pass; pattern 5 is line-based).
 */
export function parseTxtPairs(raw: string): TermDefinitionPair[] {
  const pairs: TermDefinitionPair[] = []
  const usedRanges: [number, number][] = []

  const markUsed = (start: number, end: number) => {
    usedRanges.push([start, end])
    usedRanges.sort((a, b) => a[0] - b[0])
  }

  const tryPattern = (re: RegExp) => {
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(raw)) !== null) {
      const term = m[1]?.trim()
      const def = m[2]?.trim()
      if (!term || !def || !isLikelyTerm(term)) continue
      const start = m.index
      const end = start + m[0].length
      const overlaps = usedRanges.some(
        ([u0, u1]) => !(end <= u0 || start >= u1),
      )
      if (overlaps) continue
      pairs.push({
        term,
        definition: def,
        source: 'txt-pattern',
      })
      markUsed(start, end)
    }
  }

  // 1) TERM\n→ definition (single-line def)
  tryPattern(/^([^\n]+)\n→[ \t]*([^\n]+)/gm)
  // 2) TERM\n- definition
  tryPattern(/^([^\n]+)\n-[ \t]*([^\n]+)/gm)
  // 3) TERM: definition (same line)
  tryPattern(/^([^:\n]+):[ \t]*([^\n]+)/gm)
  // 4) TERM:\n definition (next line)
  tryPattern(/^([^\n]+):\s*\n+[ \t]*([^\n]+)/gm)

  // 5) Short line or ALL CAPS line followed by longer line
  const lines = raw.split(/\r?\n/)
  let lineOffset = 0
  const lineStarts: number[] = []
  for (const line of lines) {
    lineStarts.push(lineOffset)
    lineOffset += line.length + 1
  }

  const consumedLine = new Set<number>()
  for (const [u0, u1] of usedRanges) {
    for (let li = 0; li < lines.length; li++) {
      const ls = lineStarts[li] ?? 0
      const le = ls + (lines[li]?.length ?? 0)
      if (ls < u1 && le > u0) consumedLine.add(li)
    }
  }

  for (let i = 0; i < lines.length - 1; i++) {
    if (consumedLine.has(i) || consumedLine.has(i + 1)) continue
    const a = lines[i]?.trim() ?? ''
    const b = lines[i + 1]?.trim() ?? ''
    if (!a || !b) continue
    if (!isLikelyTerm(a)) continue
    const shortPair =
      a.length <= 80 && b.length > a.length && b.length > 12
    const capsPair = isAllCapsLine(a) && b.length > a.length
    if (shortPair || capsPair) {
      const start = lineStarts[i] ?? 0
      const end = (lineStarts[i + 1] ?? 0) + (lines[i + 1]?.length ?? 0) + 1
      const overlaps = usedRanges.some(
        ([u0, u1]) => !(end <= u0 || start >= u1),
      )
      if (overlaps) continue
      pairs.push({ term: a, definition: b, source: 'txt-pattern' })
      markUsed(start, end)
      consumedLine.add(i)
      consumedLine.add(i + 1)
      i++
    }
  }

  return pairs
}
