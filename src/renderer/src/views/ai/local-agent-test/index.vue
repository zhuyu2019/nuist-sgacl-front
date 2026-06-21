<template>
  <div class="local-agent-page nuist-full-height">
    <ElCard class="nuist-table-card local-status-card !mt-0">
      <section class="status-band">
        <div class="status-item">
          <span class="label">服务</span>
          <strong>{{ serviceStatusText }}</strong>
          <span class="muted">{{ serviceStatus?.url || '-' }}</span>
        </div>
        <div class="status-item">
          <span class="label">Provider</span>
          <strong>{{ providerStatus?.name || '-' }}</strong>
          <span class="muted">
            {{ providerStatus?.configured ? providerStatus.model || '已配置' : '未配置' }}
          </span>
        </div>
        <div class="actions">
          <ElButton :loading="loading" @click="refreshStatus">刷新</ElButton>
          <ElButton type="primary" :loading="loading" @click="startAgent">启动</ElButton>
          <ElButton :loading="loading" @click="configureProvider">注入 DeepSeek</ElButton>
          <ElButton type="danger" plain :loading="loading" @click="stopAgent">停止</ElButton>
        </div>
      </section>
    </ElCard>

    <ElCard class="nuist-table-card local-run-card !mt-0">
      <section class="run-panel">
        <div class="input-panel">
          <ElInput
            v-model="message"
            type="textarea"
            :rows="6"
            resize="none"
            placeholder="输入一条消息，用于测试本地 Agent..."
          />
          <div class="input-actions">
            <div class="tool-checks">
              <ElCheckbox v-model="useEchoTool">启用 system_echo</ElCheckbox>
              <ElCheckbox v-model="useFileTools">启用文件工具</ElCheckbox>
            </div>
            <ElButton type="primary" :loading="running" @click="sendRun">发送测试</ElButton>
          </div>
        </div>

        <div class="output-panel">
          <ElAlert
            v-if="showNoToolWarning"
            class="tool-warning"
            title="本轮没有真实工具调用，请确认已启用文件工具。"
            type="warning"
            :closable="false"
          />
          <div class="panel-title">模型输出</div>
          <div class="response-box">{{ responseText || '暂无输出' }}</div>
        </div>
      </section>
    </ElCard>

    <ElCard v-if="pendingApprovals.length" class="nuist-table-card approval-panel-card !mt-0">
      <section class="approval-panel">
        <div class="panel-title">待确认工具</div>
        <div v-for="approval in pendingApprovals" :key="approval.approvalId" class="approval-card">
          <div class="approval-main">
            <strong>{{ approval.name }}</strong>
            <span>{{ approval.risk }}</span>
            <code>{{ approval.preview }}</code>
          </div>
          <div class="approval-actions">
            <ElButton size="small" @click="resolveApproval(approval.approvalId, false)"
              >拒绝</ElButton
            >
            <ElButton
              size="small"
              type="primary"
              :loading="approval.resolving"
              @click="resolveApproval(approval.approvalId, true)"
            >
              允许
            </ElButton>
          </div>
        </div>
      </section>
    </ElCard>

    <ElCard class="nuist-table-card local-event-card !mt-0">
      <section class="event-panel">
        <div class="panel-title">事件流</div>
        <ElScrollbar class="event-scroll">
          <div v-for="(event, index) in events" :key="index" class="event-line">
            <span class="event-type">
              {{ event.type }}
              <em v-if="event.count">x{{ event.count }}</em>
            </span>
            <span class="event-data">{{ event.preview }}</span>
          </div>
        </ElScrollbar>
      </section>
    </ElCard>

    <ElCard class="nuist-table-card local-file-card !mt-0">
      <section class="file-tool-panel">
        <div class="panel-title">文件工具测试</div>
        <div class="file-grid">
          <ElInput v-model="filePath" placeholder="相对路径，例如 sandbox/hello.md，首次请先写入" />
          <div class="file-actions">
            <ElButton @click="callFileStat">信息</ElButton>
            <ElButton @click="callFileList">列表</ElButton>
            <ElButton @click="callFileSearch">搜索</ElButton>
            <ElButton @click="callFileRead">读取</ElButton>
            <ElButton type="primary" @click="callFileWrite">写入</ElButton>
            <ElButton @click="callFileEdit">替换</ElButton>
          </div>
        </div>
        <ElInput
          v-model="fileContent"
          class="mt-3"
          type="textarea"
          :rows="4"
          resize="none"
          placeholder="写入内容 / 读取结果"
        />
        <div class="edit-grid">
          <ElInput v-model="oldText" placeholder="oldText：需要替换的文本" />
          <ElInput v-model="newText" placeholder="newText：替换后的文本" />
        </div>
      </section>
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'

