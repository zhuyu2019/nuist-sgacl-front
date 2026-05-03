<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4 flex flex-col">
    <div class="nuist-card-header flex-shrink-0" style="padding-right: 4px">
      <div class="title">
        <h4>最近学习记录</h4>
        <p v-if="total > 0">共 {{ total }} 条记录</p>
      </div>
      <NuistIconButton icon="ri:refresh-line" @click="refreshRecords" />
    </div>
    <div v-loading="loading" class="flex-1 min-h-0">
      <template v-if="records.length > 0">
        <ElScrollbar>
          <div
            v-for="row in records"
            :key="row.id"
            class="flex items-center py-3 px-1 border-b border-g-200/60 last:border-b-0"
          >
            <div
              class="flex-cc mr-3 size-10 rounded-xl flex-shrink-0"
              :class="row.resourceType === 'paper' ? 'bg-primary/10' : 'bg-success/10'"
            >
              <NuistSvgIcon
                :icon="row.resourceType === 'paper' ? 'ri:file-paper-2-line' : 'ri:edit-line'"
                class="text-xl"
                :class="row.resourceType === 'paper' ? 'text-primary' : 'text-success'"
              />
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-sm font-medium">{{
                  row.resourceType === 'paper' ? '论文阅读' : '笔记编辑'
                }}</span>
              </div>
              <div class="text-xs text-g-400 mt-0.5 truncate">
                {{ formatTime(row.startTime) }}
                ~ {{ row.endTime ? formatTime(row.endTime) : '进行中' }}
              </div>
            </div>
          <div class="ml-3 mr-2.5 flex-shrink-0">
            <span
                class="text-sm font-semibold whitespace-nowrap"
                :class="row.resourceType === 'paper' ? 'text-primary' : 'text-success'"
              >
                {{ formatDuration(row.duration) }}
              </span>
            </div>
          </div>
        </ElScrollbar>
      </template>
      <div v-else-if="!loading" class="py-8">
        <ElEmpty description="暂无学习记录" :image-size="80" />
      </div>
    </div>
    <div v-if="hasMore" class="flex-shrink-0 pt-3 text-center">
      <ElButton text type="primary" :loading="loading" @click="loadMore">
        查看更多
      </ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fetchGetStudyRecords } from '@/api/study-manage'

const loading = ref(false)
const records = ref<Api.StudyManage.StudyRecordItem[]>([])
const current = ref(1)
const total = ref(0)
const pageSize = 10

const hasMore = computed(() => records.value.length < total.value)

const formatTime = (time: string) => {
  if (!time) return '-'
  return time.replace('T', ' ').slice(0, 16)
}

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}小时${m}分钟`
  if (m > 0) return `${m}分钟`
  return `${seconds % 60}秒`
}

const loadRecords = async (append = false) => {
  loading.value = true
  try {
    const res = await fetchGetStudyRecords({
      current: current.value,
      size: pageSize
    })
    if (append) {
      records.value.push(...(res.records || []))
    } else {
      records.value = res.records || []
    }
    total.value = res.total || 0
  } catch (error) {
    console.error('加载学习记录失败:', error)
  } finally {
    loading.value = false
  }
}

const loadMore = () => {
  current.value++
  loadRecords(true)
}

const refreshRecords = () => {
  current.value = 1
  records.value = []
  total.value = 0
  loadRecords(false)
}

onMounted(() => {
  loadRecords(false)
})
</script>

<style scoped>
:deep(.el-scrollbar__bar) {
  display: none;
}
</style>
