<template>
  <section class="terminal-panel panel-frame">
    <div class="terminal-toolbar">
      <div class="toolbar-left">
        <div class="status-indicator" :class="terminalStatusClass">
          <span class="status-dot"></span>
          <span class="status-text">{{ statusText }}</span>
        </div>
        <div class="session-label">{{ sessionInfoText }}</div>
      </div>

      <div class="toolbar-center">
        <button
          class="toolbar-btn"
          :disabled="!isTerminalReady"
          title="复制选中内容"
          @click="emit('copy-selection')"
        >
          <NuistSvgIcon icon="ri:file-copy-line" />
        </button>
        <button
          class="toolbar-btn"
          :disabled="!isTerminalReady"
          title="清屏"
          @click="emit('clear-terminal')"
        >
          <NuistSvgIcon icon="ri:delete-bin-line" />
        </button>
      </div>

      <div class="toolbar-right">
        <button
          class="toolbar-btn reconnect"
          :disabled="connecting"
          title="重新连接"
          @click="emit('reconnect')"
        >
          <NuistSvgIcon icon="ri:restart-line" />
          <span class="btn-text">重连</span>
        </button>
      </div>
    </div>

    <div class="terminal-shell">
      <div ref="terminalEl" class="terminal-container"></div>
      <div v-if="showTerminalEmpty" class="terminal-empty">
        <NuistSvgIcon icon="ri:terminal-window-line" />
        <h3>等待连接</h3>
        <p>点击顶部连接配置，填写服务器信息后开始 SSH 会话</p>
        <button type="button" @click="emit('open-connection')">新建连接</button>
      </div>
    </div>

    <div class="shortcut-bar">
      <span class="shortcut"><kbd>Ctrl+C</kbd> 中断</span>
      <span class="shortcut"><kbd>Ctrl+L</kbd> 清屏</span>
      <span class="shortcut"><kbd>Ctrl+R</kbd> 搜索</span>
      <span class="shortcut"><kbd>Tab</kbd> 补全</span>
      <span class="sep"></span>
      <span class="shortcut app">{{ terminalSize.cols }} x {{ terminalSize.rows }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshTerminalPanel' })

interface TerminalSize {
  cols: number
  rows: number
}

interface Props {
  statusText: string
  terminalStatusClass: string
  sessionInfoText: string
  isTerminalReady: boolean
  connecting: boolean
  showTerminalEmpty: boolean
  terminalSize: TerminalSize
}

defineProps<Props>()

const emit = defineEmits<{
  'terminal-mounted': [element: HTMLElement]
  'copy-selection': []
  'clear-terminal': []
  reconnect: []
  'open-connection': []
}>()

const terminalEl = ref<HTMLElement>()

onMounted(() => {
  if (terminalEl.value) emit('terminal-mounted', terminalEl.value)
})
</script>

<style scoped lang="scss">
.terminal-panel {
  grid-area: terminal;
  display: flex;
  flex-direction: column;
  background: var(--bg-terminal);
}

.terminal-toolbar {
  display: flex;
  align-items: center;
  height: 2rem;
  flex-shrink: 0;
  gap: 0.5rem;
  padding: 0 0.625rem;
  background: var(--toolbar-2);
  border-bottom: 1px solid var(--surface-hover);
}

.toolbar-left,
.toolbar-center,
.toolbar-right {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 0.375rem;
}

.toolbar-left,
.toolbar-right {
  flex: 1;
}

.toolbar-right {
  justify-content: flex-end;
}

.status-indicator {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 0.25rem;
  padding: 0.125rem 0.375rem;
  background: var(--border-default);
  border-radius: 0.1875rem;
}

.status-dot {
  width: 0.4375rem;
  height: 0.4375rem;
  flex-shrink: 0;
  border-radius: 50%;
}

.status-indicator.active .status-dot {
  background: var(--accent-success);
  box-shadow: 0 0 0.3125rem rgba(76, 175, 80, 0.4);
}

.status-indicator.starting .status-dot {
  background: var(--accent-warning);
  animation: pulse 1.5s infinite;
}

.status-indicator.disconnected .status-dot,
.status-indicator.error .status-dot {
  background: var(--accent-danger);
}

.status-indicator.idle .status-dot {
  background: var(--text-muted);
}

.status-text {
  font-size: 0.75rem;
  color: var(--text-primary);
}

.session-label {
  min-width: 0;
  max-width: 32rem;
  padding: 0.0625rem 0.3125rem;
  overflow: hidden;
  font-size: 0.6875rem;
  color: var(--text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--border-default);
  border-radius: 0.1875rem;
}

.toolbar-btn {
  min-width: 1.5rem;
  height: 1.5rem;
  gap: 0.1875rem;
  padding: 0 0.375rem;
  font-size: 0.75rem;

  :deep(svg) {
    width: 0.875rem;
    height: 0.875rem;
  }

  &.reconnect {
    color: var(--accent-warning);
    background: var(--warning-bg);
  }
}

.btn-text {
  font-size: 0.75rem;
}

.terminal-shell {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.terminal-container {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--bg-terminal);

  :deep(.xterm) {
    width: 100%;
    height: 100%;
    padding: 0.5rem 0.625rem;
  }

  :deep(.xterm-viewport) {
    background-color: var(--bg-terminal) !important;
  }

  :deep(.xterm-screen) {
    padding: 0;
  }
}

.terminal-empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  color: var(--text-muted);
  pointer-events: none;
  background: var(--bg-terminal);

  :deep(svg) {
    width: 3rem;
    height: 3rem;
  }

  h3 {
    margin: 0;
    font-size: 1rem;
    color: var(--text-primary);
  }

  p {
    margin: 0;
    font-size: 0.8125rem;
  }

  button {
    height: 2rem;
    padding: 0 0.875rem;
    color: var(--text-on-accent);
    pointer-events: auto;
    cursor: pointer;
    background: var(--accent-primary);
    border: none;
    border-radius: 0.375rem;
  }
}

.shortcut-bar {
  display: flex;
  align-items: center;
  height: 1.75rem;
  flex-shrink: 0;
  gap: 0.75rem;
  padding: 0 0.625rem;
  overflow-x: auto;
  background: var(--bg-panel-solid);
  border-top: 1px solid var(--border-default);
}

.shortcut {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.625rem;
  color: var(--text-muted);
  white-space: nowrap;

  kbd {
    display: inline-flex;
    align-items: center;
    min-width: 1.125rem;
    height: 1rem;
    padding: 0 0.25rem;
    font-family: inherit;
    font-size: 0.5625rem;
    color: var(--text-secondary);
    background: var(--border-default);
    border: 1px solid var(--border-default);
    border-radius: 0.1875rem;
  }

  &.app {
    color: var(--accent-success);
  }
}

.sep {
  width: 1px;
  height: 0.75rem;
  background: var(--surface-hover);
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
