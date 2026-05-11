<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4 flex flex-col">
    <div class="nuist-card-header flex-shrink-0">
      <div class="title">
        <h4>对话 Token 排行</h4>
        <p v-if="total > 0">共 {{ total }} 次对话</p>
      </div>
    </div>
    <div v-loading="loading" class="flex-1 min-h-0">
      <template v-if="conversations.length > 0">
        <ElScrollbar>
          <div
            v-for="c in conversations"
            :key="c.conversationId"
            class="flex items-center py-3 px-1 border-b border-g-200/60 last:border-b-0"
          >
            <div class="flex-1 min-w-0">
              <div class="text-sm font-medium truncate">{{ c.title }}</div>
              <div class="text-xs text-g-400 mt-0.5">
                {{ c.createdAt }} · {{ c.messageCount }} 条消息
              </div>
            </div>
            <div class="ml-3 flex-shrink-0 text-right">
              <div class="text-sm font-semibold text-primary">
                {{ c.totalTokens.toLocaleString() }}t
              </div>
              <div class="text-xs text-g-400 flex gap-1.5 justify-end">
                <span v-if="c.reasoningTokens">💭{{ c.reasoningTokens.toLocaleString() }}</span>
                <span>{{ formatDuration(c.durationMs) }}</span>
              </div>
            </div>
          </div>
        </ElScrollbar>
      </template>
      <div v-else-if="!loading" class="py-8">
        <ElEmpty description="暂无对话数据" :image-size="80" />
      </div>
    </div>
    <div v-if="hasMore" class="flex-shrink-0 pt-3 text-center">
      <ElButton text type="primary" :loading="loading" @click="loadMore">查看更多</ElButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fetchGetTokenConversations } from '@/api/ai-chat'

const loading = ref(false)
const conversations = ref<Api.AiManage.TokenConversationItem[]>([])
const current = ref(1)
const total = ref(0)
const pageSize = 10
const hasMore = computed(() => conversations.value.length < total.value)

const formatDuration = (ms: number) => {
  if (!ms) return ''
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rs = s % 60
  return `${m}分${rs}s`
}

const loadData = async (append = false) => {
  loading.value = true
  try {
    const res = await fetchGetTokenConversations({ current: current.value, size: pageSize })
    if (append) conversations.value.push(...(res.records || []))
    else conversations.value = res.records || []
    total.value = res.total || 0
  } catch (error) {
    console.error('加载对话排行失败:', error)
  } finally {
    loading.value = false
  }
}

const loadMore = () => {
  current.value++
  loadData(true)
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
:deep(.el-scrollbar__bar) {
  display: none;
}
</style>
