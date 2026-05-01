<template>
  <div ref="containerRef" class="nuist-markdown-editor" :class="{ 'has-outline': showOutline }">
    <NoteSidebar
      v-if="notebookId"
      :notebook-id="notebookId"
      :current-note-id="currentNoteId"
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
        <div class="md-floating-menu">
          <slot name="floating-menu">
            <div
              class="default-floating-menu bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 pointer-events-auto"
              style="display: flex; gap: 4px"
            >
              <ElDropdown trigger="click" placement="bottom-start" @command="handleDefaultMenuCommand">
                <NuistIconButton icon="ri:menu-line" />
                <template #dropdown>
                  <ElDropdownMenu>
                    <ElDropdownItem command="exportMd">
                      <div class="flex items-center gap-2">
                        <NuistSvgIcon icon="ri:file-text-line" />
                        <span>导出 Markdown</span>
                      </div>
                    </ElDropdownItem>
                    <ElDropdownItem command="toggleOutline">
                      <div class="flex items-center gap-2">
                        <NuistSvgIcon icon="ri:list-ordered" />
                        <span>{{ showOutline ? '隐藏目录' : '显示目录' }}</span>
                      </div>
                    </ElDropdownItem>
                  </ElDropdownMenu>
                </template>
              </ElDropdown>
            </div>
          </slot>
        </div>
        <EditorFloatingBar
          class="editor-floating-bar"
          :is-read-mode="isReadMode"
          @toggle-outline="showOutline = !showOutline"
          @toggle-mode="toggleMode"
          @open-help="handleOpenHelp"
          @open-settings="handleOpenSettings"
          @toggle-ai-assistant="$emit('toggle-ai-assistant')"
        />
        <EditorToolbar v-if="!isReadMode" class="editor-toolbar" @command="handleToolbarCommand" />
        <div class="editor-main" :class="{ 'is-read-mode': isReadMode }">
          <div
            v-if="!isReadMode"
            ref="editorAreaRef"
            class="editor-area"
            :style="{ width: editorWidth + '%' }"
          >
            <EditorArea
              ref="editorRef"
              v-model:content="content"
              @scroll="handleEditorScroll"
              @shortcut="handleToolbarCommand"
            />
          </div>
          <div
            v-if="!isReadMode"
            class="splitter"
            @mousedown="startResize"
            :class="{ dragging: isDragging }"
          ></div>
          <div class="preview-area">
            <PreviewArea
              ref="previewRef"
              :content="content"
              :is-read-mode="isReadMode"
              @edit-image="handleEditImage"
              @delete-image="handleDeleteImage"
              @scroll="handlePreviewScroll"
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
import EditorFloatingBar from './modules/editor-floating-bar.vue'
import ImageUploadDialog from './modules/image-upload-dialog.vue'
import EditorHelpDialog from './modules/editor-help-dialog.vue'
import OutlinePanel from './modules/outline-panel.vue'
import TableDialog from './modules/table-dialog.vue'
import NoteSidebar from './modules/note-sidebar.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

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
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  syncScroll: true,
  notebookId: ''
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'save'): void
  (e: 'menu-command', cmd: string): void
  (e: 'toggle-ai-assistant'): void
  (e: 'note-change', info: {
    id: string
    title: string
    wordCount: number
    lastEditedAt: string
    isSaved: boolean
  }): void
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

watch(() => props.modelValue, (val) => {
  if (val !== internalContent.value) {
    internalContent.value = val
  }
})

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

const { editorWidth, isDragging, startResize } = useSplitterResize(containerRef)
const { imageDialogVisible, editImageInfo, handleInsertImage, handleUpdateImage, handleDeleteImage, handleEditImage } = useImageEditing(content, hookEmit, editorRef)
const { handleToolbarCommand } = useToolbarCommands(editorRef, imageDialogVisible, tableDialogVisible)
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

const handleDefaultMenuCommand = (cmd: string) => {
  if (cmd === 'exportMd') {
    exportMarkdown()
  } else if (cmd === 'toggleOutline') {
    showOutline.value = !showOutline.value
  } else {
    emit('menu-command', cmd)
  }
}

const handleInsertTable = (table: string) => {
  editorRef.value?.insertText(table)
}

const handleOutlineNavigate = (heading: { level: number; text: string; line: number }) => {
  editorRef.value?.scrollToLine(heading.line)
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
