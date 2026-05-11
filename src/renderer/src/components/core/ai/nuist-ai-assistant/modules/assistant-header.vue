<template>
  <div class="assistant-header">
    <div class="header-main">
      <span class="header-title">AI 助手</span>
      <div class="header-center">
        <template v-if="renaming">
          <ElInput
            ref="renameInputRef"
            v-model="renameText"
            size="small"
            class="rename-input"
            @keydown.enter="confirmRename"
            @keydown.esc="cancelRename"
            @blur="confirmRename"
          />
        </template>
        <template v-else>
          <span class="conv-name">{{ currentConvTitle }}</span>
          <AiActionButton
            v-if="props.currentConvId"
            icon="ri:edit-line"
            :bordered="false"
            :size="24"
            :icon-size="14"
            shape="rounded"
            :radius="4"
            @click="startRename"
          />
        </template>
      </div>
      <div class="header-actions">
        <NuistIconButton icon="ri:settings-3-line" title="设置" @click="$emit('settings')" />
        <NuistIconButton icon="ri:add-line" title="新建对话" @click="$emit('new-conversation')" />
        <ElDropdown trigger="click">
          <NuistIconButton icon="ri:history-line" title="历史记录" />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem
                v-for="conv in conversations"
                :key="conv.id"
                :class="{ 'is-active': conv.id === currentConvId }"
              >
                <div class="conv-row" @click="handleSelectConversation(conv.id)">
                  <span class="conv-title">{{ conv.title || '新对话' }}</span>
                  <AiActionButton
                    icon="ri:delete-bin-line"
                    type="danger"
                    :bordered="false"
                    :size="22"
                    :icon-size="12"
                    shape="rounded"
                    :radius="4"
                    class="conv-delete-btn"
                    @mousedown.stop="handleDeleteConversation(conv.id)"
                  />
                </div>
              </ElDropdownItem>
              <ElDropdownItem v-if="conversations.length === 0" disabled>
                <span class="conv-empty">暂无历史记录</span>
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
        <NuistIconButton
          icon="ri:close-line"
          title="关闭"
          class="close-btn"
          @click="$emit('close')"
        />
      </div>
    </div>

    <div v-if="selectedText" class="context-preview">
      <ElTag size="small" type="info">已选中 {{ selectedText.length }} 字</ElTag>
      <ElTooltip :content="selectedText" placement="top">
        <span class="context-text">{{ selectedText }}</span>
      </ElTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'AssistantHeader' })

const props = defineProps<{
  conversations: any[]
  currentConvId: string
  selectedText?: string
}>()

const emit = defineEmits<{
  'update:currentConvId': [val: string]
  'delete-conversation': [convId: string]
  'rename-conversation': [convId: string, title: string]
  'new-conversation': []
  settings: []
  close: []
}>()

const renaming = ref(false)
const renameText = ref('')
const renameInputRef = ref<InstanceType<typeof ElInput>>()

const currentConv = computed(() => props.conversations.find((c) => c.id === props.currentConvId))
const currentConvTitle = computed(() => currentConv.value?.title || '新对话')

const startRename = () => {
  renameText.value = currentConvTitle.value
  renaming.value = true
  nextTick(() => {
    renameInputRef.value?.focus()
  })
}

const confirmRename = () => {
  const title = renameText.value.trim()
  if (title && props.currentConvId && title !== currentConvTitle.value) {
    emit('rename-conversation', props.currentConvId, title)
  }
  renaming.value = false
}

const cancelRename = () => {
  renaming.value = false
}

const handleSelectConversation = (convId: string) => {
  emit('update:currentConvId', convId)
}

const handleDeleteConversation = (convId: string) => {
  emit('delete-conversation', convId)
}
</script>

<style scoped lang="scss">
.assistant-header {
  padding: 12px;
  border-bottom: 1px solid var(--el-border-color-light);

  .header-main {
    display: flex;
    align-items: center;
    justify-content: space-between;

    .header-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      flex-shrink: 0;
    }

    .header-center {
      display: flex;
      align-items: center;
      gap: 4px;
      max-width: 50%;
      overflow: hidden;

      .conv-name {
        font-size: 15px;
        font-weight: 700;
        color: var(--el-text-color-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .rename-input {
        width: 160px;

        :deep(.el-input__wrapper) {
          background: var(--el-fill-color-light);
          box-shadow: none;
        }
      }
    }

    .header-actions {
      display: flex;
      align-items: center;

      > :deep(.nuist-icon-button),
      > :deep(.el-dropdown .nuist-icon-button) {
        margin-left: 2px;
      }

      .close-btn {
        margin-right: 4px;
      }
    }
  }

  .context-preview {
    margin-top: 10px;
    padding: 6px 8px;
    background: var(--el-fill-color-light);
    border-radius: 6px;
    font-size: 12px;

    .context-text {
      display: block;
      margin-top: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--el-text-color-secondary);
    }
  }
}

.conv-title {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.conv-delete-btn {
  flex-shrink: 0;

  :deep(.nuist-svg-icon) {
    color: var(--el-color-danger);
  }
}

.conv-empty {
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

:deep(.el-dropdown-menu__item.is-active) {
  color: var(--el-color-primary);
  font-weight: 500;
}
</style>
