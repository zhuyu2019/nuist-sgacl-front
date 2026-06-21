<template>
  <div class="task-jobs-page nuist-full-height">
    <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
      <NuistTableHeader :loading="loading" layout="refresh" @refresh="loadJobs">
        <template #left>
          <div class="toolbar-left">
            <div class="status-pill">
              <NuistSvgIcon icon="ri:list-check-3" />
              <span>后台子 Agent 任务</span>
            </div>
            <div class="summary-text">
              <span>全部 {{ jobs.length }}</span>
              <span>运行 {{ statusCounts.running + statusCounts.pending }}</span>
              <span>完成 {{ statusCounts.completed }}</span>
              <span>异常 {{ statusCounts.failed + statusCounts.cancelled }}</span>
            </div>
          </div>
        </template>
        <template #right>
          <ElInput
            v-model="searchText"
            class="search-input"
            clearable
            placeholder="搜索任务"
            :prefix-icon="Search"
          />
          <ElSegmented v-model="statusFilter" :options="statusFilterOptions" />
        </template>
      </NuistTableHeader>

      <NuistTable
        :loading="loading"
        :data="filteredJobs"
        :columns="columns"
        :show-table-header="false"
        row-key="jobId"
        @row-click="selectJob"
      />

      <ElDrawer v-model="detailVisible" size="640px" title="任务详情">
        <template v-if="selectedJob">
          <div class="detail-section">
            <div class="detail-row">
              <span>任务</span>
              <strong>{{ selectedJob.jobId }}</strong>
            </div>
            <div class="detail-row">
              <span>状态</span>
              <ElTag size="small" :type="statusTagType(selectedJob.status)">
                {{ statusLabel(selectedJob.status) }}
              </ElTag>
            </div>
            <div class="detail-row">
              <span>Agent</span>
              <strong>{{ selectedJob.agentType || 'general' }}</strong>
            </div>
            <div class="detail-row">
              <span>子会话</span>
              <code>{{ selectedJob.sessionId }}</code>
            </div>
            <div class="detail-row">
              <span>父会话</span>
              <code>{{ selectedJob.parentSessionId || '-' }}</code>
            </div>
            <div class="detail-row">
              <span>上下文</span>
              <strong>{{ selectedJob.contextMode || 'isolated' }}</strong>
            </div>
            <div class="detail-row">
              <span>同步</span>
              <strong>{{ lastSessionSyncedLabel }}</strong>
            </div>
          </div>

          <div class="detail-section">
            <div class="panel-heading">
              <div>
                <div class="panel-title">会话关系</div>
                <div class="history-summary">
                  <span>同父子会话 {{ siblingConversations.length }}</span>
                  <span>同父任务 {{ relatedParentJobs.length }}</span>
                </div>
              </div>
              <ElButton
                size="small"
                :icon="Refresh"
                :loading="conversationLoading"
                :disabled="!selectedJob.sessionId && !selectedJob.parentSessionId"
                @click="loadConversations(selectedJob)"
              >
                刷新
              </ElButton>
            </div>

            <ElAlert
              v-if="conversationError"
              class="history-alert"
              type="warning"
              :closable="false"
              :title="conversationError"
              show-icon
            />
            <ElSkeleton v-else-if="conversationLoading" :rows="5" animated />
            <ElAlert
              v-else-if="!selectedJob.sessionId"
              type="info"
              :closable="false"
              title="该任务没有 sessionId，无法定位子会话关系"
              show-icon
            />
            <div v-else class="relation-panel">
              <div class="relation-grid">
                <div class="relation-node">
                  <div class="relation-node-head">
                    <span>父会话</span>
                    <ElTag size="small" type="info">parent</ElTag>
                  </div>
                  <strong>{{ parentConversationTitle }}</strong>
                  <code>{{ relationParentId || '-' }}</code>
                  <p>{{ parentConversationPreview }}</p>
                </div>
                <div class="relation-node relation-node-current">
                  <div class="relation-node-head">
                    <span>当前子会话</span>
                    <ElTag
                      v-if="currentConversation?.status"
                      size="small"
                      :type="statusTagType(currentConversation.status)"
                    >
                      {{ statusLabel(currentConversation.status) }}
                    </ElTag>
                    <ElTag v-else size="small" :type="statusTagType(selectedJob.status)">
                      {{ statusLabel(selectedJob.status) }}
                    </ElTag>
                  </div>
                  <strong>{{ currentConversationTitle }}</strong>
                  <code>{{ selectedJob.sessionId }}</code>
                  <p>{{ currentConversationPreview }}</p>
                </div>
              </div>

              <ElAlert
                v-if="selectedJob.sessionId && !currentConversation && conversations.length > 0"
                class="history-alert"
                type="info"
                :closable="false"
                title="会话列表中未找到当前子会话，仍按 task job 字段展示关系"
                show-icon
              />
              <ElAlert
                v-if="!relationParentId"
                class="history-alert"
                type="info"
                :closable="false"
                title="该任务缺少 parentSessionId，无法汇总同父子任务"
                show-icon
              />

              <div class="relation-list-block">
                <div class="relation-list-title">同父子会话</div>
                <ElEmpty
                  v-if="relationParentId && siblingConversations.length === 0"
                  description="暂无同父子会话"
                  :image-size="64"
                />
                <div v-else class="relation-list">
                  <div
                    v-for="session in siblingConversations"
                    :key="session.id"
                    class="relation-list-item"
                    :class="{ 'is-current': session.id === selectedJob.sessionId }"
                  >
                    <div class="relation-item-main">
                      <strong>{{ conversationTitle(session) }}</strong>
                      <small>{{ session.id }} · {{ formatTime(session.updatedAt) }}</small>
                      <p>{{ conversationPreview(session) }}</p>
                    </div>
                    <ElTag v-if="session.status" size="small" :type="statusTagType(session.status)">
                      {{ statusLabel(session.status) }}
                    </ElTag>
                  </div>
                </div>
              </div>

              <div class="relation-list-block">
                <div class="relation-list-title">同父任务</div>
                <ElEmpty
                  v-if="relationParentId && relatedParentJobs.length === 0"
                  description="暂无同父任务"
                  :image-size="64"
                />
                <div v-else class="relation-list">
                  <button
                    v-for="job in relatedParentJobs"
                    :key="job.jobId"
                    type="button"
                    class="relation-list-item relation-job-item"
                    :class="{ 'is-current': job.jobId === selectedJob.jobId }"
                    @click="selectJob(job)"
                  >
                    <div class="relation-item-main">
                      <strong>{{ job.description || job.agentType || job.jobId }}</strong>
                      <small>{{ job.jobId }} · {{ job.sessionId || '-' }}</small>
                      <p>{{ job.promptPreview || job.summary || '-' }}</p>
                    </div>
                    <ElTag size="small" :type="statusTagType(job.status)">
                      {{ statusLabel(job.status) }}
                    </ElTag>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="detail-section">
            <div class="panel-title">Prompt</div>
            <pre>{{ selectedJob.promptPreview }}</pre>
          </div>

          <div class="detail-section">
            <div class="panel-title">结果</div>
            <pre>{{
              selectedJob.result ||
              selectedJob.answer ||
              selectedJob.error ||
              selectedJob.cancelReason ||
              '-'
            }}</pre>
          </div>

          <div class="detail-section">
            <div class="panel-title">工具</div>
            <div class="tag-list">
              <ElTag
                v-for="tool in selectedJob.effectiveTools || selectedJob.tools || []"
                :key="tool"
                size="small"
              >
                {{ tool }}
              </ElTag>
              <span
                v-if="!(selectedJob.effectiveTools || selectedJob.tools || []).length"
                class="muted"
                >无工具记录</span
              >
            </div>
          </div>

          <div class="detail-section">
            <div class="panel-heading">
              <div>
                <div class="panel-title">恢复入口</div>
                <div class="history-summary">
                  <span>复制后粘贴到父会话，由父 Agent 调用 task 恢复</span>
                </div>
              </div>
              <ElButton
                size="small"
                type="primary"
                :icon="CopyDocument"
                :disabled="!canBuildResumePrompt(selectedJob)"
                @click="copyResumePrompt(selectedJob)"
              >
                复制
              </ElButton>
            </div>
            <ElAlert
              v-if="!canBuildResumePrompt(selectedJob)"
              type="info"
              :closable="false"
              title="该任务缺少 taskId 或 sessionId，无法生成恢复提示"
              show-icon
            />
            <pre v-else>{{ buildResumePrompt(selectedJob) }}</pre>
          </div>

          <div class="detail-section">
            <div class="panel-heading">
              <div>
                <div class="panel-title">子会话历史</div>
                <div class="history-summary">
                  <span>消息 {{ sessionHistorySummary.total }}</span>
                  <span>用户 {{ sessionHistorySummary.user }}</span>
                  <span>助手 {{ sessionHistorySummary.assistant }}</span>
                  <span>工具 {{ sessionHistorySummary.tool }}</span>
                </div>
              </div>
              <ElButton
                size="small"
                :icon="Refresh"
                :loading="historyLoading"
                :disabled="!selectedJob.sessionId"
                @click="loadSessionHistory(selectedJob)"
              >
                刷新
              </ElButton>
            </div>

            <ElAlert
              v-if="historyError"
              class="history-alert"
              type="warning"
              :closable="false"
              :title="historyError"
              show-icon
            />
            <ElSkeleton v-else-if="historyLoading" :rows="4" animated />
            <ElEmpty
              v-else-if="!selectedJob.sessionId || sessionHistory.length === 0"
              :description="selectedJob.sessionId ? '暂无子会话历史' : '该任务没有 sessionId'"
              :image-size="72"
            />
            <div v-else class="history-list">
              <div v-for="item in recentSessionMessages" :key="item.id" class="history-item">
                <div class="history-item-head">
                  <ElTag size="small" :type="roleTagType(item.role)">
                    {{ roleLabel(item.role) }}
                  </ElTag>
                  <span v-if="item.name" class="history-name">{{ item.name }}</span>
                  <span class="history-index">#{{ item.index + 1 }}</span>
                </div>
                <p>{{ item.preview }}</p>
              </div>
              <div v-if="sessionHistory.length > recentSessionMessages.length" class="history-more">
                仅展示最近 {{ recentSessionMessages.length }} 条，完整历史共
                {{ sessionHistory.length }} 条。
              </div>
            </div>
          </div>
        </template>
      </ElDrawer>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import { CopyDocument, Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import type { ColumnOption } from '@/types'

defineOptions({ name: 'AiTaskJobs' })

type TaskJobStatus = 'all' | 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
type RealTaskJobStatus = Exclude<TaskJobStatus, 'all'>

interface TaskJobItem {
  jobId: string
  id: string
  taskId: string
  sessionId: string
  parentSessionId?: string
  agentType?: string
  description?: string
  promptPreview: string
  promptTruncated: boolean
  tools?: string[]
  effectiveTools?: string[]
  model?: string
  contextMode?: 'isolated' | 'summary'
  status: RealTaskJobStatus
  ok: boolean
  answer?: string
  result?: string
  error?: string
  cancelReason?: string
  durationMs: number
  startedAt: string
  updatedAt: string
  endedAt?: string
  summary: string
}

interface TaskJobListResult {
  jobs: TaskJobItem[]
  count: number
  status?: RealTaskJobStatus
}

interface TaskJobActionResult {
  cancelled?: boolean
  done?: boolean
  timeoutMs?: number
  sessionSynced?: boolean
  job: TaskJobItem
}

interface ConversationMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: unknown
  name?: string
  toolCallId?: string
  tool_call_id?: string
  metadata?: Record<string, unknown>
}

