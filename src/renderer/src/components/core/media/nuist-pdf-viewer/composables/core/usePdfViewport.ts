import { reactive, ref } from 'vue'
import { usePdfState } from './usePdfState'

const DEFAULT_PAGE_WIDTH = 810
const DEFAULT_PAGE_HEIGHT = 1144

const pageDimensions = reactive(new Map<number, { width: number; height: number }>())

export function usePdfViewport() {
  const { pdfContainer, currentScale, renderedPages } = usePdfState()

  const dpr = ref(window.devicePixelRatio || 1)

  const updateAllPlaceholders = () => {
    if (!pdfContainer.value) return

    const placeholders = pdfContainer.value.querySelectorAll('.pdf-placeholder')
    placeholders.forEach((placeholder) => {
      const ph = placeholder as HTMLElement
      ph.style.width = `${Math.round(DEFAULT_PAGE_WIDTH * currentScale.value)}px`
      ph.style.height = `${Math.round(DEFAULT_PAGE_HEIGHT * currentScale.value)}px`
    })
  }

  const updateCanvasCssSizes = () => {
    if (!pdfContainer.value) return

    renderedPages.forEach((pageNumber) => {
      const baseDim = pageDimensions.get(pageNumber)
      if (!baseDim) return

      const container = pdfContainer.value?.querySelector(
        `[data-page-number="${pageNumber}"]`
      ) as HTMLElement
      if (!container) return

      const canvas = container.querySelector('canvas.pdf-page') as HTMLCanvasElement
      if (!canvas) return

      const w = Math.round(baseDim.width * currentScale.value)
      const h = Math.round(baseDim.height * currentScale.value)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    })
  }

  const cachePageDimensions = (pageNumber: number, page: any) => {
    const viewport = page.getViewport({ scale: 1 })
    pageDimensions.set(pageNumber, {
      width: viewport.width,
      height: viewport.height
    })
  }

  const getPageHeight = (pageNumber: number): number => {
    const baseDim = pageDimensions.get(pageNumber)
    if (baseDim) {
      return Math.round(baseDim.height * currentScale.value)
    }
    return Math.round(DEFAULT_PAGE_HEIGHT * currentScale.value)
  }

  const getPageWidth = (pageNumber: number): number => {
    const baseDim = pageDimensions.get(pageNumber)
    if (baseDim) {
      return Math.round(baseDim.width * currentScale.value)
    }
    return Math.round(DEFAULT_PAGE_WIDTH * currentScale.value)
  }

  const getVisiblePageRange = (): { start: number; end: number } => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper || !pdfContainer.value) return { start: 1, end: 1 }

    const wrapperRect = viewerWrapper.getBoundingClientRect()
    const totalPages = usePdfState().totalPages.value

    let start = totalPages + 1
    let end = 0

    for (let p = 1; p <= totalPages; p++) {
      const container = pdfContainer.value.querySelector(`[data-page-number="${p}"]`) as HTMLElement
      if (!container) continue

      const rect = container.getBoundingClientRect()
      const isVisible = rect.bottom > wrapperRect.top && rect.top < wrapperRect.bottom

      if (isVisible) {
        if (p < start) start = p
        if (p > end) end = p
      }
    }

    if (end === 0) {
      return { start: 1, end: Math.min(totalPages, 1) }
    }

    return { start, end }
  }

  const pixelToNormalized = (px: number, py: number, pageNumber: number) => {
    const w = getPageWidth(pageNumber)
    const h = getPageHeight(pageNumber)
    return {
      x: w > 0 ? px / w : 0,
      y: h > 0 ? py / h : 0
    }
  }

  const normalizedToPixel = (nx: number, ny: number, pageNumber: number) => {
    return {
      x: nx * getPageWidth(pageNumber),
      y: ny * getPageHeight(pageNumber)
    }
  }

  const clearPageDimensions = () => {
    pageDimensions.clear()
  }

  return {
    dpr,
    DEFAULT_PAGE_WIDTH,
    DEFAULT_PAGE_HEIGHT,
    updateAllPlaceholders,
    updateCanvasCssSizes,
    cachePageDimensions,
    getPageHeight,
    getPageWidth,
    getVisiblePageRange,
    pixelToNormalized,
    normalizedToPixel,
    clearPageDimensions
  }
}
