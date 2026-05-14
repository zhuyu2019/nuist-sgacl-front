<template>
  <div class="monitor-page">
    <!-- Loading State -->
    <ElSkeleton v-if="loading && !systemData" :rows="5" animated />

    <!-- Error State -->
    <ElAlert v-else-if="error && !systemData" title="数据获取失败" type="error" show-icon closable class="mb-5" />

    <template v-else>
      <!-- WS 断连提示 -->
      <ElAlert v-if="!wsConnected && systemData" title="实时连接已断开，显示缓存数据" type="warning" :closable="false" show-icon style="margin-bottom: 8px" />

      <!-- Top Row: 4 Stat Cards -->
      <ElRow :gutter="12">
        <!-- CPU Card -->
        <ElCol :xs="12" :sm="8" :md="6" :lg="6">
          <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
            <div class="pr-16 overflow-hidden">
              <span class="text-g-700 text-sm truncate block">CPU 使用率</span>
              <span class="text-[26px] font-medium mt-2 truncate block">{{ systemData?.cpu?.percent ?? 0 }}%</span>
              <div class="flex-c mt-1">
                <span class="text-xs text-g-600 truncate block">{{ systemData?.cpu?.cores ?? 0 }} 核心</span>
              </div>
            </div>
            <div
              class="absolute top-0 bottom-0 right-5 m-auto size-12.5 rounded-xl flex-cc"
              style="background-color: rgba(64, 158, 255, 0.12)"
            >
              <NuistSvgIcon icon="ri:cpu-line" class="text-xl" style="color: #409EFF" />
            </div>
          </div>
        </ElCol>

        <!-- Memory Card -->
        <ElCol :xs="12" :sm="8" :md="6" :lg="6">
          <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
            <div class="pr-16 overflow-hidden">
              <span class="text-g-700 text-sm truncate block">内存使用率</span>
              <span class="text-[26px] font-medium mt-2 truncate block">{{ systemData?.memory?.percent ?? 0 }}%</span>
              <div class="flex-c mt-1">
                <span class="text-xs text-g-600 truncate block">{{ systemData?.memory?.used ?? '-' }} / {{ systemData?.memory?.total ?? '-' }}</span>
              </div>
            </div>
            <div
              class="absolute top-0 bottom-0 right-5 m-auto size-12.5 rounded-xl flex-cc"
              style="background-color: rgba(103, 194, 58, 0.12)"
            >
              <NuistSvgIcon icon="ri:memory-line" class="text-xl" style="color: #67C23A" />
            </div>
          </div>
        </ElCol>

        <!-- Redis Card -->
        <ElCol :xs="12" :sm="8" :md="6" :lg="6">
          <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
            <div class="pr-16 overflow-hidden">
              <span class="text-g-700 text-sm truncate block">Redis 状态</span>
              <span class="text-[26px] font-medium mt-2 truncate block">{{ redisData?.connected ? '在线' : '离线' }}</span>
              <div class="flex-c mt-1">
                <span class="text-xs text-g-600 truncate block">Key数: {{ redisData?.total_keys ?? '-' }} | 运行: {{ redisData?.uptime_days ?? '-' }}天</span>
              </div>
            </div>
            <div
              class="absolute top-0 bottom-0 right-5 m-auto size-12.5 rounded-xl flex-cc"
              :style="{ backgroundColor: (redisData?.connected ? '#67C23A' : '#F56C6C') + '20' }"
            >
              <NuistSvgIcon icon="ri:database-line" class="text-xl" :style="{ color: redisData?.connected ? '#67C23A' : '#F56C6C' }" />
            </div>
          </div>
        </ElCol>

        <!-- WS 连接状态 -->
        <ElCol :xs="12" :sm="8" :md="6" :lg="6">
          <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
            <div class="pr-16 overflow-hidden">
              <span class="text-g-700 text-sm truncate block">连接状态</span>
              <span class="text-[26px] font-medium mt-2 truncate block" :class="wsConnected ? 'text-success' : 'text-danger'">{{ wsConnected ? '已连接' : '未连接' }}</span>
              <div class="flex-c mt-1">
                <span class="text-xs text-g-600 truncate block">{{ wsConnected ? 'WebSocket 实时推送' : '显示缓存数据' }}</span>
              </div>
            </div>
            <div
              class="absolute top-0 bottom-0 right-5 m-auto size-12.5 rounded-xl flex-cc"
              :style="{ backgroundColor: (wsConnected ? '#409EFF' : '#F56C6C') + '20' }"
            >
              <NuistSvgIcon icon="ri:link" class="text-xl" :style="{ color: wsConnected ? '#409EFF' : '#F56C6C' }" />
            </div>
          </div>
        </ElCol>
      </ElRow>

      <!-- Chart Row 1: Redis 详情 + CPU 趋势 -->
      <ElRow :gutter="20">
        <ElCol :sm="24" :md="24" :lg="12">
          <RedisCards :redis-data="redisData" :loading="loading" />
        </ElCol>
        <ElCol :sm="24" :md="24" :lg="12">
          <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
            <div class="nuist-card-header">
              <div class="title">
                <h4>CPU 趋势</h4>
                <p>CPU 使用率实时监控</p>
              </div>
            </div>
            <NuistLineChart height="calc(100% - 60px)" :data="cpuHistory" :xAxisData="timeLabels" :append="true" :maxDataPoints="120" :yMax="100" />
          </div>
        </ElCol>
      </ElRow>

      <!-- Chart Row 2: 内存趋势 + API 请求统计 -->
      <ElRow :gutter="20">
        <ElCol :sm="24" :md="24" :lg="12">
          <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
            <div class="nuist-card-header">
              <div class="title">
                <h4>内存趋势</h4>
                <p>内存使用率实时监控</p>
              </div>
            </div>
            <NuistLineChart height="calc(100% - 60px)" :data="memoryHistory" :xAxisData="timeLabels" :colors="['#67C23A']" :append="true" :maxDataPoints="120" :yMax="100" />
          </div>
        </ElCol>
        <ElCol :sm="24" :md="24" :lg="12">
          <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4 flex flex-col">
            <div class="nuist-card-header flex-shrink-0">
              <div class="title">
                <h4>API 请求统计</h4>
                <p>HTTP 状态码分布</p>
              </div>
            </div>
            <div class="flex-1 min-h-0">
              <NuistRingChart :data="apiStatusData" height="100%" />
            </div>
          </div>
        </ElCol>
      </ElRow>
    </template>
  </div>
