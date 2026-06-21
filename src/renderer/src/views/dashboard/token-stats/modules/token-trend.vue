<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
    <div class="nuist-card-header">
      <div class="title">
        <h4>Token 消耗趋势</h4>
        <p>近 30 天每日 Token 用量</p>
      </div>
      <ElRadioGroup v-model="chartRange">
        <ElRadioButton value="7" label="近7天" />
        <ElRadioButton value="14" label="近14天" />
        <ElRadioButton value="30" label="近30天" />
      </ElRadioGroup>
    </div>
    <NuistLineChart
      v-if="chartData.length > 0"
      height="calc(100% - 60px)"
      :data="chartData"
      :xAxisData="xAxisLabels"
      :showLegend="true"
      :showAxisLabel="true"
      :showAxisLine="false"
      :showSplitLine="true"
      :colors="['#409EFF', '#67C23A', '#B37FEB']"
    />
    <ElEmpty v-else description="暂无数据" :image-size="100" />
  </div>
</template>

<script setup lang="ts">
import { fetchGetTokenDailyStats } from '@/api/ai-chat'
import NuistLineChart from '@/components/core/charts/nuist-line-chart/index.vue'
import type { LineDataItem } from '@/types/component/chart'

const chartRange = ref('7')
const xAxisLabels = ref<string[]>([])
const chartData = ref<LineDataItem[]>([])

const loadDailyStats = async () => {
  try {
    const res = (await fetchGetTokenDailyStats(parseInt(chartRange.value))) || []
    const days = parseInt(chartRange.value)
    const promptMap = new Map<string, number>()
    const completionMap = new Map<string, number>()
    const reasoningMap = new Map<string, number>()
    for (const item of res) {
      promptMap.set(item.statDate, item.promptTokens)
      completionMap.set(item.statDate, Math.max(0, item.completionTokens - (item.reasoningTokens || 0)))
      reasoningMap.set(item.statDate, item.reasoningTokens)
    }
    const today = new Date()
    const labels: string[] = []
    const promptData: number[] = []
    const completionData: number[] = []
    const reasoningData: number[] = []
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      labels.push(`${d.getMonth() + 1}/${d.getDate()}`)
      promptData.push(promptMap.get(dateStr) || 0)
      completionData.push(completionMap.get(dateStr) || 0)
      reasoningData.push(reasoningMap.get(dateStr) || 0)
    }
    xAxisLabels.value = labels
    chartData.value = [
      { name: '输入 Token', data: promptData },
      { name: '输出 Token', data: completionData },
      { name: '思考 Token', data: reasoningData }
    ]
  } catch (error) {
    console.error('加载Token趋势失败:', error)
  }
}

watch(chartRange, () => {
  loadDailyStats()
})
onMounted(() => {
  loadDailyStats()
})
</script>

<style lang="scss" scoped>
.nuist-card {
  :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
    color: var(--el-color-primary) !important;
    background: transparent !important;
  }
}
</style>
