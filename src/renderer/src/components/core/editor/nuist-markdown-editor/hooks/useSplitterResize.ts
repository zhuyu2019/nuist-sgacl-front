import { ref } from 'vue'

export function useSplitterResize(containerRef: import('vue').Ref<HTMLElement | undefined>) {
  const editorWidth = ref(50)
  const isDragging = ref(false)

  const startResize = (e: MouseEvent) => {
    e.preventDefault()
    isDragging.value = true

    const startX = e.clientX
    const startWidth = editorWidth.value

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!containerRef.value) return
      const containerRect = containerRef.value.getBoundingClientRect()
      const deltaX = moveEvent.clientX - startX
      const deltaPercent = (deltaX / containerRect.width) * 100
      editorWidth.value = Math.min(80, Math.max(20, startWidth + deltaPercent))
    }

    const handleMouseUp = () => {
      isDragging.value = false
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  return { editorWidth, isDragging, startResize }
}