type ConversationStatus = RealTaskJobStatus

interface ConversationInfo {
  id: string
  name?: string
  kind?: 'conversation' | 'subagent'
  parentId?: string
  taskId?: string
  agentType?: string
  model?: string
  tools?: string[]
  status?: ConversationStatus
  result?: string
  error?: string
  createdAt: string
  updatedAt: string
  turns: number
  preview: string
}

interface HistoryPreviewItem {
  id: string
  index: number
  role: ConversationMessage['role']
  name?: string
  preview: string
}

const loading = ref(false)
const jobs = ref<TaskJobItem[]>([])
const selectedJob = ref<TaskJobItem | null>(null)
const detailVisible = ref(false)
const statusFilter = ref<TaskJobStatus>('all')
const searchText = ref('')
const actionJobId = ref('')
const actionKind = ref<'cancel' | 'wait' | ''>('')
const lastSessionSynced = ref<boolean | null>(null)
const historyLoading = ref(false)
const historyError = ref('')
const sessionHistory = ref<ConversationMessage[]>([])
const historySessionId = ref('')
const conversationLoading = ref(false)
const conversationError = ref('')
const conversations = ref<ConversationInfo[]>([])
const conversationJobId = ref('')

const statusFilterOptions = [
  { label: '全部', value: 'all' },
  { label: '运行', value: 'running' },
  { label: '完成', value: 'completed' },
  { label: '失败', value: 'failed' },
  { label: '取消', value: 'cancelled' }
]

