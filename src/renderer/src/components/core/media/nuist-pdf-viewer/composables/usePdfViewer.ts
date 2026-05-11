import { usePdfState } from './core/usePdfState'
import { usePdfDocument } from './core/usePdfDocument'
import { usePdfCursor } from './interaction/usePdfCursor'
import { usePdfZoom } from './interaction/usePdfZoom'
import { usePdfScroll } from './interaction/usePdfScroll'
import { usePdfPan } from './interaction/usePdfPan'

export function usePdfViewer() {
  const state = usePdfState()
  const doc = usePdfDocument()
  const cursor = usePdfCursor()
  const zoom = usePdfZoom()
  const scroll = usePdfScroll()
  const pan = usePdfPan()

  const initPdfDocument = (source: string | Uint8Array) => doc.load(source)

  const bindAllListeners = (viewerWrapper: HTMLElement) => {
    zoom.bindWheelScaleListener(viewerWrapper)
    scroll.bindScrollListener(viewerWrapper)
    pan.bindDragListener(viewerWrapper)
    cursor.updateViewerCursor()
  }

  const unbindAllListeners = () => {
    zoom.removeWheelListener()
    scroll.setIsResizing(false)
  }

  return {
    pdfDocument: state.pdfDocument,
    currentScale: state.currentScale,
    pdfContainer: state.pdfContainer,
    totalPages: state.totalPages,
    currentPage: state.currentPage,
    jumpToPage: state.jumpToPage,
    isInitialLoading: state.isInitialLoading,
    isEnableTextSelection: state.isEnableTextSelection,
    cursorMode: state.cursorMode,
    drawingTool: state.drawingTool,
    tableOfContents: state.tableOfContents,
    thumbnails: state.thumbnails,
    renderedPages: state.renderedPages,
    setPdfContainer: state.setPdfContainer,
    setCurrentScale: state.setCurrentScale,
    setPdfDocument: state.setPdfDocument,
    setTotalPages: state.setTotalPages,
    initPdfDocument,
    setJumpToPage: state.setJumpToPage,
    setCurrentPage: state.setCurrentPage,
    setIsInitialLoading: state.setIsInitialLoading,
    clearThumbnails: state.clearThumbnails,
    clearTableOfContents: state.clearTableOfContents,
    addTableOfContents: state.addTableOfContents,
    addThumbnail: state.addThumbnail,
    setCursorMode: cursor.setCursorMode,
    setDrawingTool: cursor.setDrawingTool,
    setPanMode: cursor.setPanMode,
    setSelectMode: cursor.setSelectMode,
    updateTextSelectionState: cursor.updateTextSelectionState,
    updateViewerCursor: cursor.updateViewerCursor,
    initCursorModeFromSettings: cursor.initCursorModeFromSettings,
    zoomIn: zoom.zoomIn,
    zoomOut: zoom.zoomOut,
    resetScale: zoom.resetScale,
    handleScaleChange: zoom.handleScaleChange,
    quickScaleUpdate: zoom.quickScaleUpdate,
    jumpToPageFn: scroll.jumpToPage,
    setIsResizing: scroll.setIsResizing,
    bindAllListeners,
    unbindAllListeners
  }
}

export function resetPdfViewerState() {
  const doc = usePdfDocument()

  doc.destroy()
}
