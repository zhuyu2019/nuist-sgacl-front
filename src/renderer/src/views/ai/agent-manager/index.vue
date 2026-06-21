<template>
  <div class="agent-manager-page nuist-full-height">
    <ElCard class="nuist-table-card agent-workspace-card h-full flex flex-col !mt-0">
      <NuistTableHeader :loading="loading" layout="refresh" @refresh="refreshAll">
        <template #left>
          <div class="toolbar-left">
            <div class="status-pill" :class="doctorStatusClass">
              <NuistSvgIcon icon="ri:pulse-line" />
              <span>{{ doctorStatusText }}</span>
            </div>
            <div class="summary-text">
              <span>全部 {{ agents.length }}</span>
              <span>用户 {{ scopeCounts.user }}</span>
              <span>项目 {{ scopeCounts.workspace }}</span>
              <span>警告 {{ doctorReport?.agents?.warnings || 0 }}</span>
              <span>错误 {{ doctorReport?.agents?.errors || 0 }}</span>
            </div>
          </div>
        </template>

        <template #right>
          <div class="toolbar-right">
            <div class="toolbar-filter-group">
              <ElInput
                v-model="searchText"
                class="search-input"
                clearable
                placeholder="搜索 Agent"
                :prefix-icon="Search"
              />
              <ElSegmented
                v-model="scopeFilter"
                class="scope-filter"
                :options="scopeFilterOptions"
              />
            </div>
            <div class="toolbar-action-group">
              <ElUpload
                :auto-upload="false"
                :show-file-list="false"
                accept=".json"
                :on-change="handleImport"
              >
                <ElButton class="toolbar-button" :icon="Upload">导入</ElButton>
              </ElUpload>
              <ElButton class="toolbar-button" type="primary" :icon="Plus" @click="createAgent">
                新建
              </ElButton>
            </div>
          </div>
        </template>
      </NuistTableHeader>

      <section class="agent-workspace">
        <aside class="agent-list-panel">
          <ElScrollbar>
            <button
              v-for="agent in filteredAgents"
              :key="agent.name"
              type="button"
              class="agent-list-item"
              :class="{ active: selectedAgent?.name === agent.name }"
              @click="selectAgent(agent)"
            >
              <span class="item-main">
                <strong>{{ agent.title || agent.name }}</strong>
                <small>{{ agent.name }}</small>
              </span>
              <span class="item-meta">
                <ElTag size="small" :type="scopeTagType(agent.scope)">
                  {{ scopeLabel(agent.scope) }}
                </ElTag>
                <ElTag v-if="agent.enabled === false" size="small" type="info">停用</ElTag>
                <ElTag v-if="agent.issues?.length" size="small" type="warning">
                  {{ agent.issues.length }}
                </ElTag>
              </span>
            </button>
            <ElEmpty v-if="!filteredAgents.length" description="暂无匹配 Agent" />
          </ElScrollbar>
        </aside>

        <main class="agent-detail-panel">
          <template v-if="selectedAgent || editing">
            <div class="detail-header">
              <div class="detail-title">
                <h2>{{ editing ? form.title || '未命名 Agent' : selectedAgent?.title }}</h2>
                <p>{{ editing ? form.name || '保存后生效' : selectedAgent?.description }}</p>
              </div>
              <div class="detail-actions">
                <template v-if="!editing && selectedAgent">
                  <div v-if="selectedAgent.scope === 'user'" class="detail-action-group">
                    <ElButton
                      class="detail-action-button"
                      :icon="Edit"
                      @click="editAgent(selectedAgent)"
                    >
                      编辑
                    </ElButton>
                  </div>
                  <ElButtonGroup class="detail-action-group">
                    <ElButton
                      class="detail-action-button"
                      :icon="DocumentCopy"
                      @click="copyTaskTemplate(selectedAgent)"
                    >
                      调用模板
                    </ElButton>
                    <ElButton
                      class="detail-action-button"
                      :icon="Download"
                      @click="exportAgent(selectedAgent, 'json')"
                    >
                      JSON
                    </ElButton>
                    <ElButton
                      class="detail-action-button"
                      :icon="Document"
                      @click="exportAgent(selectedAgent, 'md')"
                    >
                      Markdown
                    </ElButton>
                  </ElButtonGroup>
                  <div v-if="selectedAgent.scope === 'user'" class="detail-action-group">
                    <ElButton
                      class="detail-action-button"
                      type="danger"
                      plain
                      :icon="Delete"
                      @click="deleteAgent(selectedAgent)"
                    >
                      删除
                    </ElButton>
                  </div>
                </template>
                <template v-if="editing">
                  <div class="detail-action-group">
                    <ElButton class="detail-action-button" @click="cancelEdit">取消</ElButton>
                    <ElButton
                      class="detail-action-button"
                      type="primary"
                      :loading="saving"
                      :icon="Check"
                      @click="saveAgent"
                    >
                      保存
                    </ElButton>
                  </div>
                </template>
              </div>
            </div>

            <div v-if="!editing" class="detail-grid">
              <section class="info-panel">
                <div class="info-row">
                  <span>来源</span>
                  <strong>{{ scopeLabel(selectedAgent?.scope) }}</strong>
                </div>
                <div class="info-row">
                  <span>模式</span>
                  <strong>{{ selectedAgent?.mode }}</strong>
                </div>
                <div class="info-row">
                  <span>模型</span>
                  <strong>{{ selectedAgent?.model || '继承父模型' }}</strong>
                </div>
                <div class="info-row">
                  <span>最大轮次</span>
                  <strong>{{ selectedAgent?.maxSteps || '默认' }}</strong>
                </div>
                <div class="info-row">
                  <span>预算</span>
                  <strong>{{ budgetLabel(selectedAgent) }}</strong>
                </div>
                <div class="info-row">
                  <span>记忆</span>
                  <strong>{{ memoryLabel(selectedAgent) }}</strong>
                </div>
                <div class="info-row">
                  <span>超时</span>
                  <strong>{{
                    selectedAgent?.timeoutMs ? `${selectedAgent.timeoutMs} ms` : '默认'
                  }}</strong>
                </div>
                <div class="info-row">
                  <span>状态</span>
                  <strong>{{ selectedAgent?.enabled === false ? '停用' : '启用' }}</strong>
                </div>
                <div class="info-row">
                  <span>路径</span>
                  <code>{{ selectedAgent?.path || '-' }}</code>
                </div>
              </section>

              <section class="info-panel">
                <div class="panel-title">工具</div>
                <div class="tag-list">
                  <ElTag v-for="tool in selectedAgent?.tools || []" :key="tool" size="small">
                    {{ tool }}
                  </ElTag>
                  <span v-if="!selectedAgent?.tools?.length" class="muted"
                    >继承父工具后过滤元工具</span
                  >
                </div>
                <div class="panel-title mt-4">配置问题</div>
                <div v-if="combinedIssues.length" class="issue-list">
                  <div
                    v-for="issue in combinedIssues"
                    :key="issue.code + issue.message"
                    class="issue-line"
                  >
                    <ElTag size="small" :type="issue.severity === 'error' ? 'danger' : 'warning'">
                      {{ issue.severity }}
                    </ElTag>
                    <span>{{ issue.message }}</span>
                  </div>
                </div>
                <span v-else class="muted">未发现配置问题</span>
              </section>

              <section class="prompt-panel">
                <div class="panel-title">System Prompt</div>
                <pre>{{ selectedAgent?.systemPrompt || '未配置 system prompt' }}</pre>
              </section>
            </div>

            <ElForm
              v-else
              ref="formRef"
              :model="form"
              :rules="rules"
              label-width="110px"
              class="edit-form"
            >
              <div class="form-grid">
                <ElFormItem label="名称" prop="name">
                  <ElInput
                    v-model="form.name"
                    :disabled="editingOriginalName !== ''"
                    placeholder="docs_writer"
                  />
                </ElFormItem>
                <ElFormItem label="标题" prop="title">
                  <ElInput v-model="form.title" placeholder="文档撰写" />
                </ElFormItem>
                <ElFormItem label="描述" prop="description" class="span-2">
                  <ElInput
                    v-model="form.description"
                    placeholder="用于撰写项目文档，只能读取和搜索证据"
                  />
                </ElFormItem>
                <ElFormItem label="模型">
                  <ElInput v-model="form.model" placeholder="留空则继承父模型" />
                </ElFormItem>
                <ElFormItem label="最大轮次">
                  <ElInputNumber v-model="form.maxSteps" :min="1" :max="32" class="full-input" />
                </ElFormItem>
                <ElFormItem label="预算模式">
                  <ElSegmented v-model="form.budgetMode" :options="budgetModeOptions" />
                </ElFormItem>
                <ElFormItem label="Token 上限">
                  <ElInputNumber
                    v-model="form.maxTokens"
                    :min="0"
                    :step="1000"
                    class="full-input"
                  />
                </ElFormItem>
                <ElFormItem label="成本上限">
                  <ElInputNumber v-model="form.maxCost" :min="0" :step="0.01" class="full-input" />
                </ElFormItem>
                <ElFormItem label="币种">
                  <ElInput v-model="form.currency" placeholder="USD/CNY，可留空" />
                </ElFormItem>
                <ElFormItem label="超时 ms">
                  <ElInputNumber
                    v-model="form.timeoutMs"
                    :min="0"
                    :step="1000"
                    class="full-input"
                  />
                </ElFormItem>
                <ElFormItem label="读取记忆">
                  <ElSwitch v-model="form.memoryRead" />
                </ElFormItem>
                <ElFormItem label="写入记忆">
                  <ElSwitch v-model="form.memoryWrite" />
                </ElFormItem>
                <ElFormItem label="读取范围" class="span-2">
                  <ElSelect
                    v-model="form.memoryScopes"
                    multiple
                    class="full-input"
                    :disabled="!form.memoryRead"
                    placeholder="选择可注入到子 Agent 的 memory 范围"
                  >
                    <ElOption
                      v-for="scope in memoryScopeOptions"
                      :key="scope.value"
                      :label="scope.label"
                      :value="scope.value"
                    />
                  </ElSelect>
                  <div class="form-hint">
                    关闭读取记忆时，子 Agent 默认保持隔离；开启写入只允许请求
                    remember，仍受父工具集和 runtimePolicy 限制。
                  </div>
                  <div v-if="form.memoryWrite && !form.memoryRead" class="form-warning">
                    当前配置允许写入记忆，但不会读取现有记忆。
                  </div>
                </ElFormItem>
                <ElFormItem label="启用">
                  <ElSwitch v-model="form.enabled" />
                </ElFormItem>
                <ElFormItem label="隐藏">
                  <ElSwitch v-model="form.hidden" />
                </ElFormItem>
                <ElFormItem label="工具" class="span-2">
                  <ElSelect
                    v-model="form.tools"
                    multiple
                    filterable
                    allow-create
                    default-first-option
                    class="full-input"
                    placeholder="选择或输入工具名"
                  >
                    <ElOption v-for="tool in toolOptions" :key="tool" :label="tool" :value="tool" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem label="Prompt" prop="systemPrompt" class="span-2">
                  <ElInput v-model="form.systemPrompt" type="textarea" :rows="12" resize="none" />
                </ElFormItem>
              </div>
            </ElForm>
          </template>

          <ElEmpty v-else description="请选择或新建 AgentDefinition" />
        </main>
      </section>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import {
  Check,
  Delete,
  Document,
  DocumentCopy,
  Download,
  Edit,
  Plus,
  Search,
  Upload
} from '@element-plus/icons-vue'
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type UploadFile
} from 'element-plus'
import { clearAgentCompletionCache } from '@/components/core/ai/nuist-ai-workspace/composables/features/input-completions'
import {
  buildAgentCompletionRefreshFingerprint,
  shouldInvalidateAgentCompletionCacheAfterRefresh,
  shouldInvalidateAgentCompletionCache,
  type AgentDefinitionMutationAction
} from './agent-completion-cache-invalidation'

