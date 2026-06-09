<!-- 聊天页 -->
<template>
  <div class="chat-page">
    <div class="chat-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">聊天</span>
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

    <div class="chat-body">
      <NuistChatUi />
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistChatUi from '@/components/core/others/nuist-chat-ui/index.vue'

defineOptions({ name: 'TemplateChat' })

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

const handleClose = () => {
  window.api?.closeWindow()
}
</script>

<style scoped lang="scss">
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--default-bg-color);
}

.chat-header {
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
}

.header-left {
  position: absolute;
  left: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--nuist-gray-800);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-right: 8px;
  -webkit-app-region: no-drag;
}

.chat-body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.window-control-btn {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--nuist-gray-200);
  }

  &.close-btn:hover {
    background-color: var(--nuist-danger-color, #f56c6c);
    color: #fff;
  }

  &.is-pinned {
    color: var(--nuist-primary-color);
  }
}
</style>
