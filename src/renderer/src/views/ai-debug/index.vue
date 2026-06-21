<template>
  <div class="ai-debug-page">
    <div class="ai-debug-header">
      <div class="header-left">
        <NuistLogo :size="32" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <div class="title-block">
        <span class="title">AI 调试窗口</span>
        <small>{{ subtitle }}</small>
      </div>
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

    <main class="ai-debug-body">
      <div class="debug-detail-card">
        <LocalDebugPanel
          layout="standalone"
          :current-conv-id="safeSnapshot.currentConvId"
          :streaming-id="safeSnapshot.streamingId"
          :messages="safeSnapshot.messages"
          :local-messages="safeSnapshot.localMessages"
          :agent-events="safeSnapshot.agentEvents"
          :agent-debug="safeSnapshot.agentDebug"
          :save-debug="safeSnapshot.saveDebug"
          @refresh="requestRefresh"
          @hydrate-run="requestHydrateRun"
          @retry-tool="requestTraceAction('retry-tool', $event)"
          @continue-from-trace="requestTraceAction('continue-from-trace', $event)"
        />
      </div>

      <div v-if="!snapshot" class="debug-waiting-mask">
        <div class="debug-waiting-card">
          <NuistSvgIcon icon="ri:radar-line" :size="22" />
          <strong>等待 AI 助手调试快照</strong>
          <span>保持 AI 助手窗口打开后，运行状态会同步到这里。</span>
          <ElButton size="small" type="primary" plain @click="openAiAssistant"
            >打开 AI 助手</ElButton
          >
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import LocalDebugPanel from '@/components/core/ai/nuist-ai-workspace/modules/debug/LocalDebugPanel.vue'
import type {
  AiDebugActionPayload,
  AiDebugSnapshot
} from '@/components/core/ai/nuist-ai-workspace/types/debug'

defineOptions({ name: 'AiDebugPage' })

const emptySnapshot = (): AiDebugSnapshot => ({
  currentConvId: '',
  streamingId: '',
  conversationTitle: '',
  messages: [],
  localMessages: [],
  agentEvents: [],
  agentDebug: {
    chunkCount: 0,
    chunkChars: 0,
    completedChars: 0,
    lastEventType: '',
    lastCompletedMessage: '',
    historyMessages: 0,
    historyChars: 0,
    historyRounds: 0
  },
  saveDebug: {
    attempt: 0,
    running: false,
    reason: '',
    payloadCount: 0,
    payloadSummary: '',
    resultCount: 0,
    resultSummary: '',
    error: '',
    finishedAt: ''
  },
  updatedAt: ''
})

const snapshot = ref<AiDebugSnapshot | null>(null)
const safeSnapshot = computed(() => snapshot.value || emptySnapshot())
const isMaximized = ref(false)
const isPinned = ref(false)

const subtitle = computed(() => {
  if (!snapshot.value) return '未收到快照'
  const title = snapshot.value.conversationTitle || snapshot.value.currentConvId || '未选择会话'
  const time = snapshot.value.updatedAt ? formatTime(snapshot.value.updatedAt) : '未知时间'
  return `${title} · 更新于 ${time}`
})

function isDebugSnapshot(value: unknown): value is AiDebugSnapshot {
  return Boolean(value && typeof value === 'object' && 'messages' in value && 'agentDebug' in value)
}

function setSnapshot(value: unknown) {
  if (isDebugSnapshot(value)) {
    snapshot.value = value
  }
}

function formatTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}

function requestAction(action: AiDebugActionPayload) {
  window.api?.requestAiDebugAction?.(action)
}

function requestRefresh() {
  requestAction({ type: 'refresh' })
}

function requestHydrateRun(messageId: string) {
  requestAction({ type: 'hydrate-run', messageId })
}

function requestTraceAction(
  type: 'retry-tool' | 'continue-from-trace',
  payload: { prompt: string; source: unknown }
) {
  requestAction({
    type,
    prompt: payload.prompt,
    source: payload.source
  })
}

function openAiAssistant() {
  window.api?.openAiAssistant?.()
}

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

onMounted(() => {
  window.api
    ?.getAiDebugSnapshot?.()
    .then(setSnapshot)
    .catch(() => {})
  window.api?.onAiDebugSnapshot?.(setSnapshot)
})

onUnmounted(() => {
  window.api?.removeAiDebugListeners?.()
})
</script>

<style scoped lang="scss">
.ai-debug-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--el-bg-color-page);
}

.ai-debug-header {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  height: 52px;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;
}

.header-left {
  position: absolute;
  left: 16px;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  -webkit-app-region: no-drag;
}

.app-name {
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}

.title-block {
  position: absolute;
  left: 50%;
  display: grid;
  gap: 2px;
  max-width: min(620px, calc(100vw - 520px));
  text-align: center;
  transform: translateX(-50%);
}

.title {
  overflow: hidden;
  color: var(--nuist-gray-900);
  font-size: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title-block small {
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-right: 12px;
  -webkit-app-region: no-drag;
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

.ai-debug-body {
  position: relative;
  display: flex;
  flex: 1 1 0;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
}

.debug-detail-card {
  --ai-chat-debug-height: 100%;
  flex: 1 1 0;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 8px;
  background: var(--default-box-color);
}

.debug-detail-card :deep(.local-debug-panel) {
  height: 100%;
  border-top: 0;
  box-shadow: none;
}

.debug-waiting-mask {
  position: absolute;
  inset: 52px 12px 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: color-mix(in srgb, var(--el-bg-color-page) 55%, transparent);
}

.debug-waiting-card {
  display: grid;
  justify-items: center;
  gap: 8px;
  width: min(360px, 80vw);
  padding: 22px;
  pointer-events: auto;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 8px;
  background: var(--default-box-color);
  box-shadow: 0 18px 52px rgb(0 0 0 / 10%);
}

.debug-waiting-card strong {
  color: var(--el-text-color-primary);
  font-size: 14px;
}

.debug-waiting-card span {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

@media (max-width: 1100px), (max-aspect-ratio: 10/16) {
  .ai-debug-header {
    justify-content: space-between;
    height: 64px;
    padding: 0 10px;
  }

  .header-left {
    position: static;
    flex: 0 1 auto;
    min-width: 0;
  }

  .title-block {
    position: static;
    left: auto;
    flex: 1 1 auto;
    max-width: none;
    padding: 0 12px;
    transform: none;
  }

  .header-right {
    flex-shrink: 0;
    padding-right: 0;
  }

  .app-name {
    font-size: 13px;
  }

  .title {
    font-size: 14px;
  }

  .title-block small {
    font-size: 10px;
  }

  .ai-debug-body {
    padding: 10px;
  }

  .debug-waiting-mask {
    inset: 64px 10px 10px;
  }
}
</style>