defineOptions({ name: 'AiAgentManager' })

type AgentScope = 'builtin' | 'workspace' | 'project' | 'user'
type IssueSeverity = 'warning' | 'error'

interface AgentDefinitionIssue {
  code: string
  severity: IssueSeverity
  message: string
  path?: string
}

interface AgentDefinitionItem {
  name: string
  title: string
  description: string
  mode: 'primary' | 'subagent'
  systemPrompt?: string
  model?: string
  tags?: string[]
  tools?: string[]
  disallowedTools?: string[]
  permission?: Record<string, string>
  memory?: {
    read?: boolean
    write?: boolean
    scopes?: Array<'user' | 'project' | 'local' | 'saved'>
  }
  budget?: {
    mode?: 'warn' | 'stop'
    maxTokens?: number
    maxCost?: number
    currency?: string
  }
  timeoutMs?: number
  maxSteps?: number
  runInBackgroundDefault?: boolean
  resultPolicy?: 'summary_only' | 'full_transcript' | 'artifacts_only'
  enabled: boolean
  hidden: boolean
  scope?: AgentScope
  path?: string
  issues?: AgentDefinitionIssue[]
}

interface AgentListResult {
  agents: AgentDefinitionItem[]
  workspace?: string
  dataDir?: string
}

interface DoctorReport {
  summary?: { status: 'ok' | 'warning' | 'error' }
  checks?: Array<{
    id: string
    status: 'ok' | 'warning' | 'error'
    title: string
    message: string
    action?: string
  }>
  agents?: {
    total: number
    builtin: number
    user: number
    workspace: number
    warnings: number
    errors: number
    diagnostics: number
    invalidTools: number
  }
}

