<template>
  <ElDialog
    v-model="visible"
    title="编辑器设置"
    width="480px"
    align-center
    :close-on-click-modal="true"
    top="10vh"
  >
    <ElForm label-width="100px" label-position="right" size="default">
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
      <ElFormItem label="同步滚动">
        <ElSwitch v-model="syncScroll" @change="onSyncScrollChange" />
        <span class="setting-hint">编辑区与预览区滚动同步</span>
      </ElFormItem>
      <ElFormItem label="折叠按钮">
        <ElSwitch v-model="collapseAlwaysVisible" @change="onCollapseAlwaysVisibleChange" />
        <span class="setting-hint">笔记列表折叠按钮常驻显示</span>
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
const syncScroll = ref(windowSettings.editorSyncScroll)
const collapseAlwaysVisible = ref(windowSettings.noteSidebarCollapseAlwaysVisible)

const onMaxChange = (val: number) => {
  windowSettings.setNoteEditorMaxInstances(val)
  window.api?.updateMaxInstances('noteEditor', val)
}

const onSyncScrollChange = (val: string | number | boolean) => {
  windowSettings.setEditorSyncScroll(val as boolean)
}

const onCollapseAlwaysVisibleChange = (val: string | number | boolean) => {
  windowSettings.setNoteSidebarCollapseAlwaysVisible(val as boolean)
}
</script>

<style scoped lang="scss">
.setting-hint {
  margin-left: 12px;
  font-size: 12px;
  color: var(--nuist-gray-500);
}
</style>
