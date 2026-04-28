import { ref, nextTick } from 'vue'
import { usePdfViewer } from './usePdfViewer'
import { usePdfRender } from './usePdfRender'

export function usePdfControls() {
  const {
    pdfContainer,
    currentScale,
    totalPages,
    currentPage,
    jumpToPage: jumpToPageRef,
    cursorMode,
    setCurrentScale,
    setCurrentPage,
    setJumpToPage
  } = usePdfViewer()

  const { updateAllPlaceholders, updateAllPages, updateCanvasesSizeOnly } = usePdfRender()

  const isDragging = ref(false)
  const isResizing = ref(false)
  const lastRenderedScale = ref(currentScale.value)

  let scaleThrottleTimer: number | null = null
  let scrollThrottleTimer: number | null = null
  let lastScrollTime = 0

  let handleWheel: ((e: WheelEvent) => void) | null = null
  let dragStartX = 0
  let dragStartY = 0
  let dragScrollLeft = 0
  let dragScrollTop = 0

  const SCALE = {
    MIN: 0.5,
    MAX: 3.0,
    STEP: 0.1,
    DEFAULT: 1.0
  }

  const THROTTLE_DELAY = {
    NORMAL: 50,
    WHEEL: 300
  }

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const clearSelection = () => {
    const selection = window.getSelection()
    if (!selection) return
    selection.removeAllRanges()
  }

  const zoomIn = () => {
    clearSelection()
    const newScale = Math.min(currentScale.value + SCALE.STEP, SCALE.MAX)
    setCurrentScale(parseFloat(newScale.toFixed(3)))
    handleScaleChange()
  }

  const zoomOut = () => {
    clearSelection()
    const newScale = Math.max(currentScale.value - SCALE.STEP, SCALE.MIN)
    setCurrentScale(parseFloat(newScale.toFixed(3)))
    handleScaleChange()
  }

  const resetScale = () => {
    clearSelection()
    setCurrentScale(SCALE.DEFAULT)
    handleScaleChange()
  }

  const quickScaleUpdate = () => {
    if (!pdfContainer.value) return
    updateAllPlaceholders()
    updateCanvasesSizeOnly()
  }

  const handleScaleChange = (useWheelDelay = false) => {
    if (!pdfContainer.value) return

    if (isResizing.value) {
      return
    }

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
      }
    }, delay)
  }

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
      setCurrentScale(parseFloat(newScale.toFixed(3)))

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

  const setPanMode = () => {
    const { setCursorMode, updateTextSelectionState } = usePdfViewer()
    setCursorMode('pan')
    nextTick(() => {
      updateViewerCursor()
      updateTextSelectionState()
    })
  }

  const setSelectMode = () => {
    const { setCursorMode, updateTextSelectionState } = usePdfViewer()
    setCursorMode('select')
    nextTick(() => {
      updateViewerCursor()
      updateTextSelectionState()
    })
  }

  const updateViewerCursor = (isGrabbing = false) => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper) return

    if (cursorMode.value === 'pan') {
      viewerWrapper.style.cursor = isGrabbing ? 'grabbing' : 'grab'
    } else {
      viewerWrapper.style.cursor = 'default'
    }

    const pdfContainers = viewerWrapper.querySelectorAll('.pdf-container, .textLayer')
    pdfContainers.forEach((el) => {
      const element = el as HTMLElement
      if (cursorMode.value === 'pan') {
        element.style.cursor = isGrabbing ? 'grabbing' : 'grab'
      } else {
        element.style.cursor = 'default'
      }
    })
  }

  const bindDragListener = (viewerWrapper: HTMLElement) => {
    viewerWrapper.addEventListener('mousedown', (e: MouseEvent) => {
      if (cursorMode.value !== 'pan') return
      if (e.button !== 0) return

      isDragging.value = true
      dragStartX = e.pageX - viewerWrapper.offsetLeft
      dragStartY = e.pageY - viewerWrapper.offsetTop
      dragScrollLeft = viewerWrapper.scrollLeft
      dragScrollTop = viewerWrapper.scrollTop
      updateViewerCursor(true)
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
      updateViewerCursor(false)
    }

    viewerWrapper.addEventListener('mouseup', endDrag)
    viewerWrapper.addEventListener('mouseleave', endDrag)
  }

  const bindScrollListener = (viewerWrapper: HTMLElement) => {
    if (!viewerWrapper) return

    viewerWrapper.removeEventListener('scroll', updateCurrentPageOnScroll)
    viewerWrapper.addEventListener('scroll', updateCurrentPageOnScroll)
  }

  const updateCurrentPageOnScroll = () => {
    if (isResizing.value) {
      return
    }

    const now = Date.now()
    const SCROLL_THROTTLE = 200

    if (now - lastScrollTime < SCROLL_THROTTLE) {
      if (!scrollThrottleTimer) {
        scrollThrottleTimer = window.setTimeout(
          () => {
            updateCurrentPageOnScrollImpl()
            scrollThrottleTimer = null
          },
          SCROLL_THROTTLE - (now - lastScrollTime)
        )
      }
      return
    }

    lastScrollTime = now
    updateCurrentPageOnScrollImpl()
  }

  const updateCurrentPageOnScrollImpl = () => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!pdfContainer.value || totalPages.value === 0 || !viewerWrapper) return

    const wrapperTop = viewerWrapper.getBoundingClientRect().top
    const wrapperHeight = viewerWrapper.clientHeight
    let mostVisiblePage = 1
    let maxVisibleArea = 0

    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      const container = pdfContainer.value.querySelector(
        `[data-page-number="${pageNumber}"]`
      ) as HTMLElement
      if (!container) continue

      const rect = container.getBoundingClientRect()

      const overlapTop = Math.max(wrapperTop, rect.top)
      const overlapBottom = Math.min(wrapperTop + wrapperHeight, rect.bottom)
      const overlapHeight = Math.max(0, overlapBottom - overlapTop)
      const overlapArea = overlapHeight * container.offsetWidth

      const pageHeight = rect.bottom - rect.top
      const visiblePercentage = (overlapHeight / pageHeight) * 100

      if (visiblePercentage > 20 && overlapArea > maxVisibleArea) {
        maxVisibleArea = overlapArea
        mostVisiblePage = pageNumber
      }
    }

    if (currentPage.value !== mostVisiblePage) {
      setCurrentPage(mostVisiblePage)
      setJumpToPage(mostVisiblePage)
    }
  }

  const jumpToPage = () => {
    if (!pdfContainer.value || totalPages.value === 0) return

    let targetPage = Math.max(1, Math.min(jumpToPageRef.value, totalPages.value))
    setJumpToPage(targetPage)

    const targetContainer = pdfContainer.value.querySelector(
      `[data-page-number="${targetPage}"]`
    ) as HTMLElement
    if (!targetContainer) return

    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (viewerWrapper) {
      const containerTop = targetContainer.offsetTop
      viewerWrapper.scrollTo({
        top: containerTop - 20,
        behavior: 'smooth'
      })

      setCurrentPage(targetPage)
    }
  }

  const setIsResizing = (value: boolean) => {
    isResizing.value = value
  }

  return {
    zoomIn,
    zoomOut,
    resetScale,
    handleScaleChange,
    quickScaleUpdate,
    jumpToPage,
    setPanMode,
    setSelectMode,
    updateViewerCursor,
    bindScrollListener,
    bindDragListener,
    bindWheelScaleListener,
    pdfScrollListener: bindScrollListener,
    pdfDragListener: bindDragListener,
    pdfWheelScaleListener: bindWheelScaleListener,
    removeHandleWheel: removeWheelListener,
    handleWheel,
    setIsResizing
  }
}
