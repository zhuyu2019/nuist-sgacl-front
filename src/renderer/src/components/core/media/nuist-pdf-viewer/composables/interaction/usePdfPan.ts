import { usePdfState } from '../core/usePdfState'
import { usePdfCursor } from './usePdfCursor'

export function usePdfPan() {
  const { cursorMode, drawingTool } = usePdfState()

  const isDragging = ref(false)
  let dragStartX = 0
  let dragStartY = 0
  let dragScrollLeft = 0
  let dragScrollTop = 0

  const bindDragListener = (viewerWrapper: HTMLElement) => {
    viewerWrapper.addEventListener('mousedown', (e: MouseEvent) => {
      if (cursorMode.value !== 'pan') return
      const { drawingTool } = usePdfState()
      const isDrawingTool = drawingTool.value !== 'select'
      if (isDrawingTool) {
        if (e.button !== 2) return
      } else {
        if (e.button !== 0) return
      }

      isDragging.value = true
      dragStartX = e.pageX - viewerWrapper.offsetLeft
      dragStartY = e.pageY - viewerWrapper.offsetTop
      dragScrollLeft = viewerWrapper.scrollLeft
      dragScrollTop = viewerWrapper.scrollTop
      cursor.updateViewerCursor(true)
    })

    viewerWrapper.addEventListener('mousemove', (e: MouseEvent) => {
      if (!isDragging.value) return

      e.preventDefault()
      const x = e.pageX - viewerWrapper.offsetLeft
      const y = e.pageY - viewerWrapper.offsetTop
      const walkX = (x - dragStartX) * 2
      const walkY = (y - dragStartY) * 2
      viewerWrapper.scrollLeft = dragScrollLeft - walkX
      viewerWrapper.scrollTop = dragScrollTop - walkY
    })

    const endDrag = () => {
      isDragging.value = false
      cursor.updateViewerCursor(false)
    }

    viewerWrapper.addEventListener('mouseup', endDrag)
    viewerWrapper.addEventListener('mouseleave', endDrag)
  }

  return { isDragging, bindDragListener }
}
