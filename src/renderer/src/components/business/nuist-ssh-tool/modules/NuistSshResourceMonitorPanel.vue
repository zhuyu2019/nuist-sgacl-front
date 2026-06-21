<template>
  <section class="monitor-panel panel-frame">
    <div class="mini-panel-header">
      <span>资源监控</span>
      <button
        class="panel-icon-btn"
        title="刷新"
        :disabled="!connected || loading"
        @click="emit('refresh')"
      >
        <NuistSvgIcon icon="ri:refresh-line" :class="{ spinning: loading }" />
      </button>
    </div>

    <div v-if="error" class="monitor-alert">{{ error }}</div>

    <div class="overview-cards">
      <div class="stat-card cpu">
        <div class="card-header">
          <NuistSvgIcon icon="ri:cpu-line" class="card-icon icon-cpu" />
          <span class="card-title">CPU</span>
        </div>
        <div class="cpu-body">
          <div class="usage-circle" :style="{ background: cpuGradient }">
            <div class="usage-hole"></div>
            <span class="usage-text">{{ monitorCharts.cpu.usagePercent.toFixed(1) }}%</span>
          </div>
          <div class="card-details">
            <div class="detail-item">
              <span>核心数:</span>
              <strong>{{ monitorCharts.cpu.cores || '--' }}</strong>
            </div>
            <div class="detail-item">
              <span>负载:</span>
              <strong>{{ monitorCharts.cpu.load1.toFixed(2) }}</strong>
            </div>
            <div class="detail-item">
              <span>运行:</span>
              <strong>{{ monitorCharts.cpu.uptime }}</strong>
            </div>
          </div>
        </div>
      </div>

      <div class="stat-card memory">
        <div class="card-header">
          <NuistSvgIcon icon="ri:database-2-line" class="card-icon icon-memory" />
          <span class="card-title">内存</span>
        </div>
        <div class="card-body">
          <div class="usage-bar">
            <div class="usage-fill memory-fill" :style="{ width: memoryPercentWidth }"></div>
          </div>
          <div class="card-details">
            <div class="detail-item">
              <span>已用:</span>
              <strong>{{ formatBytes(monitorCharts.memory.used) }}</strong>
            </div>
            <div class="detail-item">
              <span>总计:</span>
              <strong>{{ formatBytes(monitorCharts.memory.total) }}</strong>
            </div>
            <div class="detail-item">
              <span>使用率:</span>
              <strong>{{ monitorCharts.memory.usedPercent.toFixed(1) }}%</strong>
            </div>
          </div>
        </div>
      </div>

      <div class="stat-card disk">
        <div class="card-header">
          <NuistSvgIcon icon="ri:hard-drive-2-line" class="card-icon icon-disk" />
          <span class="card-title">磁盘</span>
        </div>
        <div class="card-body">
          <div class="disk-row">
            <div class="disk-info">
              <span>/</span>
              <strong>{{ formatBytes(monitorCharts.disk.total) }}</strong>
            </div>
            <div class="usage-bar small">
              <div class="usage-fill disk-fill" :style="{ width: diskPercentWidth }"></div>
            </div>
            <strong class="disk-percent">{{ monitorCharts.disk.usedPercent.toFixed(1) }}%</strong>
          </div>
          <div class="chart-container">
            <svg class="sparkline-chart" viewBox="0 0 100 30" preserveAspectRatio="none">
              <polyline
                :points="diskIoPoints"
                fill="none"
                class="chart-line-primary"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <div class="chart-value">{{ formatBytes(monitorCharts.disk.ioRate) }}/s</div>
          </div>
        </div>
      </div>

      <div class="stat-card network">
        <div class="card-header">
          <NuistSvgIcon icon="ri:global-line" class="card-icon icon-network" />
          <span class="card-title">网络</span>
        </div>
        <div class="card-body">
          <div class="network-stats">
            <div class="net-item">
              <span>↓ 接收:</span>
              <strong>{{ formatBytes(monitorCharts.network.rxBytes) }}</strong>
            </div>
            <div class="net-item">
              <span>↑ 发送:</span>
              <strong>{{ formatBytes(monitorCharts.network.txBytes) }}</strong>
            </div>
          </div>
          <div class="chart-container">
            <svg class="sparkline-chart" viewBox="0 0 100 30" preserveAspectRatio="none">
              <polyline
                :points="networkRxPoints"
                fill="none"
                class="chart-line-success"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <polyline
                :points="networkTxPoints"
                fill="none"
                class="chart-line-warning"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <div class="network-rates">
              <span class="rate-item rx">↓ {{ formatBytes(monitorCharts.network.rxRate) }}/s</span>
              <span class="rate-item tx">↑ {{ formatBytes(monitorCharts.network.txRate) }}/s</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshResourceMonitorPanel' })

interface MonitorCharts {
  cpu: {
    usagePercent: number
    cores: number
    load1: number
    uptime: string
  }
  memory: {
    total: number
    used: number
    free: number
    usedPercent: number
  }
  disk: {
    total: number
    used: number
    free: number
    usedPercent: number
    ioRate: number
    history: number[]
  }
  network: {
    rxBytes: number
    txBytes: number
    rxRate: number
    txRate: number
    rxHistory: number[]
    txHistory: number[]
  }
}

interface Props {
  monitorCharts: MonitorCharts
  loading: boolean
  error: string
  connected: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  refresh: []
}>()

const clampPercent = (value: number) => `${Math.min(100, Math.max(0, value || 0))}%`

