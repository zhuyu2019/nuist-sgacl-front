<template>
  <div v-if="files.length > 0" class="attachments-preview">
    <div v-for="(file, index) in files" :key="`${file.name}-${index}`" class="attachment-item">
      <ElImage
        v-if="file.type.startsWith('image/')"
        :src="file.url"
        fit="cover"
        class="attachment-image"
      />
      <div v-else class="attachment-file">
        <ElIcon :size="24"><Document /></ElIcon>
        <span class="file-name">{{ file.name }}</span>
      </div>
      <ElIcon class="remove-btn" @click="emit('remove', index)">
        <Close />
      </ElIcon>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Close, Document } from '@element-plus/icons-vue'

defineOptions({ name: 'AttachmentPreview' })

interface AttachmentFile {
  name: string
  type: string
  url: string
}

defineProps<{
  files: AttachmentFile[]
}>()

const emit = defineEmits<{
  remove: [index: number]
}>()
</script>

<style scoped lang="scss">
.attachments-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.attachment-item {
  position: relative;
  width: 56px;
  height: 56px;
  overflow: hidden;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.attachment-image {
  width: 100%;
  height: 100%;
}

.attachment-file {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
}

.file-name {
  max-width: 48px;
  margin-top: 2px;
  overflow: hidden;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remove-btn {
  position: absolute;
  top: 2px;
  right: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  color: #fff;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  font-size: 10px;

  &:hover {
    background: rgba(0, 0, 0, 0.7);
  }
}
</style>
