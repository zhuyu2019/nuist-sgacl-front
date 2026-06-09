<template>
  <div
    ref="editorContainer"
    class="latex-monaco-editor"
    :class="{ 'drag-over': isDragOver }"
  >
    <div v-if="isDragOver" class="upload-overlay">
      <ElIcon class="is-loading" :size="32"><Loading /></ElIcon>
      <span>释放以上传图片</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { Loading } from '@element-plus/icons-vue'
import { registerLatexLanguage } from '@/plugins/monaco-latex'

// ── Monaco Worker 环境配置（与 nuist-markdown-editor 一致） ──
self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker()
  }
}

const props = withDefaults(
  defineProps<{
    modelValue: string
    fileName: string
    language?: string
  }>(),
  { language: 'latex' }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  save: []
  uploadImage: [file: File]
}>()

const editorContainer = ref<HTMLElement>()
const isDragOver = ref(false)
let editor: monaco.editor.IStandaloneCodeEditor | null = null
let suppressValueUpdate = false

// ── 拖拽上传 ──
const handleDragOver = (e: DragEvent) => {
  e.preventDefault()
  if (e.dataTransfer?.types.includes('Files')) {
    isDragOver.value = true
  }
}
const handleDragLeave = () => {
  isDragOver.value = false
}
const handleDrop = (e: DragEvent) => {
  e.preventDefault()
  isDragOver.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file && file.type.startsWith('image/')) {
    emit('uploadImage', file)
  }
}

// 注册 LaTeX 语言（幂等，仅在首次生效）
registerLatexLanguage()

// 2s 防抖自动保存
const debouncedSave = useDebounceFn(() => {
  emit('save')
}, 2000)

onMounted(() => {
  if (!editorContainer.value) return

  editor = monaco.editor.create(editorContainer.value, {
    value: props.modelValue,
    language: props.language,
    minimap: { enabled: false },
    overviewRulerLanes: 0,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    wordWrap: 'on',
    lineNumbers: 'on',
    automaticLayout: true,
    tabSize: 2,
    fontSize: 14,
    fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
    scrollBeyondLastLine: false,
    renderLineHighlight: 'all',
    cursorBlinking: 'smooth',
    smoothScrolling: true,
    padding: { top: 16, bottom: 16 },
    lineHeight: 24,
    folding: true,
    bracketPairColorization: { enabled: true },
    guides: {
      indentation: true,
      bracketPairs: true
    },
    quickSuggestions: false,
    suggestOnTriggerCharacters: false,
    acceptSuggestionOnCommitCharacter: false,
    acceptSuggestionOnEnter: 'off',
    tabCompletion: 'off',
    wordBasedSuggestions: 'off',
    parameterHints: { enabled: false }
  })

  // 内容变更 → 更新 v-model + 触发防抖保存
  editor.onDidChangeModelContent(() => {
    const value = editor!.getValue()
    if (!suppressValueUpdate) {
      emit('update:modelValue', value)
      debouncedSave()
    }
  })

  // Ctrl+S / Cmd+S → 立即保存
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
    emit('save')
  })

  // 拖拽上传图片
  const container = editorContainer.value
  container.addEventListener('dragover', handleDragOver)
  container.addEventListener('dragleave', handleDragLeave)
  container.addEventListener('drop', handleDrop)
})

onUnmounted(() => {
  editor?.dispose()
  editor = null
  const container = editorContainer.value
  if (container) {
    container.removeEventListener('dragover', handleDragOver)
    container.removeEventListener('dragleave', handleDragLeave)
    container.removeEventListener('drop', handleDrop)
  }
})

const getSelectedText = () => {
  const selection = editor?.getSelection()
  const model = editor?.getModel()
  return selection && model ? model.getValueInRange(selection) : ''
}

const insertText = (text: string) => {
  const selection = editor?.getSelection()
  if (!editor || !selection) return

  editor.executeEdits('latex-ai-insert', [
    {
      range: selection,
      text,
      forceMoveMarkers: true
    }
  ])
  editor.focus()
}

// Expose editor instance for KaTeX hover preview and parent access
defineExpose({ getEditor: () => editor, getSelectedText, insertText })

// 监听外部 modelValue 变更，同步到编辑器
watch(
  () => props.modelValue,
  (newVal) => {
    if (editor && newVal !== editor.getValue()) {
      suppressValueUpdate = true
      editor.setValue(newVal)
      suppressValueUpdate = false
    }
  }
)
</script>

<style scoped lang="scss">
.latex-monaco-editor {
  width: 100%;
  height: 100%;
  min-height: 300px;

  :deep(.monaco-editor .scrollbar > .slider) {
    width: 6px !important;
    border-radius: 3px !important;
    background: rgba(144, 147, 153, 0.3) !important;
    transition: opacity 0.3s !important;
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
    background: rgba(144, 147, 153, 0.5) !important;
  }

  // ── 拖拽上传遮罩 ──
  &.drag-over::after {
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
</style>
