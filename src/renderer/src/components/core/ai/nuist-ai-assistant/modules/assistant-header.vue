<template>
  <div class="assistant-header">
    <div class="header-main">
      <span class="header-title">AI 助手</span>
      <div class="header-actions">
        <NuistIconButton icon="ri:add-line" title="新建对话" @click="$emit('new-conversation')" />
        <ElDropdown trigger="click" @command="handleSelectConversation">
          <NuistIconButton icon="ri:history-line" title="历史记录" />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem
                v-for="conv in conversations"
                :key="conv.id"
                :command="conv.id"
                :class="{ 'is-active': conv.id === currentConvId }"
              >
                <span class="conv-title">{{ conv.title || '新对话' }}</span>
              </ElDropdownItem>
              <ElDropdownItem v-if="conversations.length === 0" disabled>
                <span class="conv-empty">暂无历史记录</span>
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
        <NuistIconButton icon="ri:close-line" title="关闭" class="close-btn" @click="$emit('close')" />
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
  'new-conversation': []
  close: []
}>()

const handleSelectConversation = (convId: string) => {
  emit('update:currentConvId', convId)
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

.conv-empty {
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

:deep(.el-dropdown-menu__item.is-active) {
  color: var(--el-color-primary);
  font-weight: 500;
}
</style>
