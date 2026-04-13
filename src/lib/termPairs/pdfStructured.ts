import { ensurePdfWorker, pdfjs } from '../pdfSetup.ts'
import type { TermDefinitionPair } from './types.ts'

type Item = { str: string; x: number; y: number }

const Y_TOL = 5

function clusterLines(items: Item[]): string[] {
  if (items.length === 0) return []
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const rows: { y: number; parts: Item[] }[] = []
  for (const it of sorted) {
    const last = rows[rows.length - 1]
    if (last && Math.abs(last.y - it.y) < Y_TOL) {
      last.parts.push(it)
      last.y = (last.y + it.y) / 2
    } else {
      rows.push({ y: it.y, parts: [it] })
    }
  }
  return rows.map((row) =>
    [...row.parts]
      .sort((a, b) => a.x - b.x)
      .map((p) => p.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim(),
  ).filter(Boolean)
}

function blocksFromLines(lines: string[]): string[][] {
  const blocks: string[][] = []
  let cur: string[] = []
  for (const line of lines) {
    if (!line.trim()) {
      if (cur.length) {
        blocks.push(cur)
        cur = []
      }
    } else {
      cur.push(line)
    }
  }
  if (cur.length) blocks.push(cur)
  return blocks
}

export async function extractPdfStructured(buffer: ArrayBuffer): Promise<{
  text: string
  pairs: TermDefinitionPair[]
}> {
  ensurePdfWorker()
  const loadingTask = pdfjs.getDocument({ data: buffer })
  const pdf = await loadingTask.promise
  const pairs: TermDefinitionPair[] = []
  const pageTexts: string[] = []

  for (let pi = 1; pi <= pdf.numPages; pi++) {
    const page = await pdf.getPage(pi)
    const content = await page.getTextContent()
    const items: Item[] = []
    for (const raw of content.items) {
      if (!('str' in raw) || !raw.str.trim()) continue
      const tr = raw.transform
      const x = tr[4] ?? 0
      const y = tr[5] ?? 0
      items.push({ str: raw.str, x, y })
    }

    const lines = clusterLines(items)
    pageTexts.push(lines.join('\n'))

    const blocks = blocksFromLines(lines)
    for (const block of blocks) {
      if (block.length < 2) continue
      const term = block[0]?.trim() ?? ''
      const def = block.slice(1).join('\n').trim()
      if (!term || !def) continue
      if (term.length > 140) continue
      if (def.length <= term.length) continue
      pairs.push({
        term,
        definition: def,
        source: 'pdf-heading',
      })
    }
  }

  return {
    text: pageTexts.join('\n\n'),
    pairs,
  }
}
