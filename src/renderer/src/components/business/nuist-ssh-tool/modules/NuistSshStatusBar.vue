<template>
  <footer class="bottom-bar">
    <div class="bottom-section left">
      <span class="bottom-status" :class="terminalStatusClass">
        <span class="bottom-dot"></span>
        {{ bottomStatusText }}
      </span>
      <span class="info-item">{{ sessionInfoText }}</span>
    </div>
    <div class="bottom-section right">
      <button
        class="action-btn"
        title="保存连接"
        :disabled="!canSaveConnection"
        @click="emit('save-connection')"
      >
        <NuistSvgIcon icon="ri:save-3-line" />
      </button>
      <button
        class="action-btn"
        title="清屏"
        :disabled="!isTerminalReady"
        @click="emit('clear-terminal')"
      >
        <NuistSvgIcon icon="ri:delete-bin-line" />
      </button>
      <button
        class="action-btn"
        title="断开连接"
        :disabled="!hasSession"
        @click="emit('disconnect')"
      >
        <NuistSvgIcon icon="ri:logout-box-r-line" />
      </button>
    </div>
  </footer>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshStatusBar' })

interface Props {
  terminalStatusClass: string
  bottomStatusText: string
  sessionInfoText: string
  isTerminalReady: boolean
  hasSession: boolean
  canSaveConnection: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  'clear-terminal': []
  'save-connection': []
  disconnect: []
}>()
</script>

<style scoped lang="scss">
.bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 2.5rem;
  flex-shrink: 0;
  gap: 1rem;
  padding: 0 1rem;
  background: var(--toolbar-1);
  border-top: 1px solid var(--surface-hover);
}

.bottom-section {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 0.75rem;

  &.left {
    flex: 1;
  }

  &.right {
    flex-shrink: 0;
  }
}

.bottom-status {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 0.375rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  white-space: nowrap;
}

.bottom-dot {
  width: 0.4375rem;
  height: 0.4375rem;
  border-radius: 50%;
}

.bottom-status.active .bottom-dot {
  background: var(--accent-success);
  box-shadow: 0 0 0.3125rem rgba(76, 175, 80, 0.4);
}

.bottom-status.starting .bottom-dot {
  background: var(--accent-warning);
  animation: pulse 1.5s infinite;
}

.bottom-status.disconnected .bottom-dot,
.bottom-status.error .bottom-dot {
  background: var(--accent-danger);
}

.bottom-status.idle .bottom-dot {
  background: var(--text-muted);
}

.info-item {
  min-width: 0;
  overflow: hidden;
  font-size: 0.75rem;
  color: var(--text-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-btn {
  width: 1.75rem;
  height: 1.75rem;

  :deep(svg) {
    width: 0.875rem;
    height: 0.875rem;
  }
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.45;
  }
}
</style>
