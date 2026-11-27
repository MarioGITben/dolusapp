import { strFromU8, unzipSync } from 'fflate'
import { parseTxtPairs } from './parseTxtPairs.ts'
import type { TermDefinitionPair } from './types.ts'

const PML_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'

const TITLE_TYPES = new Set(['title', 'ctrTitle', 'subTitle'])

function textFromTxBody(txBody: Element | null): string {
  if (!txBody) return ''
  const parts: string[] = []
  const ps = txBody.getElementsByTagNameNS(A_NS, 'p')
  for (let i = 0; i < ps.length; i++) {
    const p = ps.item(i)
    if (!p) continue
    const ts = p.getElementsByTagNameNS(A_NS, 't')
    let line = ''
    for (let j = 0; j < ts.length; j++) {
      line += ts.item(j)?.textContent ?? ''
    }
    const t = line.trim()
    if (t) parts.push(t)
  }
  return parts.join('\n')
}

function forListPairs(text: string): TermDefinitionPair[] {
  const list = /(?:brings together|combines)\s+([\s\S]*?)(?:[.!?](?=\s|$)|$)/i.exec(
    text,
  )?.[1]
  if (!list) return []

  const pairs: TermDefinitionPair[] = []
  for (const segment of list.split(/,\s*/)) {
    const item = segment.replace(/^and\s+/i, '').trim()
    const separator = item.toLowerCase().indexOf(' for ')
    if (separator < 0) continue
    const term = item.slice(0, separator).replace(/^the\s+/i, '').trim()
    const definition = item.slice(separator + 5).trim()
    if (
      !term ||
      term.split(/\s+/).length > 5 ||
      definition.split(/\s+/).length < 2
    ) {
      continue
    }
    pairs.push({ term, definition, source: 'slide' })
  }
  return pairs
}

function getPhType(sp: Element): string | null {
  const nvSp = sp.getElementsByTagNameNS(PML_NS, 'nvSpPr')[0]
  if (!nvSp) return null
  const nvPr = nvSp.getElementsByTagNameNS(PML_NS, 'nvPr')[0]
  if (!nvPr) return null
  const ph = nvPr.getElementsByTagNameNS(PML_NS, 'ph')[0]
  return ph?.getAttribute('type') ?? null
}

export function extractPptxStructured(buffer: ArrayBuffer): {
  text: string
  pairs: TermDefinitionPair[]
} {
  const unzipped = unzipSync(new Uint8Array(buffer))
  const slidePaths = Object.keys(unzipped).filter((k) =>
    /^ppt\/slides\/slide\d+\.xml$/i.test(k),
  )
  slidePaths.sort((a, b) => {
    const na = parseInt(/slide(\d+)/i.exec(a)?.[1] ?? '0', 10)
    const nb = parseInt(/slide(\d+)/i.exec(b)?.[1] ?? '0', 10)
    return na - nb
  })

  const pairs: TermDefinitionPair[] = []
  const allChunks: string[] = []

  for (const path of slidePaths) {
    const raw = unzipped[path]
    if (!raw) continue
    const xml = strFromU8(raw)
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) continue

    const spTree = doc.getElementsByTagNameNS(PML_NS, 'spTree')[0]
    if (!spTree) continue

    const sps = spTree.getElementsByTagNameNS(PML_NS, 'sp')
    const titleParts: string[] = []
    const bodyParts: string[] = []
    const unknownParts: string[] = []

    for (let i = 0; i < sps.length; i++) {
      const sp = sps.item(i)
      if (!sp) continue
      const txBody = sp.getElementsByTagNameNS(PML_NS, 'txBody')[0]
      const text = textFromTxBody(txBody)
      if (!text) continue
      const phType = getPhType(sp)
      if (phType && TITLE_TYPES.has(phType)) titleParts.push(text)
      else if (phType === 'body' || phType === 'obj') bodyParts.push(text)
      else if (!phType) unknownParts.push(text)
      else bodyParts.push(text)
    }

    let title = titleParts.join(' ').trim()
    let body = bodyParts.join('\n').trim()
    if (!title && unknownParts.length > 0) {
      title = unknownParts[0]?.trim() ?? ''
      body = [...unknownParts.slice(1), ...bodyParts].join('\n').trim()
    } else if (!body && unknownParts.length > 0) {
      body = unknownParts.join('\n').trim()
    }

    allChunks.push([title, body].filter(Boolean).join('\n\n'))

    const detailPairs = [
      ...parseTxtPairs(body).map((pair) => ({ ...pair, source: 'slide' as const })),
      ...forListPairs(body),
    ]

    if (detailPairs.length > 0) {
      pairs.push(...detailPairs)
    } else if (title || body) {
      pairs.push({
        term: title || '(Slide)',
        definition: body || '—',
        source: 'slide',
      })
    }
  }

  return {
    text: allChunks.join('\n\n'),
    pairs,
  }
}
