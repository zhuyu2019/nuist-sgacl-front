<template>
  <ElDialog
    v-model="visible"
    title="阅读器设置"
    width="480px"
    align-center
    :close-on-click-modal="true"
    top="10vh"
  >
    <ElForm label-width="90px" label-position="right" size="default">
      <ElFormItem label="默认缩放">
        <ElSelect v-model="defaultScale" class="w-full" @change="onScaleChange">
          <ElOption label="100%" :value="1" />
          <ElOption label="125%" :value="1.25" />
          <ElOption label="150%" :value="1.5" />
          <ElOption label="200%" :value="2" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="光标模式">
        <ElSelect v-model="cursorMode" class="w-full" @change="onCursorModeChange">
          <ElOption label="选择模式" value="select" />
          <ElOption label="拖拽模式" value="pan" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="最大实例数">
        <ElSelect v-model="maxInstances" class="w-full" @change="onMaxChange">
          <ElOption label="不限" :value="0" />
          <ElOption label="1 个" :value="1" />
          <ElOption label="2 个" :value="2" />
          <ElOption label="3 个" :value="3" />
          <ElOption label="4 个" :value="4" />
          <ElOption label="5 个" :value="5" />
        </ElSelect>
      </ElFormItem>
    </ElForm>
  </ElDialog>
</template>

<script setup lang="ts">
import { useWindowSettingsStore, type PdfCursorMode } from '@/store/modules/windowSettings'

interface Props {
  visible?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
})

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const windowSettings = useWindowSettingsStore()

const defaultScale = ref(windowSettings.pdfDefaultScale)
const cursorMode = ref<PdfCursorMode>(windowSettings.pdfDefaultCursorMode)
const maxInstances = ref(windowSettings.pdfReaderMaxInstances)

const onScaleChange = (val: number) => {
  windowSettings.setPdfDefaultScale(val)
}

const onCursorModeChange = (val: PdfCursorMode) => {
  windowSettings.setPdfDefaultCursorMode(val)
}

const onMaxChange = (val: number) => {
  windowSettings.setPdfReaderMaxInstances(val)
  window.api?.updateMaxInstances('pdfReader', val)
}
</script>
