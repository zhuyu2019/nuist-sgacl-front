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
  emit: (event: string, ...args: any[]) => void,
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

  const handleUpdateImage = (rawText: string, newHtml: string) => {
    let target = rawText

    if (!target && editImageInfo.value) {
      const url = editImageInfo.value.url
      const baseUrl = import.meta.env.VITE_API_PROXY_URL || 'http://localhost:8080'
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

  const handleDeleteImage = (rawText: string) => {
    const newContent = content.value.replace(rawText, '')
    content.value = newContent
  }

  const handleEditImage = (info: {
    url: string
    alt: string
    width?: number
    widthUnit?: 'px' | '%'
    align?: 'left' | 'center' | 'right'
    border?: boolean
    rawText: string
  }) => {
    editImageInfo.value = info
    imageDialogVisible.value = true
  }

  return {
    imageDialogVisible,
    editImageInfo,
    handleInsertImage,
    handleUpdateImage,
    handleDeleteImage,
    handleEditImage
  }
}
