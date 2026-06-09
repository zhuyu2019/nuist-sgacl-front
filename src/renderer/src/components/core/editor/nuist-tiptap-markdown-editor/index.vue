<template>
  <div class="nuist-tiptap-markdown-editor" :class="{ 'is-readonly': !editable }">
    <div
      ref="tiptapMainRef"
      class="tiptap-main"
      :class="{ 'show-source': showSource, 'is-resizing-source': isResizingSource }"
    >
      <ElScrollbar
        ref="editorScrollbarRef"
        class="editor-panel"
        wrap-class="editor-panel-wrap"
        view-class="editor-panel-view"
        @scroll="handleEditorPanelScroll"
      >
        <div
          ref="editorPanelViewRef"
          class="editor-panel-inner"
          @click="handleEditorPanelClick"
          @dblclick="handleEditorPanelDoubleClick"
        >
          <EditorContent v-if="editor" :editor="editor" class="tiptap-content" />
          <NuistTableQuickMenu
            :editor="editor"
            :container-ref="editorPanelViewRef"
            :editable="editable && !showSource"
          />
          <NuistMarkdownSelectionMenu
            :visible="selectionMenuState.visible"
            :x="selectionMenuState.x"
            :y="selectionMenuState.y"
            @copy="copySelectedText"
            @action="handleMarkdownSelectionAction"
          />
        </div>
      </ElScrollbar>

      <div
        v-if="showSource"
        class="source-resizer"
        title="拖动调整源码区域宽度"
        @pointerdown="startSourceResize"
      ></div>
      <div
        v-if="showSource"
        ref="sourceResizePreviewRef"
        class="source-resize-preview"
        aria-hidden="true"
      ></div>
      <NuistMarkdownSourcePanel v-if="showSource" @ready="handleSourcePanelReady" />
    </div>

    <div v-if="showStatusbar" class="tiptap-statusbar">
      <span>{{ editable ? '编辑模式' : '只读模式' }}</span>
      <span>{{ plainTextLength }} 字</span>
    </div>

    <ElDialog
      v-model="mathDialogVisible"
      :title="mathDialogTitle"
      width="560px"
      append-to-body
      align-center
      :close-on-click-modal="false"
    >
      <ElInput
        v-model="editingMathContent"
        type="textarea"
        :rows="editingMathDisplayMode ? 6 : 3"
        placeholder="输入 LaTeX 公式内容"
        @keydown.ctrl.enter.prevent="confirmMathEdit"
        @keydown.meta.enter.prevent="confirmMathEdit"
      />
      <div class="math-preview-card">
        <div class="math-preview-title">预览</div>
        <div v-if="mathPreviewHtml" class="math-preview-content" v-html="mathPreviewHtml"></div>
        <div v-else class="math-preview-empty">输入公式后在这里预览渲染效果</div>
      </div>
      <template #footer>
        <ElButton @click="mathDialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="confirmMathEdit">确定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import type * as monaco from 'monaco-editor'
import StarterKit from '@tiptap/starter-kit'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Markdown } from '@tiptap/markdown'
import Placeholder from '@tiptap/extension-placeholder'
import Link from '@tiptap/extension-link'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Table } from '@tiptap/extension-table'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TableRow from '@tiptap/extension-table-row'
import { common, createLowlight } from 'lowlight'
import NuistMarkdownSourcePanel from './modules/NuistMarkdownSourcePanel.vue'
import NuistTableQuickMenu from './modules/NuistTableQuickMenu.vue'
import NuistMarkdownSelectionMenu from './modules/NuistMarkdownSelectionMenu.vue'
import { NuistMathBlock, NuistMathInline } from './modules/math'
import { useMathEditing } from './composables/useMathEditing'
import { useMarkdownScrollSync } from './composables/useMarkdownScrollSync'
import { useSourceEditor } from './composables/useSourceEditor'
import { normalizeBlockMarkdown, useSourceCommands } from './composables/useSourceCommands'
import { NuistImage, useImageEditing, type EditImageInfo } from './composables/useImageEditing'
import { useRichCommands } from './composables/useRichCommands'
import { useMarkdownTextSelection } from './composables/useMarkdownTextSelection'
import type { MarkdownSelectionPayload, MarkdownSelectionRange } from '@/types/markdown-ai'

