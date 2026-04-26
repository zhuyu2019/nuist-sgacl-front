import { usePdfControls } from './usePdfControls'
import { useTextSelection } from './useTextSelection'

export function usePdfListener() {
  const {
    bindScrollListener,
    bindDragListener,
    bindWheelScaleListener,
    removeHandleWheel,
    updateViewerCursor
  } = usePdfControls()

  const { menuState, showTextMenu, showContextMenu, hideMenu, handleMenuAction } =
    useTextSelection()

  onMounted(() => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper) return

    viewerWrapper.addEventListener('mouseup', () => {
      setTimeout(() => {
        const selection = window.getSelection()
        const selectedText = selection?.toString().trim()

        if (selectedText && selectedText.length > 0) {
          showTextMenu()
        } else {
          hideMenu()
        }
      }, 5)
    })

    viewerWrapper.addEventListener('contextmenu', (e: MouseEvent) => {
      e.preventDefault()
      showContextMenu(e)
    })

    document.addEventListener('mousedown', (e: MouseEvent) => {
      const target = e.target as HTMLElement
      const menu = document.querySelector('.pdf-text-menu')

      if (menu && !menu.contains(target)) {
        hideMenu()
      }
    })

    document.addEventListener('selectionchange', () => {
      const selection = window.getSelection()
      const selectedText = selection?.toString().trim()

      if (!selectedText || selectedText.length === 0) {
        hideMenu()
      }
    })

    viewerWrapper.addEventListener('scroll', () => {
      hideMenu()
    })

    viewerWrapper.addEventListener('dragstart', () => {
      hideMenu()
    })

    bindScrollListener(viewerWrapper)
    bindWheelScaleListener(viewerWrapper)
    bindDragListener(viewerWrapper)

    nextTick(() => {
      updateViewerCursor()
    })
  })

  onUnmounted(() => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper) return

    viewerWrapper.removeEventListener('contextmenu', () => {})
    viewerWrapper.removeEventListener('mouseup', () => {
    })

    removeHandleWheel()
  })

  return {
    menuState,
    handleMenuAction
  }
}
