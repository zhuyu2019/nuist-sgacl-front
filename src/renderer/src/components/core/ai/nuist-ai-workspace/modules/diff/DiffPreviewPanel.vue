<template>
  <aside v-if="diffItems.length" class="diff-preview-panel">
    <div class="diff-panel-header">
      <div class="diff-panel-title">
        <strong>代码编辑工作台</strong>
        <span>{{ permissionHintText }}</span>
      </div>
      <div class="diff-panel-actions">
        <ElButton
          size="small"
          text
          :disabled="!canApplyDiff || !pendingDiffItems.length"
          @click="applyAllDiffs"
        >
          一键应用
        </ElButton>
        <ElButton size="small" text :disabled="!hasAppliedItems" @click="clearAppliedItems">
          清理已应用
        </ElButton>
        <ElButton size="small" text @click="copyActiveDiff">复制</ElButton>
      </div>
    </div>

    <div class="workbench-summary">
      <div class="summary-card">
        <strong>{{ workbenchSummary.totalFiles }}</strong>
        <span>文件</span>
      </div>
      <div class="summary-card">
        <strong>{{ workbenchSummary.createCount }}</strong>
        <span>新增</span>
      </div>
      <div class="summary-card">
        <strong>{{ workbenchSummary.modifyCount }}</strong>
        <span>修改</span>
      </div>
      <div class="summary-card">
        <strong>{{ workbenchSummary.deleteCount }}</strong>
        <span>删除</span>
      </div>
      <div class="summary-card warning" :class="{ active: workbenchSummary.highRiskCount > 0 }">
        <strong>{{ workbenchSummary.highRiskCount }}</strong>
        <span>高风险</span>
      </div>
    </div>

    <div class="workbench-status">
      <span>待应用 {{ workbenchSummary.pendingCount }}</span>
      <span>已应用 {{ workbenchSummary.appliedCount }}</span>
      <span>失败 {{ workbenchSummary.failedCount }}</span>
    </div>

    <div v-if="readonlyHintText" class="permission-notice">
      {{ readonlyHintText }}
    </div>

    <div class="diff-tabs">
      <div
        v-for="item in diffItems"
        :key="item.id"
        :class="[
          'diff-tab',
          {
            active: item.id === activeDiffId,
            applied: getItemState(item.id).status === 'applied',
            applying: getItemState(item.id).status === 'applying',
            failed: getItemState(item.id).status === 'failed',
            risk: getRiskInfo(item).level === 'high'
          }
        ]"
      >
        <div class="diff-item-head">
          <button type="button" class="diff-tab-main" @click="activeDiffId = item.id">
            <span>{{ item.path }}</span>
            <small>
              {{ getOperationLabel(item) }} · {{ getStatusLabel(item.id) }} ·
              {{ item.replacements }} 处
            </small>
          </button>
          <div class="diff-badges">
            <span class="diff-badge">{{ getOperationLabel(item) }}</span>
            <span
              v-if="getRiskInfo(item).level === 'high'"
              class="diff-badge danger"
              :title="getRiskInfo(item).reasons.join('、')"
            >
              高风险
            </span>
          </div>
        </div>
        <button type="button" class="diff-item-context" @click="activeDiffId = item.id">
          {{ getItemContext(item) }}
        </button>
        <div class="diff-item-actions">
          <ElButton
            size="small"
            text
            :type="getItemState(item.id).status === 'failed' ? 'danger' : 'primary'"
            :loading="getItemState(item.id).status === 'applying'"
            :disabled="!canApplyItem(item) || getItemState(item.id).status === 'applied'"
            @click="applySingleDiff(item)"
          >
            {{ actionText(item.id) }}
          </ElButton>
          <ElButton size="small" text @click="copyDiff(item)">复制</ElButton>
          <ElButton size="small" text @click="hideDiffItem(item.id)">移除</ElButton>
        </div>
        <p v-if="getRiskInfo(item).level === 'high'" class="diff-item-risk">
          风险：{{ getRiskInfo(item).reasons.join('、') }}
        </p>
        <p v-if="getItemState(item.id).error" class="diff-item-error">
          {{ getItemState(item.id).error }}
        </p>
      </div>
    </div>

    <div class="diff-summary">
      <span>{{ activeDiff?.replacements || 0 }} 处匹配</span>
      <span>{{ activeDiff?.bytesBefore || 0 }} → {{ activeDiff?.bytesAfter || 0 }} bytes</span>
      <span>{{ activeStateText }}</span>
      <span v-if="activeDiff">{{ getRiskLabel(activeDiff) }}</span>
    </div>

    <ElScrollbar class="diff-scroll">
      <pre class="diff-code"><span
        v-for="(line, index) in diffLines"
        :key="index"
        :class="lineClass(line)"
      >{{ line }}</span></pre>
    </ElScrollbar>

    <div v-if="verificationSuggestions.length" class="verification-suggestions">
      <strong>建议验证</strong>
      <button
        v-for="suggestion in verificationSuggestions"
        :key="suggestion.id"
        type="button"
        @click="copyText(suggestion.command, `已复制：${suggestion.command}`)"
      >
        <span>{{ suggestion.label }}</span>
        <code>{{ suggestion.command }}</code>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import {
  getToolPermissionBlockedMessage,
  getToolPermissionHint,
  getToolPermissionReadonlyHint
} from '@/utils/tool-permission'
import {
  collectDiffItems,
  detectDiffRisk,
  inferDiffOperationType,
  inferVerificationSuggestions,
  summarizeDiffWorkbench,
  type DiffItem
} from '../../composables/features/diff-items'

