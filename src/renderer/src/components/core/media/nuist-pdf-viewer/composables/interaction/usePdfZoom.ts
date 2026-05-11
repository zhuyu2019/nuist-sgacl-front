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

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const clearSelection = () => {
    const selection = window.getSelection()
    if (!selection) return
    selection.removeAllRanges()
  }

  const zoomIn = () => {
    clearSelection()
    const newScale = Math.min(currentScale.value + SCALE.STEP, SCALE.MAX)
    currentScale.value = parseFloat(newScale.toFixed(3))
    handleScaleChange()
  }

  const zoomOut = () => {
    clearSelection()
    const newScale = Math.max(currentScale.value - SCALE.STEP, SCALE.MIN)
    currentScale.value = parseFloat(newScale.toFixed(3))
    handleScaleChange()
  }

  const resetScale = () => {
    clearSelection()
    currentScale.value = SCALE.DEFAULT
    handleScaleChange()
  }

  const quickScaleUpdate = () => {
    if (!pdfContainer.value) return
    updateAllPlaceholders()
    updateCanvasesSizeOnly()
  }

  const handleScaleChange = (useWheelDelay = false) => {
    if (!pdfContainer.value) return

    updateAllPlaceholders()
    updateCanvasesSizeOnly()

    if (scaleThrottleTimer) {
      clearTimeout(scaleThrottleTimer)
    }

    const delay = useWheelDelay ? THROTTLE_DELAY.WHEEL : THROTTLE_DELAY.NORMAL
    scaleThrottleTimer = window.setTimeout(async () => {
      if (currentScale.value !== lastRenderedScale.value) {
        await updateAllPages()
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
      currentScale.value = parseFloat(newScale.toFixed(3))

      updateAllPlaceholders()
      updateCanvasesSizeOnly()

      if (scaleThrottleTimer) {
        clearTimeout(scaleThrottleTimer)
      }

      scaleThrottleTimer = window.setTimeout(async () => {
        if (currentScale.value !== lastRenderedScale.value) {
          await updateAllPages()
          lastRenderedScale.value = currentScale.value
        }
      }, THROTTLE_DELAY.WHEEL)
    }

    viewerWrapper.addEventListener('wheel', handleWheel, { passive: false })
  }

  const removeWheelListener = () => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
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