const columns = computed<ColumnOption[]>(() => [
  {
    prop: 'job',
    label: '任务',
    minWidth: 260,
    formatter: (row: TaskJobItem) =>
      h('div', { class: 'job-title' }, [
        h('strong', {}, row.description || row.agentType || row.jobId),
        h('small', {}, `${row.jobId} · ${row.taskId}`)
      ])
  },
  {
    prop: 'status',
    label: '状态',
    width: 110,
    formatter: (row: TaskJobItem) =>
      h(ElTag, { size: 'small', type: statusTagType(row.status) }, () => statusLabel(row.status))
  },
  {
    prop: 'agentType',
    label: 'Agent',
    width: 130,
    formatter: (row: TaskJobItem) => h('span', {}, row.agentType || 'general')
  },
  {
    prop: 'session',
    label: '会话',
    minWidth: 220,
    formatter: (row: TaskJobItem) =>
      h('div', { class: 'id-stack' }, [
        h('span', {}, row.sessionId),
        h('small', {}, row.parentSessionId || '-')
      ])
  },
  {
    prop: 'durationMs',
    label: '耗时',
    width: 110,
    formatter: (row: TaskJobItem) => h('span', {}, formatDuration(row.durationMs))
  },
  {
    prop: 'updatedAt',
    label: '更新时间',
    width: 170,
    formatter: (row: TaskJobItem) => h('span', {}, formatTime(row.updatedAt))
  },
  {
    prop: 'operation',
    label: '操作',
    width: 190,
    fixed: 'right',
    formatter: (row: TaskJobItem) =>
      h('div', { class: 'row-actions' }, [
        h(NuistButtonTable, {
          type: 'view',
          tooltip: '查看详情',
          onClick: () => selectJob(row)
        }),
        h(NuistButtonTable, {
          icon: 'ri:time-line',
          buttonBgColor: 'rgba(230, 162, 60, 0.12)',
          iconColor: '#E6A23C',
          tooltip: '等待结果',
          loading: actionJobId.value === row.jobId && actionKind.value === 'wait',
          onClick: () => waitJob(row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          tooltip: '取消任务',
          disabled: !canCancel(row),
          loading: actionJobId.value === row.jobId && actionKind.value === 'cancel',
          onClick: () => cancelJob(row)
        })
      ])
  }
])

const filteredJobs = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return jobs.value.filter((job) => {
    if (statusFilter.value !== 'all' && job.status !== statusFilter.value) return false
    if (!keyword) return true
    return [
      job.jobId,
      job.taskId,
      job.sessionId,
      job.parentSessionId,
      job.agentType,
      job.description,
      job.promptPreview
    ].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(keyword)
    )
  })
})

