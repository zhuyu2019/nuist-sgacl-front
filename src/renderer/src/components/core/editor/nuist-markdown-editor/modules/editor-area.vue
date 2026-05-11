<template>
  <div
    ref="editorContainer"
    class="editor-container"
    :class="{ 'drag-over': isDragOver }"
    @dragover.prevent="handleDragOver"
    @dragleave.prevent="handleDragLeave"
    @drop.prevent="handleDrop"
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
import { Loading } from '@element-plus/icons-vue'

import { useMonacoEditor } from '../hooks/useMonacoEditor'
import { useMonacoTheme } from '../hooks/useMonacoTheme'
import { useEditorUpload } from '../hooks/useEditorUpload'
import { useEditorOperations } from '../hooks/useEditorOperations'

interface Props {
  content?: string
}

const props = withDefaults(defineProps<Props>(), { content: '' })
const emit = defineEmits<{
  (e: 'update:content', value: string): void
  (e: 'scroll', scrollTop: number, scrollHeight: number, firstVisibleLine?: number): void
  (e: 'shortcut', command: string): void
}>()

const editorContainer = ref<HTMLElement>()

const editorInstanceRef: { value: monaco.editor.IStandaloneCodeEditor | null } = { value: null }
const currentThemeRef: { value: string } = { value: '' }

const { isDark } = useMonacoTheme(editorInstanceRef, currentThemeRef)
const { isDragOver, isUploading, handleDragOver, handleDragLeave, handleDrop, handlePaste } =
  useEditorUpload(editorInstanceRef)
const { insertText, insertImage, wrapText, insertLinePrefix } =
  useEditorOperations(editorInstanceRef)
const { createEditor, destroyEditor, setContent, setScrollRatio, scrollToLine, focus, undo, redo } =
  useMonacoEditor(editorInstanceRef, editorContainer, props.content, emit)

onMounted(() => {
  createEditor(isDark.value ? 'nuist-dark' : 'nuist-light', {
    handlePaste,
    insertText,
    insertImage,
    wrapText,
    insertLinePrefix
  })
})

onUnmounted(() => {
  destroyEditor()
})

watch(
  () => props.content,
  (newContent) => {
    setContent(newContent)
  }
)

defineExpose({
  focus,
  undo,
  redo,
  setScrollRatio,
  scrollToLine,
  insertText,
  insertImage,
  wrapText,
  insertLinePrefix
})
</script>

<style scoped lang="scss">
@use '../styles/monaco-overrides.scss';
</style>
