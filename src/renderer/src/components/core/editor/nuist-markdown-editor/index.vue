<template>
  <div class="nuist-markdown-editor" ref="containerRef">
    <EditorFloatingBar class="editor-floating-bar" :is-read-mode="isReadMode" @toggle-mode="toggleMode" @command="handleFloatingCommand" />
    <EditorToolbar v-if="!isReadMode" class="editor-toolbar" @command="handleToolbarCommand" />
    <div class="editor-main" :class="{ 'is-read-mode': isReadMode }">
      <div v-if="!isReadMode" class="editor-area" ref="editorAreaRef">
        <EditorArea ref="editorRef" v-model:content="content" @scroll="handleEditorScroll" />
      </div>
      <div class="preview-area" ref="previewAreaRef" @scroll="handlePreviewScroll">
        <PreviewArea ref="previewRef" :content="content" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import EditorArea from './modules/editor-area.vue'
import EditorToolbar from './modules/editor-toolbar.vue'
import PreviewArea from './modules/preview-area.vue'
import EditorFloatingBar from './modules/editor-floating-bar.vue'

interface Props {
  modelValue?: string
}

interface Emits {
  (e: 'update:modelValue', value: string): void
  (e: 'save'): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: ''
})

const emit = defineEmits<Emits>()

const containerRef = ref<HTMLElement>()
const previewAreaRef = ref<HTMLElement>()
const editorRef = ref<InstanceType<typeof EditorArea>>()

const isScrolling = ref(false)

const content = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const isReadMode = ref(false)

const toggleMode = () => {
  isReadMode.value = !isReadMode.value
}

const handleFloatingCommand = (_cmd: string) => {
  ElMessage.info('功能开发中')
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
  console.log('Toolbar command:', command)
}

const exportMarkdown = () => {
  const blob = new Blob([props.modelValue], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `note_${Date.now()}.md`
  a.click()
  URL.revokeObjectURL(url)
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

defineExpose({ focus, exportMarkdown })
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
  margin-top: 56px;
}

.editor-area {
  flex: 1;
  min-width: 0;
  border-right: 1px solid var(--nuist-gray-200);
  overflow: hidden;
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