const statusCounts = computed(() => {
  return jobs.value.reduce(
    (acc, job) => {
      acc[job.status] += 1
      return acc
    },
    { pending: 0, running: 0, completed: 0, failed: 0, cancelled: 0 } as Record<
      RealTaskJobStatus,
      number
    >
  )
})

const lastSessionSyncedLabel = computed(() => {
  if (lastSessionSynced.value === null) return '未操作'
  return lastSessionSynced.value ? '已同步' : '未同步'
})

const sessionHistorySummary = computed(() => {
  return sessionHistory.value.reduce(
    (acc, message) => {
      acc.total += 1
      if (message.role === 'system') acc.system += 1
      if (message.role === 'user') acc.user += 1
      if (message.role === 'assistant') acc.assistant += 1
      if (message.role === 'tool') acc.tool += 1
      return acc
    },
    { total: 0, system: 0, user: 0, assistant: 0, tool: 0 }
  )
})

const recentSessionMessages = computed<HistoryPreviewItem[]>(() => {
  return sessionHistory.value
    .map((message, index) => ({
      id: `${index}-${message.role}-${message.toolCallId || message.name || ''}`,
      index,
      role: message.role,
      name: message.name || message.toolCallId || message.tool_call_id,
      preview: formatMessageContent(message.content)
    }))
    .filter((message) => message.preview)
    .slice(-8)
})

