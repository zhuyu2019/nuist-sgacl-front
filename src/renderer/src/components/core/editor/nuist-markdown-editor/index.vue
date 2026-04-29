<template>
  <div class="nuist-markdown-editor" ref="containerRef">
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
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </div>
      </slot>
    </div>
    <EditorFloatingBar
      class="editor-floating-bar"
      :is-read-mode="isReadMode"
      @toggle-mode="toggleMode"
      @open-help="handleOpenHelp"
      @open-settings="handleOpenSettings"
    />
    <EditorToolbar v-if="!isReadMode" class="editor-toolbar" @command="handleToolbarCommand" />
    <div class="editor-main" :class="{ 'is-read-mode': isReadMode }">
      <div
        v-if="!isReadMode"
        class="editor-area"
        ref="editorAreaRef"
        :style="{ width: editorWidth + '%' }"
      >
        <EditorArea ref="editorRef" v-model:content="content" @scroll="handleEditorScroll" />
      </div>
      <div
        v-if="!isReadMode"
        class="splitter"
        @mousedown="startResize"
        :class="{ dragging: isDragging }"
      ></div>
      <div class="preview-area" ref="previewAreaRef" @scroll="handlePreviewScroll">
        <PreviewArea ref="previewRef" :content="content" :is-read-mode="isReadMode" @edit-image="handleEditImage" />
      </div>
    </div>

    <ImageUploadDialog
      v-model:visible="imageDialogVisible"
      :edit-image="editImageInfo"
      @insert="handleInsertImage"
      @update="handleUpdateImage"
    />
  </div>
</template>

<script setup lang="ts">
import EditorArea from './modules/editor-area.vue'
import EditorToolbar from './modules/editor-toolbar.vue'
import PreviewArea from './modules/preview-area.vue'
import EditorFloatingBar from './modules/editor-floating-bar.vue'
import ImageUploadDialog from './modules/image-upload-dialog.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

interface Props {
  modelValue?: string
}

interface Emits {
  (e: 'update:modelValue', value: string): void
  (e: 'save'): void
  (e: 'menu-command', cmd: string): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: ''
})

const emit = defineEmits<Emits>()

const containerRef = ref<HTMLElement>()
const previewAreaRef = ref<HTMLElement>()
const editorRef = ref<InstanceType<typeof EditorArea>>()

const isScrolling = ref(false)
const editorWidth = ref(50)
const isDragging = ref(false)
const imageDialogVisible = ref(false)
const editImageInfo = ref<{
  url: string
  alt: string
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
  rawText: string
} | null>(null)

const content = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const isReadMode = ref(false)

watch(imageDialogVisible, (val) => {
  if (!val) {
    editImageInfo.value = null
  }
})

const toggleMode = () => {
  isReadMode.value = !isReadMode.value
}

const handleOpenHelp = () => {
  emit('menu-command', 'help')
}

const handleOpenSettings = () => {
  emit('menu-command', 'settings')
}

const handleDefaultMenuCommand = (cmd: string) => {
  if (cmd === 'exportMd') {
    exportMarkdown()
  } else {
    emit('menu-command', cmd)
  }
}

const handleEditorScroll = (scrollTop: number, scrollHeight: number) => {
  if (isScrolling.value) return
  isScrolling.value = true

  const previewEl = previewAreaRef.value
  if (previewEl && scrollHeight > 0) {
    const ratio = scrollTop / scrollHeight
    previewEl.scrollTop = ratio * previewEl.scrollHeight
  }

  requestAnimationFrame(() => {
    isScrolling.value = false
  })
}

const handlePreviewScroll = () => {
  if (isScrolling.value) return
  isScrolling.value = true

  const previewEl = previewAreaRef.value
  if (previewEl) {
    const ratio = previewEl.scrollTop / previewEl.scrollHeight
    editorRef.value?.setScrollRatio(ratio)
  }

  requestAnimationFrame(() => {
    isScrolling.value = false
  })
}

const handleToolbarCommand = (command: string) => {
  if (!editorRef.value) return

  switch (command) {
    case 'bold':
      editorRef.value.wrapText('**', '**')
      break
    case 'italic':
      editorRef.value.wrapText('*', '*')
      break
    case 'strikethrough':
      editorRef.value.wrapText('~~', '~~')
      break
    case 'heading1':
    case 'heading2':
    case 'heading3':
    case 'heading4':
    case 'heading5':
    case 'heading6':
      const level = command.replace('heading', '')
      editorRef.value.insertLinePrefix('#'.repeat(Number(level)) + ' ')
      break
    case 'ul':
      editorRef.value.insertText('- ')
      break
    case 'ol':
      editorRef.value.insertText('1. ')
      break
    case 'quote':
      editorRef.value.insertText('> ')
      break
    case 'code':
      editorRef.value.insertText('```\n\n```')
      break
    case 'code-plain':
      editorRef.value.insertText('```\n\n```')
      break
    default:
      if (command.startsWith('code-')) {
        const lang = command.replace('code-', '')
        editorRef.value.insertText('```' + lang + '\n\n```')
      }
      break
    case 'link':
      editorRef.value.insertText('[](url)')
      break
    case 'image':
      imageDialogVisible.value = true
      break
    case 'table':
      editorRef.value.insertText('| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |')
      break
  }
}

const handleInsertImage = (html: string) => {
  editorRef.value?.insertText(html)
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

const handleUpdateImage = (rawText: string, newHtml: string) => {
  const newContent = content.value.replace(rawText, newHtml)
  emit('update:modelValue', newContent)
  editImageInfo.value = null
}

const focus = () => {
  editorRef.value?.focus()
}

const startResize = (e: MouseEvent) => {
  e.preventDefault()
  isDragging.value = true

  const handleMouseMove = (moveEvent: MouseEvent) => {
    if (!containerRef.value) return
    const containerRect = containerRef.value.getBoundingClientRect()
    const newWidth = ((moveEvent.clientX - containerRect.left) / containerRect.width) * 100
    editorWidth.value = Math.min(80, Math.max(20, newWidth))
  }

  const handleMouseUp = () => {
    isDragging.value = false
    document.removeEventListener('mousemove', handleMouseMove)
    document.removeEventListener('mouseup', handleMouseUp)
  }

  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', handleMouseUp)
}

onMounted(() => {
  const handleKeydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 's':
          e.preventDefault()
          emit('save')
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

defineExpose({ focus })
</script>

<style scoped lang="scss">
.nuist-markdown-editor {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  overflow: hidden;
  background: var(--default-box-color);
}

.md-floating-menu {
  position: absolute;
  top: 12px;
  left: 20px;
  z-index: 30;
}

.editor-floating-bar {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 30;
}

.editor-toolbar {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 20;
  display: flex;
  justify-content: center;
}

.editor-main {
  display: flex;
  flex: 1;
  min-height: 0;
  margin-top: 68px;
}

.editor-area {
  flex: none;
  min-width: 0;
  overflow: hidden;
}

.splitter {
  width: 1px;
  cursor: col-resize;
  background: var(--nuist-gray-200);
  transition: width 0.2s, background 0.2s;
  flex-shrink: 0;
  position: relative;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: -3px;
    width: 7px;
    height: 100%;
  }

  &:hover,
  &.dragging {
    width: 5px;
    background: var(--el-color-primary);
  }
}

.preview-area {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.editor-main.is-read-mode {
  .preview-area {
    flex: none;
    width: 100%;
  }
}
</style>
