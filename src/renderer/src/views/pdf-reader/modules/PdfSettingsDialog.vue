<template>
  <ElDialog
    :model-value="visible"
    title="阅读器设置"
    width="480px"
    align-center
    :close-on-click-modal="true"
    top="10vh"
    @update:model-value="$emit('update:visible', $event)"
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
      <ElFormItem label="护眼模式">
        <ElSwitch
          v-model="eyeCareMode"
          active-text="开启"
          inactive-text="关闭"
          @change="onEyeCareModeChange"
        />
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

defineProps<{
  visible?: boolean
}>()

defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const windowSettings = useWindowSettingsStore()

const defaultScale = ref(windowSettings.pdfDefaultScale)
const cursorMode = ref<PdfCursorMode>(windowSettings.pdfDefaultCursorMode)
const eyeCareMode = ref(windowSettings.pdfEyeCareMode)
const maxInstances = ref(windowSettings.pdfReaderMaxInstances)

const onScaleChange = (val: number) => {
  windowSettings.setPdfDefaultScale(val)
}

const onCursorModeChange = (val: PdfCursorMode) => {
  windowSettings.setPdfDefaultCursorMode(val)
}

const onEyeCareModeChange = (val: string | number | boolean) => {
  windowSettings.setPdfEyeCareMode(Boolean(val))
}

const onMaxChange = (val: number) => {
  windowSettings.setPdfReaderMaxInstances(val)
  window.api?.updateMaxInstances('pdfReader', val)
}
</script>