const formatBytes = (bytes?: number) => {
  const value = Number.isFinite(bytes) ? Math.max(0, bytes || 0) : 0
  if (value === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${(value / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

const generateSparklinePoints = (data: number[], width = 100, height = 30) => {
  if (!data.length) return ''
  if (data.length === 1) return `0,${height / 2} ${width},${height / 2}`

  const max = Math.max(...data)
  const min = Math.min(...data)
  const range = max - min || 1

  return data
    .map((value, index) => {
      const x = (index / (data.length - 1)) * width
      const y = height - ((value - min) / range) * height * 0.8 - height * 0.1
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

const cpuGradient = computed(() => {
  const percent = Math.min(100, Math.max(0, props.monitorCharts.cpu.usagePercent || 0))
  const color =
    percent >= 80
      ? 'var(--accent-danger)'
      : percent >= 50
        ? 'var(--accent-warning)'
        : 'var(--accent-primary)'
  return `conic-gradient(${color} ${percent}%, var(--surface-2) ${percent}%)`
})

const memoryPercentWidth = computed(() => clampPercent(props.monitorCharts.memory.usedPercent))
const diskPercentWidth = computed(() => clampPercent(props.monitorCharts.disk.usedPercent))
const diskIoPoints = computed(() => generateSparklinePoints(props.monitorCharts.disk.history))
const networkRxPoints = computed(() =>
  generateSparklinePoints(props.monitorCharts.network.rxHistory)
)
const networkTxPoints = computed(() =>
  generateSparklinePoints(props.monitorCharts.network.txHistory)
)
</script>

<style scoped lang="scss">
.monitor-panel {
  grid-area: monitor;
  display: flex;
  flex-direction: column;
}

.mini-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 2rem;
  flex-shrink: 0;
  gap: 0.5rem;
  padding: 0 0.625rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);
  background: var(--toolbar-2);
  border-bottom: 1px solid var(--border-default);
}

.monitor-alert {
  flex-shrink: 0;
  padding: 0.375rem 0.625rem;
  font-size: 0.75rem;
  color: var(--accent-danger);
  background: var(--danger-bg);
  border-bottom: 1px solid var(--border-default);
}

.overview-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  flex: 1;
  min-height: 0;
  gap: 0.5rem;
  padding: 0.625rem;
  overflow: hidden;
}

.stat-card {
  min-width: 0;
  min-height: 0;
  padding: 0.625rem;
  overflow: hidden;
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: 0.375rem;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin-bottom: 0.625rem;
}

.card-icon {
  width: 0.875rem;
  height: 0.875rem;
}

.icon-cpu {
  color: var(--accent-primary);
}

.icon-memory,
.chart-line-success,
.rate-item.rx {
  color: var(--accent-success);
  stroke: var(--accent-success);
}

.icon-disk,
.chart-line-primary {
  color: var(--accent-primary);
  stroke: var(--accent-primary);
}

.icon-network,
.chart-line-warning,
.rate-item.tx {
  color: var(--accent-warning);
  stroke: var(--accent-warning);
}

.card-title {
  min-width: 0;
  overflow: hidden;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-primary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-body,
.cpu-body {
  display: flex;
  flex-direction: column;
  gap: 0.625rem;
}

.cpu-body {
  align-items: center;
}

.usage-circle {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4.25rem;
  height: 4.25rem;
  border-radius: 50%;
}

.usage-hole {
  position: absolute;
  width: 3.125rem;
  height: 3.125rem;
  background: var(--toolbar-3);
  border-radius: 50%;
}

.usage-text {
  position: relative;
  z-index: 1;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--text-primary);
}

.usage-bar {
  width: 100%;
  height: 0.5rem;
  overflow: hidden;
  background: var(--surface-2);
  border-radius: 999px;

  &.small {
    height: 0.375rem;
  }
}

.usage-fill {
  height: 100%;
  transition: width 0.25s ease;
}

.memory-fill {
  background: linear-gradient(90deg, var(--accent-success), var(--success-light));
}

.disk-fill {
  background: linear-gradient(90deg, var(--accent-primary), var(--primary-light));
}

.card-details {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 0.3125rem;
}

.detail-item,
.net-item {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.6875rem;
  color: var(--text-secondary);

  strong {
    min-width: 0;
    overflow: hidden;
    font-weight: 600;
    color: var(--text-primary);
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.disk-row {
  display: grid;
  grid-template-columns: minmax(3rem, 4rem) minmax(0, 1fr) 2.75rem;
  align-items: center;
  gap: 0.5rem;
}

.disk-info {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.125rem;
  font-size: 0.6875rem;
  color: var(--text-secondary);

  strong {
    overflow: hidden;
    font-size: 0.625rem;
    color: var(--text-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.disk-percent {
  font-size: 0.6875rem;
  color: var(--text-primary);
  text-align: right;
}

.network-stats {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.chart-container {
  position: relative;
  padding-top: 0.375rem;
  border-top: 1px solid var(--border-subtle);
}

.sparkline-chart {
  display: block;
  width: 100%;
  height: 1.875rem;
}

.chart-value {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  font-family: Consolas, monospace;
  font-size: 0.625rem;
  font-weight: 600;
  color: var(--accent-primary);
}

.network-rates {
  display: flex;
  justify-content: space-between;
  gap: 0.375rem;
  margin-top: 0.25rem;
}

.rate-item {
  overflow: hidden;
  font-family: Consolas, monospace;
  font-size: 0.625rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-height: 720px) {
  .overview-cards {
    gap: 0.375rem;
    padding: 0.375rem;
  }

  .stat-card {
    padding: 0.5rem;
  }

  .usage-circle {
    width: 3.25rem;
    height: 3.25rem;
  }

  .usage-hole {
    width: 2.375rem;
    height: 2.375rem;
  }

  .sparkline-chart {
    height: 1.25rem;
  }
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
