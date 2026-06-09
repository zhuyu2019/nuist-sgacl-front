<template>
  <div
    ref="containerRef"
    class="nuist-markdown-editor"
    :class="{ 'has-outline': showOutline, 'has-ai-panel': showAiPanel }"
  >
    <NoteSidebar
      v-if="notebookId"
      :notebook-id="notebookId"
      :current-note-id="currentNoteId"
      :initial-note-id="initialNoteId"
      class="note-sidebar"
      @select="handleSelectNote"
      @create="handleNoteCreated"
    />
    <div class="editor-body">
      <div v-if="notebookId && !currentNoteId" class="editor-placeholder">
        <ElIcon :size="48"><Document /></ElIcon>
        <span class="placeholder-text">{{ isLoadingNote ? '加载中...' : '请选择或新建笔记' }}</span>
      </div>
      <template v-else>
        <EditorToolbar
          class="editor-toolbar"
          :current-notebook-id="notebookId"
          :show-outline="showOutline"
          :show-source="showSource"
          :show-ai-panel="showAiPanel"
          @command="handleToolbarCommand"
          @toggle-outline="showOutline = !showOutline"
          @toggle-source="showSource = !showSource"
          @toggle-ai-assistant="$emit('toggle-ai-assistant')"
          @open-help="handleOpenHelp"
          @open-settings="handleOpenSettings"
        />
        <div class="editor-main">
          <div class="tiptap-editor-area">
            <NuistTiptapMarkdownEditor
              ref="editorRef"
              v-model="content"
              :editable="true"
              :show-statusbar="false"
              :sync-scroll="syncScroll"
              v-model:source-visible="showSource"
              @scroll="handleEditorScroll"
              @save="handleEditorSave"
              @edit-image="handleEditImage"
              @markdown-ai-action="handleMarkdownAiAction"
            />
          </div>
          <OutlinePanel
            v-if="showOutline"
            ref="outlinePanelRef"
            :content="content"
            class="outline-panel"
            @navigate="handleOutlineNavigate"
          />
        </div>

        <ImageUploadDialog
          v-model:visible="imageDialogVisible"
          :edit-image="editImageInfo"
          :document-width="documentPreviewWidth"
          @insert="handleInsertImage"
          @update="handleUpdateImage"
        />

        <EditorHelpDialog v-model:visible="helpDialogVisible" />

        <TableDialog v-model:visible="tableDialogVisible" @insert="handleInsertTable" />
        <div v-if="notebookId && currentNoteId" class="editor-statusbar">
          <div class="statusbar-left">
            <span
              class="save-status"
              :class="{ saved: !isDirty && !saveFailed && !isSaving, failed: saveFailed }"
            >
              {{ saveStatusText }}
            </span>
          </div>
          <div class="statusbar-right">
            <span class="word-count">{{ content.length }} 字符</span>
            <span class="divider">|</span>
            <span class="last-edited">最后编辑：{{ currentLastEditedAt }}</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Document } from '@element-plus/icons-vue'
import EditorToolbar from './modules/editor-toolbar.vue'
import NuistTiptapMarkdownEditor from '../nuist-tiptap-markdown-editor/index.vue'
import ImageUploadDialog from './modules/image-upload-dialog.vue'
import EditorHelpDialog from './modules/editor-help-dialog.vue'
import OutlinePanel from './modules/outline-panel.vue'
import TableDialog from './modules/table-dialog.vue'
import NoteSidebar from './modules/note-sidebar.vue'

import { useNoteManagement } from './hooks/useNoteManagement'
import { useImageEditing } from './hooks/useImageEditing'
import { useToolbarCommands } from './hooks/useToolbarCommands'
import { useExportMarkdown } from './hooks/useExportMarkdown'
import type {
  MarkdownAiApplyPayload,
  MarkdownSelectionPayload,
  MarkdownSelectionRange
} from '@/types/markdown-ai'

interface Props {
  modelValue?: string
  syncScroll?: boolean
  notebookId?: string
  showAiPanel?: boolean
  initialNoteId?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  syncScroll: true,
  notebookId: '',
  showAiPanel: false
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'save'): void
  (e: 'menu-command', cmd: string): void
  (e: 'toggle-ai-assistant'): void
  (e: 'markdown-ai-action', payload: MarkdownSelectionPayload): void
  (
    e: 'note-change',
    info: {
      id: string
      title: string
      wordCount: number
      lastEditedAt: string
      isSaved: boolean
    }
  ): void
}>()

const containerRef = ref<HTMLElement>()
const editorRef = ref<InstanceType<typeof NuistTiptapMarkdownEditor>>()
const outlinePanelRef = ref<InstanceType<typeof OutlinePanel>>()

const internalContent = ref(props.modelValue)

const content = computed({
  get: () => internalContent.value,
  set: (val) => {
    internalContent.value = val
    emit('update:modelValue', val)
  }
})

watch(
  () => props.modelValue,
  (val) => {
    if (val !== internalContent.value) {
      internalContent.value = val
    }
  }
)

