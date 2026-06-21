<template>
  <div class="ai-input-wrapper" :class="{ compact }">
    <div v-if="$slots.prepend" class="input-prepend">
      <slot name="prepend" />
    </div>

    <div class="ai-input-container">
      <ElScrollbar
        v-if="completionVisible"
        ref="completionScrollbarRef"
        class="completion-panel"
        max-height="238px"
        view-class="completion-list"
        always
      >
        <button
          v-for="(item, index) in visibleCompletionItems"
          :key="item.key"
          type="button"
          class="completion-item"
          :class="{ active: index === completionActiveIndex }"
          @mousedown.prevent="applyCompletionItem(item)"
        >
          <span class="completion-icon">
            <NuistSvgIcon :icon="item.icon || completionKindIcon(item.kind)" :size="15" />
          </span>
          <span class="completion-main">
            <span class="completion-title">{{ item.title }}</span>
            <span v-if="item.description" class="completion-desc">{{ item.description }}</span>
          </span>
          <span v-if="item.meta" class="completion-meta">{{ item.meta }}</span>
        </button>
        <div v-if="completionLoading" class="completion-hint">正在加载...</div>
        <div v-else-if="!visibleCompletionItems.length" class="completion-hint">没有匹配项</div>
      </ElScrollbar>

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
          @keydown.up="handleCompletionMove($event, -1)"
          @keydown.down="handleCompletionMove($event, 1)"
          @keydown.tab="handleCompletionTab"
          @keydown.esc="closeCompletion"
          @input="handleInputChange"
          @click="refreshCompletion"
          @keyup="handleKeyup"
          @compositionstart="isComposing = true"
          @compositionend="handleCompositionEnd"
          spellcheck="false"
        />
      </div>

      <div class="input-append">
        <div class="input-actions">
          <div class="action-left">
            <slot name="append" />
            <ElDropdown
              v-if="showWorkspaceSelector"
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
                    <ElTooltip
                      content="为当前对话选择项目工作区"
                      placement="right"
                      :show-after="300"
                    >
                      <div class="compact-menu-item">
                        <span class="compact-menu-icon">
                          <NuistSvgIcon icon="ri:folder-open-line" :size="14" />
                        </span>
                        <span class="compact-menu-title">选择工作区</span>
                      </div>
                    </ElTooltip>
                  </ElDropdownItem>
                  <ElDropdownItem
                    v-for="item in aiSettings.agentWorkspaceHistory"
                    :key="item"
                    :command="item"
                  >
                    <ElTooltip :content="item" placement="right" :show-after="300">
                      <div class="compact-menu-item">
                        <span class="compact-menu-icon">
                          <NuistSvgIcon icon="ri:history-line" :size="14" />
                        </span>
                        <span class="compact-menu-title">{{ getWorkspaceName(item) }}</span>
                      </div>
                    </ElTooltip>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
            <ElDropdown
              v-if="showToolControls"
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
            <AiModelCascadeButton
              :keys="keys"
              :selected-key-id="selectedKeyId"
              :selected-model="selectedModel"
              :reasoning-options="reasoningOptions"
              :reasoning-effort="aiSettings.reasoningEffort"
              :compact="compact"
              @select-key="handleApiKeyCommand"
              @select-model="handleModelCommand"
              @select-reasoning="handleReasoningCommand"
            />
            <AiContextUsageChip :debug="contextUsage" :compact="compact" />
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
import AiContextUsageChip from './AiContextUsageChip.vue'
import AiModelCascadeButton from './AiModelCascadeButton.vue'
import { useApiKeys } from '../../composables/core/useApiKeys'
import {
  resolveExecutionMode,
  resolveRuntimeToolPolicy,
  shouldShowWorkspaceControls
} from '../../composables/infra/runtime-policy'
import {
  applyCompletion,
  clearAgentCompletionCache,
  filterCompletionItems,
  getCompletionTrigger,
  loadAtCompletionItems,
  loadSlashCompletionItems,
  type CompletionTrigger,
  type InputCompletionItem,
  type InputCompletionKind
} from '../../composables/features/input-completions'
import {
  resolveToolPermissionSelection,
  useAiSettingsStore,
  type ReasoningEffort,
  type ToolPermissionSelection
} from '@/store/modules/aiSettings'
import { getActiveToolPermissionMeta, getToolPermissionOptions } from '@/utils/tool-permission'
import type { AiContextType, AiRuntimePolicy } from '../../types'
import type { ChatControllerDebugState } from '../../composables/infra/chat-controller-types'
import type { InputInstance } from 'element-plus'