interface AgentServiceStatus {
  running: boolean
  pid?: number
  host: string
  port: number
  url: string
  dataDir: string
  lastError?: string
  healthy?: boolean
}

interface AgentProviderInfo {
  name: string
  configured: boolean
  model?: string
  baseUrl?: string
}

interface AgentEventLine {
  type: string
  preview: string
  count?: number
}

interface PendingApproval {
  approvalId: string
  callId: string
  name: string
  risk: string
  preview: string
  resolving?: boolean
}

const loading = ref(false)
const running = ref(false)
const serviceStatus = ref<AgentServiceStatus | null>(null)
const providerStatus = ref<AgentProviderInfo | null>(null)
const message = ref('你好，测试一下本地 Agent。')
const useEchoTool = ref(false)
const useFileTools = ref(true)
const responseText = ref('')
const events = ref<AgentEventLine[]>([])
const pendingApprovals = ref<PendingApproval[]>([])
const usedToolCall = ref(false)
const showNoToolWarning = ref(false)
const filePath = ref('sandbox/hello.md')
const fileContent = ref('Hello local file tool.')
const oldText = ref('Hello')
const newText = ref('Hi')
const maxEventCount = 120
const maxEventPreviewLength = 1200

const normalizeAgentError = (result: { status?: number; error?: string } | null | undefined) => {
  if (result?.status === 400) return result.error || 'Agent 请求格式不正确，请检查输入内容'
  if (result?.status === 401) return 'Agent 认证失败，请检查本地 Agent token 配置'
  if (result?.status === 413) return '请求内容过大，请减少历史上下文、附件或长文本'
  if (result?.status === 429) return 'Agent 请求过于频繁，请稍后再试'
  return result?.error || '本地 Agent 调用失败'
}

const assertAgentResult = <T,>(result: {
  success?: boolean
  data?: T
  error?: string
  status?: number
}) => {
  if (!result?.success) throw new Error(normalizeAgentError(result))
  return result.data as T
}

const serviceStatusText = computed(() => {
  if (!serviceStatus.value) return '-'
  if (serviceStatus.value.healthy) return '运行中'
  return serviceStatus.value.running ? '启动中' : '未运行'
})

const refreshStatus = async () => {
  loading.value = true
  try {
    serviceStatus.value = await window.api.agentHealth()
    providerStatus.value = await window.api.agentProvider()
  } finally {
    loading.value = false
  }
}

const startAgent = async () => {
  loading.value = true
  try {
    const status = await window.api.agentStart()
    serviceStatus.value = { ...status, healthy: status.success }
    providerStatus.value = await window.api.agentProvider()
    ElMessage.success(status.success ? '本地 Agent 已启动' : status.lastError || '启动失败')
  } finally {
    loading.value = false
  }
}

const configureProvider = async () => {
  loading.value = true
  try {
    const provider = await window.api.agentConfigureSavedProvider()
    providerStatus.value = provider
    serviceStatus.value = await window.api.agentHealth()
    if (provider?.configured) {
      ElMessage.success(`已注入默认 Key：${provider.name} / ${provider.model || '默认模型'}`)
    } else {
      ElMessage.warning('未配置可用默认 Key，请先到 API Key 管理中配置')
    }
  } finally {
    loading.value = false
  }
}

const stopAgent = async () => {
  loading.value = true
  try {
    serviceStatus.value = await window.api.agentStop()
    providerStatus.value = null
    ElMessage.success('本地 Agent 已停止')
  } finally {
    loading.value = false
  }
}

const addEvent = (type: string, data: unknown) => {
  const rawPreview = typeof data === 'string' ? data : JSON.stringify(data)
  const preview =
    rawPreview.length > maxEventPreviewLength
      ? `${rawPreview.slice(0, maxEventPreviewLength)}...`
      : rawPreview

  const lastEvent = events.value[events.value.length - 1]
  if (type === 'model.delta' && lastEvent?.type === 'model.delta') {
    lastEvent.count = (lastEvent.count || 1) + 1
    lastEvent.preview = preview
    return
  }

  events.value.push({
    type,
    preview
  })

  if (events.value.length > maxEventCount) {
    events.value.splice(0, events.value.length - maxEventCount)
  }
}

