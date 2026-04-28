<template>
  <div ref="editorContainer" class="editor-container"></div>
</template>

<script setup lang="ts">
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'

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
}

const destroyEditor = () => {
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

defineExpose({ focus, setScrollRatio })
</script>

<style scoped lang="scss">
.editor-container {
  height: 100%;
  width: 100%;
  background: var(--default-box-color);
  border-top: 1px solid var(--nuist-gray-200);

  :deep(.current-line) {
    border: 1px solid var(--nuist-gray-300) !important;
    background: transparent !important;
  }
}

:global(.dark) .editor-container {
  :deep(.current-line) {
    border-color: var(--nuist-gray-600) !important;
  }
}
</style>
