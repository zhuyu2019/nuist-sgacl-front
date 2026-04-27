<template>
  <div ref="editorContainer" class="editor-container"></div>
</template>

<script setup lang="ts">
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, drawSelection, dropCursor, rectangularSelection, crosshairCursor, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { syntaxHighlighting, indentOnInput, bracketMatching, foldGutter, defaultHighlightStyle } from '@codemirror/language'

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
let editorView: EditorView | null = null

const updateListener = EditorView.updateListener.of((update) => {
  if (update.docChanged) {
    const newContent = update.state.doc.toString()
    emit('update:content', newContent)
  }
})

const scrollListener = EditorView.domEventHandlers({
  scroll: () => {
    if (editorView) {
      const scrollTop = editorView.scrollDOM.scrollTop
      const scrollHeight = editorView.scrollDOM.scrollHeight - editorView.scrollDOM.clientHeight
      emit('scroll', scrollTop, scrollHeight)
    }
  }
})

const createEditor = () => {
  if (!editorContainer.value || editorView) return

  const state = EditorState.create({
    doc: props.content,
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightSpecialChars(),
      history(),
      foldGutter(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      bracketMatching(),
      rectangularSelection(),
      crosshairCursor(),
      highlightActiveLine(),
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab
      ]),
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      updateListener,
      scrollListener,
      EditorView.theme({
        '&': {
          height: '100%',
          fontSize: '14px'
        },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace"
        },
        '.cm-content': {
          padding: '16px 0'
        },
        '.cm-line': {
          padding: '0 16px'
        },
        '.cm-gutters': {
          backgroundColor: 'transparent',
          border: 'none'
        },
        '.cm-lineNumbers .cm-gutterElement': {
          padding: '0 8px 0 16px',
          minWidth: '40px'
        }
      }),
      EditorView.lineWrapping
    ]
  })

  editorView = new EditorView({
    state,
    parent: editorContainer.value
  })
}

const destroyEditor = () => {
  if (editorView) {
    editorView.destroy()
    editorView = null
  }
}

const setContent = (newContent: string) => {
  if (!editorView) return
  
  const currentContent = editorView.state.doc.toString()
  if (currentContent !== newContent) {
    editorView.dispatch({
      changes: {
        from: 0,
        to: editorView.state.doc.length,
        insert: newContent
      }
    })
  }
}

const setScrollRatio = (ratio: number) => {
  if (!editorView) return
  const maxScroll = editorView.scrollDOM.scrollHeight - editorView.scrollDOM.clientHeight
  editorView.scrollDOM.scrollTop = ratio * maxScroll
}

const focus = () => {
  editorView?.focus()
}

watch(() => props.content, (newContent) => {
  setContent(newContent)
})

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
}

:deep(.cm-editor) {
  height: 100%;
  outline: none;
}

:deep(.cm-focused) {
  outline: none;
}
</style>