type AgentForm = {
  name: string
  title: string
  description: string
  model: string
  maxSteps: number
  budgetMode: 'warn' | 'stop'
  maxTokens: number
  maxCost: number
  currency: string
  timeoutMs: number
  memoryRead: boolean
  memoryWrite: boolean
  memoryScopes: Array<'user' | 'project' | 'local' | 'saved'>
  enabled: boolean
  hidden: boolean
  tools: string[]
  systemPrompt: string
}

const loading = ref(false)
const saving = ref(false)
const agents = ref<AgentDefinitionItem[]>([])
const tools = ref<string[]>([])
const doctorReport = ref<DoctorReport | null>(null)
const selectedAgent = ref<AgentDefinitionItem | null>(null)
const editing = ref(false)
const editingOriginalName = ref('')
const searchText = ref('')
const scopeFilter = ref<'all' | AgentScope>('all')
const formRef = ref<FormInstance>()
const form = reactive<AgentForm>(createEmptyForm())
const agentCompletionRefreshFingerprint = ref<string | null>(null)

const rules: FormRules<AgentForm> = {
  name: [{ required: true, message: '请输入 Agent 名称', trigger: 'blur' }],
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入描述', trigger: 'blur' }],
  systemPrompt: [{ required: true, message: '请输入 system prompt', trigger: 'blur' }]
}

