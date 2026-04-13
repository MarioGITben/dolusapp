import { fileFingerprint, getDocKind } from './fileTypes.ts'

export type Slot = { file: File } | null

export function tryAddFiles(
  incoming: File[],
  slots: Slot[],
): { next: Slot[]; errors: string[] } {
  const next = [...slots] as Slot[]
  const errors: string[] = []

  for (const file of incoming) {
    const emptyIdx = next.findIndex((s) => s === null)
    if (emptyIdx === -1) {
      errors.push('You can add at most 4 files.')
      break
    }

    const kind = getDocKind(file)
    if (kind === 'ppt') {
      errors.push(
        `${file.name}: Legacy .ppt is not supported. Save as .pptx and try again.`,
      )
      continue
    }
    if (kind === 'unsupported') {
      errors.push(
        `${file.name}: Unsupported type. Use TXT, DOCX, PDF, or PPTX.`,
      )
      continue
    }

    const fp = fileFingerprint(file)
    const dup = next.some((s) => s !== null && fileFingerprint(s.file) === fp)
    if (dup) {
      errors.push(`${file.name}: This file is already added.`)
      continue
    }

    next[emptyIdx] = { file }
  }

  return { next, errors }
}
