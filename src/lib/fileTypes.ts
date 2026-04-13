export type DocKind = 'txt' | 'docx' | 'pdf' | 'pptx'

export type RejectedKind = 'ppt' | 'unsupported'

export function getDocKind(file: File): DocKind | RejectedKind {
  const name = file.name.toLowerCase()
  if (name.endsWith('.txt')) return 'txt'
  if (name.endsWith('.docx')) return 'docx'
  if (name.endsWith('.pdf')) return 'pdf'
  if (name.endsWith('.pptx')) return 'pptx'
  if (name.endsWith('.ppt')) return 'ppt'
  return 'unsupported'
}

export function formatKindLabel(kind: DocKind | RejectedKind | 'error'): string {
  switch (kind) {
    case 'txt':
      return 'TXT'
    case 'docx':
      return 'DOCX'
    case 'pdf':
      return 'PDF'
    case 'pptx':
      return 'PPTX'
    case 'ppt':
      return 'PPT'
    case 'unsupported':
      return '—'
    case 'error':
      return 'Error'
    default:
      return String(kind)
  }
}

export function fileFingerprint(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}
