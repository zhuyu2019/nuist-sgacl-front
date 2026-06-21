<template>
  <div class="ssh-tool-page">
    <div class="ssh-tool-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">SSH 工具</span>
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

    <div class="ssh-tool-content">
      <NuistSshTool />
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistLogo from '@/components/core/base/nuist-logo/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSshTool from '@/components/business/nuist-ssh-tool/index.vue'

defineOptions({ name: 'SshToolPage' })

const isMaximized = ref(false)
const isPinned = ref(false)

const togglePin = async () => {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
  }
}

const handleMinimize = () => window.api?.minimizeWindow()

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const handleClose = () => window.api?.closeWindow()
</script>

<style scoped lang="scss">
.ssh-tool-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--default-bg-color);
}

.ssh-tool-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 52px;
  flex-shrink: 0;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;
}

.title {
  position: absolute;
  left: 50%;
  max-width: 500px;
  overflow: hidden;
  font-size: 15px;
  font-weight: 500;
  color: var(--nuist-gray-900);
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
  transform: translateX(-50%);
}

.header-left {
  position: absolute;
  left: 16px;
  z-index: 1;
  display: flex;
  align-items: center;
  height: 100%;
  gap: 8px;
  -webkit-app-region: no-drag;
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

.ssh-tool-content {
  min-height: 0;
  flex: 1;
}

.window-control-btn {
  margin-left: 2px;
}

.close-btn {
  &:hover {
    color: #fff;
    background: var(--el-color-danger);

    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}

.is-pinned {
  color: var(--el-color-primary) !important;
}
</style>
