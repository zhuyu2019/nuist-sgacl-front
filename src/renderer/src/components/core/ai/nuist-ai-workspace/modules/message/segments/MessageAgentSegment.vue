<template>
  <div class="agent-block">
    <TimelineHeader
      icon="ri:robot-line"
      :title="title"
      :status="status"
      :duration="duration"
      :expanded="expanded"
      @click="$emit('toggle')"
    >
      <template #meta>
        <template v-if="segment.tokenUsage?.total_tokens">
          <span class="token-item token-prompt">输入：{{ segment.tokenUsage.prompt_tokens }}</span>
          <span v-if="segment.tokenUsage.reasoning_tokens" class="token-item token-reasoning">
            思考：{{ segment.tokenUsage.reasoning_tokens }}
          </span>
          <span class="token-item token-completion">
            输出：{{
              Math.max(
                0,
                (segment.tokenUsage.completion_tokens || 0) -
                  (segment.tokenUsage.reasoning_tokens || 0)
              )
            }}
          </span>
          <span class="token-item token-total">总消耗：{{ segment.tokenUsage.total_tokens }}</span>
        </template>
      </template>
    </TimelineHeader>
    <ElScrollbar
      v-if="expanded && segment.agentMessages?.length"
      class="agent-block-body"
      max-height="400px"
    >
      <NuistAgentChain
        :messages="segment.agentMessages || []"
        :tool-calls-detail="segment.toolCallsDetail"
      />
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
import NuistAgentChain from '../../agents/NuistAgentChain.vue'
import TimelineHeader from './TimelineHeader.vue'

defineOptions({ name: 'MessageAgentSegment' })

const props = defineProps<{
  segment: any
  status: string
  duration: string
  expanded: boolean
}>()

defineEmits<{
  toggle: []
}>()

const title = computed(() => props.segment.label || props.segment.agentName || '子 Agent')
</script>

<style scoped lang="scss">
.agent-block {
  content-visibility: auto;
  contain-intrinsic-size: auto 92px;
  width: 100%;
}

.agent-block-body {
  margin-top: 8px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 72%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-bg-color) 88%, transparent);

  :deep(.el-scrollbar__view) {
    padding: 10px;
  }
}
</style>