</template>

<script setup lang="ts">
import NuistLineChart from '@/components/core/charts/nuist-line-chart/index.vue'
import NuistRingChart from '@/components/core/charts/nuist-ring-chart/index.vue'
import RedisCards from './modules/redis-cards.vue'
import { useMonitorWebSocket } from '@/hooks/core/useMonitorWebSocket'
import { fetchMonitorAll } from '@/api/monitor'

// Data refs
const systemData = ref<any>(null)
const redisData = ref<any>(null)
const apiStats = ref<any>(null)
const cpuHistory = ref<number[]>([])
const memoryHistory = ref<number[]>([])
const timeLabels = ref<string[]>([])
const loading = ref(true)
const error = ref(false)

// WebSocket hook
const {
  data: wsData,
  connected: wsConnected,
  connect: wsConnect
} = useMonitorWebSocket()

// API status distribution for ring chart
const apiStatusData = computed(() => {
  if (!apiStats.value?.status_codes) return []
  return Object.entries(apiStats.value.status_codes).map(([key, val]) => ({
    name: key,
    value: val as number
  }))
})

// 初始化：先 HTTP 加载首次数据，然后 WS 接管
onMounted(async () => {
  await loadInitialData()
  loading.value = false
  wsConnect()

  // 立即启动轮询保底（3 秒后 WS 未连上 → 开始轮询）
  setTimeout(() => {
    if (!wsConnected.value) {
      console.log('[Monitor] WS not connected, starting poll fallback')
      if (!pollTimer) {
        pollTimer = setInterval(pollFallback, 5000)
        // 立即执行一次
        pollFallback()
      }
    } else {
      console.log('[Monitor] WS connected, no poll needed')
    }
  }, 3000)
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})

let pollTimer: ReturnType<typeof setInterval> | null = null

async function pollFallback() {
  try {
    const res = await fetchMonitorAll()
    systemData.value = res.system
    redisData.value = res.redis
    apiStats.value = res.api_stats
    appendChartData(res.system?.cpu?.percent, res.system?.memory?.percent)
  } catch (e) {
    console.warn('[Monitor] Poll fallback fetch failed:', e)
  }
}

// WS 断开 → 5 秒轮询回退；WS 恢复 → 停止轮询
watch(wsConnected, (connected) => {
  if (connected) {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
  } else if (systemData.value && !pollTimer) {
    pollTimer = setInterval(pollFallback, 5000)
  }
})

// 监听 WebSocket 数据
watch(wsData, (newData) => {
  if (!newData) return
  systemData.value = newData.system
  redisData.value = newData.redis
  apiStats.value = newData.api_stats
  error.value = false
  appendChartData(newData.system?.cpu?.percent, newData.system?.memory?.percent)
})

// 追加图表数据，超过 120 个点截断
function appendChartData(cpuPercent: number | undefined, memPercent: number | undefined) {
  timeLabels.value.push(new Date().toLocaleTimeString())
  if (timeLabels.value.length > 120) timeLabels.value.shift()
  if (cpuPercent !== undefined) {
    cpuHistory.value.push(cpuPercent)
    if (cpuHistory.value.length > 120) cpuHistory.value.shift()
  }
  if (memPercent !== undefined) {
    memoryHistory.value.push(memPercent)
    if (memoryHistory.value.length > 120) memoryHistory.value.shift()
  }
}

// 首次 HTTP 加载
async function loadInitialData() {
  try {
    const res = await fetchMonitorAll()
    systemData.value = res.system
    redisData.value = res.redis
    apiStats.value = res.api_stats
    error.value = false

    // 初始化图表数据（WS 可能连不上，首次数据必须灌入）
    appendChartData(res.system?.cpu?.percent, res.system?.memory?.percent)
  } catch (e) {
    console.error('Monitor initial fetch error:', e)
    error.value = true
  }
}
</script>


