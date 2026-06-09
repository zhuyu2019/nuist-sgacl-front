<template>
  <div class="ai-input-wrapper" :class="{ compact }">
    <div v-if="$slots.prepend" class="input-prepend">
      <slot name="prepend" />
    </div>

    <div class="ai-input-container">
      <div class="input-main">
        <ElInput
          ref="inputRef"
          v-model="inputText"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          :disabled="disabled"
          placeholder="输入消息..."
          resize="none"
          @keydown.enter.exact.prevent="handleSend"
          @keydown.enter.shift.exact="handleNewLine"
          @compositionstart="isComposing = true"
          @compositionend="isComposing = false"
          spellcheck="false"
        />
      </div>

      <div class="input-append">
        <div class="input-actions">
          <div class="action-left">
            <slot name="append" />
            <ElDropdown
              v-if="showWorkspaceControls"
              trigger="click"
              placement="top-start"
              popper-class="ai-tool-dropdown"
              @command="handleWorkspaceCommand"
            >
              <NuistActionButton
                class="ai-tool-trigger ai-tool-trigger--workspace"
                icon="ri:folder-3-line"
                :text="workspaceLabel"
                :bordered="true"
                :size="26"
                :icon-size="14"
                shape="rounded"
                :radius="8"
              />
              <template #dropdown>
                <ElDropdownMenu class="ai-tool-dropdown-menu">
                  <ElDropdownItem command="__choose__">
                    <ElTooltip content="为本地工具指定执行目录" placement="right" :show-after="300">
                      <div class="compact-menu-item">
                        <span class="compact-menu-icon">
                          <NuistSvgIcon icon="ri:folder-open-line" :size="14" />
                        </span>
                        <span class="compact-menu-title">选择工作区</span>
                      </div>
                    </ElTooltip>
                  </ElDropdownItem>
                  <ElDropdownItem v-if="aiSettings.agentWorkspace" command="__clear__">
                    <ElTooltip content="恢复 Agent 默认目录" placement="right" :show-after="300">
                      <div class="compact-menu-item">
                        <span class="compact-menu-icon">
                          <NuistSvgIcon icon="ri:close-circle-line" :size="14" />
                        </span>
                        <span class="compact-menu-title">清空工作区</span>
                      </div>
                    </ElTooltip>
                  </ElDropdownItem>
                  <ElDropdownItem
                    v-for="item in aiSettings.agentWorkspaceHistory"
                    :key="item"
                    :command="item"
                    :class="{ 'is-active': item === aiSettings.agentWorkspace }"
                  >
                    <ElTooltip :content="item" placement="right" :show-after="300">
                      <div class="compact-menu-item">
                        <span class="compact-menu-icon">
                          <NuistSvgIcon icon="ri:history-line" :size="14" />
                        </span>
                        <span class="compact-menu-title">{{ getWorkspaceName(item) }}</span>
                        <NuistSvgIcon
                          v-if="item === aiSettings.agentWorkspace"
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
            <ElDropdown
              v-if="showWorkspaceControls"
              trigger="click"
              placement="top-start"
              popper-class="ai-tool-dropdown"
              @command="handlePermissionCommand"
            >
              <NuistActionButton
                class="ai-tool-trigger ai-tool-trigger--permission"
                :icon="permissionMeta.icon"
                :text="permissionMeta.label"
                :type="permissionMeta.type"
                :bordered="true"
                :size="26"
                :icon-size="14"
                shape="rounded"
                :radius="8"
              />
              <template #dropdown>
                <ElDropdownMenu class="ai-tool-dropdown-menu">
                  <ElDropdownItem
                    v-for="item in permissionOptions"
                    :key="item.value"
                    :command="item.value"
                    :class="{ 'is-active': item.value === selectedPermissionMode }"
                  >
                    <ElTooltip :content="item.desc" placement="right" :show-after="300">
                      <div class="compact-menu-item">
                        <span class="compact-menu-icon">
                          <NuistSvgIcon :icon="item.icon" :size="14" />
                        </span>
                        <span class="compact-menu-title">{{ item.label }}</span>
                        <NuistSvgIcon
                          v-if="item.value === selectedPermissionMode"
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
          </div>
          <div class="action-right">
            <ElDropdown
              trigger="click"
              placement="top-start"
              @command="(id: string) => (selectedKeyId = id)"
            >
              <NuistActionButton
                :icon="currentKey?.providerName === 'OpenAI' ? 'ri:openai-line' : 'ri:key-2-line'"
                :text="currentKey?.displayName || currentKey?.model || '选择Key'"
                :bordered="true"
                :size="26"
                :icon-size="13"
                shape="rounded"
                :radius="8"
              />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem
                    v-for="key in keys"
                    :key="key.id"
                    :command="key.id"
                    :class="{ 'is-active': key.id === selectedKeyId }"
                  >
                    <div class="key-option">
                      <span class="key-name">{{
                        key.displayName || key.providerName || '未命名'
                      }}</span>
                    </div>
                  </ElDropdownItem>
                  <ElDropdownItem v-if="keys.length === 0" disabled>
                    <span class="text-g-400">暂无可用 Key</span>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
            <ElDropdown
              trigger="click"
              placement="top-start"
              popper-class="ai-tool-dropdown"
              @command="handleReasoningCommand"
            >
              <NuistActionButton
                :text="reasoningMeta.label"
                :type="reasoningMeta.type"
                :bordered="true"
                :size="26"
                shape="rounded"
                :radius="8"
              />
              <template #dropdown>
                <ElDropdownMenu class="ai-tool-dropdown-menu">
                  <ElDropdownItem
                    v-for="item in reasoningOptions"
                    :key="item.value"
                    :command="item.value"
                    :class="{ 'is-active': item.value === aiSettings.reasoningEffort }"
                  >
                    <div class="reasoning-menu-item">
                      <span class="reasoning-menu-title">{{ item.label }}</span>
                      <NuistSvgIcon
                        v-if="item.value === aiSettings.reasoningEffort"
                        icon="ri:check-line"
                        :size="16"
                        class="compact-menu-check"
                      />
                    </div>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
            <NuistActionButton
              v-if="showStop"
              icon="ri:stop-circle-line"
              text="停止"
              type="danger"
              :size="28"
              :icon-size="14"
              shape="rounded"
              :radius="10"
              @click="$emit('stop')"
            />
            <NuistActionButton
              v-else
              icon="ri:send-plane-line"
              text="发送"
              type="primary"
              :size="28"
              :icon-size="14"
              shape="rounded"
              :radius="10"
              :disabled="!inputText.trim()"
              @click="handleSend"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import { useApiKeys } from '../../composables/core/useApiKeys'
