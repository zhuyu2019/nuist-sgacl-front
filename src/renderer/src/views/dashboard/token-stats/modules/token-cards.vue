<template>
  <ElRow :gutter="20" class="flex">
    <ElCol v-for="(item, index) in dataList" :key="index" :sm="12" :md="6" :lg="4">
      <div class="nuist-card relative flex flex-col justify-center h-35 px-5 mb-5 max-sm:mb-4">
        <div class="pr-16 overflow-hidden">
          <span class="text-g-700 text-sm truncate block">{{ item.label }}</span>
          <NuistCountTo
            class="text-[26px] font-medium mt-2 truncate block"
            :target="item.value"
            :duration="1300"
            :formatter="formatToken"
          />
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
  </ElRow>
</template>

<script setup lang="ts">
import { fetchGetTokenSummary } from '@/api/ai-chat'

interface CardItem {
  label: string
  value: number
  subLabel: string
  icon: string
  color: string
}

const formatToken = (v: number) => {
  if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M'
  if (v >= 1000) return (v / 1000).toFixed(1) + 'K'
  return Math.round(v).toString()
}

const dataList = reactive<CardItem[]>([
  {
    label: '总 Token 消耗',
    value: 0,
    subLabel: '累计消耗量',
    icon: 'ri:coin-line',
    color: '#409EFF'
  },
  {
    label: '输入 Token',
    value: 0,
    subLabel: '提示 Token 总量',
    icon: 'ri:upload-2-line',
    color: '#67C23A'
  },
  {
    label: '输出 Token',
    value: 0,
    subLabel: '生成 Token 总量',
    icon: 'ri:download-2-line',
    color: '#E6A23C'
  },
  {
    label: '思考 Token',
    value: 0,
    subLabel: '思考链 Token 总量',
    icon: 'ri:brain-line',
    color: '#B37FEB'
  },
  {
    label: '对话次数',
    value: 0,
    subLabel: 'AI 对话总次数',
    icon: 'ri:chat-1-line',
    color: '#F56C6C'
  },
  {
    label: '每次对话平均',
    value: 0,
    subLabel: '单次对话平均 Token',
    icon: 'ri:calculator-line',
    color: '#909399'
  }
])

const loadSummary = async () => {
  try {
    const res = await fetchGetTokenSummary(30)
    dataList[0].value = res.totalTokens
    dataList[1].value = res.promptTokens
    dataList[2].value = Math.max(0, res.completionTokens - (res.reasoningTokens || 0))
    dataList[3].value = res.reasoningTokens
    dataList[4].value = res.conversationCount
    dataList[5].value = res.avgPerConversation
  } catch (error) {
    console.error('加载Token统计失败:', error)
  }
}

onMounted(() => {
  loadSummary()
})
</script>
