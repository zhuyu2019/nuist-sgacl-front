<template>
  <div class="tool-segment-stack">
    <div class="tool-calls-card">
      <TimelineHeader
        :icon="icon"
        :title="title"
        :status="status"
        :duration="duration"
        :expanded="expanded"
        :active="active"
        @click="$emit('toggleGroup')"
      />
      <ElScrollbar v-if="expanded" class="card-body tool-card-list" max-height="420px">
        <MessageToolCallItem
          v-for="tool in tools"
          :key="tool.id"
          :tool="tool"
          :expanded="isToolExpanded(tool)"
          :helpers="helpers"
          :custom-id="customId"
          @toggle="$emit('toggleTool', $event)"
          @copy="$emit('copy', $event)"
          @open-path="$emit('openPath', $event)"
          @open-folder="$emit('openFolder', $event)"
          @rerun-terminal="$emit('rerunTerminal', $event)"
          @diagnose-terminal="$emit('diagnoseTerminal', $event)"
        />
      </ElScrollbar>
    </div>
  </div>
</template>

<script setup lang="ts">
import TimelineHeader from './TimelineHeader.vue'
import MessageToolCallItem from './MessageToolCallItem.vue'
import type { ToolCallItem, ToolRenderHelpers } from '../../../types/tools'

defineOptions({ name: 'MessageToolSegment' })

defineProps<{
  tools: ToolCallItem[]
  icon: string
  title: string
  status: string
  duration?: string
  expanded: boolean
  active?: boolean
  helpers: ToolRenderHelpers
  isToolExpanded: (tool: ToolCallItem) => boolean
  customId?: string
}>()

defineEmits<{
  toggleGroup: []
  toggleTool: [tool: ToolCallItem]
  copy: [text: string]
  openPath: [tool: ToolCallItem]
  openFolder: [tool: ToolCallItem]
  rerunTerminal: [tool: ToolCallItem]
  diagnoseTerminal: [tool: ToolCallItem]
}>()
</script>

<style scoped lang="scss">
.tool-segment-stack {
  content-visibility: auto;
  contain-intrinsic-size: auto 88px;
  display: grid;
  gap: 8px;
  width: 100%;
}

.tool-calls-card {
  width: 100%;
  margin-bottom: 0;
}

.card-body {
  padding: 2px 0;

  :deep(.el-scrollbar__wrap) {
    max-height: 420px;
  }

  &.tool-card-list {
    padding: 2px 0;

    :deep(.el-scrollbar__view) {
      display: grid;
      gap: 2px;
      padding-right: 12px;
    }
  }
}
</style>
