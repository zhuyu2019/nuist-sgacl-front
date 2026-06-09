import '@/utils/pdfjs-compat'
import * as pdfjs from 'pdfjs-dist'
import { usePdfState } from './usePdfState'
import { usePdfViewport } from './usePdfViewport'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).href

const originalConsoleWarn = console.warn
console.warn = function (...args) {
  const message = args[0]
  if (
    typeof message === 'string' &&
    (message.includes('TT: undefined function') ||
      message.includes('Warning: TT:') ||
      message.includes('CMap') ||
      message.includes('font'))
  ) {
    return
  }
  originalConsoleWarn.apply(console, args)
}

export function usePdfDocument() {
  const state = usePdfState()
  const viewport = usePdfViewport()

  const load = async (source: string | Uint8Array): Promise<any> => {
    state.setIsInitialLoading(true)

    if (state.pdfDocument.value) {
      try {
        await state.pdfDocument.value.destroy()
      } catch {
        // ignore destroy errors
      }
      state.setPdfDocument(null)
      state.renderedPages.clear()
      state.setTotalPages(0)
      state.setCurrentPage(1)
      state.setJumpToPage(1)
      viewport.clearPageDimensions()
    }

    const params: any = {
      enableXfa: true,
      verbosity: 1
    }
    if (typeof source === 'string') {
      params.url = source
    } else {
      params.data = source
    }

    const doc = await pdfjs.getDocument(params).promise
    state.setPdfDocument(doc)
    state.setTotalPages(doc.numPages)

    return doc
  }

  const destroy = async () => {
    if (state.pdfDocument.value) {
      try {
        await state.pdfDocument.value.destroy()
      } catch {
        // ignore destroy errors
      }
      state.setPdfDocument(null)
      state.renderedPages.clear()
      state.setTotalPages(0)
      state.setCurrentPage(1)
      state.setJumpToPage(1)
      state.setCurrentScale(1)
      state.clearThumbnails()
      state.clearTableOfContents()
      viewport.clearPageDimensions()
    }
  }

  const getPage = async (pageNumber: number) => {
    if (!state.pdfDocument.value) return null
    return state.pdfDocument.value.getPage(pageNumber)
  }

  const getMetadata = async () => {
    if (!state.pdfDocument.value) return null
    return state.pdfDocument.value.getMetadata()
  }

  const getPageViewport = async (pageNumber: number, scale: number) => {
    const page = await getPage(pageNumber)
    if (!page) return null
    return page.getViewport({ scale })
  }

  return {
    load,
    destroy,
    getPage,
    getMetadata,
    getPageViewport
  }
}
