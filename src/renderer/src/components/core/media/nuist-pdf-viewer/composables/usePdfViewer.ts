import * as pdfjs from 'pdfjs-dist'
import { ref, shallowRef } from 'vue'
import type { CursorMode, TocItem, ThumbnailItem } from '../types'
import { useWindowSettingsStore } from '@/store/modules/windowSettings'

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

const globalState = {
  pdfDocument: shallowRef<any>(null),
  currentScale: ref(1),
  pdfContainer: ref<HTMLElement | null>(null),
  totalPages: ref(0),
  currentPage: ref(1),
  jumpToPage: ref(1),
  isInitialLoading: ref(false),
  isEnableTextSelection: ref(true),
  cursorMode: ref<CursorMode>('select'),
  tableOfContents: ref<TocItem[]>([]),
  thumbnails: ref<ThumbnailItem[]>([]),
  renderedPages: new Set<number>()
}

export function usePdfViewer() {
  const pdfDocument = globalState.pdfDocument
  const currentScale = globalState.currentScale
  const pdfContainer = globalState.pdfContainer
  const totalPages = globalState.totalPages
  const currentPage = globalState.currentPage
  const jumpToPage = globalState.jumpToPage
  const isInitialLoading = globalState.isInitialLoading
  const isEnableTextSelection = globalState.isEnableTextSelection
  const cursorMode = globalState.cursorMode
  const tableOfContents = globalState.tableOfContents
  const thumbnails = globalState.thumbnails
  const renderedPages = globalState.renderedPages

  const setCursorMode = (mode: CursorMode) => {
    cursorMode.value = mode
    updateTextSelectionState()
  }

  const updateTextSelectionState = () => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper) return

    const textLayers = viewerWrapper.querySelectorAll('.textLayer')
    textLayers.forEach((textLayer) => {
      const layer = textLayer as HTMLElement
      if (cursorMode.value === 'pan') {
        layer.style.pointerEvents = 'none'
        layer.style.userSelect = 'none'
        layer.classList.add('pointer-events-none')
      } else {
        layer.style.pointerEvents = 'auto'
        layer.style.userSelect = 'text'
        layer.classList.remove('pointer-events-none')
      }
    })
  }

  const clearTableOfContents = () => {
    tableOfContents.value = []
  }

  const clearThumbnails = () => {
    thumbnails.value = []
  }

  const addTableOfContents = (page: number, title: string, level: number) => {
    tableOfContents.value.push({ page, title, level })
  }

  const addThumbnail = (pageNumber: number, dataUrl: string) => {
    thumbnails.value.push({ pageNumber, dataUrl })
  }

  const setCurrentScale = (scale: number) => {
    currentScale.value = scale
  }

  const setPdfContainer = (container: HTMLElement) => {
    pdfContainer.value = container
  }

  const setCurrentPage = (page: number) => {
    currentPage.value = page
  }

  const setPdfDocument = (doc: any) => {
    pdfDocument.value = doc
  }

  const setTotalPages = (total: number) => {
    totalPages.value = total
  }

  const setJumpToPage = (page: number) => {
    jumpToPage.value = page
  }

  const setIsInitialLoading = (loading: boolean) => {
    isInitialLoading.value = loading
  }

  const initPdfDocument = async (source: string | Uint8Array) => {
    isInitialLoading.value = true
    if (pdfDocument.value) {
      try {
        await pdfDocument.value.destroy()
      } catch {
        // ignore destroy errors
      }
      pdfDocument.value = null
      renderedPages.clear()
      totalPages.value = 0
      currentPage.value = 1
      jumpToPage.value = 1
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

    pdfDocument.value = await pdfjs.getDocument(params).promise

    totalPages.value = pdfDocument.value.numPages

    return pdfDocument.value
  }

  const initCursorModeFromSettings = () => {
    try {
      const store = useWindowSettingsStore()
      cursorMode.value = store.pdfDefaultCursorMode as CursorMode
    } catch {
      cursorMode.value = 'select'
    }
  }

  return {
    pdfDocument,
    currentScale,
    pdfContainer,
    totalPages,
    currentPage,
    jumpToPage,
    isInitialLoading,
    isEnableTextSelection,
    cursorMode,
    tableOfContents,
    thumbnails,
    renderedPages,
    setPdfContainer,
    setCurrentScale,
    setPdfDocument,
    setTotalPages,
    initPdfDocument,
    setJumpToPage,
    setCurrentPage,
    setIsInitialLoading,
    clearThumbnails,
    clearTableOfContents,
    addTableOfContents,
    addThumbnail,
    setCursorMode,
    updateTextSelectionState,
    initCursorModeFromSettings
  }
}

export function resetPdfViewerState() {
  const {
    clearThumbnails,
    clearTableOfContents,
    setPdfDocument,
    setTotalPages,
    setCurrentPage,
    setJumpToPage,
    setCurrentScale
  } = usePdfViewer()

  clearThumbnails()
  clearTableOfContents()
  setPdfDocument(null)
  setTotalPages(0)
  setCurrentPage(1)
  setJumpToPage(1)
  setCurrentScale(1)
}
