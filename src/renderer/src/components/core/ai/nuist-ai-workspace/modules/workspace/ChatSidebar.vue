<template>
  <div class="chat-sidebar" :class="{ collapsed: isCollapsed }">
    <div v-show="!isCollapsed" class="sidebar-content-wrapper">
      <div class="sidebar-header">
        <ElButton class="new-chat-btn" @click="$emit('new')">
          <NuistSvgIcon icon="ri:add-line" class="mr-1" /> 新建对话
        </ElButton>
        <ExecutionModeDropdown
          class="sidebar-mode-switch"
          placement="bottom-end"
          :size="36"
          :icon-size="15"
        />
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
                else if (cmd === 'export') $emit('export', conv.id)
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
                <ElDropdownItem command="export">导出 Markdown</ElDropdownItem>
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
          <NuistActionButton
            :icon="isDark ? 'ri:sun-line' : 'ri:moon-line'"
            :size="32"
            :icon-size="18"
            shape="rounded"
            :radius="6"
            @click="toggleTheme"
          />
          <NuistActionButton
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

    <button class="sidebar-collapse-btn" type="button" @click="toggleCollapse">
      <NuistSvgIcon :icon="isCollapsed ? 'ri:arrow-right-wide-fill' : 'ri:arrow-left-wide-fill'" />
    </button>
  </div>
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import ExecutionModeDropdown from './ExecutionModeDropdown.vue'
import { useTheme } from '@/hooks/core/useTheme'
import { useCommon } from '@/hooks/core/useCommon'
import { SystemThemeEnum } from '@/enums/appEnum'
import { useSettingStore } from '@/store/modules/setting'
import { storeToRefs } from 'pinia'

defineOptions({ name: 'ChatSidebar' })

defineProps<{
  conversations: any[]
  activeId: string
}>()

defineEmits<{
  new: []
  select: [id: string]
  rename: [id: string]
  export: [id: string]
  delete: [id: string]
  settings: []
}>()

const { isDark } = storeToRefs(useSettingStore())
const isCollapsed = ref(false)

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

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
      return `${minutes} 分钟前`
    }
    return `${hours} 小时前`
  }
  if (days === 1) return '昨天'
  if (days < 7) return `${days} 天前`
  return `${date.getMonth() + 1}/${date.getDate()}`
}
</script>

<style scoped lang="scss">
.chat-sidebar {
  position: relative;
  display: flex;
  flex-shrink: 0;
  width: 240px;
  height: 100%;
  overflow: visible;
  background: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-light);
  transition:
    width 0.24s ease,
    border-color 0.24s ease;

  &.collapsed {
    width: 0;
    border-right-color: transparent;
  }

  &:hover {
    .sidebar-collapse-btn {
      opacity: 1;
    }
  }
}

.sidebar-content-wrapper {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.sidebar-header {
  position: relative;
  padding: 12px 8px;

  .new-chat-btn {
    width: calc(100% - 44px);
    height: 36px;
  }

  .sidebar-mode-switch {
    position: absolute;
    top: 12px;
    right: 8px;
    width: 36px;
    height: 36px;
  }
}

.sidebar-list {
  flex: 1;
  padding: 0 8px;
}

.conversation-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px;
  margin-bottom: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  cursor: pointer;
  transition:
    background 0.2s,
    border-color 0.2s;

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
}

.conv-content {
  display: flex;
  flex: 1;
  gap: 8px;
  align-items: flex-start;
  min-width: 0;
}

.conv-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--el-text-color-secondary);
}

.conv-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.conv-title {
  overflow: hidden;
  font-size: 13px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-time {
  color: var(--el-text-color-placeholder);
  font-size: 11px;
}

.conv-more {
  flex-shrink: 0;
  opacity: 0;
  transition: all 0.2s;

  &:hover {
    background: var(--el-fill-color-dark) !important;
  }
}

.sidebar-footer {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 10px 12px;
  color: var(--el-text-color-placeholder);
  font-size: 12px;
  border-top: 1px solid var(--el-border-color-light);
}

.footer-left {
  display: flex;
  gap: 6px;
  align-items: center;
}

.footer-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}

.sidebar-collapse-btn {
  position: absolute;
  top: 50%;
  right: -11px;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 11px;
  height: 50px;
  padding: 0;
  color: var(--el-text-color-placeholder);
  cursor: pointer;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-left: none;
  border-radius: 0 15px 15px 0;
  opacity: 0.35;
  transition:
    opacity 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
  transform: translateY(-50%);

  &:hover {
    color: var(--el-text-color-primary);
    border-color: var(--el-color-primary-light-5);
    opacity: 1;
  }

  .nuist-svg-icon {
    position: absolute;
    left: -4px;
    font-size: 14px;
  }
}
</style>
