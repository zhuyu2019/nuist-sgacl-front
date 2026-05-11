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
          :is-read-mode="isReadMode"
          :show-outline="showOutline"
          :show-ai-panel="showAiPanel"
          @command="handleToolbarCommand"
          @toggle-outline="showOutline = !showOutline"
          @toggle-mode="toggleMode"
          @toggle-ai-assistant="$emit('toggle-ai-assistant')"
          @open-help="handleOpenHelp"
          @open-settings="handleOpenSettings"
        />
        <div
          class="editor-main"
          :class="{ 'is-read-mode': isReadMode, 'vertical-layout': showAiPanel }"
        >
          <div class="preview-area" :style="showAiPanel ? { flex: editorHeight } : {}">
            <PreviewArea
              ref="previewRef"
              :content="content"
              :is-read-mode="isReadMode"
              @edit-image="handleEditImage"
              @delete-image="handleDeleteImage"
              @scroll="handlePreviewScroll"
            />
          </div>
          <div
            v-if="!isReadMode && showAiPanel"
            class="splitter-h"
            @mousedown="startVResize"
            :class="{ dragging: isDragging }"
          ></div>
          <div
            v-if="!isReadMode && !showAiPanel"
            class="splitter"
            @mousedown="startResize"
            :class="{ dragging: isDragging }"
          ></div>
          <div
            v-if="!isReadMode"
            class="editor-area"
            :style="!showAiPanel ? { width: editorWidth + '%' } : { flex: 100 - editorHeight }"
          >
            <EditorArea
              ref="editorRef"
              v-model:content="content"
              @scroll="handleEditorScroll"
              @shortcut="handleToolbarCommand"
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
          @insert="handleInsertImage"
          @update="handleUpdateImage"
        />

        <EditorHelpDialog v-model:visible="helpDialogVisible" />

        <TableDialog v-model:visible="tableDialogVisible" @insert="handleInsertTable" />
        <div v-if="notebookId && currentNoteId" class="editor-statusbar">
          <div class="statusbar-left">
            <span class="save-status" :class="{ saved: !isSaving }">{{ saveStatusText }}</span>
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
import EditorArea from './modules/editor-area.vue'
import EditorToolbar from './modules/editor-toolbar.vue'
import PreviewArea from './modules/preview-area-markstream.vue'
import ImageUploadDialog from './modules/image-upload-dialog.vue'
import EditorHelpDialog from './modules/editor-help-dialog.vue'
import OutlinePanel from './modules/outline-panel.vue'
import TableDialog from './modules/table-dialog.vue'
import NoteSidebar from './modules/note-sidebar.vue'

import { useNoteManagement } from './hooks/useNoteManagement'
import { useScrollSync } from './hooks/useScrollSync'
import { useSplitterResize } from './hooks/useSplitterResize'
import { useImageEditing } from './hooks/useImageEditing'
import { useToolbarCommands } from './hooks/useToolbarCommands'
import { useExportMarkdown } from './hooks/useExportMarkdown'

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
const editorRef = ref<InstanceType<typeof EditorArea>>()
const previewRef = ref<InstanceType<typeof PreviewArea>>()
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

const isReadMode = ref(false)
const showOutline = ref(false)
const helpDialogVisible = ref(false)
const tableDialogVisible = ref(false)

const hookEmit = (...args: any[]) => (emit as any)(...args)

const {
  currentNoteId,
  currentNoteTitle,
  currentLastEditedAt,
  isSaving,
  isLoadingNote,
  saveStatusText,
  doSave,
  handleSelectNote,
  handleNoteCreated
} = useNoteManagement(notebookId, content, hookEmit)

const { handleEditorScroll, handlePreviewScroll } = useScrollSync(
  previewRef,
  editorRef,
  outlinePanelRef,
  showOutline,
  syncScroll
)

const { editorWidth, editorHeight, isDragging, startResize, startVResize } =
  useSplitterResize(containerRef)
const {
  imageDialogVisible,
  editImageInfo,
  handleInsertImage,
  handleUpdateImage,
  handleDeleteImage,
  handleEditImage
} = useImageEditing(content, hookEmit, editorRef)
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
  'table'
])

const handleToolbarCommand = (command: string) => {
  if (TOOLBAR_COMMANDS.has(command) || command.startsWith('code-')) {
    handleCmd(command)
  } else {
    emit('menu-command', command)
  }
}
const { exportMarkdown } = useExportMarkdown(content, currentNoteTitle)

const toggleMode = () => {
  isReadMode.value = !isReadMode.value
}

const handleOpenHelp = () => {
  helpDialogVisible.value = true
}

const handleOpenSettings = () => {
  emit('menu-command', 'settings')
}

const handleInsertTable = (table: string) => {
  editorRef.value?.insertText(table)
}

const handleOutlineNavigate = (heading: { level: number; text: string; line: number }) => {
  if (isReadMode.value) {
    previewRef.value?.scrollToHeading(heading)
  } else {
    editorRef.value?.scrollToLine(heading.line)
  }
}

const insertText = (text: string) => {
  editorRef.value?.insertText(text)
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
          if (props.notebookId && currentNoteId.value) {
            doSave()
          } else {
            emit('save')
          }
          break
        case 'e':
          e.preventDefault()
          exportMarkdown()
          break
      }
    }
  }

  containerRef.value?.addEventListener('keydown', handleKeydown)

  onUnmounted(() => {
    containerRef.value?.removeEventListener('keydown', handleKeydown)
  })
})

defineExpose({ focus, insertText, currentNoteId, currentNoteTitle })
</script>

<style scoped lang="scss">
@use './styles/editor-layout.scss';
</style>
