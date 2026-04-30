import * as monaco from 'monaco-editor'
import { ref } from 'vue'
import { uploadImage } from '@/api/upload'
import { ElMessage } from 'element-plus'

export function useEditorUpload(
  editorInstance: { value: monaco.editor.IStandaloneCodeEditor | null }
) {
  const isDragOver = ref(false)
  const isUploading = ref(false)

  const handleDragOver = (e: DragEvent) => {
    if (e.dataTransfer?.types.includes('Files')) {
      isDragOver.value = true

      if (editorInstance.value) {
        const target = editorInstance.value.getTargetAtClientPoint(e.clientX, e.clientY)
        if (target?.position) {
          editorInstance.value.setPosition(target.position)
        }
      }
    }
  }

  const handleDragLeave = (e: DragEvent) => {
    if (!(e.currentTarget as HTMLElement)?.contains(e.relatedTarget as Node)) {
      isDragOver.value = false
    }
  }

  const handleDrop = async (e: DragEvent) => {
    isDragOver.value = false
    const files = e.dataTransfer?.files
    if (!files || files.length === 0) return

    const imageFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (imageFiles.length === 0) return

    for (const file of imageFiles) {
      await uploadAndInsertImage(file)
    }
  }

  const handlePaste = async (e: ClipboardEvent) => {
    const items = e.clipboardData?.items
    if (!items) return

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault()
        const file = item.getAsFile()
        if (file) {
          await uploadAndInsertImage(file)
        }
        break
      }
    }
  }

  const uploadAndInsertImage = async (file: File) => {
    if (!editorInstance.value) return

    isUploading.value = true

    try {
      const res = await uploadImage(file, 'file')
      if (res.url) {
        const imageUrl = res.url
        const fileName = file.name.replace(/\.[^/.]+$/, '')
        const imageMarkdown = `![${fileName}](${imageUrl})`

        const position = editorInstance.value.getPosition()
        if (position) {
          editorInstance.value.executeEdits('insert-image', [
            {
              range: new monaco.Range(
                position.lineNumber,
                position.column,
                position.lineNumber,
                position.column
              ),
              text: imageMarkdown
            }
          ])
        }
        ElMessage.success('图片上传成功')
      }
    } catch (error) {
      console.error('上传图片失败:', error)
      ElMessage.error('图片上传失败')
    } finally {
      isUploading.value = false
    }
  }

  return { isDragOver, isUploading, handleDragOver, handleDragLeave, handleDrop, handlePaste }
}
