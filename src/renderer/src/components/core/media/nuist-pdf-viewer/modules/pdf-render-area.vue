<template>
  <div
    v-loading="isInitialLoading"
    class="pdf-viewer-wrapper overflow-y-auto overflow-x-hidden bg-g-100 flex-1 w-full relative box-border pt-20 custom-scrollbar"
    :style="rendererStyle"
    element-loading-text="PDF渲染中..."
  >
    <div ref="pdfContainerRef" class="pdf-container w-fit min-w-full mx-auto box-border"></div>
  </div>
</template>

<script setup lang="ts">
import { usePdfViewer } from '../composables/usePdfViewer'
import type { RendererConfig } from '../types'

const props = defineProps<{
  rendererConfig?: RendererConfig
}>()

const { isInitialLoading } = usePdfViewer()

const emit = defineEmits<{
  (e: 'containerReady', container: HTMLElement): void
}>()

const pdfContainerRef = ref<HTMLElement | null>(null)

const rendererStyle = computed(() => {
  const config = props.rendererConfig || {}
  const style: Record<string, string | number> = {}

  if (config.width !== undefined) {
    style.width = config.width
  }
  if (config.height !== undefined) {
    style.height = config.height
  }
  if (config.minWidth !== undefined) {
    style.minWidth = config.minWidth
  }
  if (config.minHeight !== undefined) {
    style.minHeight = config.minHeight
  }
  if (config.maxWidth !== undefined) {
    style.maxWidth = config.maxWidth
  }
  if (config.maxHeight !== undefined) {
    style.maxHeight = config.maxHeight
  }

  return style
})

onMounted(() => {
  if (pdfContainerRef.value) {
    emit('containerReady', pdfContainerRef.value)
  }
})

defineExpose({
  pdfContainerRef
})
</script>

<style scoped lang="scss">
.pdf-viewer-wrapper {
  background-color: var(--nuist-gray-100);
}

.custom-scrollbar {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
  transition: scrollbar-color 0.3s ease;

  &::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 4px;
    transition: background 0.3s ease;
  }

  &:hover {
    scrollbar-color: var(--nuist-gray-400) transparent;

    &::-webkit-scrollbar-thumb {
      background: var(--nuist-gray-400);

      &:hover {
        background: var(--nuist-gray-500);
      }
    }
  }
}
</style>
