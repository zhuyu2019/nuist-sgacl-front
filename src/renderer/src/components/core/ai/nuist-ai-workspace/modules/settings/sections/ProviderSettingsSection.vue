<template>
  <section class="settings-section">
    <div class="section-title-row">
      <div>
        <h3>本地模型</h3>
        <p>当前聊天会通过本地 Agent 进程调用模型，密钥由本地服务管理。</p>
      </div>
      <ElTag :type="providerStatus?.configured ? 'success' : 'warning'" effect="light">
        {{ providerStatus?.configured ? '已配置' : '未配置' }}
      </ElTag>
    </div>

    <div class="agent-service-panel" :class="{ stale: serviceStatus?.buildStale }">
      <div class="agent-service-main">
        <div class="service-title-row">
          <span class="service-dot" :class="{ online: serviceStatus?.healthy }" />
          <strong>{{ serviceStatus?.healthy ? 'Agent 运行中' : 'Agent 未连接' }}</strong>
          <ElTag v-if="serviceStatus?.buildStale" size="small" type="warning" effect="plain">
            需要重建
          </ElTag>
        </div>
        <div class="service-meta">
          {{ serviceVersionText }}
        </div>
        <div class="service-meta">
          {{ serviceStatus?.url || '-' }}
        </div>
        <div v-if="serviceStatus?.buildStale" class="service-warning">
          源码晚于 dist，请先构建 Agent 后重启服务。
        </div>
      </div>
      <div class="provider-actions">
        <ElButton size="small" plain :loading="restarting" @click="$emit('restart-agent')">
          重启 Agent
        </ElButton>
      </div>
    </div>

    <div class="provider-panel">
      <div class="provider-icon">
        <NuistSvgIcon icon="ri:sparkling-2-line" :size="22" />
      </div>
      <div class="provider-main">
        <div class="provider-name">{{ providerName }}</div>
        <div class="provider-meta">{{ providerMeta }}</div>
        <div v-if="providerStatus?.maskedApiKey" class="provider-key">
          {{ providerStatus.maskedApiKey }}
        </div>
      </div>
      <div class="provider-actions">
        <ElButton size="small" plain @click="$emit('refresh')">刷新</ElButton>
        <ElButton size="small" type="primary" plain @click="$emit('manage-key')">
          管理 Key
        </ElButton>
      </div>
    </div>

    <div class="key-summary">
      <div class="summary-item">
        <span class="summary-label">默认 Key</span>
        <strong>{{ defaultKeyLabel }}</strong>
      </div>
      <div class="summary-item">
        <span class="summary-label">可用 Key</span>
        <strong>{{ availableKeyCount }}</strong>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { LocalAgentProviderInfo, LocalAgentServiceStatus } from '../../../types/settings'

defineOptions({ name: 'ProviderSettingsSection' })

const props = defineProps<{
  providerStatus: LocalAgentProviderInfo | null
  serviceStatus: LocalAgentServiceStatus | null
  restarting: boolean
  providerName: string
  providerMeta: string
  defaultKeyLabel: string
  availableKeyCount: number
}>()

defineEmits<{
  refresh: []
  'restart-agent': []
  'manage-key': []
}>()

const serviceVersionText = computed(() => {
  const status = props.serviceStatus
  if (!status) return 'version: -'
  const version = status.version || '-'
  const hash = status.buildHash && status.buildHash !== 'dev' ? ` · ${status.buildHash}` : ''
  const buildTime = formatBuildTime(status.buildTime)
  return `version: ${version}${hash} · build: ${buildTime}`
})

function formatBuildTime(value?: string) {
  if (!value || value === 'dev') return value || '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

.provider-panel {
  display: grid;
  grid-template-columns: 42px 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}

.agent-service-panel {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
  padding: 12px;
  margin-bottom: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);

  &.stale {
    border-color: var(--el-color-warning-light-6);
    background: var(--el-color-warning-light-9);
  }
}

.agent-service-main {
  min-width: 0;
}

.service-title-row {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--el-text-color-primary);
  font-size: 13px;
}

.service-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-text-color-placeholder);

  &.online {
    background: var(--el-color-success);
  }
}

.service-meta,
.service-warning {
  margin-top: 4px;
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.service-warning {
  color: var(--el-color-warning-dark-2);
  font-family: inherit;
}

.provider-icon {
  width: 42px;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--el-color-primary);
  border-radius: 8px;
  background: var(--el-color-primary-light-9);
}

.provider-main {
  min-width: 0;
}

.provider-name {
  font-size: 14px;
  font-weight: 650;
  color: var(--el-text-color-primary);
}

.provider-meta,
.provider-key {
  margin-top: 3px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.provider-key {
  color: var(--el-color-primary);
}

.provider-actions {
  display: inline-flex;
  gap: 8px;
}

.key-summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}

.summary-item {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-lighter);

  strong {
    display: block;
    font-size: 13px;
    font-weight: 650;
    color: var(--el-text-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.summary-label {
  display: block;
  margin-bottom: 3px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
