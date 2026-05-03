<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4 flex flex-col">
    <div class="nuist-card-header flex-shrink-0" style="padding-right: 4px">
      <div class="title">
        <h4>学习概况</h4>
        <p>近30天学习统计</p>
      </div>
    </div>
    <div class="flex-1 flex flex-col justify-center gap-4 px-1">
      <div>
        <div class="text-xs text-g-500 mb-1">日均学习</div>
        <div class="text-2xl font-semibold">{{ avgDaily }}</div>
      </div>

      <div class="space-y-2.5">
        <div>
          <div class="flex-cb text-xs mb-1">
            <span class="text-g-500">论文阅读</span>
            <span class="font-medium text-primary">{{ paperRatio }}%</span>
          </div>
          <div class="h-2 rounded-full bg-g-200">
            <div class="h-full rounded-full bg-primary" :style="{ width: paperRatio + '%' }"></div>
          </div>
        </div>
        <div>
          <div class="flex-cb text-xs mb-1">
            <span class="text-g-500">笔记编辑</span>
            <span class="font-medium text-success">{{ noteRatio }}%</span>
          </div>
          <div class="h-2 rounded-full bg-g-200">
            <div class="h-full rounded-full bg-success" :style="{ width: noteRatio + '%' }"></div>
          </div>
        </div>
      </div>

      <div class="flex gap-4 pt-1">
        <div class="flex-1">
          <div class="text-xs text-g-500 mb-0.5">活跃天数</div>
          <div class="text-lg font-semibold">
            {{ activeDays }}<span class="text-xs text-g-400 font-normal">/30天</span>
          </div>
        </div>
        <div class="flex-1">
          <div class="text-xs text-g-500 mb-0.5">连续学习</div>
          <div class="text-lg font-semibold">
            <template v-if="streak > 0">
              {{ streak }}<span class="text-xs text-g-400 font-normal">天</span>
            </template>
            <span v-else class="text-sm text-g-400 font-normal">暂无</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fetchGetStudySummary, fetchGetDailyStats } from '@/api/study-manage'

const avgDaily = ref('')
const paperRatio = ref(0)
const noteRatio = ref(0)
const activeDays = ref(0)
const streak = ref(0)

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}小时${m}分钟`
  if (m > 0) return `${m}分钟`
  return `${seconds % 60}秒`
}

const calculateStreak = (dailyStats: Api.StudyManage.StudyDailyItem[]): number => {
  const activityMap = new Map<string, boolean>()
  dailyStats.forEach((s) => {
    activityMap.set(s.statDate, s.totalDuration > 0)
  })

  let count = 0
  const today = new Date()
  for (let i = 0; i < 365; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const dateStr = `${y}-${m}-${day}`
    if (activityMap.get(dateStr)) {
      count++
    } else {
      break
    }
  }
  return count
}

const loadOverview = async () => {
  try {
    const [summary, dailyStats] = await Promise.all([
      fetchGetStudySummary(30),
      fetchGetDailyStats()
    ])

    avgDaily.value = formatDuration(summary.avgDailyDuration)
    activeDays.value = summary.totalDays

    const total = summary.paperDuration + summary.noteDuration
    if (total > 0) {
      paperRatio.value = Math.round((summary.paperDuration / total) * 100)
      noteRatio.value = 100 - paperRatio.value
    }

    streak.value = calculateStreak(dailyStats || [])
  } catch (error) {
    console.error('加载学习概况失败:', error)
  }
}

onMounted(() => {
  loadOverview()
})
</script>