defineOptions({ name: 'DiffPreviewPanel' })

type DiffItemStatus = 'pending' | 'applying' | 'applied' | 'failed'

interface DiffItemState {
  status: DiffItemStatus
  error?: string
}

const props = defineProps<{
  messages: any[]
  streamingId: string
}>()

const aiSettings = useAiSettingsStore()
const activeDiffId = ref('')
const hiddenIds = ref<string[]>([])
const newestBatchId = ref('')
const activeDiffMessageId = ref('')
const itemStates = reactive<Record<string, DiffItemState>>({})
const APPLIED_DIFF_STORAGE_KEY = 'nuist-ai-applied-diff-ids'

const readAppliedDiffIds = () => {
  try {
    const raw = localStorage.getItem(APPLIED_DIFF_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

const appliedDiffIds = ref<string[]>(readAppliedDiffIds())

const rememberAppliedDiff = (id: string) => {
  if (!id || appliedDiffIds.value.includes(id)) return
  appliedDiffIds.value = [id, ...appliedDiffIds.value].slice(0, 200)
  localStorage.setItem(APPLIED_DIFF_STORAGE_KEY, JSON.stringify(appliedDiffIds.value))
}

const rawDiffItems = computed(() => {
  const messageId = props.streamingId || activeDiffMessageId.value
  if (!messageId) return []
  return props.messages
    .filter((message) => message.id === messageId)
    .flatMap(collectDiffItems)
    .filter((item) => item.source !== 'write-preview')
    .slice(-8)
    .reverse()
})

const diffItems = computed(() =>
  rawDiffItems.value.filter(
    (item) => !hiddenIds.value.includes(item.id) && !appliedDiffIds.value.includes(item.id)
  )
)

const canApplyDiff = computed(() =>
  !aiSettings.planMode &&
  (aiSettings.toolPermissionMode === 'ask' || aiSettings.toolPermissionMode === 'autonomous')
)

const readonlyHintText = computed(() =>
  getToolPermissionReadonlyHint(aiSettings.planMode, aiSettings.toolPermissionMode)
)

const permissionHintText = computed(() =>
  getToolPermissionHint(aiSettings.planMode, aiSettings.toolPermissionMode)
)

const workbenchSummary = computed(() =>
  summarizeDiffWorkbench(diffItems.value, (item) => getItemState(item.id).status)
)

const verificationSuggestions = computed(() => inferVerificationSuggestions(diffItems.value))

const activeDiff = computed(() => {
  if (!diffItems.value.length) return null
  return diffItems.value.find((item) => item.id === activeDiffId.value) || diffItems.value[0]
})

const activeStateText = computed(() => {
  const active = activeDiff.value
  if (!active) return '仅预览，未写入'
  const status = getItemState(active.id).status
  if (status === 'applied') return '已应用'
  if (status === 'applying') return '正在应用'
  if (status === 'failed') return '应用失败'
  return '仅预览，未写入'
})

const pendingDiffItems = computed(() =>
  diffItems.value.filter((item) => {
    const status = getItemState(item.id).status
    return canApplyItem(item) && (status === 'pending' || status === 'failed')
  })
)

const autoApplyDiffItems = computed(() =>
  diffItems.value.filter(
    (item) =>
      props.streamingId &&
      item.batchId === props.streamingId &&
      getItemState(item.id).status === 'pending' &&
      canApplyItem(item) &&
      detectDiffRisk(item.path).level === 'low'
  )
)

const hasAppliedItems = computed(() =>
  diffItems.value.some((item) => getItemState(item.id).status === 'applied')
)

const diffLines = computed(() => String(activeDiff.value?.diff || '').split('\n'))

watch(
  () => props.streamingId,
  (id) => {
    if (!id) return
    activeDiffMessageId.value = id
    activeDiffId.value = ''
    hiddenIds.value = []
  },
  { immediate: true }
)

const lineClass = (line: string) => ({
  'diff-line': true,
  add: line.startsWith('+') && !line.startsWith('+++'),
  remove: line.startsWith('-') && !line.startsWith('---'),
  meta: line.startsWith('@@') || line.startsWith('---') || line.startsWith('+++')
})

const getOperationLabel = (item: DiffItem) => {
  const operation = inferDiffOperationType(item)
  if (operation === 'create') return '新增'
  if (operation === 'delete') return '删除'
  if (operation === 'inspect') return '检查'
  return '修改'
}

const getRiskInfo = (item: DiffItem) => detectDiffRisk(item.path)

const getRiskLabel = (item: DiffItem) => {
  const risk = getRiskInfo(item)
  return risk.level === 'high' ? `高风险：${risk.reasons.join('、')}` : '低风险'
}

const trimText = (value: string, maxLength = 18) => {
  const text = value.replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text
}

const getItemContext = (item: DiffItem) => {
  if (item.edits?.length) {
    return `多步编辑：${item.edits.length} 步，${item.replacements} 处匹配`
  }
  const oldText = trimText(item.oldText)
  const newText = trimText(item.newText)
  if (oldText && newText) return `${oldText} → ${newText}`
  if (getOperationLabel(item) === '新增') return '准备新增文件内容'
  if (getOperationLabel(item) === '删除') return '准备删除文件内容'
  return '由 file_preview 生成的预览'
}

const getItemState = (id: string): DiffItemState => {
  if (!itemStates[id]) {
    itemStates[id] = { status: appliedDiffIds.value.includes(id) ? 'applied' : 'pending' }
  }
  return itemStates[id]
}

const getStatusLabel = (id: string) => {
  const status = getItemState(id).status
  if (status === 'applied') return '已应用'
  if (status === 'applying') return '应用中'
  if (status === 'failed') return '失败'
  return '待应用'
}

const actionText = (id: string) => {
  const status = getItemState(id).status
  if (status === 'applied') return '已应用'
  if (status === 'applying') return '应用中'
  if (status === 'failed') return '重试'
  return '应用'
}

const canApplyItem = (_item: DiffItem) => canApplyDiff.value

const getApplyBlockedMessageText = () =>
  getToolPermissionBlockedMessage(aiSettings.planMode, aiSettings.toolPermissionMode)

const normalizeAgentProxyError = (result: { status?: number; error?: string } | null | undefined) => {
  if (result?.status === 400) return result.error || 'Agent 请求格式不正确，请检查输入内容'
  if (result?.status === 401) return 'Agent 认证失败，请检查本地 Agent token 配置'
  if (result?.status === 413) return '请求内容过大，请减少历史上下文、附件或长文本'
  if (result?.status === 429) return 'Agent 请求过于频繁，请稍后再试'
  return result?.error || '本地 Agent 调用失败'
}

const assertAgentProxyResult = <T,>(result: {
  success?: boolean
  data?: T
  error?: string
  status?: number
}) => {
  if (!result?.success) throw new Error(normalizeAgentProxyError(result))
  return result.data as T
}

const ensureApplyAllowed = async (items: DiffItem[]) => {
  const blockedMessage = getApplyBlockedMessageText()
  if (blockedMessage) {
    ElMessage.warning(blockedMessage)
    return false
  }

  if (aiSettings.toolPermissionMode === 'ask') {
    try {
      await ElMessageBox.confirm(
        `将应用 ${items.length} 个 Diff 到工作区文件。请确认这些变更已经检查过。`,
        '确认应用 Diff',
        {
          confirmButtonText: '应用',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )
    } catch {
      return false
    }
  }

  const highRiskItems = items.filter((item) => detectDiffRisk(item.path).level === 'high')
  if (highRiskItems.length) {
    try {
      await ElMessageBox.confirm(
        [
          `包含 ${highRiskItems.length} 个高风险 Diff：`,
          highRiskItems.map((item) => `- ${item.path}`).join('\n'),
          '请确认已经检查过这些变更。'
        ].join('\n'),
        '确认高风险 Diff',
        {
          confirmButtonText: '继续应用',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )
    } catch {
      return false
    }
  }

  return aiSettings.toolPermissionMode === 'ask' || aiSettings.toolPermissionMode === 'autonomous'
}

const getAgentBaseUrl = async () => {
  const status = await window.api.agentStart()
  if (!status.success) {
    throw new Error(status.lastError || '本地 Agent 启动失败')
  }
  return status.url
}

const callFileEdit = async (item: DiffItem, confirmed: boolean) => {
  const isMultiEdit = Boolean(item.edits?.length)
  if (!isMultiEdit && !item.oldText) {
    throw new Error('缺少 oldText，无法安全应用 Diff')
  }

  await getAgentBaseUrl()
  const agentStatus = await window.api.agentHealth()
  const toolName = isMultiEdit ? 'multi_edit' : 'edit_file'
  const payload = assertAgentProxyResult<Record<string, any>>(
    (await window.api.agentCallTool(toolName, {
      path: item.path,
      ...(isMultiEdit
        ? { edits: item.edits }
        : {
            oldText: item.oldText,
            newText: item.newText,
            replaceAll: item.replaceAll
          }),
      workspace: aiSettings.agentWorkspace || undefined,
      sandboxWorkspace: agentStatus.workspaceDir || undefined,
      planMode: aiSettings.planMode,
      toolPermissionMode: aiSettings.toolPermissionMode,
      confirmed
    })) as { success?: boolean; data?: Record<string, any>; error?: string; status?: number }
  )
  if (payload?.ok === false) {
    throw new Error(payload.error || '应用 Diff 失败')
  }
  return payload
}

const applyDiff = async (item: DiffItem, confirmed = false) => {
  const state = getItemState(item.id)
  if (state.status === 'applied' || state.status === 'applying') return

  state.status = 'applying'
  state.error = ''
  try {
    await callFileEdit(item, confirmed)
    state.status = 'applied'
    rememberAppliedDiff(item.id)
    hideDiffItem(item.id)
    ElMessage.success(`已应用 ${item.path}`)
  } catch (error) {
    state.status = 'failed'
    state.error = error instanceof Error ? error.message : String(error)
    ElMessage.error(state.error || '应用 Diff 失败')
  }
}

const applySingleDiff = async (item: DiffItem) => {
  const allowed = await ensureApplyAllowed([item])
  if (!allowed) return
  await applyDiff(item, true)
}

const applyAllDiffs = async () => {
  const items = pendingDiffItems.value
  if (!items.length) return
  const allowed = await ensureApplyAllowed(items)
  if (!allowed) return

  for (const item of items) {
    await applyDiff(item, true)
  }
}

const copyText = async (text: string, successMessage: string) => {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success(successMessage)
  } catch {
    ElMessage.error('复制失败')
  }
}

const copyDiff = async (item: DiffItem) => {
  if (!item.diff) return
  await copyText(item.diff, '已复制 diff')
}

const hideDiffItem = (id: string) => {
  if (!hiddenIds.value.includes(id)) {
    hiddenIds.value = [...hiddenIds.value, id]
  }
}

const clearAppliedItems = () => {
  const appliedIds = diffItems.value
    .filter((item) => getItemState(item.id).status === 'applied')
    .map((item) => item.id)
  if (!appliedIds.length) return
  hiddenIds.value = Array.from(new Set([...hiddenIds.value, ...appliedIds]))
}

const copyActiveDiff = async () => {
  if (!activeDiff.value?.diff) return
  await copyDiff(activeDiff.value)
}

watch(
  rawDiffItems,
  (items) => {
    const availableIds = new Set(items.map((item) => item.id))
    const nextNewestBatchId = items[0]?.batchId || ''

    hiddenIds.value = hiddenIds.value.filter((id) => availableIds.has(id))
    if (nextNewestBatchId && nextNewestBatchId !== newestBatchId.value) {
      const oldAppliedIds = items
        .filter(
          (item) =>
            item.batchId !== nextNewestBatchId && getItemState(item.id).status === 'applied'
        )
        .map((item) => item.id)
      hiddenIds.value = Array.from(new Set([...hiddenIds.value, ...oldAppliedIds]))
      newestBatchId.value = nextNewestBatchId
    }
  },
  { immediate: true }
)

watch(
  diffItems,
  (items) => {
    if (!items.length) {
      activeDiffId.value = ''
      return
    }
    if (!items.some((item) => item.id === activeDiffId.value)) {
      activeDiffId.value = items[0].id
    }
  },
  { immediate: true }
)

watch(
  () => ({
    planMode: aiSettings.planMode,
    mode: aiSettings.toolPermissionMode,
    ids: autoApplyDiffItems.value.map((item) => item.id).join(',')
  }),
  ({ mode, planMode }) => {
    if (planMode || mode !== 'autonomous' || !props.streamingId) return
    for (const item of autoApplyDiffItems.value) {
      void applyDiff(item)
    }
  },
  { immediate: true }
)
</script>

<style scoped lang="scss">
.diff-preview-panel {
  display: flex;
  flex: 0 0 500px;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 300px;
  max-width: 500px;
  border-left: 1px solid var(--el-border-color-lighter);
  background: var(--default-box-color);
}

.diff-panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  padding: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.diff-panel-title {
  min-width: 0;

  strong {
    display: block;
    color: var(--el-text-color-primary);
    font-size: 13px;
  }

  span {
    display: block;
    max-width: 210px;
    margin-top: 2px;
    overflow: hidden;
    color: var(--el-text-color-secondary);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.diff-panel-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px;
}

.workbench-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(54px, 1fr));
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.summary-card {
  min-width: 0;
  padding: 7px 6px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-extra-light);
  text-align: center;

  strong {
    display: block;
    color: var(--el-text-color-primary);
    font-size: 15px;
    line-height: 1.1;
  }

  span {
    display: block;
    margin-top: 3px;
    color: var(--el-text-color-secondary);
    font-size: 10px;
    line-height: 1.2;
  }

  &.warning.active {
    border-color: var(--el-color-warning-light-5);
    background: var(--el-color-warning-light-9);

    strong,
    span {
      color: var(--el-color-warning);
    }
  }
}

.permission-notice {
  margin: 10px 12px 0;
  padding: 7px 9px;
  border: 1px solid var(--el-color-warning-light-7);
  border-radius: 6px;
  background: rgba(230, 162, 60, 0.1);
  color: var(--el-color-warning);
  font-size: 11px;
  line-height: 1.45;
}

.workbench-status {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 12px 10px;
  border-bottom: 1px solid var(--el-border-color-extra-light);

  span {
    padding: 3px 7px;
    border-radius: 999px;
    background: var(--el-fill-color-light);
    color: var(--el-text-color-secondary);
    font-size: 10px;
    line-height: 1.3;
  }
}

.diff-tabs {
  display: grid;
  gap: 8px;
  box-sizing: border-box;
  max-height: 220px;
  padding: 10px 12px;
  overflow-x: hidden;
  overflow-y: auto;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.diff-tab {
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 36px;
  padding: 8px 9px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: var(--el-fill-color-extra-light);
  color: var(--el-text-color-secondary);

  &.active {
    border-color: var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
  }

  &.applied {
    border-color: var(--el-color-success-light-5);
    background: var(--el-color-success-light-9);
    opacity: 0.82;
  }

  &.applying {
    border-color: var(--el-color-primary-light-5);
  }

  &.failed {
    border-color: var(--el-color-danger-light-5);
    background: var(--el-color-danger-light-9);
  }

  &.risk {
    border-color: var(--el-color-warning-light-5);
    background: rgba(230, 162, 60, 0.1);
  }
}

.diff-item-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.diff-tab-main {
  flex: 1;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;

  span {
    display: block;
    overflow: hidden;
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 11px;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    text-align: left;
  }
}

.diff-badges {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: flex-end;
  max-width: 96px;
}

.diff-badge {
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(64, 158, 255, 0.1);
  color: var(--el-color-primary);
  font-size: 10px;
  line-height: 1.3;

  &.danger {
    background: rgba(230, 162, 60, 0.16);
    color: var(--el-color-warning);
  }
}

.diff-item-context {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  border: 0;
  background: transparent;
  color: var(--el-text-color-placeholder);
  cursor: pointer;
  font-size: 11px;
  line-height: 1.35;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.diff-item-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 4px 6px;
  width: 100%;
  min-height: 22px;
  margin-top: 1px;

  :deep(.el-button) {
    margin-left: 0;
    padding-right: 6px;
    padding-left: 6px;
  }
}

.diff-item-error {
  margin: -2px 0 0;
  color: var(--el-color-danger);
  font-size: 11px;
  line-height: 1.4;
}

.diff-item-risk {
  margin: -2px 0 0;
  color: var(--el-color-warning);
  font-size: 11px;
  line-height: 1.4;
}

.diff-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--el-border-color-extra-light);

  span {
    padding: 3px 7px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 999px;
    background: var(--el-fill-color-extra-light);
    color: var(--el-text-color-secondary);
    font-size: 11px;
  }
}

.diff-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__view) {
    min-width: max-content;
  }
}

