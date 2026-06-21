import '@/utils/pdfjs-compat'
import * as pdfjs from 'pdfjs-dist'
import { usePdfState } from './usePdfState'
import { usePdfViewport } from './usePdfViewport'
import { getPdfjsAssetBaseUrl, resolveBackendUrl } from '@/utils/backend-url'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).href

const PDFJS_ASSET_BASE_URL = getPdfjsAssetBaseUrl()
const CMAP_URL = `${PDFJS_ASSET_BASE_URL}cmaps/`
const STANDARD_FONT_DATA_URL = `${PDFJS_ASSET_BASE_URL}standard_fonts/`

let pdfLoadingTask: pdfjs.PDFDocumentLoadingTask | null = null
let loadGeneration = 0

export function usePdfDocument() {
  const state = usePdfState()
  const viewport = usePdfViewport()

  const resetDocumentState = () => {
    state.setPdfDocument(null)
    state.renderedPages.clear()
    state.setTotalPages(0)
    state.setCurrentPage(1)
    state.setJumpToPage(1)
    viewport.clearPageDimensions()
  }

  const cleanupCurrentDocument = async () => {
    if (pdfLoadingTask) {
      try {
        await pdfLoadingTask.destroy()
      } catch {
        // 忽略 PDF.js 取消或销毁过程中的错误
      }
      pdfLoadingTask = null
    } else if (state.pdfDocument.value) {
      try {
        await state.pdfDocument.value.cleanup()
      } catch {
        // 忽略 PDF.js 清理错误
      }
    }
    resetDocumentState()
  }

  const load = async (source: string | Uint8Array): Promise<any> => {
    const generation = ++loadGeneration
    state.setIsInitialLoading(true)
    await cleanupCurrentDocument()

    const params: any = {
      enableXfa: true,
      verbosity: 1,
      cMapUrl: CMAP_URL,
      cMapPacked: true,
      standardFontDataUrl: STANDARD_FONT_DATA_URL,
      useWorkerFetch: false,
      disableFontFace: true,
      useSystemFonts: false
    }
    if (typeof source === 'string') {
      params.url = resolveBackendUrl(source)
    } else {
      params.data = source
    }

    const task = pdfjs.getDocument(params)
    pdfLoadingTask = task
    const doc = await task.promise
    if (generation !== loadGeneration) {
      await task.destroy().catch(() => {})
      return null
    }
    state.setPdfDocument(doc)
    state.setTotalPages(doc.numPages)

    return doc
  }

  const destroy = async () => {
    loadGeneration++
    await cleanupCurrentDocument()
    state.setCurrentScale(1)
    state.clearThumbnails()
    state.clearTableOfContents()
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