const sendRun = async () => {
  if (!message.value.trim()) {
    ElMessage.warning('请输入消息')
    return
  }

  running.value = true
  responseText.value = ''
  events.value = []
  pendingApprovals.value = []
  usedToolCall.value = false
  showNoToolWarning.value = false

  try {
    const createData = assertAgentResult<{ runId?: string }>(
      await window.api.agentCreateRun({
        message: message.value,
        tools: [
          ...(useEchoTool.value ? ['system_echo'] : []),
          ...(useFileTools.value
            ? ['file_stat', 'ls', 'file_search', 'read_file', 'write_file', 'edit_file']
            : [])
        ]
      })
    )
    const runId = createData?.runId
    if (!runId) {
      throw new Error('创建 run 失败')
    }

    addEvent('run.created', { runId })
    await consumeEvents(runId)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '发送失败')
  } finally {
    running.value = false
  }
}

const consumeEvents = async (runId: string) => {
  let buffer = ''
  let streamError = ''
  const streamId = `local-agent-test-${runId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  const processChunk = async (chunk: string) => {
    buffer += chunk
    const blocks = buffer.split(/\r?\n\r?\n/)
    buffer = blocks.pop() || ''

    for (const block of blocks) {
      const lines = block.split(/\r?\n/)
      const eventLine = lines.find((line) => line.startsWith('event:'))
      const dataLines = lines.filter((line) => line.startsWith('data:'))
      if (!eventLine || !dataLines.length) continue

      const type = eventLine.replace(/^event:\s*/, '')
      const data = JSON.parse(dataLines.map((line) => line.replace(/^data:\s?/, '')).join('\n'))
      addEvent(type, data)
      handleAgentEvent(type, data)

      if (type === 'model.delta' && data.content) {
        responseText.value += data.content
      }

      if (type === 'run.completed' || type === 'run.failed' || type === 'run.cancelled') {
        await window.api.agentCloseRunEvents(streamId)
        return true
      }
    }
    return false
  }

  await new Promise<void>((resolve, reject) => {
    const disposers: Array<() => void> = []
    let finished = false
    let processing = Promise.resolve()
    const cleanup = () => disposers.splice(0).forEach((dispose) => dispose())
    const finish = () => {
      if (finished) return
      finished = true
      cleanup()
      resolve()
    }
    const fail = (error: unknown) => {
      if (finished) return
      finished = true
      cleanup()
      reject(error)
    }
    const enqueue = (task: () => Promise<void>) => {
      processing = processing.then(task)
      void processing.catch(fail)
    }
    disposers.push(
      window.api.onAgentRunEventsChunk((payload) => {
        if (payload.streamId !== streamId) return
        enqueue(async () => {
          if (await processChunk(payload.chunk)) finish()
        })
      }),
      window.api.onAgentRunEventsDone((payload) => {
        if (payload.streamId !== streamId) return
        void processing.then(finish, fail)
      }),
      window.api.onAgentRunEventsError((payload) => {
        if (payload.streamId !== streamId) return
        streamError = normalizeAgentError(payload)
        void processing.then(finish, fail)
      })
    )
    window.api.agentOpenRunEvents(runId, streamId).then((result) => {
      if (!result.success) {
        streamError = normalizeAgentError(result)
        void processing.then(finish, fail)
      }
    }, fail)
  })

  if (streamError) throw new Error(streamError)
}

const handleAgentEvent = (type: string, data: Record<string, any>) => {
  if (type === 'tool.call') {
    usedToolCall.value = true
    showNoToolWarning.value = false
    return
  }

  if (type === 'tool.approval.required') {
    pendingApprovals.value.push({
      approvalId: data.approvalId,
      callId: data.callId,
      name: data.name,
      risk: data.risk,
      preview: JSON.stringify(data.args)
    })
    return
  }

  if (type === 'tool.approval.resolved') {
    pendingApprovals.value = pendingApprovals.value.filter(
      (approval) => approval.approvalId !== data.approvalId
    )
    return
  }

  if (type === 'run.completed' && !usedToolCall.value && looksLikeToolTask(message.value)) {
    showNoToolWarning.value = true
  }
}

const looksLikeToolTask = (value: string) => {
  return /文件|目录|读取|写入|搜索|列出|sandbox|file|list|search|read|write/i.test(value)
}

const resolveApproval = async (approvalId: string, approved: boolean) => {
  const approval = pendingApprovals.value.find((item) => item.approvalId === approvalId)
  if (approval) approval.resolving = true

  try {
    assertAgentResult(await window.api.agentResolveApproval(approvalId, approved))
  } catch (error) {
    if (approval) approval.resolving = false
    ElMessage.error(error instanceof Error ? error.message : '审批处理失败')
  }
}

const callTool = async (name: string, args: Record<string, unknown>) => {
  const data = assertAgentResult<Record<string, any>>(
    (await window.api.agentCallTool(name, args)) as {
      success?: boolean
      data?: Record<string, any>
      error?: string
      status?: number
    }
  )
  addEvent(`manual.${name}`, data)
  return data
}

const callFileRead = async () => {
  try {
    const data = await callTool('read_file', { path: filePath.value })
    fileContent.value = data.content || ''
    ElMessage.success('读取成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '读取失败')
  }
}

const callFileStat = async () => {
  try {
    const data = await callTool('file_stat', { path: filePath.value || '.' })
    fileContent.value = JSON.stringify(data, null, 2)
    ElMessage.success('读取路径信息成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '读取路径信息失败')
  }
}

const callFileList = async () => {
  try {
    const data = await callTool('ls', { path: filePath.value || '.', depth: 2, limit: 80 })
    fileContent.value = JSON.stringify(data, null, 2)
    ElMessage.success('列出目录成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '列出目录失败')
  }
}

const callFileSearch = async () => {
  try {
    const data = await callTool('file_search', {
      path: '.',
      query: fileContent.value.trim() || filePath.value.trim(),
      mode: 'all',
      limit: 50
    })
    fileContent.value = JSON.stringify(data, null, 2)
    ElMessage.success('搜索成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '搜索失败')
  }
}

const callFileWrite = async () => {
  try {
    await callTool('write_file', { path: filePath.value, content: fileContent.value })
    ElMessage.success('写入成功')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '写入失败')
  }
}

const callFileEdit = async () => {
  try {
    await callTool('edit_file', {
      path: filePath.value,
      oldText: oldText.value,
      newText: newText.value
    })
    ElMessage.success('替换成功')
    await callFileRead()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '替换失败')
  }
}

onMounted(() => {
  void refreshStatus()
})
</script>

<style scoped lang="scss">
.local-agent-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow: auto;

  :deep(.el-card__body) {
    height: auto;
  }
}

.local-status-card,
.local-run-card,
.approval-panel-card,
.local-event-card,
.local-file-card {
  flex: none;
}

.status-band {
  display: flex;
  align-items: center;
  gap: 18px;
}

.status-item {
  display: flex;
  flex-direction: column;
  min-width: 180px;
  gap: 3px;

  .label,
  .muted {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  strong {
    color: var(--el-text-color-primary);
    font-size: 16px;
  }
}

.actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.run-panel {
  display: grid;
  grid-template-columns: minmax(320px, 38%) minmax(0, 1fr);
  min-height: 260px;
}

.input-panel,
.output-panel {
  min-width: 0;
}

.input-panel {
  border-right: 1px solid var(--el-border-color-lighter);
}

.input-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.tool-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
}

.panel-title {
  margin-bottom: 10px;
  color: var(--el-text-color-primary);
  font-size: 14px;
  font-weight: 600;
}

.response-box {
  min-height: 190px;
  white-space: pre-wrap;
  line-height: 1.7;
  color: var(--el-text-color-regular);
}

.tool-warning {
  margin-bottom: 10px;
}

.approval-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.approval-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--el-color-warning-light-7);
  border-radius: 6px;
  background: var(--el-color-warning-light-9);
}

.approval-main {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  flex: 1;
  gap: 10px;
  align-items: center;
  min-width: 0;

  strong {
    color: var(--el-text-color-primary);
    font-size: 13px;
  }

  span {
    color: var(--el-color-warning);
    font-size: 12px;
    font-weight: 600;
  }

  code {
    min-width: 0;
    overflow: hidden;
    color: var(--el-text-color-secondary);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.approval-actions {
  display: flex;
  gap: 8px;
}

.event-panel {
  display: flex;
  flex-direction: column;
  height: 220px;
  min-height: 0;
  overflow: hidden;
}

.event-scroll {
  flex: 1;
  min-height: 0;
}

.event-line {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 12px;
  padding: 7px 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 12px;
}

.event-type {
  min-width: 0;
  color: var(--el-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  em {
    margin-left: 6px;
    color: var(--el-text-color-placeholder);
    font-style: normal;
  }
}

.event-data {
  min-width: 0;
  overflow: hidden;
  color: var(--el-text-color-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-tool-panel {
  min-width: 0;
}

.file-grid,
.edit-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
}

.file-actions {
  display: flex;
  gap: 8px;
}

.edit-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 10px;
}
</style>
