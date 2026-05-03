<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4 flex flex-col">
    <div class="nuist-card-header flex-shrink-0">
      <div class="title">
        <h4>学习类型分布</h4>
        <p>论文阅读 vs 笔记编辑</p>
      </div>
    </div>
    <div class="flex flex-col flex-1 min-h-0" v-if="chartData.length > 0">
      <div class="flex-1 min-h-0">
        <NuistRingChart :data="chartData" height="100%" :centerText="totalDuration" />
      </div>
      <div class="flex justify-center gap-4 pb-2 flex-wrap flex-shrink-0">
        <div v-for="(item, index) in legendData" :key="index" class="flex items-center gap-2">
          <span class="w-3 h-3 rounded-full" :style="{ backgroundColor: item.color }"></span>
          <span class="text-sm text-g-600">{{ item.label }}</span>
          <span class="text-sm font-medium">{{ item.value }}</span>
        </div>
      </div>
    </div>
    <ElEmpty v-else description="暂无学习数据" :image-size="100" />
  </div>
</template>

<script setup lang="ts">
import { fetchGetStudySummary } from '@/api/study-manage'
import NuistRingChart from '@/components/core/charts/nuist-ring-chart/index.vue'

const chartData = ref<{ name: string; value: number }[]>([])
const legendData = ref<{ label: string; value: string; color: string }[]>([])
const totalDuration = ref('')

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}小时${m}分`
  if (m > 0) return `${m}分钟`
  return `${seconds % 60}秒`
}

const loadStats = async () => {
  try {
    const res = await fetchGetStudySummary(30)

    if (res.paperDuration > 0 || res.noteDuration > 0) {
      totalDuration.value = formatDuration(res.paperDuration + res.noteDuration)
      chartData.value = [
        { name: '论文阅读', value: res.paperDuration },
        { name: '笔记编辑', value: res.noteDuration }
      ]
      legendData.value = [
        { label: '论文阅读', value: formatDuration(res.paperDuration), color: '#409EFF' },
        { label: '笔记编辑', value: formatDuration(res.noteDuration), color: '#67C23A' }
      ]
    }
  } catch (error) {
    console.error('加载统计数据失败:', error)
  }
}

onMounted(() => {
  loadStats()
})
</script>
