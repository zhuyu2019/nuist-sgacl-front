<template>
  <ElRow :gutter="20" class="flex">
    <ElCol
      v-for="(item, index) in dataList"
      :key="index"
      :sm="12"
      :md="index === 3 ? 5 : 5"
      :lg="index === 3 ? 4 : 5"
    >
      <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
        <div class="pr-16 overflow-hidden">
          <span class="text-g-700 text-sm truncate block">{{ item.label }}</span>
          <template v-if="item.type === 'number'">
            <NuistCountTo
              class="text-[26px] font-medium mt-2 truncate block"
              :target="item.value"
              :duration="1300"
            />
          </template>
          <template v-else>
            <NuistCountTo
              class="text-[26px] font-medium mt-2 truncate block"
              :target="item.value"
              :duration="1300"
              :formatter="formatter"
            />
          </template>
          <div class="flex-c mt-1">
            <span class="text-xs text-g-600 truncate block">{{ item.subLabel }}</span>
          </div>
        </div>
        <div
          class="absolute top-0 bottom-0 right-5 m-auto size-12.5 rounded-xl flex-cc"
          :style="{ backgroundColor: item.color + '20' }"
        >
          <NuistSvgIcon :icon="item.icon" class="text-xl" :style="{ color: item.color }" />
        </div>
      </div>
    </ElCol>
    <ElCol :sm="12" :md="4" :lg="5">
      <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
        <div class="pr-16 overflow-hidden">
          <span class="text-g-700 text-sm truncate block">当前时间</span>
          <span class="text-[26px] font-medium mt-2 tracking-wider truncate block">{{
            currentTime
          }}</span>
          <div class="flex-c mt-1">
            <span class="text-xs text-g-600 truncate block">{{ currentDate }}</span>
          </div>
        </div>
        <div
          class="absolute top-0 bottom-0 right-5 m-auto size-12.5 rounded-xl flex-cc bg-theme/10"
        >
          <NuistSvgIcon icon="ri:time-line" class="text-xl text-theme" />
        </div>
      </div>
    </ElCol>
  </ElRow>
</template>

<script setup lang="ts">
import { fetchGetStudySummary, fetchGetDailyStats } from '@/api/study-manage'

interface StatsCard {
  label: string
  value: number
  subLabel: string
  icon: string
  color: string
  type: 'duration' | 'number'
}

const formatter = (value: number) => {
  const s = Math.floor(value)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `${h}小时${m}分钟`
  if (m > 0) return `${m}分钟`
  return `${s % 60}秒`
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

const dataList = reactive<StatsCard[]>([
  {
    label: '总学习时长',
    value: 0,
    subLabel: '累计学习时长',
    icon: 'ri:time-line',
    color: '#409EFF',
    type: 'duration'
  },
  {
    label: '论文阅读时长',
    value: 0,
    subLabel: 'PDF阅读累计',
    icon: 'ri:file-paper-line',
    color: '#67C23A',
    type: 'duration'
  },
  {
    label: '笔记编辑时长',
    value: 0,
    subLabel: 'Markdown编辑累计',
    icon: 'ri:edit-line',
    color: '#E6A23C',
    type: 'duration'
  },
  {
    label: '连续学习',
    value: 0,
    subLabel: '当前连续学习天数',
    icon: 'ri:fire-line',
    color: '#F56C6C',
    type: 'number'
  }
])

const currentTime = ref('')
const currentDate = ref('')

const updateDateTime = () => {
  const now = new Date()
  const pad2 = (n: number) => String(n).padStart(2, '0')
  currentTime.value = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`
  currentDate.value = `${now.getFullYear()}/${pad2(now.getMonth() + 1)}/${pad2(now.getDate())}`
}

const loadStats = async () => {
  try {
    const [summary, dailyStats] = await Promise.all([
      fetchGetStudySummary(30),
      fetchGetDailyStats()
    ])
    dataList[0].value = summary.totalDuration
    dataList[1].value = summary.paperDuration
    dataList[2].value = summary.noteDuration
    dataList[3].value = calculateStreak(dailyStats || [])
  } catch (error) {
    console.error('加载统计数据失败:', error)
  }
}

let timer: NodeJS.Timeout

onMounted(() => {
  updateDateTime()
  timer = setInterval(updateDateTime, 1000)
  loadStats()
})

onUnmounted(() => {
  clearInterval(timer)
})
</script>
