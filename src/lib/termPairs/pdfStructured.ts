import { ensurePdfWorker, pdfjs } from '../pdfSetup.ts'
import { parseTxtPairs } from './parseTxtPairs.ts'
import type { TermDefinitionPair } from './types.ts'

type Item = { str: string; x: number; y: number; width: number }
type Row = { y: number; items: Item[] }
type Cell = { text: string; x: number }

const Y_TOL = 5
const CELL_GAP = 14

function clusterRows(items: Item[]): Row[] {
  if (items.length === 0) return []
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const rows: Row[] = []
  for (const it of sorted) {
    const last = rows[rows.length - 1]
    if (last && Math.abs(last.y - it.y) < Y_TOL) {
      last.items.push(it)
      last.y = (last.y + it.y) / 2
    } else {
      rows.push({ y: it.y, items: [it] })
    }
  }
  return rows
    .map((row) => ({
      ...row,
      items: [...row.items].sort((a, b) => a.x - b.x),
    }))
    .filter((row) => row.items.length > 0)
}

function rowText(row: Row): string {
  return row.items
    .map((item) => item.str)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitCells(items: Item[]): Cell[] {
  const cells: Cell[] = []
  let cellItems: Item[] = []

  const finishCell = () => {
    const text = cellItems.map((item) => item.str).join(' ').replace(/\s+/g, ' ').trim()
    if (text) cells.push({ text, x: cellItems[0]?.x ?? 0 })
    cellItems = []
  }

  for (const item of items) {
    const previous = cellItems[cellItems.length - 1]
    if (previous && item.x - (previous.x + previous.width) > CELL_GAP) {
      finishCell()
    }
    cellItems.push(item)
  }
  finishCell()
  return cells
}

function isBoilerplate(line: string): boolean {
  return (
    /^page\s+\d+\s+of\s+\d+$/i.test(line.trim()) ||
    /school of|nation builders|national college|science (?:&|and) technology|computer studies department|amafel|building, aguinaldo highway|prepared by/i.test(
      line,
    )
  )
}

function stripBullet(line: string): string {
  return line.replace(/^[\u2022\u25b8]\s*/, '').trim()
}

const TABLE_HEADERS = new Set([
  'item',
  'description',
  'technology',
  'purpose',
  'service',
  'price',
  'package',
  'effective rate per hour',
  'expense',
  'estimated cost',
  'amount',
  'revenue source',
  'computation',
  'monthly amount',
  'role',
  'responsibilities',
  'risk',
  'possible solution',
  'category',
  'primary customer profile',
  'kpi',
  'initial target',
  'phase',
  'activity',
  'timeline',
  'strengths',
  'weaknesses',
  'opportunities',
  'threats',
])

function isTableHeader(cells: Cell[]): boolean {
  return cells.length >= 2 && cells.some((cell) => TABLE_HEADERS.has(cell.text.toLowerCase()))
}

function tableCaption(rows: Row[], headerIndex: number): string {
  for (let i = headerIndex - 1; i >= Math.max(0, headerIndex - 3); i--) {
    const row = rows[i]
    if (!row) continue
    const cells = splitCells(row.items)
    const text = stripBullet(rowText(row))
    if (
      cells.length === 1 &&
      text.length <= 120 &&
      text.split(/\s+/).length <= 12 &&
      !/[.!?]$/.test(text) &&
      !isBoilerplate(text)
    ) {
      return text
    }
  }
  return ''
}

function tablePairs(rows: Row[], sourcePage: number): TermDefinitionPair[] {
  const pairs: TermDefinitionPair[] = []
  for (let i = 0; i < rows.length; i++) {
    const header = splitCells(rows[i]?.items ?? [])
    if (!isTableHeader(header)) continue

    const definitionColumnX = header[1]?.x ?? 0
    const columnNames = header.map((cell) => cell.text)
    const caption = tableCaption(rows, i)
    let lastDataRow = i
    let activePairIndex: number | undefined
    for (let j = i + 1; j < rows.length; j++) {
      const previousRow = rows[j - 1]
      const currentRow = rows[j]
      if (
        previousRow &&
        currentRow &&
        previousRow.y - currentRow.y > 30
      ) {
        break
      }
      const cells = splitCells(rows[j]?.items ?? [])
      if (cells.length >= 2) {
        const rowTerm = cells[0]?.text ?? ''
        if (isTableHeader(cells)) continue
        if (!rowTerm || rowTerm.length > 100 || rowTerm.split(/\s+/).length > 10) break

        const definition = cells
          .slice(1)
          .map((cell, cellIndex) => {
            const label = columnNames[cellIndex + 1]
            return label ? `${label}: ${cell.text}` : cell.text
          })
          .join('; ')
          .trim()
        if (definition) {
          pairs.push({
            term: caption ? `${caption} - ${rowTerm}` : rowTerm,
            definition,
            source: 'pdf-heading',
            sourcePage,
          })
          activePairIndex = pairs.length - 1
          lastDataRow = j
        }
        continue
      }

      const continuation = cells[0]
      if (
        continuation &&
        continuation.x >= definitionColumnX - 10 &&
        activePairIndex !== undefined
      ) {
        const lastPair = pairs[activePairIndex]
        if (lastPair) lastPair.definition = `${lastPair.definition} ${continuation.text}`.trim()
        lastDataRow = j
        continue
      }
      break
    }
    i = lastDataRow
  }
  return pairs
}

function isHeading(line: string): boolean {
  const clean = stripBullet(line)
  const words = clean.split(/\s+/)
  if (!clean || clean.length > 100 || words.length > 9 || /[_=;{}]/.test(clean)) {
    return false
  }
  if (/[.!?]$/.test(clean)) return false
  if (/^\d+(?:\.\d+)*\.?\s/.test(clean)) return false
  if (/^(?:business plan|executive summary|business description|problem statement|proposed solution|products and services|rates and pricing strategy|target market|market analysis|swot analysis|marketing plan|revenue model|operations plan|technology plan|organizational structure|financial plan|risk management|future expansion|implementation timeline|key performance indicators|conclusion)$/i.test(clean)) {
    return false
  }
  return !/^(?:example|basic syntax|syntax|key benefits|what makes|lets say|now\b|another table|this would|consider the following)\b/i.test(
    clean.replace(/:$/, ''),
  )
}

function isSectionHeading(line: string): boolean {
  const clean = stripBullet(line)
  const words = clean.split(/\s+/)
  if (!clean || words.length < 2 || words.length > 7 || /[.!?]$/.test(clean)) {
    return false
  }
  if (/^\d+(?:\.\d+)*\.?\s/.test(clean)) return false
  if (/^(?:business plan|executive summary|business description|problem statement|proposed solution|products and services|rates and pricing strategy|target market|market analysis|swot analysis|marketing plan|revenue model|operations plan|technology plan|organizational structure|financial plan|risk management|future expansion|implementation timeline|key performance indicators|conclusion)$/i.test(clean)) {
    return false
  }

  const minorWords = new Set(['a', 'an', 'and', 'for', 'in', 'of', 'the', 'to', 'with'])
  const titleWords = words.filter(
    (word) => !minorWords.has(word.toLowerCase()) && /^[A-Z0-9]/.test(word),
  )
  return titleWords.length >= 2
}

function sectionPairs(lines: string[], sourcePage: number): TermDefinitionPair[] {
  const pairs: TermDefinitionPair[] = []
  for (let i = 0; i < lines.length; i++) {
    const term = stripBullet(lines[i] ?? '')
    if (!isSectionHeading(term)) continue

    const nextHeading = lines.findIndex(
      (line, index) => index > i && isSectionHeading(line),
    )
    const end = nextHeading === -1 ? lines.length : nextHeading
    const definition = lines
      .slice(i + 1, end)
      .map(stripBullet)
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (definition) {
      pairs.push({
        term,
        definition,
        source: 'pdf-heading',
        sourcePage,
      })
    }
  }
  return pairs
}

function inlineDefinition(
  lines: string[],
): TermDefinitionPair | undefined {
  for (let i = 0; i < lines.length; i++) {
    const firstLine = lines[i]?.trim() ?? ''
    const match =
      /^(?:a|an|the)\s+([a-z][\w ()&/-]{1,55}?)\s+(?:is|are|means|refers to|represents|describes)\s+/i.exec(
        firstLine,
      )
    if (!match) continue
    const term = match[1]?.trim() ?? ''
    if (!term || term.split(/\s+/).length > 4) continue

    const definitionLines: string[] = []
    for (let j = i; j < lines.length; j++) {
      const line = lines[j]?.trim() ?? ''
      if (j > i && /^[\u2022\u25b8]/.test(line)) break
      definitionLines.push(stripBullet(line))
    }
    return {
      term,
      definition: definitionLines.join(' ').replace(/\s+/g, ' ').trim(),
      source: 'pdf-heading',
    }
  }
  return undefined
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
  const pageRows: Row[][] = []

  for (let pi = 1; pi <= pdf.numPages; pi++) {
    const page = await pdf.getPage(pi)
    const content = await page.getTextContent()
    const items: Item[] = []
    for (const raw of content.items) {
      if (!('str' in raw) || !raw.str.trim()) continue
      const tr = raw.transform
      const x = tr[4] ?? 0
      const y = tr[5] ?? 0
      const width = 'width' in raw && typeof raw.width === 'number' ? raw.width : 0
      items.push({ str: raw.str, x, y, width })
    }

    const rows = clusterRows(items)
    pageRows.push(rows)
    pageTexts.push(rows.map(rowText).join('\n'))
  }

  const repeatedHeaders = new Set<string>()
  const headerCounts = new Map<string, number>()
  for (const rows of pageRows) {
    for (const row of rows.slice(0, 2)) {
      const line = rowText(row).trim().toLowerCase()
      if (!line) continue
      headerCounts.set(line, (headerCounts.get(line) ?? 0) + 1)
    }
  }
  for (const [line, count] of headerCounts) {
    if (count > 1) repeatedHeaders.add(line)
  }

  for (let pageIndex = 0; pageIndex < pageRows.length; pageIndex++) {
    const rows = pageRows[pageIndex] ?? []
    const sourcePage = pageIndex + 1
    const pageTablePairs = tablePairs(rows, sourcePage)
    if (pageTablePairs.length > 0) {
      pairs.push(...pageTablePairs)
      continue
    }

    const lines = rows
      .map(rowText)
      .filter((line) => !isBoilerplate(line) && !repeatedHeaders.has(line.toLowerCase()))
    const contentLines = lines.filter((line) => !isBoilerplate(line))
    const normalizedLines = contentLines.map(stripBullet)
    const pagePairs: TermDefinitionPair[] = parseTxtPairs(
      normalizedLines.join('\n'),
    ).map((pair) => ({
      ...pair,
      source: 'pdf-heading',
      sourcePage,
    }))
    const pageSectionPairs = sectionPairs(normalizedLines, sourcePage)
    for (const sectionPair of pageSectionPairs) {
      const existingIndex = pagePairs.findIndex(
        (pair) => pair.term.toLowerCase() === sectionPair.term.toLowerCase(),
      )
      if (existingIndex >= 0) pagePairs.splice(existingIndex, 1)
      pagePairs.push(sectionPair)
    }

    const headingIndex = normalizedLines.findIndex(isHeading)
    if (headingIndex >= 0) {
      const term = normalizedLines[headingIndex] ?? ''
      const definition = normalizedLines
        .slice(headingIndex + 1)
        .map((line) => line.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
      if (
        term &&
        definition.length > 20 &&
        !pagePairs.some((pair) => pair.term.toLowerCase() === term.toLowerCase())
      ) {
        pagePairs.push({ term, definition, source: 'pdf-heading', sourcePage })
      }
    } else {
      const pair = inlineDefinition(contentLines)
      if (pair) pagePairs.push({ ...pair, sourcePage })
    }

    pairs.push(...pagePairs)
  }

  return {
    text: pageTexts.join('\n\n'),
    pairs,
  }
}
