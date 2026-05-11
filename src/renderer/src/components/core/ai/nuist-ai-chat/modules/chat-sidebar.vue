<template>
  <div class="chat-sidebar">
    <div class="sidebar-header">
      <ElButton class="new-chat-btn" @click="$emit('new')">
        <NuistSvgIcon icon="ri:add-line" class="mr-1" /> 新建对话
      </ElButton>
    </div>

    <ElScrollbar class="sidebar-list">
      <div
        v-for="conv in conversations"
        :key="conv.id"
        :class="['conversation-item', { active: conv.id === activeId }]"
      >
        <div class="conv-content" @click="$emit('select', conv.id)">
          <NuistSvgIcon icon="ri:chat-3-line" class="conv-icon" />
          <div class="conv-info">
            <span class="conv-title">{{ conv.title || '新对话' }}</span>
            <span class="conv-time">{{ formatTime(conv.updatedAt || conv.createdAt) }}</span>
          </div>
        </div>
        <ElDropdown
          trigger="click"
          @command="
            (cmd: string) => {
              if (cmd === 'rename') $emit('rename', conv.id)
              else if (cmd === 'delete') $emit('delete', conv.id)
            }
          "
        >
          <ElButton text size="small" class="conv-more">
            <NuistSvgIcon icon="ri:more-2-line" />
          </ElButton>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="rename">重命名</ElDropdownItem>
              <ElDropdownItem command="delete">删除</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </div>
    </ElScrollbar>

    <div class="sidebar-footer">
      <div class="footer-left">
        <NuistSvgIcon icon="ri:robot-line" :size="16" />
        <span class="text-xs">Powered by AI</span>
      </div>
      <div class="footer-actions">
        <AiActionButton
          :icon="isDark ? 'ri:sun-line' : 'ri:moon-line'"
          :size="32"
          :icon-size="18"
          shape="rounded"
          :radius="6"
          @click="toggleTheme"
        />
        <AiActionButton
          icon="ri:settings-3-line"
          :size="32"
          :icon-size="18"
          shape="rounded"
          :radius="6"
          @click="$emit('settings')"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AiActionButton from '@/components/core/ai/ai-action-button.vue'
import { useTheme } from '@/hooks/core/useTheme'
import { useCommon } from '@/hooks/core/useCommon'
import { SystemThemeEnum } from '@/enums/appEnum'
import { useSettingStore } from '@/store/modules/setting'
import { storeToRefs } from 'pinia'

defineOptions({ name: 'ChatSidebar' })

const props = defineProps<{
  conversations: any[]
  activeId: string
}>()

defineEmits<{
  new: []
  select: [id: string]
  rename: [id: string]
  delete: [id: string]
  settings: []
}>()

const { isDark } = storeToRefs(useSettingStore())

const toggleTheme = () => {
  useTheme().switchThemeStyles(isDark.value ? SystemThemeEnum.LIGHT : SystemThemeEnum.DARK)
  useCommon().refresh()
}

const formatTime = (time?: string): string => {
  if (!time) return ''
  const date = new Date(time)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))

  if (days === 0) {
    const hours = Math.floor(diff / (1000 * 60 * 60))
    if (hours === 0) {
      const minutes = Math.floor(diff / (1000 * 60))
      if (minutes < 1) return '刚刚'
      return `${minutes}分钟前`
    }
    return `${hours}小时前`
  } else if (days === 1) {
    return '昨天'
  } else if (days < 7) {
    return `${days}天前`
  } else {
    return `${date.getMonth() + 1}/${date.getDate()}`
  }
}
</script>

<style scoped lang="scss">
.chat-sidebar {
  display: flex;
  flex-direction: column;
  width: 240px;
  height: 100%;
  background: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-light);
  flex-shrink: 0;

  .sidebar-header {
    padding: 12px 8px;

    .new-chat-btn {
      width: 100%;
    }
  }

  .sidebar-list {
    flex: 1;
    padding: 0 8px;

    .conversation-item {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 8px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 0.2s;
      margin-bottom: 8px;
      border: 1px solid var(--el-border-color-lighter);

      &:hover {
        background: var(--el-fill-color);

        .conv-more {
          opacity: 1;
        }
      }

      &.active {
        background: var(--el-color-primary-light-9);
        border-color: var(--el-color-primary);

        .conv-more {
          opacity: 1;
        }
      }

      .conv-content {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        flex: 1;
        min-width: 0;

        .conv-icon {
          flex-shrink: 0;
          color: var(--el-text-color-secondary);
          margin-top: 2px;
        }

        .conv-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
          flex: 1;
          min-width: 0;

          .conv-title {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: 13px;
            line-height: 1.4;
          }

          .conv-time {
            font-size: 11px;
            color: var(--el-text-color-placeholder);
          }
        }
      }

      .conv-more {
        opacity: 0;
        transition: all 0.2s;
        flex-shrink: 0;

        &:hover {
          background: var(--el-fill-color-dark) !important;
        }
      }
    }
  }

  .sidebar-footer {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 10px 12px;
    border-top: 1px solid var(--el-border-color-light);
    color: var(--el-text-color-placeholder);
    font-size: 12px;

    .footer-left {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .footer-actions {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }
}
</style>
