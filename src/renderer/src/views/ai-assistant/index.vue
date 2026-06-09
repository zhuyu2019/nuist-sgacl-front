<template>
  <div class="ai-assistant-page">
    <div class="ai-assistant-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">AI 助手</span>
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
    <div class="ai-assistant-body">
      <NuistAiWorkspace
        ref="aiWorkspaceRef"
        mode="window"
        context-type="global"
        :initial-conv-id="convId"
        :initial-message-id="messageId"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { NuistAiWorkspace } from '@/components/core/ai'
import { useRoute } from 'vue-router'

defineOptions({ name: 'AiAssistantPage' })

const route = useRoute()
const convId = computed(() => (route.query.convId as string) || '')
const messageId = computed(() => (route.query.messageId as string) || '')
const aiWorkspaceRef = ref<InstanceType<typeof NuistAiWorkspace>>()

const isMaximized = ref(false)

const isPinned = ref(false)

const togglePin = async () => {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
  }
}

const handleMinimize = () => {
  window.api?.minimizeWindow()
}

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const handleClose = async () => {
  await aiWorkspaceRef.value?.cleanupCurrentEmptyConversation?.()
  window.api?.closeWindow()
}
</script>

<style scoped lang="scss">
.ai-assistant-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: transparent;
}

.ai-assistant-header {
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
  max-width: 500px;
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

.ai-assistant-body {
  flex: 1;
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
