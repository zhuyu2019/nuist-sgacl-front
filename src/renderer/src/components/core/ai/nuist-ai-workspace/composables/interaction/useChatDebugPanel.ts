import { nextTick, ref, type Ref } from 'vue'

const DEBUG_PANEL_DEFAULT_RATIO = 0.4
const DEBUG_PANEL_MAX_RATIO = 0.7

export function useChatDebugPanel(chatRootRef: Ref<HTMLElement | null>) {
  const debugPanelHeight = ref(300)
  const isDebugResizing = ref(false)
  let cleanupDebugResize: (() => void) | null = null

  const clampDebugPanelHeight = (height: number) => {
    const containerHeight =
      chatRootRef.value?.getBoundingClientRect().height || window.innerHeight || 700
    const minHeight = 180
    const maxHeight = Math.max(
      minHeight,
      Math.min(containerHeight * DEBUG_PANEL_MAX_RATIO, containerHeight - 220)
    )
    return Math.min(maxHeight, Math.max(minHeight, Math.round(height)))
  }

  const resetDebugPanelDefaultHeight = () => {
    const containerHeight =
      chatRootRef.value?.getBoundingClientRect().height || window.innerHeight || 700
    debugPanelHeight.value = clampDebugPanelHeight(containerHeight * DEBUG_PANEL_DEFAULT_RATIO)
  }

  const resetDebugPanelDefaultHeightNextTick = () => {
    nextTick(() => resetDebugPanelDefaultHeight())
  }

  const handleDebugResizeStart = (event: PointerEvent) => {
    event.preventDefault()
    cleanupDebugResize?.()

    const target = event.currentTarget as HTMLElement | null
    target?.setPointerCapture?.(event.pointerId)
    isDebugResizing.value = true

    const startY = event.clientY
    const startHeight = debugPanelHeight.value
    let ended = false

    const handleMove = (moveEvent: PointerEvent) => {
      debugPanelHeight.value = clampDebugPanelHeight(startHeight + startY - moveEvent.clientY)
    }

    const handleEnd = () => {
      if (ended) return
      ended = true
      isDebugResizing.value = false
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleEnd)
      window.removeEventListener('pointercancel', handleEnd)
      target?.removeEventListener('lostpointercapture', handleEnd)
      if (target?.hasPointerCapture?.(event.pointerId)) {
        target.releasePointerCapture(event.pointerId)
      }
      cleanupDebugResize = null
    }

    cleanupDebugResize = handleEnd
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleEnd)
    window.addEventListener('pointercancel', handleEnd)
    target?.addEventListener('lostpointercapture', handleEnd)
  }

  const cleanupDebugPanel = () => {
    cleanupDebugResize?.()
    cleanupDebugResize = null
  }

  return {
    debugPanelHeight,
    isDebugResizing,
    handleDebugResizeStart,
    resetDebugPanelDefaultHeight,
    resetDebugPanelDefaultHeightNextTick,
    cleanupDebugPanel
  }
}
