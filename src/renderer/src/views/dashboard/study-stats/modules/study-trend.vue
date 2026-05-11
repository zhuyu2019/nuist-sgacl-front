<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
    <div class="nuist-card-header">
      <div class="title">
        <h4>学习时长趋势</h4>
        <p>
          平均每日学习 <span class="text-theme font-medium">{{ avgDailyDuration }}</span>
        </p>
      </div>
      <ElRadioGroup v-model="chartRange">
        <ElRadioButton value="7" label="近7天"></ElRadioButton>
        <ElRadioButton value="14" label="近14天"></ElRadioButton>
        <ElRadioButton value="30" label="近30天"></ElRadioButton>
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
    />
    <ElEmpty v-else description="暂无学习数据" :image-size="100" />
  </div>
</template>

<script setup lang="ts">
import { fetchGetDailyStats } from '@/api/study-manage'
import NuistLineChart from '@/components/core/charts/nuist-line-chart/index.vue'
import type { LineDataItem } from '@/types/component/chart'

const chartRange = ref('7')
const xAxisLabels = ref<string[]>([])
const chartData = ref<LineDataItem[]>([])
const avgDailyDuration = ref('0分钟')

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}小时${m}分钟`
  if (m > 0) return `${m}分钟`
  return `${seconds % 60}秒`
}

const loadDailyStats = async () => {
  try {
    const res = await fetchGetDailyStats()
    const days = parseInt(chartRange.value)

    const paperMap = new Map<string, number>()
    const noteMap = new Map<string, number>()
    ;(res || []).forEach((s: any) => {
      paperMap.set(s.statDate, s.paperDuration || 0)
      noteMap.set(s.statDate, s.noteDuration || 0)
    })

    const today = new Date()
    const labels: string[] = []
    const paperData: number[] = []
    const noteData: number[] = []

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const year = d.getFullYear()
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      const dateStr = `${year}-${month}-${day}`
      labels.push(`${d.getMonth() + 1}/${d.getDate()}`)
      paperData.push(Math.floor((paperMap.get(dateStr) || 0) / 60))
      noteData.push(Math.floor((noteMap.get(dateStr) || 0) / 60))
    }

    xAxisLabels.value = labels
    chartData.value = [
      { name: '论文阅读', data: paperData },
      { name: '笔记编辑', data: noteData }
    ]

    const totalMinutes = paperData.reduce((a, b) => a + b, 0) + noteData.reduce((a, b) => a + b, 0)
    const activeDays = paperData.filter((v, i) => v > 0 || noteData[i] > 0).length
    const avgMinutes = activeDays > 0 ? Math.floor(totalMinutes / activeDays) : 0
    avgDailyDuration.value = formatDuration(avgMinutes * 60)
  } catch (error) {
    console.error('加载每日统计失败:', error)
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