.diff-code {
  margin: 0;
  padding: 12px;
  color: var(--el-text-color-regular);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 12px;
  line-height: 1.45;
  white-space: pre;
}

.diff-line {
  display: block;
  box-sizing: border-box;
  width: max-content;
  min-width: 100%;
  min-height: 18px;
  margin-bottom: 3px;
  padding: 0 6px;
  border-radius: 3px;

  &:last-child {
    margin-bottom: 0;
  }

  &.add {
    color: #0f7a3a;
    background: rgba(50, 160, 96, 0.12);
  }

  &.remove {
    color: #b42318;
    background: rgba(220, 68, 68, 0.12);
  }

  &.meta {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

.verification-suggestions {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  border-top: 1px solid var(--el-border-color-extra-light);

  strong {
    color: var(--el-text-color-primary);
    font-size: 12px;
  }

  button {
    display: grid;
    gap: 2px;
    min-width: 0;
    padding: 7px 8px;
    border: 1px solid var(--el-border-color-extra-light);
    border-radius: 6px;
    background: var(--el-fill-color-extra-light);
    color: var(--el-text-color-regular);
    cursor: pointer;
    text-align: left;

    &:hover {
      border-color: var(--el-color-primary-light-5);
      background: var(--el-color-primary-light-9);
    }
  }

  span {
    font-size: 11px;
  }

  code {
    overflow: hidden;
    color: var(--el-text-color-secondary);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 10px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
