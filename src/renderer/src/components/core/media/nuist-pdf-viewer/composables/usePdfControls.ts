import { usePdfZoom } from './interaction/usePdfZoom'
import { usePdfScroll } from './interaction/usePdfScroll'
import { usePdfPan } from './interaction/usePdfPan'
import { usePdfCursor } from './interaction/usePdfCursor'

export function usePdfControls() {
  const zoom = usePdfZoom()
  const scroll = usePdfScroll()
  const pan = usePdfPan()
  const cursor = usePdfCursor()

  return {
    zoomIn: zoom.zoomIn,
    zoomOut: zoom.zoomOut,
    resetScale: zoom.resetScale,
    handleScaleChange: zoom.handleScaleChange,
    quickScaleUpdate: zoom.quickScaleUpdate,
    jumpToPage: scroll.jumpToPage,
    setPanMode: cursor.setPanMode,
    setSelectMode: cursor.setSelectMode,
    setDrawingTool: cursor.setDrawingTool,
    drawingTool: cursor.drawingTool,
    updateViewerCursor: cursor.updateViewerCursor,
    bindScrollListener: scroll.bindScrollListener,
    bindDragListener: pan.bindDragListener,
    bindWheelScaleListener: zoom.bindWheelScaleListener,
    pdfScrollListener: scroll.bindScrollListener,
    pdfDragListener: pan.bindDragListener,
    pdfWheelScaleListener: zoom.bindWheelScaleListener,
    removeHandleWheel: zoom.removeWheelListener,
    handleWheel: zoom.handleWheel,
    setIsResizing: scroll.setIsResizing
  }
}
