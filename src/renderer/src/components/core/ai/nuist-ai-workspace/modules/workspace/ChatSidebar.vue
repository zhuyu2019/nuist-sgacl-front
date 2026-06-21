<template>
  <div class="chat-sidebar" :class="{ collapsed: isCollapsed }">
    <div v-show="!isCollapsed" class="sidebar-content-wrapper">
      <div class="sidebar-header">
        <div class="sidebar-quick-actions">
          <button type="button" class="quick-action" @click="$emit('new')">
            <NuistSvgIcon icon="ri:chat-1-line" />
            <span>新建对话</span>
          </button>
          <button
            type="button"
            class="quick-action"
            @click="searchDialogVisible = true"
          >
            <NuistSvgIcon icon="ri:search-line" />
            <span>搜索</span>
          </button>
          <button type="button" class="quick-action" @click="skillDialogVisible = true">
            <NuistSvgIcon icon="ri:booklet-line" />
            <span>技能</span>
          </button>
        </div>
      </div>

      <ElScrollbar class="sidebar-list">
        <div class="sidebar-section">
          <div class="sidebar-section-title sidebar-section-title--actions">
            <span>项目</span>
            <button
              type="button"
              class="section-action-btn"
              title="新增项目"
              @click="handleAddProject"
            >
              <NuistSvgIcon icon="ri:folder-add-line" />
            </button>
          </div>
          <div
            v-for="project in sidebarGroups.projects"
            :key="project.id"
            class="sidebar-project"
          >
            <div
              class="sidebar-project-item"
              :class="{
                expanded: expandedProjectIds.has(project.id)
              }"
              role="button"
              tabindex="0"
              :title="project.path"
              @click="handleProjectHeaderClick(project)"
              @contextmenu="handleProjectContextMenu($event, project)"
              @keydown.enter.prevent="handleProjectHeaderClick(project)"
              @keydown.space.prevent="handleProjectHeaderClick(project)"
            >
              <NuistSvgIcon icon="ri:folder-3-line" class="project-icon" />
              <span class="project-title">
                <span class="project-name">{{ project.name }}</span>
                <NuistSvgIcon
                  :icon="
                    expandedProjectIds.has(project.id)
                      ? 'ri:arrow-down-s-line'
                      : 'ri:arrow-right-s-line'
                  "
                  class="project-toggle-icon"
                />
              </span>
              <button
                type="button"
                class="project-new-btn"
                title="新建项目会话"
                @click.stop="handleNewProjectConversation(project)"
              >
                <NuistSvgIcon icon="ri:edit-box-line" />
              </button>
            </div>
            <div v-show="expandedProjectIds.has(project.id)" class="project-conversation-list">
              <div
                v-for="conv in project.conversations"
                :key="conv.id"
                :class="[
                  'conversation-item',
                  {
                    active: conv.id === activeId,
                    'context-active': conv.id === contextMenuConversationId
                  }
                ]"
                @contextmenu="handleConversationContextMenu($event, conv)"
              >
                <div class="conv-content" @click="handleSelectConversation(conv)">
                  <NuistSvgIcon icon="ri:chat-3-line" class="conv-icon" />
                  <div class="conv-info">
                    <div class="conv-title-row">
                      <span class="conv-title">{{ conv.title || '新对话' }}</span>
                      <span class="conv-time">{{ formatTime(conv.updatedAt || conv.createdAt) }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div v-if="!project.conversations.length" class="sidebar-empty project-empty">
                暂无对话
              </div>
            </div>
          </div>
          <div
            v-if="!sidebarGroups.projects.length"
            class="sidebar-empty"
          >
            暂无项目
          </div>
        </div>

        <div class="sidebar-section">
          <div class="sidebar-section-title">
            <span>对话</span>
          </div>
          <div
            v-for="conv in sidebarGroups.conversations"
            :key="conv.id"
            :class="[
              'conversation-item',
              {
                active: conv.id === activeId,
                'context-active': conv.id === contextMenuConversationId
              }
            ]"
            @contextmenu="handleConversationContextMenu($event, conv)"
          >
            <div class="conv-content" @click="handleSelectConversation(conv)">
              <NuistSvgIcon icon="ri:chat-3-line" class="conv-icon" />
              <div class="conv-info">
                <div class="conv-title-row">
                  <span class="conv-title">{{ conv.title || '新对话' }}</span>
                  <span class="conv-time">{{ formatTime(conv.updatedAt || conv.createdAt) }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-if="!sidebarGroups.conversations.length" class="sidebar-empty">
            暂无对话
          </div>
        </div>
      </ElScrollbar>

      <NuistMenuRight
        ref="contextMenuRef"
        :menu-items="contextMenuItems"
        :menu-width="150"
        :border-radius="10"
        @select="handleContextMenuSelect"
        @hide="clearContextMenu"
      />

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

    <ElDialog v-model="searchDialogVisible" title="搜索" width="560px" append-to-body>
      <div class="empty-dialog-body"></div>
    </ElDialog>

    <ElDialog v-model="skillDialogVisible" title="技能" width="560px" append-to-body>
      <div class="empty-dialog-body"></div>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import NuistMenuRight, {
  type MenuItemType
} from '@/components/core/others/nuist-menu-right/index.vue'
import { useTheme } from '@/hooks/core/useTheme'
import { useCommon } from '@/hooks/core/useCommon'
import { SystemThemeEnum } from '@/enums/appEnum'
import { useSettingStore } from '@/store/modules/setting'
import { storeToRefs } from 'pinia'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { buildChatSidebarGroups, type ChatSidebarProject } from './chat-sidebar-groups'

defineOptions({ name: 'ChatSidebar' })

const props = defineProps<{
  conversations: any[]
  activeId: string
}>()

const emit = defineEmits<{
  new: [payload?: { workspace?: string }]
  select: [id: string]
  rename: [id: string]
  export: [id: string]
  delete: [id: string]
  'delete-project': [payload: { workspace: string; conversationIds: string[] }]
  settings: []
}>()

const { isDark } = storeToRefs(useSettingStore())
const aiSettings = useAiSettingsStore()
const isCollapsed = ref(false)
const contextMenuRef = ref<{ show: (event: MouseEvent) => void; hide: () => void } | null>(null)
const contextMenuTarget = ref<'conversation' | 'project' | ''>('')
const contextMenuConversationId = ref('')
const contextMenuProject = ref<ChatSidebarProject | null>(null)
const expandedProjectIds = ref<Set<string>>(new Set())
const searchDialogVisible = ref(false)
const skillDialogVisible = ref(false)

const sidebarGroups = computed(() =>
  buildChatSidebarGroups(
    props.conversations,
    aiSettings.agentWorkspaceHistory,
    aiSettings.agentWorkspace
  )
)

watch(
  sidebarGroups,
  (groups) => {
    const existingIds = new Set(groups.projects.map((project) => project.id))
    const next = new Set(
      Array.from(expandedProjectIds.value).filter((projectId) => existingIds.has(projectId))
    )
    for (const project of groups.projects) {
      if (project.active || project.conversations.some((conv) => conv.id === props.activeId)) {
        next.add(project.id)
      }
    }
    expandedProjectIds.value = next
  },
  { immediate: true }
)

const conversationContextMenuItems: MenuItemType[] = [
  { key: 'rename', label: '重命名', icon: 'ri:edit-line' },
  { key: 'export', label: '导出 Markdown', icon: 'ri:file-download-line', showLine: true },
  { key: 'delete', label: '删除', icon: 'ri:delete-bin-line' }
]

const projectContextMenuItems: MenuItemType[] = [
  { key: 'pin-project', label: '置顶项目', icon: 'ri:pushpin-line', showLine: true },
  { key: 'delete-project', label: '删除项目', icon: 'ri:delete-bin-line' }
]

const contextMenuItems = computed(() =>
  contextMenuTarget.value === 'project' ? projectContextMenuItems : conversationContextMenuItems
)

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const toggleTheme = () => {
  useTheme().switchThemeStyles(isDark.value ? SystemThemeEnum.LIGHT : SystemThemeEnum.DARK)
  useCommon().refresh()
}

const handleConversationContextMenu = (event: MouseEvent, conv: any) => {
  event.preventDefault()
  event.stopPropagation()
  contextMenuTarget.value = 'conversation'
  contextMenuConversationId.value = conv.id
  contextMenuProject.value = null
  contextMenuRef.value?.show(event)
}

const handleProjectContextMenu = (event: MouseEvent, project: ChatSidebarProject) => {
  event.preventDefault()
  event.stopPropagation()
  contextMenuTarget.value = 'project'
  contextMenuConversationId.value = ''
  contextMenuProject.value = project
  contextMenuRef.value?.show(event)
}

const handleAddProject = async () => {
  const dir = await window.api?.selectDirectory?.()
  if (!dir) return
  aiSettings.addAgentWorkspaceHistory(dir)
}

const handleProjectHeaderClick = (project: ChatSidebarProject) => {
  const next = new Set(expandedProjectIds.value)
  if (next.has(project.id)) next.delete(project.id)
  else next.add(project.id)
  expandedProjectIds.value = next
}

const handleNewProjectConversation = (project: ChatSidebarProject) => {
  aiSettings.setAgentWorkspace(project.path)
  aiSettings.setExecutionMode('agent')
  expandedProjectIds.value = new Set([...expandedProjectIds.value, project.id])
  emit('new', { workspace: project.path })
}

const handleSelectConversation = (conv: any) => {
  const workspace = String(conv?.workspace || '').trim()
  if (workspace) {
    aiSettings.setAgentWorkspace(workspace)
    aiSettings.setExecutionMode('agent')
  } else {
    aiSettings.setAgentWorkspace('')
    aiSettings.setExecutionMode('chat')
  }
  emit('select', conv.id)
}

const clearContextMenu = () => {
  contextMenuTarget.value = ''
  contextMenuConversationId.value = ''
  contextMenuProject.value = null
}

const handleProjectDelete = async (project: ChatSidebarProject) => {
  const count = project.conversations.length
  try {
    await ElMessageBox.confirm(
      count
        ? `确定删除项目「${project.name}」及其 ${count} 个对话吗？此操作不可恢复。`
        : `确定删除项目「${project.name}」吗？`,
      '删除项目',
      {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      }
    )
  } catch {
    return
  }
  emit('delete-project', {
    workspace: project.path,
    conversationIds: project.conversations.map((conv) => conv.id)
  })
}

const handleContextMenuSelect = async (item: MenuItemType) => {
  if (item.disabled) return
  if (contextMenuTarget.value === 'project') {
    const project = contextMenuProject.value
    if (!project) return
    if (item.key === 'pin-project') {
      aiSettings.pinAgentWorkspaceHistory(project.path)
      ElMessage.success('项目已置顶')
    } else if (item.key === 'delete-project') {
      await handleProjectDelete(project)
    }
    clearContextMenu()
    return
  }

  const id = contextMenuConversationId.value
  if (!id) return
  if (item.key === 'rename') emit('rename', id)
  else if (item.key === 'export') emit('export', id)
  else if (item.key === 'delete') emit('delete', id)
  clearContextMenu()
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
  padding: 10px 8px 8px;
}

.sidebar-quick-actions {
  display: grid;
  gap: 2px;
}

.quick-action {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  align-items: center;
  column-gap: 8px;
  width: 100%;
  min-height: 30px;
  padding: 5px 8px;
  color: var(--el-text-color-regular);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  transition:
    background 0.16s,
    border-color 0.16s,
    color 0.16s;

  &:hover,
  &.active {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-5);
  }

  .nuist-svg-icon {
    color: inherit;
    line-height: 1;
  }

  span {
    min-width: 0;
    overflow: hidden;
    font-size: 13px;
    line-height: 18px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.empty-dialog-body {
  min-height: 280px;
}

.sidebar-list {
  flex: 1;
  padding: 0 8px;
}

.sidebar-section {
  margin-bottom: 18px;
}

.sidebar-section-title {
  padding: 0 8px 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 18px;
}

.sidebar-section-title--actions {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px;
  align-items: center;
  column-gap: 6px;

  &:hover {
    .section-action-btn {
      opacity: 1;
      pointer-events: auto;
    }
  }
}

.section-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.2s,
    color 0.2s,
    background 0.2s,
    border-color 0.2s;

  &:hover {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-5);
  }
}

