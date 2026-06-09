import { nextTick, ref, type Ref } from 'vue'

export function useAiWorkspaceResize(
  containerRef: Ref<HTMLElement | null>,
  ghostRef: Ref<HTMLElement | null>,
  emitResize: (delta: number) => void
) {
  const isDragging = ref(false)
  const isHovering = ref(false)
  let rafId: number | null = null

  const startResize = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()

    const startX = event.clientX
    const containerRect = containerRef.value?.getBoundingClientRect()
    if (!containerRect) return

    isDragging.value = true

    nextTick(() => {
      if (!ghostRef.value) return
      ghostRef.value.style.top = `${containerRect.top}px`
      ghostRef.value.style.height = `${containerRect.height}px`
      ghostRef.value.style.left = `${containerRect.left}px`
      ghostRef.value.style.width = `${containerRect.width}px`
    })

    const onResize = (moveEvent: MouseEvent) => {
      if (rafId) cancelAnimationFrame(rafId)

      rafId = requestAnimationFrame(() => {
        if (!ghostRef.value) return

        const deltaX = startX - moveEvent.clientX
        const windowWidth = window.innerWidth
        const maxWidth = windowWidth * 0.5
        const minWidth = windowWidth * 0.2
        const newWidth = Math.min(maxWidth, Math.max(minWidth, containerRect.width + deltaX))

        ghostRef.value.style.width = `${newWidth}px`
        ghostRef.value.style.left = `${containerRect.right - newWidth}px`
      })
    }

    const stopResize = (upEvent: MouseEvent) => {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = null

      const deltaX = startX - upEvent.clientX
      emitResize((deltaX / window.innerWidth) * 100)

      isDragging.value = false
      document.removeEventListener('mousemove', onResize)
      document.removeEventListener('mouseup', stopResize)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.addEventListener('mousemove', onResize)
    document.addEventListener('mouseup', stopResize)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  const cleanupResize = () => {
    if (rafId) cancelAnimationFrame(rafId)
    rafId = null
    isDragging.value = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }

  return {
    isDragging,
    isHovering,
    startResize,
    cleanupResize
  }
}
