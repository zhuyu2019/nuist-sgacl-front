<template>
  <ElDropdown
    trigger="click"
    :placement="placement"
    popper-class="ai-tool-dropdown"
    @command="handleCommand"
  >
    <NuistIconButton
      v-if="trigger === 'icon'"
      :icon="executionModeMeta.icon"
      title="切换模式"
    />
    <NuistActionButton
      v-else
      class="execution-mode-trigger"
      :icon="executionModeMeta.icon"
      :text="showText ? executionModeMeta.label : undefined"
      :type="executionModeMeta.type"
      :bordered="true"
      :size="size"
      :icon-size="iconSize"
      shape="rounded"
      :radius="radius"
    />
    <template #dropdown>
      <ElDropdownMenu class="ai-tool-dropdown-menu">
        <ElDropdownItem
          v-for="item in executionModeOptions"
          :key="item.value"
          :command="item.value"
          :class="{ 'is-active': item.value === aiSettings.executionMode }"
        >
          <ElTooltip :content="item.desc" placement="right" :show-after="300">
            <div class="compact-menu-item">
              <span class="compact-menu-icon">
                <NuistSvgIcon :icon="item.icon" :size="14" />
              </span>
              <span class="compact-menu-title">{{ item.label }}</span>
              <NuistSvgIcon
                v-if="item.value === aiSettings.executionMode"
                icon="ri:check-line"
                :size="16"
                class="compact-menu-check"
              />
            </div>
          </ElTooltip>
        </ElDropdownItem>
      </ElDropdownMenu>
    </template>
  </ElDropdown>
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import {
  type AiExecutionMode,
  useAiSettingsStore
} from '@/store/modules/aiSettings'

defineOptions({ name: 'ExecutionModeDropdown' })

withDefaults(
  defineProps<{
    placement?: 'top' | 'top-start' | 'top-end' | 'right' | 'right-start' | 'right-end' | 'bottom-start' | 'bottom-end'
    size?: number
    iconSize?: number
    radius?: number
    showText?: boolean
    trigger?: 'action' | 'icon'
  }>(),
  {
    placement: 'bottom-end',
    size: 34,
    iconSize: 14,
    radius: 8,
    showText: false,
    trigger: 'action'
  }
)

const aiSettings = useAiSettingsStore()

const executionModeOptions: Array<{
  value: AiExecutionMode
  label: string
  desc: string
  icon: string
  type: 'default' | 'primary' | 'success' | 'info'
}> = [
  {
    value: 'chat',
    label: '聊天',
    desc: '纯对话模式，不调用工具、任务、文件或终端能力',
    icon: 'ri:chat-3-line',
    type: 'default'
  },
  {
    value: 'agent',
    label: '智能体',
    desc: '按当前上下文启用对应工具，并继续受权限模式约束',
    icon: 'ri:robot-2-line',
    type: 'primary'
  }
]

const executionModeMeta = computed(
  () =>
    executionModeOptions.find((item) => item.value === aiSettings.executionMode) ||
    executionModeOptions[1]
)

const handleCommand = (mode: AiExecutionMode) => {
  aiSettings.setExecutionMode(mode)
}
</script>

<style scoped lang="scss">
.execution-mode-trigger {
  width: 34px;
  background: color-mix(in srgb, var(--el-bg-color) 90%, var(--el-fill-color) 10%);
  border-color: color-mix(in srgb, var(--el-border-color) 88%, transparent);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
}
</style>
