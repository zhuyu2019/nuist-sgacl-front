<template>
  <div>
    <TokenCards />
    <ElRow :gutter="20">
      <ElCol :sm="24" :md="24" :lg="16">
        <TokenTrend />
      </ElCol>
      <ElCol :sm="24" :md="24" :lg="8">
        <TokenConversations />
      </ElCol>
    </ElRow>
    <ElRow :gutter="20">
      <ElCol :span="24">
        <TokenByKey />
      </ElCol>
    </ElRow>
  </div>
</template>

<script setup lang="ts">
import TokenCards from './modules/token-cards.vue'
import TokenTrend from './modules/token-trend.vue'
import TokenConversations from './modules/token-conversations.vue'
import TokenByKey from './modules/token-by-key.vue'

defineOptions({ name: 'TokenStats' })
</script>
