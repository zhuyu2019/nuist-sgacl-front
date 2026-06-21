<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4 flex flex-col">
    <div class="nuist-card-header">
      <div class="title">
        <h4>各 Key Token 消耗</h4>
        <p>近30天每条 API Key 的用量统计</p>
      </div>
    </div>
    <div v-loading="loading" class="flex-1 min-h-0">
      <ElScrollbar>
        <template v-if="list.length > 0">
          <div
            v-for="(item, index) in list"
            :key="item.apiKeyId"
            class="flex items-center justify-between py-3 px-1 border-b border-g-200/60 last:border-b-0"
          >
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div
                class="size-9 rounded-lg flex-cc text-sm font-bold flex-shrink-0"
                :style="{
                  backgroundColor: colors[index % colors.length] + '20',
                  color: colors[index % colors.length]
                }"
              >
                {{ index + 1 }}
              </div>
              <div class="min-w-0">
                <div class="text-sm font-medium truncate">{{ item.keyName }}</div>
                <div class="text-xs text-g-400 mt-0.5">
                  {{ item.messageCount }} 条消息 · {{ formatDuration(item.durationMs) }}
                </div>
              </div>
            </div>
            <div class="ml-3 flex-shrink-0 text-right">
              <div class="text-sm font-semibold text-primary">
                {{ item.totalTokens.toLocaleString() }}t
              </div>
              <div class="text-xs text-g-400 flex gap-1.5 justify-end">
                <span>↑{{ item.promptTokens.toLocaleString() }}</span>
                <span v-if="item.reasoningTokens">💭{{ item.reasoningTokens.toLocaleString() }}</span>
                <span>↓{{ formatOutputTokens(item).toLocaleString() }}</span>
              </div>
            </div>
          </div>
        </template>
        <div v-else-if="!loading" class="py-8">
          <ElEmpty description="暂无数据" :image-size="80" />
        </div>
      </ElScrollbar>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fetchGetTokenStatsByKey } from '@/api/ai-chat'

const loading = ref(false)
const list = ref<Api.AiManage.TokenByKeyItem[]>([])

const colors = ['#409EFF', '#67C23A', '#E6A23C', '#F56C6C', '#909399', '#B37FEB']

const formatDuration = (ms: number) => {
  if (!ms) return ''
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rs = s % 60
  return `${m}分${rs}s`
}

const formatOutputTokens = (item: Api.AiManage.TokenByKeyItem) =>
  Math.max(0, (item.completionTokens || 0) - (item.reasoningTokens || 0))

const loadData = async () => {
  loading.value = true
  try {
    const res = await fetchGetTokenStatsByKey(30)
    list.value = res || []
  } catch (error) {
    console.error('加载Key统计失败:', error)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadData()
})
</script>
