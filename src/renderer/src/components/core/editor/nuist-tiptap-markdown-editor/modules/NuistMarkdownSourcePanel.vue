<template>
  <div class="source-panel">
    <div ref="sourceEditorRef" class="source-monaco"></div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits<{
  (e: 'ready', el: HTMLElement | undefined): void
}>()

const sourceEditorRef = ref<HTMLElement>()

onMounted(async () => {
  await nextTick()
  emit('ready', sourceEditorRef.value)
})

onBeforeUnmount(() => {
  emit('ready', undefined)
})
</script>

<style scoped lang="scss">
.source-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--el-fill-color-extra-light);
}

.source-monaco {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.source-monaco :deep(.monaco-editor),
.source-monaco :deep(.monaco-editor-background),
.source-monaco :deep(.margin) {
  background: var(--el-fill-color-extra-light) !important;
}

.source-monaco :deep(.current-line) {
  border-color: var(--el-border-color-light) !important;
}

.source-monaco :deep(.monaco-editor .scrollbar > .slider) {
  width: 6px !important;
  border-radius: 3px !important;
  background: rgba(144, 147, 153, 0.3) !important;
}

.source-monaco :deep(.monaco-editor .scrollbar.vertical) {
  width: 8px !important;
}

.source-monaco :deep(.monaco-editor .scrollbar.horizontal) {
  height: 8px !important;
}

.source-monaco :deep(.monaco-editor .scrollbar > .slider:hover) {
  width: 6px !important;
  border-radius: 3px !important;
  background: rgba(144, 147, 153, 0.5) !important;
}

:global(.dark) .source-panel {
  background: #111827;
}

:global(.dark) .source-monaco :deep(.monaco-editor),
:global(.dark) .source-monaco :deep(.monaco-editor-background),
:global(.dark) .source-monaco :deep(.margin) {
  background: #111827 !important;
}

:global(.dark) .source-monaco :deep(.monaco-editor .scrollbar > .slider) {
  background: rgba(255, 255, 255, 0.2) !important;
}

:global(.dark) .source-monaco :deep(.monaco-editor .scrollbar > .slider:hover) {
  background: rgba(255, 255, 255, 0.4) !important;
}
</style>
