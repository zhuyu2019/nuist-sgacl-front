<template>
  <div
    class="pdf-viewer-wrapper overflow-y-auto overflow-x-hidden bg-gray-100 flex-1 w-full relative box-border pt-20"
    :style="rendererStyle"
    v-loading="isInitialLoading"
    element-loading-text="PDF渲染中..."
  >
    <div class="pdf-container w-fit min-w-full mx-auto box-border" ref="pdfContainerRef"></div>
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

<style scoped lang="scss"></style>
