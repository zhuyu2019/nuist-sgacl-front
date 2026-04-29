<template>
  <div
    ref="editorContainer"
    class="editor-container"
    @dragover.prevent="handleDragOver"
    @dragleave.prevent="handleDragLeave"
    @drop.prevent="handleDrop"
    :class="{ 'drag-over': isDragOver }"
  >
    <div v-if="isUploading" class="upload-overlay">
      <ElIcon class="is-loading" :size="32">
        <Loading />
      </ElIcon>
      <span>上传中...</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { Loading } from '@element-plus/icons-vue'
import { uploadImage } from '@/api/upload'

interface Props {
  content?: string
}

interface Emits {
  (e: 'update:content', value: string): void
  (e: 'scroll', scrollTop: number, scrollHeight: number): void
}

const props = withDefaults(defineProps<Props>(), {
  content: ''
})

const emit = defineEmits<Emits>()

const editorContainer = ref<HTMLElement>()
let editorInstance: monaco.editor.IStandaloneCodeEditor | null = null

const isDragOver = ref(false)
const isUploading = ref(false)

self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker()
  }
}

const createEditor = () => {
  if (!editorContainer.value || editorInstance) return

  editorInstance = monaco.editor.create(editorContainer.value, {
    value: props.content,
    language: 'markdown',
    theme: 'vs',
    fontSize: 14,
    fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
    lineNumbers: 'on',
    minimap: { enabled: false },
    overviewRulerLanes: 0,
    hideCursorInOverviewRuler: true,
    overviewRulerBorder: false,
    wordWrap: 'on',
    scrollBeyondLastLine: false,
    automaticLayout: true,
    tabSize: 4,
    insertSpaces: true,
    renderLineHighlight: 'all',
    cursorBlinking: 'smooth',
    smoothScrolling: true,
    padding: { top: 16, bottom: 16 },
    lineHeight: 24,
    folding: true,
    foldingHighlight: true,
    showFoldingControls: 'mouseover',
    matchBrackets: 'always',
    bracketPairColorization: { enabled: true },
    guides: {
      indentation: true,
      bracketPairs: true
    },
    quickSuggestions: false,
    suggestOnTriggerCharacters: false,
    acceptSuggestionOnEnter: 'off',
    wordBasedSuggestions: 'off'
  })

  editorInstance.onDidChangeModelContent(() => {
    const value = editorInstance?.getValue() || ''
    emit('update:content', value)
  })

  editorInstance.onDidScrollChange(() => {
    if (!editorInstance) return
    const scrollTop = editorInstance.getScrollTop()
    const scrollHeight =
      editorInstance.getScrollHeight() - editorInstance.getLayoutInfo().height
    emit('scroll', scrollTop, scrollHeight)
  })

  editorInstance.onKeyDown((e) => {
    if (!editorInstance) return

    if (e.keyCode === monaco.KeyCode.Tab) {
      const selection = editorInstance.getSelection()
      if (!selection) return

      const model = editorInstance.getModel()
      if (!model) return

      const lineNumber = selection.startLineNumber
      const lineContent = model.getLineContent(lineNumber)
      const listMatch = lineContent.match(/^(\s*)([-*+]|\d+\.)\s/)

      if (listMatch) {
        e.preventDefault()
        e.stopPropagation()

        const indent = listMatch[1]
        const marker = listMatch[2]
        const isOrdered = /^\d+\.$/.test(marker)
        const newMarker = isOrdered ? '1.' : marker

        editorInstance.executeEdits('tab-indent', [
          {
            range: new monaco.Range(lineNumber, 1, lineNumber, listMatch[0].length),
            text: indent + '    ' + newMarker + ' '
          }
        ])
      }
    }

    if (e.keyCode === monaco.KeyCode.Tab && e.shiftKey) {
      const selection = editorInstance.getSelection()
      if (!selection) return

      const model = editorInstance.getModel()
      if (!model) return

      const lineNumber = selection.startLineNumber
      const lineContent = model.getLineContent(lineNumber)
      const listMatch = lineContent.match(/^(\s+)([-*+]|\d+\.)\s/)

      if (listMatch) {
        e.preventDefault()
        e.stopPropagation()

        const indent = listMatch[1]
        const marker = listMatch[2]
        const isOrdered = /^\d+\.$/.test(marker)
        const newMarker = isOrdered ? '1.' : marker
        const newIndent = indent.length >= 4 ? indent.slice(4) : ''

        editorInstance.executeEdits('shift-tab-outdent', [
          {
            range: new monaco.Range(lineNumber, 1, lineNumber, listMatch[0].length),
            text: newIndent + newMarker + ' '
          }
        ])
      }
    }

    if (e.keyCode === monaco.KeyCode.Enter) {
      const selection = editorInstance.getSelection()
      if (!selection) return

      const model = editorInstance.getModel()
      if (!model) return

      const lineNumber = selection.startLineNumber
      const lineContent = model.getLineContent(lineNumber)
      const listMatch = lineContent.match(/^(\s*)([-*+]|\d+\.)\s(.*)$/)

      if (listMatch) {
        e.preventDefault()
        e.stopPropagation()

        const indent = listMatch[1]
        const marker = listMatch[2]
        const content = listMatch[3].trim()

        if (content === '') {
          const newIndent = indent.length >= 4 ? indent.slice(4) : ''
          editorInstance.executeEdits('enter-exit-list', [
            {
              range: new monaco.Range(lineNumber, 1, lineNumber, lineContent.length + 1),
              text: newIndent
            }
          ])
          return
        }

        let newMarker = marker
        const isOrdered = /^\d+\.$/.test(marker)
        if (isOrdered) {
          const num = parseInt(marker, 10)
          newMarker = String(num + 1) + '.'
        }

        const position = selection.getStartPosition()
        editorInstance.executeEdits('enter-new-list-item', [
          {
            range: new monaco.Range(
              position.lineNumber,
              position.column,
              position.lineNumber,
              position.column
            ),
            text: '\n' + indent + newMarker + ' '
          }
        ])
      }
    }
  })

  editorContainer.value.addEventListener('paste', handlePaste)
}

