import { nextTick, onUnmounted, type Ref } from 'vue'

export function useChatInputDock(
  chatMainRef: Ref<HTMLElement | null>,
  inputDockRef: Ref<HTMLElement | null>
) {
  let inputDockResizeObserver: ResizeObserver | null = null

  const updateInputDockHeight = () => {
    if (!chatMainRef.value) return
    const height = inputDockRef.value?.offsetHeight ?? 0
    chatMainRef.value.style.setProperty('--ai-chat-input-safe-height', `${height}px`)
  }

  const observeInputDock = () => {
    nextTick(() => {
      updateInputDockHeight()
      if (typeof ResizeObserver !== 'undefined' && inputDockRef.value) {
        inputDockResizeObserver = new ResizeObserver(() => updateInputDockHeight())
        inputDockResizeObserver.observe(inputDockRef.value)
      }
    })
  }

  const cleanupInputDock = () => {
    inputDockResizeObserver?.disconnect()
    inputDockResizeObserver = null
  }

  onUnmounted(cleanupInputDock)

  return {
    updateInputDockHeight,
    observeInputDock,
    cleanupInputDock
  }
}
