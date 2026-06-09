<template>
  <section class="settings-section profile-section">
    <div class="avatar-wrap">
      <ElAvatar :size="76" :src="avatarPreview" class="avatar-edit" @click="triggerUpload" />
      <button class="avatar-camera" type="button" @click="triggerUpload">
        <NuistSvgIcon icon="ri:camera-line" :size="14" />
      </button>
      <input
        ref="fileInputRef"
        type="file"
        accept="image/*"
        style="display: none"
        @change="handleFileChange"
      />
    </div>

    <div class="profile-main">
      <div class="section-title-row">
        <div>
          <h3>基础信息</h3>
          <p>控制聊天窗口里的助手名称、头像和会话排序。</p>
        </div>
      </div>
      <div class="profile-grid">
        <label class="field-block">
          <span>AI 名称</span>
          <ElInput :model-value="name" placeholder="AI 助手" @update:model-value="emitName" />
        </label>
        <label class="field-block">
          <span>会话排序</span>
          <ElSelect
            :model-value="sortOrder"
            style="width: 100%"
            teleported
            @update:model-value="emitSortOrder"
          >
            <ElOption value="time-desc" label="时间倒序" />
            <ElOption value="time-asc" label="时间正序" />
            <ElOption value="title" label="按标题" />
          </ElSelect>
        </label>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { SortOrder } from '@/store/modules/aiSettings'

defineOptions({ name: 'BasicSettingsSection' })

defineProps<{
  name: string
  avatarPreview: string
  sortOrder: SortOrder
}>()

const emit = defineEmits<{
  'update:name': [value: string]
  'update:sortOrder': [value: SortOrder]
  'avatar-file': [file: File]
}>()

const fileInputRef = ref<HTMLInputElement>()

function triggerUpload() {
  fileInputRef.value?.click()
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('avatar-file', file)
  input.value = ''
}

function emitName(value: string | number) {
  emit('update:name', String(value))
}

function emitSortOrder(value: string | number | boolean | undefined) {
  emit('update:sortOrder', String(value || 'time-desc') as SortOrder)
}
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.profile-section {
  display: grid;
  grid-template-columns: 92px 1fr;
  gap: 14px;
  align-items: center;
}

.avatar-wrap {
  position: relative;
  width: 76px;
  height: 76px;
}

.avatar-edit {
  cursor: pointer;
  border: 1px solid var(--el-border-color-lighter);
}

.avatar-camera {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  border: 2px solid var(--el-bg-color);
  border-radius: 50%;
  background: var(--el-color-primary);
  cursor: pointer;
}

.profile-main {
  min-width: 0;
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

.profile-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.field-block {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;

  > span {
    font-size: 12px;
    font-weight: 600;
    color: var(--el-text-color-secondary);
  }
}
</style>
