import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

export interface EditImageInfo {
  url: string
  alt: string
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
  rawText: string
}

export function useImageEditing(
  content: import('vue').WritableComputedRef<string>,
  editorRef: import('vue').Ref<any>
) {
  const imageDialogVisible = ref(false)
  const editImageInfo = ref<EditImageInfo | null>(null)

  watch(imageDialogVisible, (val) => {
    if (!val) {
      editImageInfo.value = null
    }
  })

  const handleInsertImage = (html: string) => {
    editorRef.value?.insertText(html)
  }

  const handleEditImage = (info: EditImageInfo) => {
    editImageInfo.value = info
    imageDialogVisible.value = true
  }

  const handleUpdateImage = (rawText: string, newHtml: string) => {
    if (editorRef.value?.updateCurrentImage?.(newHtml)) {
      editImageInfo.value = null
      return
    }

    let target = rawText

    if (!target && editImageInfo.value) {
      const url = editImageInfo.value.url
      const baseUrl =
        import.meta.env.VITE_API_PROXY_URL ||
        import.meta.env.VITE_API_URL ||
        'http://47.117.90.125:8090'
      const c = content.value

      const scan = (pattern: RegExp, urlIdx: number): string | null => {
        const matches = c.match(pattern)
        if (!matches) return null
        for (const m of matches) {
          const parts = m.match(pattern)
          const mUrl = parts?.[urlIdx]
          if (
            mUrl &&
            (mUrl === url || mUrl === url.slice(baseUrl.length) || url.startsWith(mUrl))
          ) {
            return m
          }
        }
        return null
      }

      target =
        scan(/!\[.*?\]\(([^)]+)\)/, 1) || scan(/<img[^>]*src=["']([^"']+)["'][^>]*>/i, 1) || ''
    }

    if (!target) {
      ElMessage.warning('未找到原图片代码，已生成新的 HTML 图片标签')
      editorRef.value?.insertText(newHtml)
      editImageInfo.value = null
      return
    }

    const newContent = content.value.replace(target, newHtml)
    content.value = newContent
    editImageInfo.value = null
  }

  return {
    imageDialogVisible,
    editImageInfo,
    handleInsertImage,
    handleEditImage,
    handleUpdateImage
  }
}
