import { usePdfState } from '../core/usePdfState'

export function usePdfScroll() {
  const {
    pdfContainer,
    totalPages,
    currentPage,
    jumpToPage: jumpToPageRef,
    setCurrentPage,
    setJumpToPage
  } = usePdfState()

  const isResizing = ref(false)
  let scrollThrottleTimer: number | null = null
  let lastScrollTime = 0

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
    bindScrollListener,
    updateCurrentPageOnScroll,
    jumpToPage,
    setIsResizing,
    isResizing
  }
}