defineOptions({ name: 'NuistTiptapMarkdownEditor' })

interface Props {
  modelValue?: string
  placeholder?: string
  editable?: boolean
  defaultShowSource?: boolean
  sourceVisible?: boolean
  showStatusbar?: boolean
  syncScroll?: boolean
}

interface Emits {
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
  (e: 'save', value: string): void
  (e: 'update:sourceVisible', value: boolean): void
  (e: 'scroll', scrollTop: number, scrollHeight: number): void
  (e: 'edit-image', info: EditImageInfo): void
  (e: 'markdown-ai-action', payload: MarkdownSelectionPayload): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '开始编写笔记...',
  editable: true,
  defaultShowSource: false,
  showStatusbar: true,
  syncScroll: true
})

const emit = defineEmits<Emits>()

const lowlight = createLowlight(common)

const showSource = ref(props.sourceVisible ?? props.defaultShowSource)
const currentMarkdown = ref(props.modelValue)
const sourceDraft = ref(props.modelValue)
const isEditingSource = ref(false)
const editorScrollbarRef = ref()
const editorPanelViewRef = ref<HTMLElement>()
const tiptapMainRef = ref<HTMLElement>()
const sourceResizePreviewRef = ref<HTMLElement>()
const activeEditorPane = ref<'rich' | 'source'>('rich')
const sourceSplitRatio = ref(0.38)
const isResizingSource = ref(false)
let sourceUpdateTimer: ReturnType<typeof setTimeout> | null = null
let markdownUpdateTimer: ReturnType<typeof setTimeout> | null = null
let sourceEditor: monaco.editor.IStandaloneCodeEditor | null = null
let setSourceEditorValue: (value: string) => void = () => {}
let sourceResizeStartX = 0
let sourceResizeStartRatio = 0
let sourceResizeFrame = 0
let sourceResizePendingX = 0
let sourceResizePendingRatio = sourceSplitRatio.value
let sourceResizeContainerWidth = 0
let sourceResizePreviewLeft = -1
let sourceLayoutFrame = 0

