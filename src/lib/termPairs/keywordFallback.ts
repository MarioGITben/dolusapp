import type { TermDefinitionPair } from './types.ts'

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const MAX_FALLBACK = 4
const WINDOW_BEFORE = 72
const WINDOW_AFTER = 160

/** When structured patterns miss the query, emit contextual term–definition windows. */
export function keywordFallbackPairs(
  fullText: string,
  query: string,
): TermDefinitionPair[] {
  const q = query.trim()
  if (!q || !fullText) return []

  const re = new RegExp(escapeRegExp(q), 'gi')
  const pairs: TermDefinitionPair[] = []
  const seen = new Set<string>()
  let m: RegExpExecArray | null
  let n = 0

  while ((m = re.exec(fullText)) !== null && n < MAX_FALLBACK) {
    const idx = m.index
    const start = Math.max(0, idx - WINDOW_BEFORE)
    const end = Math.min(fullText.length, idx + q.length + WINDOW_AFTER)
    const window = fullText.slice(start, end).replace(/\s+/g, ' ').trim()

    const lineStart = fullText.lastIndexOf('\n', idx) + 1
    const lineEnd = fullText.indexOf('\n', idx)
    const line = fullText
      .slice(lineStart, lineEnd === -1 ? fullText.length : lineEnd)
      .trim()
    const term = line.slice(0, 96) || q
    const key = `${term}|${window}`
    if (seen.has(key)) {
      if (m.index === re.lastIndex) re.lastIndex++
      continue
    }
    seen.add(key)
    pairs.push({
      term,
      definition: window,
      source: 'txt-fallback',
    })
    n++
    if (m.index === re.lastIndex) re.lastIndex++
  }

  return pairs
}