defineOptions({ name: 'AiInput' })

const props = defineProps<{
  disabled?: boolean
  showStop?: boolean
  compact?: boolean
  contextType?: AiContextType
  runtimePolicy?: AiRuntimePolicy
  contextUsage?: Partial<ChatControllerDebugState>
  showWorkspaceSelector?: boolean
}>()

const emit = defineEmits<{
  send: [text: string]
  stop: []
  workspaceChange: [workspace: string]
}>()

const inputRef = ref<InputInstance>()
const inputText = ref('')
const isComposing = ref(false)
const aiSettings = useAiSettingsStore()
const completionTrigger = ref<CompletionTrigger | null>(null)
const completionItems = ref<InputCompletionItem[]>([])
const completionActiveIndex = ref(0)
const completionLoading = ref(false)
let completionLoadSeq = 0

interface CompletionScrollbarRef {
  wrapRef?: HTMLElement
  setScrollTop?: (top: number) => void
  update?: () => void
}

const completionScrollbarRef = ref<CompletionScrollbarRef>()
const completionScrollPadding = 6

const { keys, selectedKeyId, selectedModel } = useApiKeys()

const permissionOptions = getToolPermissionOptions()

const selectedPermissionMode = computed(() =>
  resolveToolPermissionSelection(aiSettings.planMode, aiSettings.toolPermissionMode)
)

const permissionMeta = computed(() => {
  return getActiveToolPermissionMeta(aiSettings.planMode, aiSettings.toolPermissionMode)
})

const effectiveRuntimePolicy = computed(() => ({
  ...props.runtimePolicy,
  executionMode: props.runtimePolicy?.executionMode || aiSettings.executionMode
}))

const showToolControls = computed(() => {
  const contextType = props.contextType || 'global'
  const policy = effectiveRuntimePolicy.value
  return (
    resolveExecutionMode(policy) === 'agent' &&
    resolveRuntimeToolPolicy(contextType, policy) !== 'none'
  )
})

const showWorkspaceSelector = computed(() => {
  return (
    props.showWorkspaceSelector === true &&
    shouldShowWorkspaceControls(props.contextType || 'global', effectiveRuntimePolicy.value)
  )
})

const reasoningOptions: Array<{
  value: ReasoningEffort
  label: string
  desc: string
  type: 'default' | 'primary' | 'success' | 'info'
}> = [
  {
    value: 'low',
    label: 'low',
    desc: '轻量思考，优先速度',
    type: 'info'
  },
  {
    value: 'medium',
    label: 'medium',
    desc: '均衡思考，适合日常任务',
    type: 'default'
  },
  {
    value: 'high',
    label: 'high',
    desc: '较强思考，适合复杂任务',
    type: 'primary'
  },
  {
    value: 'max',
    label: 'max',
    desc: '最高思考，按供应商能力映射',
    type: 'success'
  }
]

const visibleCompletionItems = computed(() =>
  filterCompletionItems(completionItems.value, completionTrigger.value?.query || '')
)

const completionVisible = computed(() => Boolean(completionTrigger.value))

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

const handleApiKeyCommand = (id: string) => {
  selectedKeyId.value = id
}

const handleModelCommand = (model: string) => {
  selectedModel.value = model
}

const handleWorkspaceCommand = async (command: string) => {
  const workspace = command === '__choose__' ? await window.api?.selectDirectory?.() : command
  if (!workspace) return
  clearAgentCompletionCache()
  aiSettings.setExecutionMode('agent')
  aiSettings.setAgentWorkspace(workspace)
  emit('workspaceChange', workspace)
}

