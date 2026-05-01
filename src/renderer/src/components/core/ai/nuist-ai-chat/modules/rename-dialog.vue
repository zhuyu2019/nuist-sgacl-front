<template>
  <ElDialog
    v-model="dialogVisible"
    title="重命名对话"
    width="360px"
    :close-on-click-modal="false"
  >
    <ElInput
      v-model="newTitle"
      placeholder="请输入新标题"
      maxlength="50"
      show-word-limit
      @keydown.enter="handleConfirm"
    />
    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :disabled="!newTitle.trim()" @click="handleConfirm">
        确定
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
defineOptions({ name: 'RenameDialog' })

const props = defineProps<{
  visible: boolean
  title?: string
}>()

const emit = defineEmits<{
  'update:visible': [val: boolean]
  confirm: [title: string]
}>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const newTitle = ref('')

watch(() => props.visible, (val) => {
  if (val) {
    newTitle.value = props.title || ''
  }
})

const handleConfirm = () => {
  if (newTitle.value.trim()) {
    emit('confirm', newTitle.value.trim())
    dialogVisible.value = false
  }
}
</script>