const currentConversation = computed(() => {
  const sessionId = selectedJob.value?.sessionId
  if (!sessionId) return null
  return conversations.value.find((item) => item.id === sessionId) || null
})

const relationParentId = computed(() => {
  return selectedJob.value?.parentSessionId || currentConversation.value?.parentId || ''
})

const parentConversation = computed(() => {
  const parentId = relationParentId.value
  if (!parentId) return null
  return conversations.value.find((item) => item.id === parentId) || null
})

const siblingConversations = computed(() => {
  const parentId = relationParentId.value
  if (!parentId) return []
  return conversations.value
    .filter((item) => item.parentId === parentId)
    .sort((left, right) =>
      String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))
    )
})

const relatedParentJobs = computed(() => {
  const parentId = relationParentId.value
  if (!parentId) return []
  return jobs.value
    .filter((job) => taskJobParentId(job) === parentId)
    .sort((left, right) =>
      String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))
    )
})

const parentConversationTitle = computed(() => {
  const parent = parentConversation.value
  if (parent) return conversationTitle(parent)
  return relationParentId.value ? '未加载到父会话' : '无父会话'
})

const parentConversationPreview = computed(() => {
  const parent = parentConversation.value
  if (parent) return conversationPreview(parent)
  return relationParentId.value
    ? '会话列表未返回该父会话，可能已清理或不在当前数据目录。'
    : '该任务未记录 parentSessionId。'
})

const currentConversationTitle = computed(() => {
  const current = currentConversation.value
  if (current) return conversationTitle(current)
  return selectedJob.value?.description || selectedJob.value?.agentType || '当前子任务'
})

const currentConversationPreview = computed(() => {
  const current = currentConversation.value
  if (current) return conversationPreview(current)
  return (
    selectedJob.value?.promptPreview || selectedJob.value?.summary || '会话列表未返回当前子会话。'
  )
})

onMounted(() => {
  void loadJobs()
})

watch(statusFilter, () => {
  void loadJobs()
})

async function loadJobs() {
  loading.value = true
  try {
    const status = statusFilter.value === 'all' ? undefined : statusFilter.value
    const result = (await window.api.agentTaskJobs(status)) as TaskJobListResult
    jobs.value = (result?.jobs || []).sort((left, right) =>
      String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))
    )
    if (selectedJob.value) {
      const nextSelectedJob =
        jobs.value.find((job) => job.jobId === selectedJob.value?.jobId) || selectedJob.value
      selectedJob.value = nextSelectedJob
      void loadConversations(nextSelectedJob)
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加载后台任务失败')
  } finally {
    loading.value = false
  }
}

function selectJob(job: TaskJobItem) {
  selectedJob.value = job
  detailVisible.value = true
  void loadConversations(job)
  void loadSessionHistory(job)
}

async function cancelJob(job: TaskJobItem) {
  if (!canCancel(job)) return
  try {
    await ElMessageBox.confirm(`确认取消后台任务 ${job.jobId}？`, '取消任务', { type: 'warning' })
  } catch {
    return
  }
  actionJobId.value = job.jobId
  actionKind.value = 'cancel'
  try {
    const result = (await window.api.agentCancelTaskJob(
      job.jobId,
      '用户通过桌面端任务面板取消'
    )) as TaskJobActionResult | null
    if (result?.job) {
      upsertJob(result.job)
      selectedJob.value = result.job
      lastSessionSynced.value = result.sessionSynced ?? null
      void loadConversations(result.job)
      void loadSessionHistory(result.job)
    }
    ElMessage.success(result?.cancelled ? '任务已取消' : '任务已结束，状态已刷新')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '取消任务失败')
  } finally {
    actionJobId.value = ''
    actionKind.value = ''
  }
}

