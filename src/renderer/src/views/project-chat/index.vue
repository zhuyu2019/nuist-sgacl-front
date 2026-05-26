<template>
  <div class="project-chat-page">
    <div class="project-chat-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">{{ projectName || '项目对话' }}</span>
      <div class="header-right">
        <NuistIconButton
          :icon="isPinned ? 'ri:pushpin-2-fill' : 'ri:pushpin-2-line'"
          class="window-control-btn"
          :class="{ 'is-pinned': isPinned }"
          @click="togglePin"
        />
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="handleMinimize"
        />
        <NuistIconButton
          :icon="isMaximized ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-fill'"
          class="window-control-btn"
          @click="handleMaximize"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="handleClose"
        />
      </div>
    </div>

    <div class="project-chat-body">
      <NuistOpenCodeUi
        :root-path="directoryPath"
        :project-id="projectId"
        :show-file-tree="true"
        :show-logout="false"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import NuistOpenCodeUi from '@/components/core/others/nuist-opencode-ui/index.vue'

defineOptions({ name: 'ProjectChatPage' })

const route = useRoute()
const projectId = computed(() => (route.query.projectId as string) || '')
const projectName = computed(() => (route.query.projectName as string) || '')
const directoryPath = computed(() => (route.query.directoryPath as string) || '')

const isMaximized = ref(false)
const isPinned = ref(false)

async function togglePin(): Promise<void> {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
  }
}

function handleMinimize(): void {
  window.api?.minimizeWindow()
}

function handleMaximize(): void {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

function handleClose(): void {
  window.api?.closeWindow()
}
</script>

<style scoped lang="scss">
.project-chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--default-bg-color);
}

.project-chat-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 52px;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;
  flex-shrink: 0;
}

.title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  max-width: 640px;
  font-size: 15px;
  font-weight: 500;
  color: var(--nuist-gray-900);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}

.header-left {
  position: absolute;
  left: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  -webkit-app-region: no-drag;
  z-index: 1;
}

.app-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--nuist-gray-900);
  white-space: nowrap;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-right: 12px;
  -webkit-app-region: no-drag;
}

.project-chat-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.window-control-btn {
  margin-left: 2px;
}

.close-btn {
  &:hover {
    background: var(--el-color-danger);
    color: #fff;

    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}

.is-pinned {
  color: var(--el-color-primary) !important;
}
</style>