const scopeFilterOptions = [
  { label: '全部', value: 'all' },
  { label: '内置', value: 'builtin' },
  { label: '用户', value: 'user' },
  { label: '项目', value: 'workspace' }
]

const budgetModeOptions = [
  { label: '提醒', value: 'warn' },
  { label: '停止', value: 'stop' }
]

const memoryScopeOptions = [
  { label: '用户', value: 'user' },
  { label: '项目', value: 'project' },
  { label: '本地', value: 'local' },
  { label: '已保存索引', value: 'saved' }
] as const

const toolOptions = computed(() => tools.value)

const scopeCounts = computed(() => {
  return agents.value.reduce(
    (acc, agent) => {
      const scope = normalizeScope(agent.scope)
      if (scope === 'user') acc.user += 1
      if (scope === 'workspace') acc.workspace += 1
      if (scope === 'builtin') acc.builtin += 1
      return acc
    },
    { builtin: 0, user: 0, workspace: 0 }
  )
})

const filteredAgents = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return agents.value.filter((agent) => {
    const scope = normalizeScope(agent.scope)
    if (scopeFilter.value !== 'all' && scope !== scopeFilter.value) return false
    if (!keyword) return true
    return [agent.name, agent.title, agent.description].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(keyword)
    )
  })
})

const doctorStatusText = computed(() => {
  const check = doctorReport.value?.checks?.find((item) => item.id === 'agents')
  return check?.title || 'AgentDefinition 状态'
})

