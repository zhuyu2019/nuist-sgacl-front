import { ref } from 'vue'

export function useScrollSync(
  previewRef: import('vue').Ref<any>,
  editorRef: import('vue').Ref<any>,
  outlinePanelRef: import('vue').Ref<any>,
  showOutline: import('vue').Ref<boolean>,
  syncScroll: import('vue').Ref<boolean>
) {
  const isScrolling = ref(false)

  const handleEditorScroll = (scrollTop: number, scrollHeight: number, firstVisibleLine?: number) => {
    if (firstVisibleLine !== undefined && showOutline.value) {
      outlinePanelRef.value?.setActiveByLine(firstVisibleLine)
    }

    if (!syncScroll.value) return
    if (isScrolling.value) return
    if (scrollHeight <= 0) return
    isScrolling.value = true

    const ratio = scrollTop / scrollHeight
    previewRef.value?.setScrollRatio(ratio)

    requestAnimationFrame(() => {
      isScrolling.value = false
    })
  }

  const handlePreviewScroll = (scrollTop: number, scrollHeight: number) => {
    if (!syncScroll.value) return
    if (isScrolling.value) return
    if (scrollHeight <= 0) return
    isScrolling.value = true

    const ratio = scrollTop / scrollHeight
    editorRef.value?.setScrollRatio(ratio)

    requestAnimationFrame(() => {
      isScrolling.value = false
    })
  }

  return { isScrolling, handleEditorScroll, handlePreviewScroll }
}