import { shouldShowWorkspaceControls } from '../../composables/infra/runtime-policy'
import {
  resolveToolPermissionSelection,
  useAiSettingsStore,
  type ReasoningEffort,
  type ToolPermissionSelection
} from '@/store/modules/aiSettings'
import { getActiveToolPermissionMeta, getToolPermissionOptions } from '@/utils/tool-permission'
import type { AiContextType, AiRuntimePolicy } from '../../types'
import type { InputInstance } from 'element-plus'

defineOptions({ name: 'AiInput' })

const props = defineProps<{
  disabled?: boolean
  showStop?: boolean
  compact?: boolean
  contextType?: AiContextType
  runtimePolicy?: AiRuntimePolicy
}>()

const emit = defineEmits<{
  send: [text: string]
  stop: []
}>()

const inputRef = ref<InputInstance>()
const inputText = ref('')
const isComposing = ref(false)
const aiSettings = useAiSettingsStore()

const { keys, selectedKeyId } = useApiKeys()

const currentKey = computed(() => keys.value.find((k) => k.id === selectedKeyId.value))

const permissionOptions = getToolPermissionOptions()

const selectedPermissionMode = computed(() =>
  resolveToolPermissionSelection(aiSettings.planMode, aiSettings.toolPermissionMode)
)

const permissionMeta = computed(() => {
  return getActiveToolPermissionMeta(aiSettings.planMode, aiSettings.toolPermissionMode)
})

const showWorkspaceControls = computed(() => {
  return shouldShowWorkspaceControls(props.contextType || 'global', {
    ...props.runtimePolicy,
    executionMode: aiSettings.executionMode
  })
})

const reasoningOptions: Array<{
  value: ReasoningEffort
  label: string
  desc: string
  type: 'default' | 'primary' | 'success' | 'info'
}> = [
  {
    value: 'high',
    label: 'high',
    desc: '兼容 low / medium / high，统一按 high 发送',
    type: 'primary'
  },
  {
    value: 'max',
    label: 'max',
    desc: '兼容 xhigh，统一按 max 发送',
    type: 'success'
  }
]

const reasoningMeta = computed(() => {
  return reasoningOptions.find((item) => item.value === aiSettings.reasoningEffort) || reasoningOptions[0]
})

const workspaceLabel = computed(() => {
  if (!aiSettings.agentWorkspace) return '工作区'
  return getWorkspaceName(aiSettings.agentWorkspace)
})

const getWorkspaceName = (path: string) => {
  const normalized = path.replace(/\\/g, '/').replace(/\/$/, '')
  return normalized.split('/').pop() || normalized || '工作区'
}