async function waitJob(job: TaskJobItem) {
  actionJobId.value = job.jobId
  actionKind.value = 'wait'
  try {
    const result = (await window.api.agentWaitTaskJob(
      job.jobId,
      1500
    )) as TaskJobActionResult | null
    if (result?.job) {
      upsertJob(result.job)
      selectedJob.value = result.job
      lastSessionSynced.value = result.sessionSynced ?? null
      void loadConversations(result.job)
      void loadSessionHistory(result.job)
    }
    ElMessage.success(result?.done ? '任务已完成' : '任务仍在运行')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '等待任务失败')
  } finally {
    actionJobId.value = ''
    actionKind.value = ''
  }
}

function upsertJob(job: TaskJobItem) {
  const index = jobs.value.findIndex((item) => item.jobId === job.jobId)
  if (index >= 0) jobs.value.splice(index, 1, job)
  else jobs.value.unshift(job)
}

function canCancel(job: TaskJobItem): boolean {
  return job.status === 'pending' || job.status === 'running'
}

function statusLabel(status: RealTaskJobStatus): string {
  const map: Record<RealTaskJobStatus, string> = {
    pending: '等待',
    running: '运行',
    completed: '完成',
    failed: '失败',
    cancelled: '取消'
  }
  return map[status]
}

function statusTagType(status: RealTaskJobStatus) {
  if (status === 'completed') return 'success'
  if (status === 'failed') return 'danger'
  if (status === 'cancelled') return 'info'
  if (status === 'running') return 'warning'
  return 'primary'
}

function canBuildResumePrompt(job: TaskJobItem | null): boolean {
  return Boolean(job?.taskId && job.sessionId)
}

function buildResumePrompt(job: TaskJobItem): string {
  const args = {
    subagent_type: job.agentType || 'general',
    task_id: job.taskId,
    session_id: job.sessionId,
    prompt: `请恢复这个子任务，基于已有子会话继续处理：${job.description || job.promptPreview || job.taskId}`
  }
  return [
    '请恢复下面这个后台子 Agent 任务，并继续基于已有子会话处理：',
    '',
    '```json',
    JSON.stringify(args, null, 2),
    '```',
    '',
    '请通过 task 工具使用上述 subagent_type、task_id 和 session_id 恢复，而不是新建子任务。'
  ].join('\n')
}

async function copyResumePrompt(job: TaskJobItem | null) {
  if (!job || !canBuildResumePrompt(job)) return
  try {
    await copyText(buildResumePrompt(job))
    ElMessage.success('恢复提示已复制')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '复制失败')
  }
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', 'true')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  document.body.appendChild(textarea)
  textarea.select()
  const ok = document.execCommand('copy')
  document.body.removeChild(textarea)
  if (!ok) throw new Error('浏览器复制能力不可用')
}

async function loadSessionHistory(job: TaskJobItem | null) {
  const sessionId = String(job?.sessionId || '').trim()
  historyError.value = ''
  sessionHistory.value = []
  historySessionId.value = sessionId
  if (!sessionId) return
  historyLoading.value = true
  try {
    const history = (await window.api.agentConversationHistory(sessionId)) as ConversationMessage[]
    if (historySessionId.value !== sessionId) return
    sessionHistory.value = Array.isArray(history) ? history : []
  } catch (error) {
    if (historySessionId.value !== sessionId) return
    historyError.value = error instanceof Error ? error.message : '加载子会话历史失败'
  } finally {
    if (historySessionId.value === sessionId) {
      historyLoading.value = false
    }
  }
}

async function loadConversations(job: TaskJobItem | null) {
  const jobId = String(job?.jobId || '').trim()
  const sessionId = String(job?.sessionId || '').trim()
  const parentSessionId = String(job?.parentSessionId || '').trim()
  conversationError.value = ''
  conversationJobId.value = jobId
  conversations.value = []
  if (!sessionId && !parentSessionId) {
    conversationLoading.value = false
    return
  }
  conversationLoading.value = true
  try {
    const result = (await window.api.agentConversations()) as ConversationInfo[]
    if (conversationJobId.value !== jobId) return
    conversations.value = Array.isArray(result) ? result : []
  } catch (error) {
    if (conversationJobId.value !== jobId) return
    conversationError.value = error instanceof Error ? error.message : '加载会话关系失败'
  } finally {
    if (conversationJobId.value === jobId) {
      conversationLoading.value = false
    }
  }
}

