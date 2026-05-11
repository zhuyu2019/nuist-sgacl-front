import { reactive, ref, shallowRef } from 'vue'
import type { CursorMode, DrawingTool, ThumbnailItem, TocItem } from '../../types'

const pdfDocument = shallowRef<any>(null)
const currentScale = ref(1)
const pdfContainer = ref<HTMLElement | null>(null)
const totalPages = ref(0)
const currentPage = ref(1)
const jumpToPage = ref(1)
const isInitialLoading = ref(false)
const isEnableTextSelection = ref(true)
const cursorMode = ref<CursorMode>('select')
const drawingTool = ref<DrawingTool>('select')
const tableOfContents = ref<TocItem[]>([])
const thumbnails = ref<ThumbnailItem[]>([])
const renderedPages = reactive(new Set<number>())

export function usePdfState() {
  const setPdfDocument = (doc: any) => {
    pdfDocument.value = doc
  }

  const setCurrentScale = (scale: number) => {
    currentScale.value = scale
  }

  const setPdfContainer = (container: HTMLElement) => {
    pdfContainer.value = container
  }

  const setTotalPages = (total: number) => {
    totalPages.value = total
  }

  const setCurrentPage = (page: number) => {
    currentPage.value = page
  }

  const setJumpToPage = (page: number) => {
    jumpToPage.value = page
  }

  const setIsInitialLoading = (loading: boolean) => {
    isInitialLoading.value = loading
  }

  const setCursorMode = (mode: CursorMode) => {
    cursorMode.value = mode
  }

  const setDrawingTool = (tool: DrawingTool) => {
    drawingTool.value = tool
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
    drawingTool,
    tableOfContents,
    thumbnails,
    renderedPages,
    setPdfDocument,
    setCurrentScale,
    setPdfContainer,
    setTotalPages,
    setCurrentPage,
    setJumpToPage,
    setIsInitialLoading,
    setCursorMode,
    setDrawingTool,
    clearTableOfContents,
    clearThumbnails,
    addTableOfContents,
    addThumbnail
  }
}