const doctorStatusClass = computed(() => `is-${doctorReport.value?.summary?.status || 'ok'}`)

const combinedIssues = computed(() => {
  const agent = selectedAgent.value
  if (!agent) return []
  const invalidToolIssues = (agent.tools || [])
    .filter((tool) => !tools.value.includes(tool))
    .map((tool) => ({
      code: `invalid_tool_${tool}`,
      severity: 'warning' as IssueSeverity,
      message: `工具未在当前本地 Agent 中注册：${tool}`
    }))
  return [...(agent.issues || []), ...invalidToolIssues]
})

onMounted(() => {
  void loadAll()
})

function refreshAll() {
  void loadAll({ notifyAgentCompletionChange: true })
}

async function loadAll(options: { notifyAgentCompletionChange?: boolean } = {}) {
  loading.value = true
  try {
    const [list, toolList, doctor] = await Promise.all([
      window.api.agentAgents() as Promise<AgentListResult>,
      window.api.agentTools(),
      window.api.agentDoctor() as Promise<DoctorReport | null>
    ])
    const nextAgents = (list?.agents || []).sort((left, right) =>
      left.name.localeCompare(right.name)
    )
    const nextFingerprint = buildAgentCompletionRefreshFingerprint(nextAgents)
    if (
      shouldInvalidateAgentCompletionCacheAfterRefresh(
        agentCompletionRefreshFingerprint.value,
        nextFingerprint
      )
    ) {
      clearAgentCompletionCache()
      if (options.notifyAgentCompletionChange === true) {
        ElMessage.info('AgentDefinition 已刷新，输入框 @agent 候选已同步更新')
      }
    }
    agentCompletionRefreshFingerprint.value = nextFingerprint
    agents.value = nextAgents
    tools.value = toolList.map((tool) => tool.name).sort((left, right) => left.localeCompare(right))
    doctorReport.value = doctor
    if (selectedAgent.value) {
      selectedAgent.value =
        agents.value.find((agent) => agent.name === selectedAgent.value?.name) || null
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加载 Agent 管理数据失败')
  } finally {
    loading.value = false
  }
}

function selectAgent(agent: AgentDefinitionItem) {
  selectedAgent.value = agent
  editing.value = false
  editingOriginalName.value = ''
}

function createAgent() {
  selectedAgent.value = null
  Object.assign(form, createEmptyForm())
  editingOriginalName.value = ''
  editing.value = true
}

function editAgent(agent: AgentDefinitionItem) {
  Object.assign(form, {
    name: agent.name,
    title: agent.title,
    description: agent.description,
    model: agent.model || '',
    maxSteps: agent.maxSteps || 12,
    budgetMode: agent.budget?.mode || 'warn',
    maxTokens: agent.budget?.maxTokens || 0,
    maxCost: agent.budget?.maxCost || 0,
    currency: agent.budget?.currency || '',
    timeoutMs: agent.timeoutMs || 0,
    memoryRead: agent.memory?.read === true,
    memoryWrite: agent.memory?.write === true,
    memoryScopes: normalizeMemoryScopes(agent.memory?.scopes),
    enabled: agent.enabled !== false,
    hidden: agent.hidden === true,
    tools: [...(agent.tools || [])],
    systemPrompt: agent.systemPrompt || ''
  })
  editingOriginalName.value = agent.name
  editing.value = true
}

function cancelEdit() {
  editing.value = false
  editingOriginalName.value = ''
}

async function saveAgent() {
  await formRef.value?.validate()
  saving.value = true
  try {
    const saved = await window.api.agentSaveAgent({
      name: form.name,
      title: form.title,
      description: form.description,
      mode: 'subagent',
      systemPrompt: form.systemPrompt,
      model: form.model || undefined,
      maxSteps: form.maxSteps,
      budget: buildBudgetPayload(),
      timeoutMs: form.timeoutMs > 0 ? form.timeoutMs : undefined,
      memory: buildMemoryPayload(),
      enabled: form.enabled,
      hidden: form.hidden,
      tools: form.tools,
      resultPolicy: 'summary_only'
    } as Partial<AgentDefinitionItem>)
    if (!saved) throw new Error('保存失败')
    selectedAgent.value = saved
    editing.value = false
    editingOriginalName.value = ''
    invalidateAgentCompletionCacheAfterMutation('save')
    await loadAll()
    ElMessage.success('AgentDefinition 已保存')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存失败')
  } finally {
    saving.value = false
  }
}

async function deleteAgent(agent: AgentDefinitionItem) {
  if (agent.scope !== 'user') return
  try {
    await ElMessageBox.confirm(`确定删除用户级 Agent "${agent.name}" 吗？`, '删除 Agent', {
      type: 'warning'
    })
    const removed = await window.api.agentDeleteAgent(agent.name)
    if (!removed) throw new Error('删除失败')
    selectedAgent.value = null
    invalidateAgentCompletionCacheAfterMutation('delete')
    await loadAll()
    ElMessage.success('已删除')
  } catch (error: any) {
    if (error !== 'cancel') ElMessage.error(error instanceof Error ? error.message : '删除失败')
  }
}

async function exportAgent(agent: AgentDefinitionItem, format: 'json' | 'md') {
  const exported = await window.api.agentExportAgent(agent.name, format)
  if (!exported) {
    ElMessage.error('导出失败')
    return
  }
  downloadTextFile(exported.content, exported.filename, exported.contentType)
  ElMessage.success('已导出')
}

async function copyTaskTemplate(agent: AgentDefinitionItem) {
  const template = `task({ subagent_type: "${agent.name}", prompt: "请在这里填写子任务说明。" })`
  try {
    await navigator.clipboard.writeText(template)
    ElMessage.success('已复制调用模板')
  } catch {
    ElMessage.warning(template)
  }
}

async function handleImport(uploadFile: UploadFile) {
  const file = uploadFile.raw
  if (!file) return
  try {
    if (!/\.json$/i.test(file.name)) {
      throw new Error(
        '当前只支持导入 JSON AgentDefinition；Markdown 请先放入项目 .nuist/agents 或用户 agents 目录后刷新。'
      )
    }
    const text = await file.text()
    const parsed = parseImportedAgentDefinition(text)
    const saved = await window.api.agentSaveAgent(parsed)
    if (!saved) throw new Error('导入失败')
    selectedAgent.value = saved
    invalidateAgentCompletionCacheAfterMutation('import')
    await loadAll()
    ElMessage.success('已导入')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导入失败')
  }
}

function parseImportedAgentDefinition(text: string): Partial<AgentDefinitionItem> {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('JSON 解析失败，请检查文件格式。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('AgentDefinition JSON 必须是对象。')
  }
  const record = parsed as Partial<AgentDefinitionItem>
  const missingFields = [
    ['name', record.name],
    ['description', record.description],
    ['systemPrompt', record.systemPrompt]
  ]
    .filter(([, value]) => !String(value || '').trim())
    .map(([key]) => key)
  if (missingFields.length) {
    throw new Error(`AgentDefinition 缺少必要字段：${missingFields.join(', ')}`)
  }
  return record
}

function invalidateAgentCompletionCacheAfterMutation(action: AgentDefinitionMutationAction) {
  if (shouldInvalidateAgentCompletionCache(action)) {
    clearAgentCompletionCache()
  }
}

function createEmptyForm(): AgentForm {
  return {
    name: '',
    title: '',
    description: '',
    model: '',
    maxSteps: 12,
    budgetMode: 'warn',
    maxTokens: 0,
    maxCost: 0,
    currency: '',
    timeoutMs: 0,
    memoryRead: false,
    memoryWrite: false,
    memoryScopes: ['project'],
    enabled: true,
    hidden: false,
    tools: ['read_file', 'grep'],
    systemPrompt: ''
  }
}

function buildBudgetPayload(): AgentDefinitionItem['budget'] | undefined {
  if (form.maxTokens <= 0 && form.maxCost <= 0) return undefined
  return {
    mode: form.budgetMode,
    maxTokens: form.maxTokens > 0 ? form.maxTokens : undefined,
    maxCost: form.maxCost > 0 ? form.maxCost : undefined,
    currency: form.currency.trim() || undefined
  }
}

function buildMemoryPayload(): AgentDefinitionItem['memory'] | undefined {
  const scopes = normalizeMemoryScopes(form.memoryScopes)
  if (!form.memoryRead && !form.memoryWrite) return undefined
  return {
    read: form.memoryRead,
    write: form.memoryWrite,
    scopes: form.memoryRead && scopes.length ? scopes : undefined
  }
}

function budgetLabel(agent?: AgentDefinitionItem | null) {
  const budget = agent?.budget
  if (!budget?.maxTokens && !budget?.maxCost) return '默认'
  const parts = [budget.mode === 'stop' ? '停止' : '提醒']
  if (budget.maxTokens) parts.push(`${budget.maxTokens} tokens`)
  if (budget.maxCost) parts.push(`${budget.maxCost}${budget.currency ? ` ${budget.currency}` : ''}`)
  return parts.join(' / ')
}

function memoryLabel(agent?: AgentDefinitionItem | null) {
  const memory = agent?.memory
  if (memory?.read !== true && memory?.write !== true) return '默认隔离'
  const parts: string[] = []
  if (memory.read === true) {
    const scopes = normalizeMemoryScopes(memory.scopes)
    parts.push(`读取：${scopes.length ? scopes.map(memoryScopeLabel).join('、') : '全部'}`)
  }
  if (memory.write === true) {
    parts.push('写入：允许请求 remember')
  }
  return parts.join(' / ')
}

function normalizeMemoryScopes(scopes?: Array<'user' | 'project' | 'local' | 'saved'>) {
  const allowed = new Set(memoryScopeOptions.map((item) => item.value))
  return Array.from(new Set((scopes || []).filter((scope) => allowed.has(scope)))) as Array<
    'user' | 'project' | 'local' | 'saved'
  >
}

function memoryScopeLabel(scope: 'user' | 'project' | 'local' | 'saved') {
  return memoryScopeOptions.find((item) => item.value === scope)?.label || scope
}

function normalizeScope(scope?: AgentScope) {
  if (scope === 'user') return 'user'
  if (scope === 'workspace' || scope === 'project') return 'workspace'
  return 'builtin'
}

function scopeLabel(scope?: AgentScope) {
  const normalized = normalizeScope(scope)
  if (normalized === 'user') return '用户'
  if (normalized === 'workspace') return '项目'
  return '内置'
}

function scopeTagType(scope?: AgentScope) {
  const normalized = normalizeScope(scope)
  if (normalized === 'user') return 'success'
  if (normalized === 'workspace') return 'warning'
  return 'info'
}

function downloadTextFile(content: string, filename: string, contentType: string) {
  const blob = new Blob([content], { type: contentType || 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<style scoped lang="scss">
.agent-manager-page {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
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
  color: var(--el-color-success);
  background: var(--el-color-success-light-9);

  &.is-warning {
    color: var(--el-color-warning);
    background: var(--el-color-warning-light-9);
  }

  &.is-error {
    color: var(--el-color-danger);
    background: var(--el-color-danger-light-9);
  }
}

.summary-text {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  flex: 1;
  justify-content: flex-end;
  gap: 10px;
  min-width: 0;
}

.toolbar-filter-group,
.toolbar-action-group {
  display: flex;
  align-items: center;
  min-width: 0;
}

.toolbar-filter-group {
  gap: 8px;
}

.toolbar-action-group {
  gap: 8px;
}

.search-input {
  width: 240px;
}

.scope-filter {
  flex-shrink: 0;
}

.toolbar-button {
  min-width: 78px;
}

:deep(.toolbar-action-group .el-upload) {
  display: block;
}

:deep(.toolbar-action-group > .el-button + .el-button),
:deep(.detail-action-group:not(.el-button-group) > .el-button + .el-button) {
  margin-left: 0;
}

.agent-workspace-card {
  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }
}

.agent-workspace {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  margin-top: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  overflow: hidden;
  background: var(--el-bg-color);
}

.agent-list-panel {
  min-height: 0;
  border-right: 1px solid var(--el-border-color-lighter);
}

.agent-list-item {
  display: flex;
  width: 100%;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border: 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
  color: var(--el-text-color-primary);
  text-align: left;
  background: transparent;
  cursor: pointer;

  &.active,
  &:hover {
    background: var(--el-color-primary-light-9);
  }
}

.item-main {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    color: var(--el-text-color-secondary);
  }
}

.item-meta {
  display: flex;
  flex-shrink: 0;
  gap: 5px;
}

.agent-detail-panel {
  min-width: 0;
  min-height: 0;
  padding: 16px;
  overflow: auto;
}

.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-extra-light);

  .detail-title {
    min-width: 0;
  }

  h2 {
    margin: 0 0 4px;
    overflow: hidden;
    color: var(--el-text-color-primary);
    font-size: 18px;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    margin: 0;
    overflow: hidden;
    color: var(--el-text-color-secondary);
    line-height: 1.5;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.detail-actions {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  gap: 8px 10px;
  justify-content: flex-end;
  max-width: 56%;
}

.detail-action-group {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.detail-action-group:not(.el-button-group) {
  gap: 8px;
}

.detail-action-button {
  min-width: 84px;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(300px, 0.95fr) minmax(300px, 1.05fr);
  gap: 12px;
}

.info-panel,
.prompt-panel {
  padding: 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.prompt-panel {
  grid-column: 1 / -1;
}

.info-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);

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
  margin-bottom: 10px;
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.tag-list,
.issue-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.issue-list {
  flex-direction: column;
}

.issue-line {
  display: flex;
  gap: 8px;
  align-items: center;
}

.muted {
  color: var(--el-text-color-secondary);
}

pre {
  margin: 0;
  min-height: 180px;
  overflow: auto;
  color: var(--el-text-color-regular);
  white-space: pre-wrap;
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  line-height: 1.65;
}

.edit-form {
  padding: 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 16px;
}

.span-2 {
  grid-column: 1 / -1;
}

.full-input {
  width: 100%;
}

.form-hint,
.form-warning {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.form-hint {
  color: var(--el-text-color-secondary);
}

.form-warning {
  color: var(--el-color-warning);
}

@media (max-width: 1500px) {
  .toolbar-right {
    flex-wrap: wrap;
  }

  .detail-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .detail-actions {
    justify-content: flex-start;
    max-width: 100%;
  }
}

@media (max-width: 1180px) {
  .toolbar-filter-group {
    flex-wrap: wrap;
  }

  .search-input {
    width: 200px;
  }
}

.mt-4 {
  margin-top: 16px;
}
</style>
