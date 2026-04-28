<template>
  <ElDialog
    v-model="visible"
    title="编辑器设置"
    width="480px"
    align-center
    :close-on-click-modal="true"
    top="10vh"
  >
    <ElForm label-width="90px" label-position="right" size="default">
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
import { useWindowSettingsStore } from '@/store/modules/windowSettings'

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

const maxInstances = ref(windowSettings.noteEditorMaxInstances)

const onMaxChange = (val: number) => {
  windowSettings.setNoteEditorMaxInstances(val)
  window.api?.updateMaxInstances('noteEditor', val)
}
</script>