.sidebar-project {
  margin-bottom: 2px;

  &:hover {
    .project-new-btn {
      opacity: 1;
      pointer-events: auto;
    }
  }
}

.sidebar-project-item {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) 22px;
  align-items: center;
  column-gap: 8px;
  width: 100%;
  min-height: 28px;
  padding: 3px 8px;
  margin-bottom: 2px;
  color: var(--el-text-color-regular);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  transition:
    background 0.2s,
    border-color 0.2s;

  &:hover {
    background: var(--el-fill-color);

    .project-toggle-icon {
      opacity: 1;
    }
  }

  &:focus-visible .project-toggle-icon {
    opacity: 1;
  }
}

.project-new-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.2s,
    color 0.2s,
    background 0.2s,
    border-color 0.2s;

  &:hover {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-5);
  }
}

.project-toggle-icon {
  flex: 0 0 auto;
  color: var(--el-text-color-secondary);
  line-height: 1;
  opacity: 0;
  transition:
    opacity 0.16s,
    color 0.2s;
}

.project-icon {
  color: var(--el-text-color-secondary);
  line-height: 1;
}

.project-title {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  min-width: 0;
  max-width: 100%;
  column-gap: 4px;
}

.project-name {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-conversation-list {
  padding: 2px 0 4px;
}

.conversation-item {
  display: flex;
  align-items: center;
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
  }

  &.active,
  &.context-active {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary);
  }
}

.sidebar-empty {
  padding: 8px;
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

.project-empty {
  padding: 6px 8px 6px 30px;
}

.conv-content {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  flex: 1;
  align-items: center;
  column-gap: 8px;
  min-width: 0;
}

.conv-icon {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
  line-height: 1;
}

.conv-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.conv-title-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.conv-title {
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv-time {
  flex-shrink: 0;
  font-size: 11px;
  line-height: 18px;
  color: var(--el-text-color-placeholder);
  white-space: nowrap;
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