function roleLabel(role: ConversationMessage['role']): string {
  const map: Record<ConversationMessage['role'], string> = {
    system: '系统',
    user: '用户',
    assistant: '助手',
    tool: '工具'
  }
  return map[role]
}

function roleTagType(role: ConversationMessage['role']) {
  if (role === 'assistant') return 'success'
  if (role === 'tool') return 'warning'
  if (role === 'system') return 'info'
  return 'primary'
}

function formatMessageContent(content: unknown): string {
  const text = stringifyContent(content).replace(/\s+/g, ' ').trim()
  if (!text) return '空内容'
  return text.length > 320 ? `${text.slice(0, 317)}...` : text
}

function stringifyContent(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object') {
          const record = item as Record<string, unknown>
          if (typeof record.text === 'string') return record.text
          if (typeof record.content === 'string') return record.content
          if (typeof record.type === 'string') return `[${record.type}]`
        }
        return stringifyContent(item)
      })
      .filter(Boolean)
      .join(' ')
  }
  if (content && typeof content === 'object') {
    const record = content as Record<string, unknown>
    if (typeof record.text === 'string') return record.text
    if (typeof record.content === 'string') return record.content
    try {
      return JSON.stringify(content)
    } catch {
      return String(content)
    }
  }
  return content === undefined || content === null ? '' : String(content)
}

function conversationTitle(conversation: ConversationInfo): string {
  return (
    conversation.name ||
    conversation.agentType ||
    (conversation.kind === 'subagent' ? '子会话' : '父会话') ||
    conversation.id
  )
}

function conversationPreview(conversation: ConversationInfo): string {
  const text =
    conversation.preview ||
    conversation.result ||
    conversation.error ||
    `${conversation.turns || 0} 条消息`
  return truncateInline(text, 180)
}

function taskJobParentId(job: TaskJobItem): string {
  if (job.parentSessionId) return job.parentSessionId
  return conversations.value.find((item) => item.id === job.sessionId)?.parentId || ''
}

function truncateInline(value: unknown, maxLength: number): string {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return '-'
  return text.length > maxLength ? `${text.slice(0, Math.max(0, maxLength - 3))}...` : text
}

function formatDuration(value?: number): string {
  const ms = Number(value || 0)
  if (ms < 1000) return `${ms} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  return `${Math.floor(ms / 60_000)}m ${Math.floor((ms % 60_000) / 1000)}s`
}

function formatTime(value?: string): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}
</script>

<style scoped lang="scss">
.task-jobs-page {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.summary-text {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.search-input {
  width: 220px;
}

.job-title,
.id-stack {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong,
  span,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    color: var(--el-text-color-secondary);
  }
}

.row-actions {
  display: flex;
  gap: 6px;
}

.detail-section {
  padding: 12px 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.detail-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 10px;
  padding: 7px 0;

  span {
    color: var(--el-text-color-secondary);
  }

  strong,
  code {
    min-width: 0;
    overflow-wrap: anywhere;
  }
}

.panel-title {
  margin-bottom: 8px;
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.panel-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.history-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.history-alert {
  margin-top: 8px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.history-item {
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);

  p {
    margin: 8px 0 0;
    color: var(--el-text-color-regular);
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
}

.history-item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.history-name,
.history-index,
.history-more {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.history-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-more {
  padding: 2px 0;
}

.relation-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.relation-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.relation-node,
.relation-list-item {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);

  strong,
  code,
  small,
  p {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  strong {
    display: block;
    margin-bottom: 4px;
    color: var(--el-text-color-primary);
  }

  code,
  small {
    display: block;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  p {
    margin: 8px 0 0;
    color: var(--el-text-color-regular);
    line-height: 1.5;
  }
}

.relation-node-current,
.relation-list-item.is-current {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
}

.relation-node-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;

  span {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.relation-list-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.relation-list-title {
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 600;
}

.relation-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.relation-list-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.relation-job-item {
  width: 100%;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.relation-job-item:hover {
  border-color: var(--el-color-primary-light-5);
}

.relation-item-main {
  min-width: 0;
}

pre {
  margin: 0;
  max-height: 220px;
  overflow: auto;
  color: var(--el-text-color-regular);
  white-space: pre-wrap;
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  line-height: 1.6;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.muted {
  color: var(--el-text-color-secondary);
}
</style>