const handleSend = () => {
  if (isComposing.value) return
  if (completionVisible.value) {
    const item =
      visibleCompletionItems.value[completionActiveIndex.value] || visibleCompletionItems.value[0]
    if (item) applyCompletionItem(item)
    return
  }
  const text = inputText.value.trim()
  if (!text || props.disabled) return
  inputText.value = ''
  closeCompletion()
  emit('send', text)
}

const handleNewLine = () => {
  inputText.value += '\n'
}

const handleInputChange = () => {
  refreshCompletion()
}

const handleKeyup = (event: KeyboardEvent) => {
  if (['ArrowUp', 'ArrowDown', 'Enter', 'Tab', 'Escape'].includes(event.key)) return
  refreshCompletion()
}

const handleCompositionEnd = () => {
  isComposing.value = false
  refreshCompletion()
}

const handleCompletionMove = (event: Event | KeyboardEvent, delta: number) => {
  if (!completionVisible.value) return
  event.preventDefault()
  const total = visibleCompletionItems.value.length
  if (!total) return
  completionActiveIndex.value = (completionActiveIndex.value + delta + total) % total
  keepActiveCompletionVisible()
}

const handleCompletionTab = (event: Event | KeyboardEvent) => {
  if (!completionVisible.value) return
  event.preventDefault()
  const item =
    visibleCompletionItems.value[completionActiveIndex.value] || visibleCompletionItems.value[0]
  if (item) applyCompletionItem(item)
}

const closeCompletion = () => {
  completionTrigger.value = null
  completionItems.value = []
  completionActiveIndex.value = 0
  completionLoading.value = false
}

const refreshCompletion = () => {
  if (isComposing.value) return
  const textarea = getTextareaElement()
  const caret = textarea?.selectionStart ?? inputText.value.length
  const trigger = getCompletionTrigger(inputText.value, caret)
  completionTrigger.value = trigger
  completionActiveIndex.value = 0
  if (!trigger) {
    completionItems.value = []
    completionLoading.value = false
    return
  }
  resetCompletionScroll()
  void loadCompletionItems(trigger)
}

const loadCompletionItems = async (trigger: CompletionTrigger) => {
  const seq = ++completionLoadSeq
  completionLoading.value = true
  try {
    const items =
      trigger.type === '/'
        ? await loadSlashCompletionItems(aiSettings.agentWorkspace || undefined)
        : await loadAtCompletionItems(
            {
              workspace: aiSettings.agentWorkspace || undefined
            },
            trigger.query
          )
    if (seq !== completionLoadSeq) return
    completionItems.value = items
    completionActiveIndex.value = 0
    resetCompletionScroll()
  } finally {
    if (seq === completionLoadSeq) completionLoading.value = false
  }
}

const applyCompletionItem = (item: InputCompletionItem | undefined) => {
  const trigger = completionTrigger.value
  if (!trigger || !item) return
  const textarea = getTextareaElement()
  const caret = textarea?.selectionStart ?? trigger.end
  const applied = applyCompletion(inputText.value, caret, trigger, item)
  inputText.value = applied.text
  closeCompletion()
  nextTick(() => {
    const target = getTextareaElement()
    target?.focus()
    target?.setSelectionRange(applied.caret, applied.caret)
  })
}

const getTextareaElement = (): HTMLTextAreaElement | null => {
  const raw = inputRef.value as any
  return raw?.textarea || raw?.$el?.querySelector?.('textarea') || null
}

const setCompletionScrollTop = (top: number): void => {
  const nextTop = Math.max(0, top)
  if (typeof completionScrollbarRef.value?.setScrollTop === 'function') {
    completionScrollbarRef.value.setScrollTop(nextTop)
    return
  }
  const wrap = completionScrollbarRef.value?.wrapRef
  if (wrap) wrap.scrollTop = nextTop
}

