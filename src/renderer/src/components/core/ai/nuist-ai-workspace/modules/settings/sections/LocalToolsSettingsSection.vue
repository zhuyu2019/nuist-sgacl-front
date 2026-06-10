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

    <div class="rule-panel">
      <div class="tool-group-title">通用权限规则</div>
      <div class="rule-columns">
        <div v-for="group in ruleGroups" :key="group.decision" class="rule-column">
          <div class="rule-column__header">
            <span>{{ group.label }}</span>
            <ElTag size="small" effect="plain" :type="group.tagType">{{ group.rules.length }}</ElTag>
          </div>
          <div class="rule-add">
            <ElInput
              v-model="ruleDrafts[group.decision]"
              size="small"
              :placeholder="group.placeholder"
              clearable
              @keydown.enter.prevent="addRule(group.decision)"
            />
            <ElButton size="small" :icon="Plus" @click="addRule(group.decision)" />
          </div>
          <div v-if="group.rules.length" class="rule-tags">
            <ElTag
              v-for="rule in group.rules"
              :key="rule"
              closable
              effect="plain"
              :type="group.tagType"
              @close="store.removeToolPermissionRule(group.decision, rule)"
            >
              {{ rule }}
            </ElTag>
          </div>
          <div v-else class="rule-empty">暂无规则</div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Plus } from '@element-plus/icons-vue'
import { useAiSettingsStore, type PermissionDecision } from '@/store/modules/aiSettings'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { ToolGroup } from '../../../types/settings'

defineOptions({ name: 'LocalToolsSettingsSection' })

defineProps<{
  permissionLabel: string
  permissionIcon: string
  workspaceLabel: string
  toolGroups: ToolGroup[]
}>()

const store = useAiSettingsStore()
const ruleDrafts = reactive<Record<PermissionDecision, string>>({
  allow: '',
  ask: '',
  deny: ''
})

const ruleGroups = computed(() => [
  {
    decision: 'allow' as const,
    label: '允许',
    tagType: 'success' as const,
    placeholder: 'bash(git status*)',
    rules: store.toolPermissionRules.allow
  },
  {
    decision: 'ask' as const,
    label: '询问',
    tagType: 'warning' as const,
    placeholder: 'write_file(src/*)',
    rules: store.toolPermissionRules.ask
  },
  {
    decision: 'deny' as const,
    label: '拒绝',
    tagType: 'danger' as const,
    placeholder: 'bash(git push*)',
    rules: store.toolPermissionRules.deny
  }
])

function addRule(decision: PermissionDecision) {
  const value = ruleDrafts[decision].trim()
  if (!value) return
  store.addToolPermissionRule(decision, value)
  ruleDrafts[decision] = ''
}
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

.rule-panel {
  margin-top: 14px;
}

.rule-columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.rule-column {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}

.rule-column__header,
.rule-add {
  display: flex;
  align-items: center;
  gap: 8px;
}

.rule-column__header {
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 650;
  color: var(--el-text-color-primary);
}

.rule-add {
  :deep(.el-button) {
    width: 28px;
    padding: 0;
  }
}

.rule-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;

  :deep(.el-tag) {
    max-width: 100%;
    border-radius: 7px;

    .el-tag__content {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.rule-empty {
  margin-top: 8px;
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

@media (max-width: 720px) {
  .tool-state-grid,
  .rule-columns {
    grid-template-columns: 1fr;
  }
}
</style>
