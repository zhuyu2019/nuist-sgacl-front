<template>
  <section class="settings-section">
    <div class="section-title-row">
      <div>
        <h3>本地工具</h3>
        <p>工具权限和工作区已移动到输入框左侧按钮，这里只展示本地 Agent 能力。</p>
      </div>
      <ElTag effect="light">{{ permissionLabel }}</ElTag>
    </div>

    <div class="tool-state-grid">
      <div class="state-tile">
        <NuistSvgIcon :icon="permissionIcon" :size="18" />
        <div>
          <span>权限策略</span>
          <strong>{{ permissionLabel }}</strong>
        </div>
      </div>
      <div class="state-tile">
        <NuistSvgIcon icon="ri:folder-3-line" :size="18" />
        <div>
          <span>工作区</span>
          <strong>{{ workspaceLabel }}</strong>
        </div>
      </div>
    </div>

    <div v-if="toolGroups.length" class="tool-groups">
      <div v-for="group in toolGroups" :key="group.name" class="tool-group">
        <div class="tool-group-title">{{ group.label }}</div>
        <div class="tool-tags">
          <ElTag v-for="tool in group.tools" :key="tool.name" effect="plain">
            <NuistSvgIcon :icon="'ri:' + tool.icon" :size="13" />
            {{ tool.label }}
          </ElTag>
        </div>
      </div>
    </div>
    <div v-else class="empty-panel">
      本地 Agent 暂未返回工具列表，启动后点击刷新模型状态会重新读取。
    </div>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { ToolGroup } from '../../../types/settings'

defineOptions({ name: 'LocalToolsSettingsSection' })

defineProps<{
  permissionLabel: string
  permissionIcon: string
  workspaceLabel: string
  toolGroups: ToolGroup[]
}>()
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

.tool-state-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}

.state-tile {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-lighter);
  display: grid;
  grid-template-columns: 24px 1fr;
  align-items: center;
  gap: 8px;

  .nuist-svg-icon {
    color: var(--el-color-primary);
  }

  span {
    display: block;
    margin-bottom: 3px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  strong {
    display: block;
    font-size: 13px;
    font-weight: 650;
    color: var(--el-text-color-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.tool-groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}

.tool-group-title {
  margin-bottom: 7px;
  font-size: 12px;
  font-weight: 650;
  color: var(--el-text-color-secondary);
}

.tool-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  :deep(.el-tag) {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    border-radius: 7px;
  }
}

.empty-panel {
  padding: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  border: 1px dashed var(--el-border-color);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}
</style>