const formatSourceSplitWidth = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`

const clampSourceSplitRatio = (ratio: number, containerWidth: number): number => {
  const minSourceWidth = 280
  const minRichWidth = 420
  const minRatio = Math.min(0.5, Math.max(0.22, minSourceWidth / containerWidth))
  const maxRatio = Math.max(minRatio, Math.min(0.62, 1 - minRichWidth / containerWidth))

  return Math.min(maxRatio, Math.max(minRatio, ratio))
}

const applySourceSplitRatioToDom = (ratio: number): void => {
  tiptapMainRef.value?.style.setProperty('--tiptap-source-width', formatSourceSplitWidth(ratio))
}

const applySourceResizePreviewToDom = (ratio: number): void => {
  const containerWidth =
    sourceResizeContainerWidth || tiptapMainRef.value?.getBoundingClientRect().width || 0
  if (containerWidth <= 0) return

  const resizerHalfWidth = 4
  const sourceWidth = containerWidth * ratio
  const previewLeft = Math.round(Math.max(0, containerWidth - sourceWidth - resizerHalfWidth))
  if (previewLeft === sourceResizePreviewLeft) return

  sourceResizePreviewLeft = previewLeft
  sourceResizePreviewRef.value?.style.setProperty(
    'transform',
    `translate3d(${previewLeft}px, 0, 0)`
  )
}

const scheduleSourceEditorLayout = (): void => {
  if (sourceLayoutFrame) return

  sourceLayoutFrame = requestAnimationFrame(() => {
    sourceLayoutFrame = 0
    sourceEditor?.layout()
    invalidateScrollAnchors()
  })
}

const updateSourceSplitRatio = (clientX: number): void => {
  sourceResizeFrame = 0
  const containerWidth = sourceResizeContainerWidth
  if (containerWidth <= 0) return

  const deltaX = clientX - sourceResizeStartX
  sourceResizePendingRatio = clampSourceSplitRatio(
    sourceResizeStartRatio - deltaX / containerWidth,
    containerWidth
  )
  applySourceResizePreviewToDom(sourceResizePendingRatio)
}

const handleSourceResizeMove = (event: PointerEvent): void => {
  sourceResizePendingX = event.clientX
  if (sourceResizeFrame) return

  sourceResizeFrame = requestAnimationFrame(() => {
    updateSourceSplitRatio(sourceResizePendingX)
  })
}

const stopSourceResize = (): void => {
  if (!isResizingSource.value) return

  isResizingSource.value = false
  document.body.classList.remove('is-tiptap-source-resizing')
  window.removeEventListener('pointermove', handleSourceResizeMove)
  window.removeEventListener('pointerup', stopSourceResize)
  window.removeEventListener('pointercancel', stopSourceResize)
  if (sourceResizeFrame) {
    cancelAnimationFrame(sourceResizeFrame)
    sourceResizeFrame = 0
    updateSourceSplitRatio(sourceResizePendingX)
  }
  sourceSplitRatio.value = sourceResizePendingRatio
  applySourceSplitRatioToDom(sourceSplitRatio.value)
  applySourceResizePreviewToDom(sourceSplitRatio.value)
  sourceResizeContainerWidth = 0
  sourceResizePreviewLeft = -1
  scheduleSourceEditorLayout()
}

const startSourceResize = (event: PointerEvent): void => {
  if (!showSource.value) return

  event.preventDefault()
  sourceResizeContainerWidth = tiptapMainRef.value?.getBoundingClientRect().width ?? 0
  if (sourceResizeContainerWidth <= 0) return

  sourceResizeStartX = event.clientX
  sourceResizePendingX = event.clientX
  sourceResizeStartRatio = sourceSplitRatio.value
  sourceResizePendingRatio = sourceSplitRatio.value
  sourceResizePreviewLeft = -1
  applySourceResizePreviewToDom(sourceSplitRatio.value)
  isResizingSource.value = true
  document.body.classList.add('is-tiptap-source-resizing')
  window.addEventListener('pointermove', handleSourceResizeMove)
  window.addEventListener('pointerup', stopSourceResize)
  window.addEventListener('pointercancel', stopSourceResize)
}

const handleWindowResize = (): void => {
  if (!showSource.value) return

  const containerWidth = tiptapMainRef.value?.getBoundingClientRect().width ?? 0
  if (containerWidth > 0) {
    const nextRatio = clampSourceSplitRatio(sourceSplitRatio.value, containerWidth)
    if (nextRatio !== sourceSplitRatio.value) {
      sourceSplitRatio.value = nextRatio
      sourceResizePendingRatio = nextRatio
      applySourceSplitRatioToDom(nextRatio)
    }
  }
  scheduleSourceEditorLayout()
}

interface MarkdownReadableEditor {
  getMarkdown: () => string
}

const syncMarkdownFromEditor = (instance: MarkdownReadableEditor): string => {
  const markdown = instance.getMarkdown()
  currentMarkdown.value = markdown
  if (!isEditingSource.value) {
    sourceDraft.value = markdown
    setSourceEditorValue(markdown)
  }
  emit('update:modelValue', markdown)
  emit('change', markdown)
  return markdown
}

const scheduleMarkdownUpdate = (instance: MarkdownReadableEditor): void => {
  if (markdownUpdateTimer) {
    clearTimeout(markdownUpdateTimer)
  }
  markdownUpdateTimer = setTimeout(() => {
    markdownUpdateTimer = null
    syncMarkdownFromEditor(instance)
  }, 120)
}

const editor = useEditor({
  content: props.modelValue,
  contentType: 'markdown',
  editable: props.editable,
  editorProps: {
    attributes: {
      spellcheck: 'false',
      autocorrect: 'off',
      autocapitalize: 'off'
    }
  },
  extensions: [
    Markdown.configure({
      indentation: {
        style: 'space',
        size: 2
      }
    }),
    StarterKit.configure({
      link: false,
      codeBlock: false
    }),
    CodeBlockLowlight.configure({
      lowlight,
      defaultLanguage: 'plaintext',
      languageClassPrefix: 'language-',
      HTMLAttributes: {
        class: 'nuist-code-block'
      }
    }),
    Placeholder.configure({
      placeholder: () => props.placeholder
    }),
    Link.configure({
      autolink: true,
      linkOnPaste: true,
      openOnClick: false
    }),
    NuistImage.configure({
      allowBase64: true,
      inline: false
    }),
    NuistMathInline,
    NuistMathBlock,
    TaskList,
    TaskItem.configure({
      nested: true
    }),
    Table.configure({
      resizable: true
    }),
    TableRow,
    TableHeader,
    TableCell
  ],
  onUpdate: ({ editor }) => {
    scheduleMarkdownUpdate(editor)
  },
  onFocus: () => {
    activeEditorPane.value = 'rich'
  }
})

const plainTextLength = computed(() => editor.value?.state.doc.textContent.length ?? 0)
const getEditor = (): Editor | null => editor.value ?? null

const flushMarkdownUpdate = (): void => {
  if (markdownUpdateTimer) {
    clearTimeout(markdownUpdateTimer)
    markdownUpdateTimer = null
  }
  const instance = getEditor()
  if (instance) {
    syncMarkdownFromEditor(instance)
  }
}

const focus = (): void => {
  activeEditorPane.value = 'rich'
  getEditor()?.chain().focus().run()
}

const { handleEditorPanelClick, updateCurrentImage } = useImageEditing({
  editorPanelViewRef,
  editable: () => props.editable,
  getEditor,
  setActiveRichPane: () => {
    activeEditorPane.value = 'rich'
  },
  emitEditImage: (info) => emit('edit-image', info)
})

const handleEditorPanelDoubleClick = (event: MouseEvent): void => {
  const target = event.target as HTMLElement | null
  const mathEl = target?.closest<HTMLElement>('.nuist-math-inline, .nuist-math-block')

  if (props.editable && mathEl && editorPanelViewRef.value?.contains(mathEl)) {
    openMathEditor(mathEl)
    event.preventDefault()
    event.stopPropagation()
  }
}

const setMarkdown = (value: string): void => {
  const instance = getEditor()
  if (!instance) return
  if (markdownUpdateTimer) {
    clearTimeout(markdownUpdateTimer)
    markdownUpdateTimer = null
  }
  instance.commands.setContent(value, {
    contentType: 'markdown',
    emitUpdate: false
  })
  currentMarkdown.value = value
  sourceDraft.value = value
  setSourceEditorValue(value)
}

const getMarkdown = (): string => {
  flushMarkdownUpdate()
  return currentMarkdown.value
}

const getDocumentWidth = (): number => {
  const proseMirror = editorPanelViewRef.value?.querySelector<HTMLElement>('.ProseMirror')
  if (!proseMirror) return 0

  const rect = proseMirror.getBoundingClientRect()
  const style = window.getComputedStyle(proseMirror)
  const paddingLeft = Number.parseFloat(style.paddingLeft) || 0
  const paddingRight = Number.parseFloat(style.paddingRight) || 0

  return Math.max(0, Math.round(rect.width - paddingLeft - paddingRight))
}

const insertMarkdown = (value: string): void => {
  if (shouldUseSourceEditor()) {
    insertSourceMarkdown(value)
    return
  }
  getEditor()
    ?.chain()
    .focus()
    .insertContent(normalizeBlockMarkdown(value), { contentType: 'markdown' })
    .run()
}

const insertText = (value: string): void => {
  if (shouldUseSourceEditor()) {
    insertSourceMarkdown(value)
    return
  }

  const instance = getEditor()
  if (!instance) return

  if (/^\s*</.test(value)) {
    instance.chain().focus().insertContent(value).run()
    return
  }

  insertMarkdown(value)
}

const replaceSelection = (value: string): void => {
  insertText(value)
}

const replaceRange = (range: MarkdownSelectionRange, value: string): void => {
  const instance = getEditor()
  if (!instance) return
  activeEditorPane.value = 'rich'
  instance
    .chain()
    .focus()
    .setTextSelection({ from: range.from, to: range.to })
    .insertContent(normalizeBlockMarkdown(value), { contentType: 'markdown' })
    .run()
}

const insertAt = (position: number, value: string): void => {
  const instance = getEditor()
  if (!instance) return
  activeEditorPane.value = 'rich'
  instance
    .chain()
    .focus()
    .setTextSelection(position)
    .insertContent(normalizeBlockMarkdown(value), { contentType: 'markdown' })
    .run()
}

const getSelectionText = (): string => {
  const instance = getEditor()
  if (!instance) return ''
  const { from, to } = instance.state.selection
  return instance.state.doc.textBetween(from, to, '\n')
}

const {
  menuState: selectionMenuState,
  copySelectedText,
  handleAction: handleMarkdownSelectionAction,
  bind: bindMarkdownSelectionMenu,
  unbind: unbindMarkdownSelectionMenu
} = useMarkdownTextSelection({
  editable: () => props.editable && activeEditorPane.value === 'rich' && !showSource.value,
  getEditor,
  containerRef: tiptapMainRef,
  emitAction: (payload) => emit('markdown-ai-action', payload)
})

const shouldUseSourceEditor = (): boolean => {
  return showSource.value && activeEditorPane.value === 'source' && !!sourceEditor
}

const applySourceToEditor = (options: { refreshEditor?: boolean } = {}): void => {
  const instance = getEditor()
  if (!instance) return
  const markdown = sourceEditor?.getValue() ?? sourceDraft.value
  sourceDraft.value = markdown
  if (options.refreshEditor !== false) {
    instance.commands.setContent(markdown, {
      contentType: 'markdown',
      emitUpdate: false
    })
  }
  const shouldEmit = markdown !== currentMarkdown.value
  currentMarkdown.value = markdown
  if (shouldEmit) {
    emit('update:modelValue', markdown)
    emit('change', markdown)
  }
}

let openSourceMathInsertDialog = (_displayMode: boolean): void => {}

const {
  getSourceSelectionText,
  insertSourceText,
  insertSourceMarkdown,
  insertSourceBlockMarkdown,
  runSourceCommand
} = useSourceCommands({
  sourceDraft,
  getSourceEditor: () => sourceEditor,
  applySourceToEditor,
  openMathInsertDialog: (displayMode) => openSourceMathInsertDialog(displayMode)
})

const {
  mathDialogVisible,
  editingMathContent,
  editingMathDisplayMode,
  mathDialogTitle,
  mathPreviewHtml,
  openMathEditor,
  openMathInsertDialog,
  confirmMathEdit
} = useMathEditing({
  getEditor,
  getRichSelectionText: getSelectionText,
  getSourceSelectionText,
  shouldUseSourceEditor,
  focusSourceEditor: () => sourceEditor?.focus(),
  insertSourceText,
  insertSourceBlockMarkdown,
  setActiveEditorPane: (pane) => {
    activeEditorPane.value = pane
  }
})

openSourceMathInsertDialog = openMathInsertDialog

const { runRichCommand } = useRichCommands({
  getEditor,
  openMathInsertDialog
})

const handleSourceInput = (): void => {
  if (sourceUpdateTimer) {
    clearTimeout(sourceUpdateTimer)
  }
  sourceUpdateTimer = setTimeout(() => {
    applySourceToEditor({ refreshEditor: false })
  }, 250)
}

const handleSourceBlur = (): void => {
  isEditingSource.value = false
  if (sourceUpdateTimer) {
    clearTimeout(sourceUpdateTimer)
    sourceUpdateTimer = null
  }
  applySourceToEditor()
}

const {
  getScrollableHeight,
  getEditorScrollWrap,
  setEditorScrollTop,
  invalidateScrollAnchors,
  handleEditorPanelScroll,
  setScrollRatio,
  syncFromSourceScroll,
  syncRichScrollToSource
} = useMarkdownScrollSync({
  editorScrollbarRef,
  editorPanelViewRef,
  getSourceEditor: () => sourceEditor,
  syncScroll: () => props.syncScroll,
  emitScroll: (scrollTop, scrollHeight) => emit('scroll', scrollTop, scrollHeight)
})

const sourceEditorControls = useSourceEditor({
  sourceDraft,
  editable: () => props.editable,
  sourceVisible: () => showSource.value,
  onContentChange: () => {
    isEditingSource.value = true
    handleSourceInput()
  },
  onFocus: () => {
    activeEditorPane.value = 'source'
  },
  onBlur: handleSourceBlur,
  onScroll: syncFromSourceScroll,
  onSave: () => {
    applySourceToEditor()
    emit('save', currentMarkdown.value)
  },
  onEditorChange: (editorInstance) => {
    sourceEditor = editorInstance
  }
})
setSourceEditorValue = sourceEditorControls.setSourceEditorValue
const {
  createSourceEditor,
  disposeSourceEditor,
  handleSourcePanelReady,
  updateSourceEditorReadonly
} = sourceEditorControls

const getHeadingOrdinal = (heading: { level: number; text: string; line?: number }): number => {
  if (typeof heading.line !== 'number') return 0

  const lines = currentMarkdown.value.split('\n').slice(0, heading.line + 1)
  let ordinal = -1

  for (const line of lines) {
    const match = line.match(/^(#{1,6})\s+(.+)$/)
    if (match && match[1].length === heading.level && match[2].trim() === heading.text) {
      ordinal += 1
    }
  }

  return Math.max(ordinal, 0)
}

const scrollToHeading = (heading: { level: number; text: string; line?: number }): void => {
  const view = editorPanelViewRef.value
  if (!view) return

  const ordinal = getHeadingOrdinal(heading)
  const headingEls = Array.from(
    view.querySelectorAll<HTMLElement>(`.ProseMirror h${heading.level}`)
  ).filter((el) => el.textContent?.trim() === heading.text)
  const target = headingEls[ordinal] ?? headingEls[0]
  if (!target) return

  setEditorScrollTop(target.offsetTop - 24)
}

const runCommand = (command: string | number | object): void => {
  if (typeof command !== 'string') return

  if (shouldUseSourceEditor()) {
    runSourceCommand(command)
    return
  }

  runRichCommand(command)
}

watch(
  () => props.modelValue,
  (value) => {
    const nextValue = value ?? ''
    if (nextValue === currentMarkdown.value) return
    setMarkdown(nextValue)
  }
)

watch(
  () => props.editable,
  (value) => {
    getEditor()?.setEditable(value)
    updateSourceEditorReadonly(value)
  }
)

watch(
  () => props.sourceVisible,
  (value) => {
    if (typeof value === 'boolean' && value !== showSource.value) {
      showSource.value = value
    }
  }
)

watch(showSource, (value) => {
  emit('update:sourceVisible', value)
  if (!value) {
    stopSourceResize()
    applySourceToEditor()
    disposeSourceEditor()
    return
  }

  sourceDraft.value = getMarkdown()
  void nextTick(async () => {
    await createSourceEditor()
    scheduleSourceEditorLayout()
    invalidateScrollAnchors()
    const wrap = getEditorScrollWrap()
    if (!wrap || !sourceEditor) return

    const scrollableHeight = getScrollableHeight(wrap)
    if (scrollableHeight <= 0) return

    syncRichScrollToSource(wrap.scrollTop)
  })
})

onMounted(() => {
  void nextTick(bindMarkdownSelectionMenu)
  window.addEventListener('resize', handleWindowResize)
})

onBeforeUnmount(() => {
  unbindMarkdownSelectionMenu()
  stopSourceResize()
  window.removeEventListener('resize', handleWindowResize)
  if (sourceResizeFrame) {
    cancelAnimationFrame(sourceResizeFrame)
    sourceResizeFrame = 0
  }
  if (sourceLayoutFrame) {
    cancelAnimationFrame(sourceLayoutFrame)
    sourceLayoutFrame = 0
  }
  if (sourceUpdateTimer) {
    clearTimeout(sourceUpdateTimer)
  }
  if (markdownUpdateTimer) {
    clearTimeout(markdownUpdateTimer)
  }
  disposeSourceEditor()
  editor.value?.destroy()
})

defineExpose({
  focus,
  getMarkdown,
  getDocumentWidth,
  setMarkdown,
  insertMarkdown,
  insertText,
  replaceSelection,
  replaceRange,
  insertAt,
  updateCurrentImage,
  getSelectionText,
  runCommand,
  scrollToHeading,
  setScrollRatio,
  undo: () => runCommand('undo'),
  redo: () => runCommand('redo')
})
</script>

<style scoped lang="scss">
@use './styles/index.scss';
</style>