const notebookId = computed(() => props.notebookId)
const syncScroll = computed(() => props.syncScroll)

const showOutline = ref(false)
const showSource = ref(false)
const helpDialogVisible = ref(false)
const tableDialogVisible = ref(false)
const documentPreviewWidth = ref(0)

const hookEmit = (...args: any[]) => (emit as any)(...args)

const {
  currentNoteId,
  currentNoteTitle,
  currentLastEditedAt,
  isSaving,
  isLoadingNote,
  isDirty,
  saveFailed,
  saveStatusText,
  doSave,
  saveIfDirty,
  handleSelectNote,
  handleNoteCreated
} = useNoteManagement(notebookId, content, hookEmit)

const {
  imageDialogVisible,
  editImageInfo,
  handleInsertImage,
  handleEditImage,
  handleUpdateImage
} = useImageEditing(content, editorRef)
const { handleToolbarCommand: handleCmd } = useToolbarCommands(
  editorRef,
  imageDialogVisible,
  tableDialogVisible
)

const TOOLBAR_COMMANDS = new Set([
  'undo',
  'redo',
  'bold',
  'italic',
  'strikethrough',
  'heading1',
  'heading2',
  'heading3',
  'heading4',
  'heading5',
  'heading6',
  'ul',
  'ol',
  'tasklist',
  'quote',
  'hr',
  'code',
  'code-plain',
  'link',
  'image',
  'table',
  'math-inline',
  'math-block'
])

const handleToolbarCommand = (command: string) => {
  if (TOOLBAR_COMMANDS.has(command) || command.startsWith('code-')) {
    handleCmd(command)
  } else {
    emit('menu-command', command)
  }
}
const { exportMarkdown } = useExportMarkdown(content, currentNoteTitle)

const handleOpenHelp = () => {
  helpDialogVisible.value = true
}

const handleOpenSettings = () => {
  emit('menu-command', 'settings')
}

const refreshDocumentPreviewWidth = async () => {
  await nextTick()
  documentPreviewWidth.value = editorRef.value?.getDocumentWidth?.() ?? 0
}

const syncContentFromEditor = () => {
  const latest = editorRef.value?.getMarkdown?.()
  if (typeof latest === 'string' && latest !== content.value) {
    content.value = latest
  }
  return content.value
}

const handleEditorSave = () => {
  syncContentFromEditor()
  if (props.notebookId && currentNoteId.value) {
    void doSave()
  } else {
    emit('save')
  }
}

const saveBeforeClose = async () => {
  syncContentFromEditor()
  if (!props.notebookId || !currentNoteId.value) return true
  return await saveIfDirty()
}

const handleEditorScroll = (scrollTop: number) => {
  if (showOutline.value) {
    outlinePanelRef.value?.setActiveByScrollTop(scrollTop)
  }
}

const handleInsertTable = (table: string) => {
  editorRef.value?.insertText(table)
}

const handleMarkdownAiAction = (payload: MarkdownSelectionPayload) => {
  emit('markdown-ai-action', {
    ...payload,
    noteId: currentNoteId.value,
    noteTitle: currentNoteTitle.value
  })
}

const handleOutlineNavigate = (heading: { level: number; text: string; line: number }) => {
  editorRef.value?.scrollToHeading(heading)
}

const insertText = (text: string) => {
  editorRef.value?.insertText(text)
}

const replaceRange = (range: MarkdownSelectionRange, text: string) => {
  editorRef.value?.replaceRange?.(range, text)
}

const insertAt = (position: number, text: string) => {
  editorRef.value?.insertAt?.(position, text)
}

const applyMarkdownAiResult = (payload: MarkdownAiApplyPayload) => {
  if (payload.applyMode === 'replace') {
    replaceRange(payload.range, payload.resultText)
    return
  }
  insertAt(payload.range.to, `\n\n${payload.resultText}`)
}

const focus = () => {
  editorRef.value?.focus()
}

onMounted(() => {
  const handleKeydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 's':
          e.preventDefault()
          syncContentFromEditor()
          if (props.notebookId && currentNoteId.value) {
            void doSave()
          } else {
            emit('save')
          }
          break
        case 'e':
          e.preventDefault()
          syncContentFromEditor()
          exportMarkdown()
          break
      }
    }
  }

  containerRef.value?.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', refreshDocumentPreviewWidth)
  void refreshDocumentPreviewWidth()

  onUnmounted(() => {
    containerRef.value?.removeEventListener('keydown', handleKeydown)
    window.removeEventListener('resize', refreshDocumentPreviewWidth)
  })
})

watch(imageDialogVisible, (visible) => {
  if (visible) {
    void refreshDocumentPreviewWidth()
  }
})

defineExpose({
  focus,
  insertText,
  replaceRange,
  insertAt,
  applyMarkdownAiResult,
  currentNoteId,
  currentNoteTitle,
  saveBeforeClose
})
</script>

<style scoped lang="scss">
@use './styles/editor-layout.scss';
</style>
