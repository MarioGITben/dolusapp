import { parseTxtPairs } from './termPairs/parseTxtPairs.ts'
import type { PairSource, TermDefinitionPair } from './termPairs/types.ts'
import { getDocKind, type DocKind } from './fileTypes.ts'

export type ExtractOutcome =
  | { ok: true; text: string; kind: DocKind; pairs: TermDefinitionPair[] }
  | { ok: false; error: string; kind: DocKind }

function extractTxt(buffer: ArrayBuffer): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer))
}

async function extractDocx(buffer: ArrayBuffer): Promise<string> {
  const mammoth = (await import('mammoth')).default
  const result = await mammoth.extractRawText({ arrayBuffer: buffer })
  return result.value
}

function docxPairs(text: string): TermDefinitionPair[] {
  const paragraphText = text.replace(/\r?\n(?:[ \t]*\r?\n)+/g, '\n')
  return parseTxtPairs(paragraphText).map((p) => ({
    ...p,
    source: 'docx-glossary' as PairSource,
  }))
}

export async function extractText(file: File): Promise<ExtractOutcome> {
  const kind = getDocKind(file)
  if (kind === 'ppt') {
    return {
      ok: false,
      error:
        'Legacy .ppt files are not supported. Save as .pptx and try again.',
      kind: 'txt',
    }
  }
  if (kind === 'unsupported') {
    return {
      ok: false,
      error: 'Unsupported file type. Use TXT, DOCX, PDF, or PPTX.',
      kind: 'txt',
    }
  }

  let buffer: ArrayBuffer
  try {
    buffer = await file.arrayBuffer()
  } catch {
    return { ok: false, error: 'Could not read this file.', kind }
  }

  try {
    switch (kind) {
      case 'txt': {
        const text = extractTxt(buffer)
        const pairs = parseTxtPairs(text)
        return { ok: true, text, kind, pairs }
      }
      case 'docx': {
        const text = await extractDocx(buffer)
        const pairs = docxPairs(text)
        return { ok: true, text, kind, pairs }
      }
      case 'pdf': {
        const { extractPdfStructured } = await import('./termPairs/pdfStructured.ts')
        const { text, pairs } = await extractPdfStructured(buffer)
        return { ok: true, text, kind, pairs }
      }
      case 'pptx': {
        const { extractPptxStructured } = await import('./termPairs/pptxStructured.ts')
        const { text, pairs } = extractPptxStructured(buffer)
        return { ok: true, text, kind, pairs }
      }
      default: {
        const _exhaustive: never = kind
        return {
          ok: false,
          error: `Unhandled kind: ${_exhaustive}`,
          kind: 'txt',
        }
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return {
      ok: false,
      error: msg || 'Could not extract text from this file.',
      kind,
    }
  }
}
