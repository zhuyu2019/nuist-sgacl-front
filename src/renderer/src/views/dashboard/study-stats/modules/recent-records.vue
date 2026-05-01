<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4" style="display:flex; flex-direction: column;">
    <div class="nuist-card-header" style="flex-shrink: 0; padding-right: 4px;">
      <div class="title">
        <h4>最近学习记录</h4>
        <p>共 {{ pagination.total }} 条记录</p>
      </div>
      <NuistIconButton icon="ri:refresh-line" @click="loadRecords" />
    </div>
    <div style="flex: 1; min-height: 0;">
      <NuistTable
        class="w-full"
        :data="records"
        v-loading="loading"
        size="default"
        :border="true"
        :stripe="false"
        :header-cell-style="{ background: 'var(--nuist-gray-100)' }"
        :pagination="pagination"
        :pagination-options="{ layout: 'total, prev, pager, next', size: 'small', align: 'center' }"
        :show-table-header="false"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      >
        <template #default>
          <ElTableColumn label="类型" prop="resourceType" width="120" align="center">
            <template #default="{ row }">
              <ElTag :type="row.resourceType === 'paper' ? 'primary' : 'success'" size="small">
                {{ row.resourceType === 'paper' ? '论文' : '笔记' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="开始时间" prop="startTime" width="180" align="center">
            <template #default="{ row }">
              {{ formatTime(row.startTime) }}
            </template>
          </ElTableColumn>
          <ElTableColumn label="结束时间" prop="endTime" width="180" align="center">
            <template #default="{ row }">
              {{ row.endTime ? formatTime(row.endTime) : '-' }}
            </template>
          </ElTableColumn>
          <ElTableColumn label="时长" prop="duration" align="center">
            <template #default="{ row }">
              {{ formatDuration(row.duration) }}
            </template>
          </ElTableColumn>
        </template>
      </NuistTable>
      <div v-if="records.length === 0 && !loading" class="py-8">
        <ElEmpty description="暂无学习记录" :image-size="80" />
      </div>
    </div>
    </div>
</template>

<script setup lang="ts">
import { fetchGetStudyRecords } from '@/api/study-manage'

const loading = ref(false)
const records = ref<Api.StudyManage.StudyRecordItem[]>([])

const pagination = reactive({
  current: 1,
  size: 10,
  total: 0
})

const handleSizeChange = (val: number) => {
  pagination.size = val
  pagination.current = 1
  loadRecords()
}

const handleCurrentChange = (val: number) => {
  pagination.current = val
  loadRecords()
}

const formatTime = (time: string) => {
  if (!time) return '-'
  return time.replace('T', ' ').slice(0, 16)
}

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60

  if (h > 0) {
    return `${h}小时${m}分钟`
  }
  if (m > 0) {
    return `${m}分钟${s}秒`
  }
  return `${s}秒`
}

const loadRecords = async () => {
  loading.value = true
  try {
    const res = await fetchGetStudyRecords({
      current: pagination.current,
      size: pagination.size
    })
    records.value = res.records || []
    pagination.total = res.total || 0
  } catch (error) {
    console.error('加载学习记录失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadRecords()
})
</script>

<style scoped>
:deep(.nuist-card-header) {
  padding-right: 2px !important;
}
</style>