const handleDragOver = (e: DragEvent) => {
  if (e.dataTransfer?.types.includes('Files')) {
    isDragOver.value = true

    if (editorInstance) {
      const rect = editorContainer.value?.getBoundingClientRect()
      if (rect) {
        const x = e.clientX - rect.left
        const y = e.clientY - rect.top
        const target = editorInstance.getTargetAtClientPoint(e.clientX, e.clientY)
        if (target?.position) {
          editorInstance.setPosition(target.position)
        }
      }
    }
  }
}

const handleDragLeave = (e: DragEvent) => {
  if (!editorContainer.value?.contains(e.relatedTarget as Node)) {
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
  if (!editorInstance) return

  isUploading.value = true

  try {
    const res = await uploadImage(file, 'file')
    if (res.url) {
      const imageUrl = res.url
      const fileName = file.name.replace(/\.[^/.]+$/, '')
      const imageMarkdown = `![${fileName}](${imageUrl})`

      const position = editorInstance.getPosition()
      if (position) {
        editorInstance.executeEdits('insert-image', [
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

const insertText = (text: string) => {
  if (!editorInstance) return

  const position = editorInstance.getPosition()
  if (position) {
    editorInstance.executeEdits('insert-text', [
      {
        range: new monaco.Range(
          position.lineNumber,
          position.column,
          position.lineNumber,
          position.column
        ),
        text
      }
    ])
    editorInstance.focus()
  }
}

const insertImage = (url: string, alt: string = '') => {
  insertText(`![${alt}](${url})`)
}

const wrapText = (before: string, after: string) => {
  if (!editorInstance) return

  const selection = editorInstance.getSelection()
  const model = editorInstance.getModel()
  if (!model || !selection) return

  if (selection.isEmpty()) {
    const pos = selection.getStartPosition()
    editorInstance.executeEdits('wrap-text', [
      {
        range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
        text: before + after
      }
    ])
    editorInstance.setPosition(new monaco.Position(pos.lineNumber, pos.column + before.length))
  } else {
    const selectedText = model.getValueInRange(selection)
    editorInstance.executeEdits('wrap-text', [
      {
        range: selection,
        text: before + selectedText + after
      }
    ])
    const endCol = selection.startColumn + (before + selectedText + after).length
    editorInstance.setPosition(new monaco.Position(selection.endLineNumber, endCol))
  }
  editorInstance.focus()
}

const insertLinePrefix = (prefix: string) => {
  if (!editorInstance) return

  const position = editorInstance.getPosition()
  const model = editorInstance.getModel()
  if (!model || !position) return

  const lineNumber = position.lineNumber
  const lineContent = model.getLineContent(lineNumber)

  const headingMatch = lineContent.match(/^(#{1,6})\s/)
  if (headingMatch) {
    const oldPrefix = headingMatch[1] + ' '
    editorInstance.executeEdits('insert-line-prefix', [
      {
        range: new monaco.Range(lineNumber, 1, lineNumber, oldPrefix.length + 1),
        text: prefix
      }
    ])
  } else {
    editorInstance.executeEdits('insert-line-prefix', [
      {
        range: new monaco.Range(lineNumber, 1, lineNumber, 1),
        text: prefix
      }
    ])
  }
  editorInstance.focus()
}

const destroyEditor = () => {
  if (editorContainer.value) {
    editorContainer.value.removeEventListener('paste', handlePaste)
  }
  if (editorInstance) {
    editorInstance.dispose()
    editorInstance = null
  }
}

const setContent = (newContent: string) => {
  if (!editorInstance) return
  const currentValue = editorInstance.getValue()
  if (currentValue !== newContent) {
    editorInstance.setValue(newContent)
  }
}

const setScrollRatio = (ratio: number) => {
  if (!editorInstance) return
  const scrollHeight =
    editorInstance.getScrollHeight() - editorInstance.getLayoutInfo().height
  editorInstance.setScrollTop(ratio * scrollHeight)
}

const focus = () => {
  editorInstance?.focus()
}

watch(
  () => props.content,
  (newContent) => {
    setContent(newContent)
  }
)

onMounted(() => {
  createEditor()
})

onUnmounted(() => {
  destroyEditor()
})

defineExpose({ focus, setScrollRatio, insertText, insertImage, wrapText, insertLinePrefix })
</script>

<style scoped lang="scss">
.editor-container {
  height: 100%;
  width: 100%;
  background: var(--default-box-color);
  border-top: 1px solid var(--nuist-gray-200);
  position: relative;

  :deep(.current-line) {
    border: 1px solid var(--nuist-gray-300) !important;
    background: transparent !important;
  }

  /* Monaco scrollbar */
  :deep(.monaco-editor .scrollbar > .slider) {
    width: 6px !important;
    border-radius: 3px !important;
  }

  :deep(.monaco-editor .scrollbar.vertical) {
    width: 8px !important;
  }

  :deep(.monaco-editor .scrollbar.horizontal) {
    height: 8px !important;
  }

  :deep(.monaco-editor .scrollbar > .slider:hover) {
    width: 6px !important;
    border-radius: 3px !important;
  }

  &.drag-over {
    &::after {
      content: '释放以上传图片';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(64, 158, 255, 0.1);
      border: 2px dashed var(--el-color-primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      color: var(--el-color-primary);
      z-index: 100;
      pointer-events: none;
    }
  }
}

.upload-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  z-index: 200;
  font-size: 14px;
  color: var(--el-color-primary);
}

:global(.dark) .editor-container {
  :deep(.current-line) {
    border-color: var(--nuist-gray-600) !important;
  }
}

:global(.dark) .upload-overlay {
  background: rgba(0, 0, 0, 0.9);
}
</style>
