<template>
  <header class="ssh-top-bar">
    <div class="tab-container">
      <div class="tab-item google-tab active" :class="{ disconnected: isDisconnectedTab }">
        <span class="tab-status" :class="tabStatusClass"></span>
        <span class="tab-name" :title="activeTitle">{{ activeTitle }}</span>
        <button
          v-if="isDisconnectedTab"
          class="tab-reconnect"
          title="重新连接"
          @click.stop="emit('reconnect')"
        >
          <NuistSvgIcon icon="ri:restart-line" />
        </button>
        <button
          class="tab-close"
          title="关闭连接"
          :disabled="!hasSession"
          @click.stop="emit('disconnect')"
        >
          <NuistSvgIcon icon="ri:close-line" />
        </button>
        <div class="tab-line"></div>
      </div>
      <button class="tab-add" title="新建连接" @click="emit('new-connection')">
        <NuistSvgIcon icon="ri:add-line" />
      </button>
    </div>
    <div class="top-actions">
      <button class="top-action-btn" title="新建连接" @click="emit('new-connection')">
        <NuistSvgIcon icon="ri:server-line" />
        <span>连接配置</span>
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshTopBar' })

interface Props {
  activeTitle: string
  isDisconnectedTab: boolean
  tabStatusClass: string
  hasSession: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  'new-connection': []
  disconnect: []
  reconnect: []
}>()
</script>

<style scoped lang="scss">
.ssh-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 2.625rem;
  flex-shrink: 0;
  gap: 0.75rem;
  padding: 0.25rem 0.5rem 0;
  background: var(--toolbar-1);
  border-bottom: 1px solid var(--border-default);
}

.tab-container {
  display: flex;
  align-items: flex-end;
  min-width: 0;
  height: 100%;
  flex: 1;
  padding-left: 0.25rem;
  overflow-x: auto;
}

.tab-item {
  position: relative;
  display: flex;
  align-items: center;
  height: 2rem;
  min-width: 8.25rem;
  max-width: 15rem;
  gap: 0.375rem;
  padding: 0 0.5rem 0 0.75rem;
  cursor: default;
  border: none;
  border-radius: calc(var(--custom-radius) / 2.5 + 4px) !important;

  &.active {
    color: var(--theme-color);
    background: var(--google-tab-active-bg);
    border-bottom-right-radius: 0 !important;
    border-bottom-left-radius: 0 !important;
  }

  &.disconnected {
    .tab-name {
      color: var(--accent-danger);
    }
  }
}

.google-tab::before,
.google-tab::after {
  position: absolute;
  bottom: 0;
  width: 1.25rem;
  height: 1.25rem;
  content: '';
  border-radius: 50%;
  box-shadow: 0 0 0 1.875rem transparent;
}

.google-tab.active::before,
.google-tab.active::after {
  box-shadow: 0 0 0 1.875rem var(--google-tab-active-bg);
}

.google-tab::before {
  left: -1.25rem;
  clip-path: inset(50% -0.625rem 0 50%);
}

.google-tab::after {
  right: -1.25rem;
  clip-path: inset(50% 50% 0 -0.625rem);
}

.google-tab:hover:not(.active) {
  background: var(--surface-2);
}

.tab-status {
  position: relative;
  z-index: 1;
  width: 0.5rem;
  height: 0.5rem;
  flex-shrink: 0;
  border-radius: 50%;

  &.connected {
    background: var(--accent-success);
    box-shadow: 0 0 0.375rem var(--success-bg);
  }

  &.disconnected {
    background: var(--accent-danger);
    box-shadow: 0 0 0.375rem var(--danger-bg);
  }

  &.reconnecting {
    background: var(--accent-warning);
    box-shadow: 0 0 0.375rem var(--warning-bg);
    animation: pulse 1.5s infinite;
  }
}

.tab-name {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: 0.8125rem;
  color: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tab-close,
.tab-reconnect,
.tab-add,
.top-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 1;
  color: var(--text-secondary);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 0.25rem;
  transition:
    color 0.2s,
    background 0.2s,
    opacity 0.2s;

  &:hover:not(:disabled) {
    color: var(--text-primary);
    background: var(--surface-hover);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.35;
  }
}

.tab-close,
.tab-reconnect {
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
  opacity: 0;

  :deep(svg) {
    width: 0.75rem;
    height: 0.75rem;
  }
}

.tab-line {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 1px;
  height: 1rem;
  margin: auto 0;
  background: var(--border-strong);
  opacity: 0;
  transition: opacity 0.15s;
}

.tab-item:hover {
  .tab-close,
  .tab-reconnect {
    opacity: 1;
  }
}

.google-tab:hover .tab-line,
.google-tab.active .tab-line {
  opacity: 0;
}

.tab-close:hover:not(:disabled) {
  color: var(--accent-danger);
  background: var(--danger-bg);
}

.tab-reconnect {
  color: var(--accent-warning);

  &:hover:not(:disabled) {
    color: var(--warning-light);
    background: var(--warning-bg);
  }
}

.tab-add {
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  margin-left: 0.375rem;
  margin-bottom: 0.125rem;
  border-radius: 0.375rem;
}

.top-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 0.5rem;
}

.top-action-btn {
  gap: 0.375rem;
  height: 1.75rem;
  padding: 0 0.625rem;
  font-size: 0.75rem;
  color: var(--primary-light);
  background: var(--primary-bg);
  border: 1px solid var(--border-accent);
  border-radius: 0.375rem;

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
