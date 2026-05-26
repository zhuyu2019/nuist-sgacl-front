import { ref } from 'vue'
import { usePdfState } from '../core/usePdfState'
import { usePdfRender } from '../usePdfRender'
import { usePdfEvents } from '../usePdfEvents'

export const SCALE = {
  MIN: 0.5,
  MAX: 3.0,
  STEP: 0.1,
  DEFAULT: 1.0
}

export const THROTTLE_DELAY = {
  NORMAL: 50,
  WHEEL: 300
}

export function usePdfZoom() {
  const { pdfContainer, currentScale } = usePdfState()
  const { updateAllPlaceholders, updateAllPages, updateCanvasesSizeOnly } = usePdfRender()

  const lastRenderedScale = ref(currentScale.value)
  let scaleThrottleTimer: number | null = null

  const getViewerWrapper = () => {
    return pdfContainer.value?.closest('.pdf-viewer-wrapper') as HTMLElement | null
  }

  const getZoomAnchor = (clientX?: number, clientY?: number) => {
    const wrapper = getViewerWrapper()
    if (!wrapper) return null

    const rect = wrapper.getBoundingClientRect()
    const anchorX = clientX ?? rect.left + rect.width / 2
    const anchorY = clientY ?? rect.top + rect.height / 2

    return {
      wrapper,
      ratioX: (wrapper.scrollLeft + anchorX - rect.left) / currentScale.value,
      ratioY: (wrapper.scrollTop + anchorY - rect.top) / currentScale.value,
      offsetX: anchorX - rect.left,
      offsetY: anchorY - rect.top
    }
  }

  const restoreZoomAnchor = (
    anchor: ReturnType<typeof getZoomAnchor>,
    behavior: ScrollBehavior = 'auto'
  ) => {
    if (!anchor) return

    const nextLeft = anchor.ratioX * currentScale.value - anchor.offsetX
    const nextTop = anchor.ratioY * currentScale.value - anchor.offsetY

    anchor.wrapper.scrollTo({
      left: Math.max(0, nextLeft),
      top: Math.max(0, nextTop),
      behavior
    })
  }

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const clearSelection = () => {
    const selection = window.getSelection()
    if (!selection) return
    selection.removeAllRanges()
  }

  const zoomIn = () => {
    clearSelection()
    const anchor = getZoomAnchor()
    const newScale = Math.min(currentScale.value + SCALE.STEP, SCALE.MAX)
    currentScale.value = parseFloat(newScale.toFixed(3))
    handleScaleChange(false, anchor)
  }

  const zoomOut = () => {
    clearSelection()
    const anchor = getZoomAnchor()
    const newScale = Math.max(currentScale.value - SCALE.STEP, SCALE.MIN)
    currentScale.value = parseFloat(newScale.toFixed(3))
    handleScaleChange(false, anchor)
  }

  const resetScale = () => {
    clearSelection()
    const anchor = getZoomAnchor()
    currentScale.value = SCALE.DEFAULT
    handleScaleChange(false, anchor)
  }

  const quickScaleUpdate = (anchor: ReturnType<typeof getZoomAnchor> = null) => {
    if (!pdfContainer.value) return
    updateAllPlaceholders()
    updateCanvasesSizeOnly()
    restoreZoomAnchor(anchor)
  }

  const handleScaleChange = (
    useWheelDelay = false,
    anchor: ReturnType<typeof getZoomAnchor> = getZoomAnchor()
  ) => {
    if (!pdfContainer.value) return

    updateAllPlaceholders()
    updateCanvasesSizeOnly()
    restoreZoomAnchor(anchor)

    if (scaleThrottleTimer) {
      clearTimeout(scaleThrottleTimer)
    }

    const delay = useWheelDelay ? THROTTLE_DELAY.WHEEL : THROTTLE_DELAY.NORMAL
    scaleThrottleTimer = window.setTimeout(async () => {
      if (currentScale.value !== lastRenderedScale.value) {
        await updateAllPages()
        restoreZoomAnchor(anchor)
        lastRenderedScale.value = currentScale.value
        const events = usePdfEvents()
        events.emit('scale:changed', { scale: currentScale.value })
      }
    }, delay)
  }

  let handleWheel: ((e: WheelEvent) => void) | null = null

  const bindWheelScaleListener = (viewerWrapper: HTMLElement) => {
    handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return

      e.preventDefault()

      const delta = Math.abs(e.deltaY)
      const scaleFactor = delta > 100 ? 0.2 : delta > 50 ? 0.1 : 0.05

      let newScale: number
      if (e.deltaY < 0) {
        newScale = Math.min(currentScale.value + scaleFactor, SCALE.MAX)
      } else {
        newScale = Math.max(currentScale.value - scaleFactor, SCALE.MIN)
      }

      clearSelection()
      const anchor = getZoomAnchor(e.clientX, e.clientY)
      currentScale.value = parseFloat(newScale.toFixed(3))

      updateAllPlaceholders()
      updateCanvasesSizeOnly()
      restoreZoomAnchor(anchor)

      if (scaleThrottleTimer) {
        clearTimeout(scaleThrottleTimer)
      }

      scaleThrottleTimer = window.setTimeout(async () => {
        if (currentScale.value !== lastRenderedScale.value) {
          await updateAllPages()
          restoreZoomAnchor(anchor)
          lastRenderedScale.value = currentScale.value
          const events = usePdfEvents()
          events.emit('scale:changed', { scale: currentScale.value })
        }
      }, THROTTLE_DELAY.WHEEL)
    }

    viewerWrapper.addEventListener('wheel', handleWheel, { passive: false })
  }

  const removeWheelListener = () => {
    const viewerWrapper = getViewerWrapper()
    if (viewerWrapper && handleWheel) {
      viewerWrapper.removeEventListener('wheel', handleWheel)
      handleWheel = null
    }
  }

  return {
    zoomIn,
    zoomOut,
    resetScale,
    quickScaleUpdate,
    handleScaleChange,
    bindWheelScaleListener,
    removeWheelListener,
    handleWheel
  }
}