const resetCompletionScroll = (): void => {
  nextTick(() => {
    completionScrollbarRef.value?.update?.()
    setCompletionScrollTop(0)
  })
}

const keepActiveCompletionVisible = (): void => {
  nextTick(() => {
    const wrap = completionScrollbarRef.value?.wrapRef
    if (!wrap) return
    const active = wrap.querySelector<HTMLElement>('.completion-item.active')
    if (!active) return

    const itemTop = active.offsetTop
    const itemBottom = itemTop + active.offsetHeight
    const viewTop = wrap.scrollTop
    const viewBottom = viewTop + wrap.clientHeight

    if (itemTop < viewTop + completionScrollPadding) {
      setCompletionScrollTop(itemTop - completionScrollPadding)
    } else if (itemBottom > viewBottom - completionScrollPadding) {
      setCompletionScrollTop(itemBottom - wrap.clientHeight + completionScrollPadding)
    }
  })
}

const completionKindIcon = (kind: InputCompletionKind): string => {
  if (kind === 'dir') return 'ri:folder-3-line'
  if (kind === 'file') return 'ri:file-text-line'
  if (kind === 'mcp-resource') return 'ri:database-2-line'
  if (kind === 'mcp-prompt') return 'ri:plug-2-line'
  if (kind === 'skill') return 'ri:booklet-line'
  if (kind === 'agent') return 'ri:robot-2-line'
  return 'ri:terminal-box-line'
}

const setText = (text: string) => {
  inputText.value = text
  closeCompletion()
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

    .completion-panel {
      margin: 8px 10px 4px;
      overflow: hidden;
      border: 1px solid color-mix(in srgb, var(--el-border-color) 82%, transparent);
      border-radius: 12px;
      background: color-mix(in srgb, var(--el-bg-color) 92%, var(--el-fill-color-light) 8%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.48);

      :deep(.completion-list) {
        padding: 6px;
      }
    }

    .completion-item {
      display: grid;
      grid-template-columns: 24px minmax(0, 1fr) auto;
      width: 100%;
      min-height: 36px;
      padding: 6px 8px;
      align-items: center;
      gap: 8px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--el-text-color-primary);
      text-align: left;
      cursor: pointer;

      &:hover,
      &.active {
        background: color-mix(in srgb, var(--el-color-primary-light-9) 86%, var(--el-bg-color) 14%);
      }
    }

    .completion-icon {
      display: inline-flex;
      width: 24px;
      height: 24px;
      align-items: center;
      justify-content: center;
      border-radius: 7px;
      background: color-mix(in srgb, var(--el-fill-color-light) 80%, transparent);
      color: var(--el-text-color-secondary);
    }

    .completion-main {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .completion-title,
    .completion-desc,
    .completion-meta {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .completion-title {
      min-width: 0;
      flex: 0 1 auto;
      font-size: 13px;
      font-weight: 600;
    }

    .completion-desc {
      min-width: 0;
      flex: 1 1 auto;
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    .completion-meta {
      max-width: 160px;
      font-size: 12px;
      color: var(--el-text-color-placeholder);
    }

    .completion-hint {
      padding: 10px 12px;
      color: var(--el-text-color-secondary);
      font-size: 12px;
    }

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

      .action-left,
      .action-right {
        :deep(.el-dropdown) {
          display: inline-flex;
          align-items: center;
          height: 26px;
          line-height: 1;
          vertical-align: middle;
        }

        :deep(.nuist-action-btn) {
          display: inline-grid;
          grid-auto-flow: column;
          grid-auto-columns: max-content;
          place-items: center;
          align-content: center;
          justify-content: center;
          line-height: 1;
          vertical-align: middle;
        }

        :deep(.nuist-action-btn .nuist-svg-icon),
        :deep(.nuist-action-btn svg) {
          display: block;
          flex: 0 0 auto;
          line-height: 1;
        }

        :deep(.nuist-action-btn .btn-text) {
          display: block;
          line-height: 16px;
        }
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
.el-dropdown-menu__item:has(.compact-menu-item) {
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
</style>
