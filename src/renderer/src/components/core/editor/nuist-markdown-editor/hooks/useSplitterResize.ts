import { ref } from 'vue'

export function useSplitterResize(containerRef: import('vue').Ref<HTMLElement | undefined>) {
  const editorWidth = ref(50)
  const isDragging = ref(false)

  const startResize = (e: MouseEvent) => {
    e.preventDefault()
    isDragging.value = true

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!containerRef.value) return
      const containerRect = containerRef.value.getBoundingClientRect()
      const newWidth = ((moveEvent.clientX - containerRect.left) / containerRect.width) * 100
      editorWidth.value = Math.min(80, Math.max(20, newWidth))
    }

    const handleMouseUp = () => {
      isDragging.value = false
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  return { editorWidth, isDragging, startResize }
}
