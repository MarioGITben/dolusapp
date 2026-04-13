import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

let configured = false

export function ensurePdfWorker(): void {
  if (!configured) {
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
    configured = true
  }
}

export { pdfjs }