const handlePermissionCommand = (mode: ToolPermissionSelection) => {
  aiSettings.setToolPermissionMode(mode)
}

const handleReasoningCommand = (level: ReasoningEffort) => {
  aiSettings.setReasoningEffort(level)
}

const handleWorkspaceCommand = async (command: string) => {
  if (command === '__choose__') {
    const dir = await window.api?.selectDirectory?.()
    if (dir) aiSettings.setAgentWorkspace(dir)
    return
  }
  if (command === '__clear__') {
    aiSettings.setAgentWorkspace('')
    return
  }
  aiSettings.setAgentWorkspace(command)
}

const handleSend = () => {
  if (isComposing.value) return
  const text = inputText.value.trim()
  if (!text || props.disabled) return
  inputText.value = ''
  emit('send', text)
}

const handleNewLine = () => {
  inputText.value += '\n'
}

const setText = (text: string) => {
  inputText.value = text
}

defineExpose({ setText, inputRef })
</script>

<style scoped lang="scss">
.ai-input-wrapper {
  padding: 12px 24px 20px;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--el-bg-color) 0%, transparent) 0%,
    color-mix(in srgb, var(--el-bg-color) 82%, transparent) 22%,
    var(--el-bg-color) 56%,
    var(--el-bg-color) 100%
  );

  .input-prepend {
    width: 90%;
    margin: 0 auto 8px;
  }

  .ai-input-container {
    width: 90%;
    margin: 0 auto;
    background: color-mix(in srgb, var(--el-bg-color) 94%, white 6%);
    border-radius: 16px;
    border: 1px solid var(--el-border-color);
    box-shadow:
      0 12px 36px rgba(15, 23, 42, 0.08),
      0 2px 12px rgba(15, 23, 42, 0.05);
    overflow: hidden;
    backdrop-filter: blur(16px);

    .input-main {
      padding: 4px 12px 0;

      :deep(.el-textarea__inner) {
        font-size: 14px;
        line-height: 1.5;
        padding: 8px 10px;
        box-shadow: none;
        border: none;
        background: transparent;
        scrollbar-width: none;
        -ms-overflow-style: none;

        &::-webkit-scrollbar {
          display: none;
        }

        &:focus {
          box-shadow: none;
        }
      }
    }

    .input-append {
      padding: 0 12px 8px;
      background: inherit;

      .input-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        :deep(.nuist-action-btn) {
          background: color-mix(in srgb, var(--el-bg-color) 90%, var(--el-fill-color) 10%);
          border-color: color-mix(in srgb, var(--el-border-color) 88%, transparent);
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
        }

        :deep(.nuist-action-btn--primary) {
          background: var(--el-color-primary-light-9);
          border-color: var(--el-color-primary-light-5);
        }

        :deep(.nuist-action-btn--danger) {
          background: var(--el-color-danger-light-9);
          border-color: var(--el-color-danger-light-5);
        }
      }

      .action-left {
        display: flex;
        align-items: center;
        gap: 6px;

        :deep(.ai-tool-trigger) {
          max-width: 132px;

          .btn-text {
            max-width: 88px;
            overflow: hidden;
            text-overflow: ellipsis;
          }
        }
      }

      .action-right {
        display: flex;
        align-items: center;
        gap: 6px;
      }
    }
  }

  &.compact {
    padding: 8px 12px 12px;

    .input-prepend {
      width: 100%;
      margin: 0 0 6px;
    }

    .ai-input-container {
      width: 100%;
      margin: 0;
    }
  }
}
</style>

<style lang="scss">
.key-option {
  display: flex;
  align-items: center;
  gap: 8px;

  .key-name {
    font-size: 13px;
    font-weight: 500;
  }

  .key-model {
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }
}

.el-dropdown-menu__item:has(.compact-menu-item),
.el-dropdown-menu__item:has(.reasoning-menu-item) {
  height: auto;
  line-height: normal;
  padding: 8px 10px;
  border-radius: 8px;
}

.ai-tool-dropdown-menu {
  min-width: 0;
}

.compact-menu-item {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) 18px;
  align-items: center;
  column-gap: 10px;
  min-width: 150px;
  max-width: 220px;
}

.compact-menu-icon {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-secondary);
}

.compact-menu-title {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 650;
  line-height: 20px;
  color: var(--el-text-color-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compact-menu-check {
  justify-self: end;
  color: var(--el-color-primary);
}

.reasoning-menu-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 18px;
  align-items: center;
  column-gap: 10px;
  width: 82px;
}

.reasoning-menu-title {
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--el-text-color-primary);
}
</style>
