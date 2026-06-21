<template>
  <div class="nuist-ssh-tool">
    <nuist-ssh-top-bar
      :active-title="activeTitle"
      :is-disconnected-tab="isDisconnectedTab"
      :tab-status-class="tabStatusClass"
      :has-session="!!sessionId"
      @new-connection="openConnectionDialog"
      @disconnect="handleDisconnect"
      @reconnect="handleReconnect"
    />

    <section class="ssh-workspace">
      <div class="workspace-top-row">
        <nuist-ssh-terminal-panel
          :status-text="statusText"
          :terminal-status-class="terminalStatusClass"
          :session-info-text="sessionInfoText"
          :is-terminal-ready="isTerminalReady"
          :connecting="connecting"
          :show-terminal-empty="showTerminalEmpty"
          :terminal-size="terminalSize"
          @terminal-mounted="handleTerminalMounted"
          @copy-selection="copySelection"
          @clear-terminal="clearTerminal"
          @reconnect="handleReconnect"
          @open-connection="openConnectionDialog"
        />

        <nuist-ssh-assistant-panel
          :session-id="sessionId"
          :connected="isConnected"
          :assistant-context-text="assistantContextText"
          :active-title="activeTitle"
          :current-path="filePath"
          :terminal-summary="terminalOutputSummary"
          :monitor-summary="assistantMonitorSummary"
          :process-summary="assistantProcessSummary"
        />
      </div>

      <div class="workspace-bottom-row">
        <nuist-ssh-resource-monitor-panel
          :monitor-charts="monitorCharts"
          :loading="monitorLoading"
          :error="monitorError"
          :connected="isConnected"
          @refresh="handleMonitorRefresh"
        />

        <nuist-ssh-file-tools-panel
          v-model:active-tab="fileToolsActiveTab"
          :file-rows="fileRows"
          :current-path="filePath"
          :loading="fileLoading"
          :error="fileError"
          :connected="isConnected"
          :operating="fileOperating"
          :operation-text="fileOperationText"
          @refresh="handleFileRefresh"
          @go-parent="handleFileGoParent"
          @open-directory="handleFileOpenDirectory"
          @change-path="handleFileChangePath"
          @create-directory="createDirectory"
          @upload-files="openLocalFilePicker"
          @upload-dropped-files="uploadFiles"
          @download-file="downloadFile"
          @rename-file="renameFile"
          @delete-file="deleteFile"
        >
          <template #portForward>
            <nuist-ssh-port-forward-panel :session-id="sessionId" :connected="isConnected" />
          </template>
          <template #firewall>
            <nuist-ssh-firewall-panel :session-id="sessionId" :connected="isConnected" />
          </template>
          <template #processGuard>
            <nuist-ssh-process-guard-panel :session-id="sessionId" :connected="isConnected" />
          </template>
        </nuist-ssh-file-tools-panel>

        <nuist-ssh-process-list-panel
          :process-rows="processRows"
          :loading="monitorLoading"
          :connected="isConnected"
          :operating-pid="monitorOperatingPid"
          @kill-process="handleKillProcess"
          @send-signal="handleSendProcessSignal"
        />
      </div>
    </section>

    <nuist-ssh-status-bar
      :terminal-status-class="terminalStatusClass"
      :bottom-status-text="bottomStatusText"
      :session-info-text="sessionInfoText"
      :is-terminal-ready="isTerminalReady"
      :has-session="!!sessionId"
      :can-save-connection="!!form.host && !!form.username"
      @clear-terminal="clearTerminal"
      @save-connection="() => saveConnectionRecord()"
      @disconnect="handleDisconnect"
    />

    <nuist-ssh-connection-dialog
      :visible="connectionDialogVisible"
      :form="form"
      :auth-type="authType"
      :is-connected="isConnected"
      :connecting="connecting"
      :testing="testing"
      :status="status"
      :status-text="statusText"
      :connections="connectionRecords"
      :connection-loading="connectionRecordsLoading"
      :selected-connection-id="selectedConnectionId"
      @update:visible="connectionDialogVisible = $event"
      @update:auth-type="authType = $event"
      @reset="resetForm"
      @test="handleTest"
      @connect="handleConnect"
      @disconnect="handleDisconnect"
      @refresh-connections="loadConnectionRecords"
      @select-connection="selectConnectionRecord"
      @save-connection="saveConnectionRecord"
      @delete-connection="deleteConnectionRecord"
    />

    <input
      ref="fileInputRef"
      class="hidden-file-input"
      type="file"
      multiple
      @change="handleLocalFileInput"
    />
  </div>
</template>

<script setup lang="ts">
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import NuistSshAssistantPanel from './modules/NuistSshAssistantPanel.vue'
import NuistSshConnectionDialog from './modules/NuistSshConnectionDialog.vue'
import NuistSshFileToolsPanel from './modules/NuistSshFileToolsPanel.vue'
import NuistSshFirewallPanel from './modules/NuistSshFirewallPanel.vue'
import NuistSshPortForwardPanel from './modules/NuistSshPortForwardPanel.vue'
import NuistSshProcessGuardPanel from './modules/NuistSshProcessGuardPanel.vue'
import NuistSshProcessListPanel from './modules/NuistSshProcessListPanel.vue'
import NuistSshResourceMonitorPanel from './modules/NuistSshResourceMonitorPanel.vue'
import NuistSshStatusBar from './modules/NuistSshStatusBar.vue'
import NuistSshTerminalPanel from './modules/NuistSshTerminalPanel.vue'
import NuistSshTopBar from './modules/NuistSshTopBar.vue'
import { useSshFileOperations } from './composables/useSshFileOperations'

defineOptions({ name: 'NuistSshTool' })

interface SshForm {
  name: string
  host: string
  port: number
  username: string
  password: string
  privateKey: string
  passphrase: string
  timeout: number
}

interface SshRemoteFile {
  name: string
  path: string
  size: number
  modifyTime: number
  mode: string
  isDirectory: boolean
  isSymbolicLink: boolean
}

interface SshFileRow extends SshRemoteFile {
  sizeText: string
  timeText: string
  icon: string
}

interface SshConnectionRecord {
  id: string
  name: string
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  timeout: number
  saved: boolean
  createdAt: string
  updatedAt: string
  lastConnectedAt?: string
}

interface SshMonitorProcess {
  pid: number
  name: string
  username: string
  cpuPercent: number
  memoryPercent: number
  memoryRss: number
  status: string
  startTime: string
  elapsedTime: string
  command: string
}

interface SshMonitorSnapshot {
  timestamp: number
  uptime: string
  cpu: {
    usagePercent: number
    cores: number
    load1: number
    load5: number
    load15: number
  }
  memory: {
    total: number
    used: number
    free: number
    available: number
    usedPercent: number
  }
  disk: {
    total: number
    used: number
    free: number
    usedPercent: number
    readBytes: number
    writeBytes: number
  }
  network: {
    rxBytes: number
    txBytes: number
  }
  processes: SshMonitorProcess[]
}

type SshStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'closed'

const terminalRef = ref<HTMLElement>()
const fileInputRef = ref<HTMLInputElement>()
const authType = ref<'password' | 'privateKey'>('password')
const status = ref<SshStatus>('idle')
const testing = ref(false)
const connecting = ref(false)
const connectionDialogVisible = ref(false)
const sessionId = ref('')
const sessionName = ref('')
const lastError = ref('')
const terminalReady = ref(false)
const filePath = ref('/')
const fileToolsActiveTab = ref('files')
const fileRows = ref<SshFileRow[]>([])
const fileLoading = ref(false)
const fileError = ref('')
const connectionRecords = ref<SshConnectionRecord[]>([])
const connectionRecordsLoading = ref(false)
const selectedConnectionId = ref('')
const monitorSnapshot = ref<SshMonitorSnapshot | null>(null)
const monitorLoading = ref(false)
const monitorError = ref('')
const monitorOperatingPid = ref('')
const previousMonitorSnapshot = ref<SshMonitorSnapshot | null>(null)
const monitorHistory = ref<
  Array<{
    timestamp: number
    diskRate: number
    networkRxRate: number
    networkTxRate: number
  }>
>([])
const terminalSize = reactive({ cols: 120, rows: 36 })
const terminalOutputChunks = ref<string[]>([])

let terminal: Terminal | null = null
let fitAddon: FitAddon | null = null
let resizeObserver: ResizeObserver | null = null
let resizeTimer: number | null = null
let fileRequestToken = 0
let monitorRequestToken = 0
let monitorTimer: number | null = null
const MAX_MONITOR_HISTORY = 20
const MAX_TERMINAL_CONTEXT_CHARS = 8000

const getCssVar = (name: string, fallback: string) => {
  if (typeof window === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

const createDefaultForm = (): SshForm => ({
  name: '',
  host: '',
  port: 22,
  username: '',
  password: '',
  privateKey: '',
  passphrase: '',
  timeout: 30
})

const form = reactive<SshForm>(createDefaultForm())

const isConnected = computed(() => status.value === 'connected' && !!sessionId.value)
const isTerminalReady = computed(() => terminalReady.value)
const showTerminalEmpty = computed(() => !terminalReady.value || status.value === 'idle')
const isDisconnectedTab = computed(() => ['closed', 'error'].includes(status.value))

const statusText = computed(() => {
  if (status.value === 'connecting') return '连接中'
  if (status.value === 'connected') return '已连接'
  if (status.value === 'error') return '错误'
  if (status.value === 'closed') return '已断开'
  return '空闲'
})

const bottomStatusText = computed(() => {
  if (isConnected.value) return '已连接'
  if (status.value === 'connecting') return '连接中'
  if (status.value === 'error') return '连接错误'
  return '未连接'
})

const terminalStatusClass = computed(() => {
  if (status.value === 'connected') return 'active'
  if (status.value === 'connecting') return 'starting'
  if (status.value === 'error') return 'error'
  if (status.value === 'closed') return 'disconnected'
  return 'idle'
})

const tabStatusClass = computed(() => {
  if (status.value === 'connected') return 'connected'
  if (status.value === 'connecting') return 'reconnecting'
  return 'disconnected'
})

const activeTitle = computed(() => {
  if (sessionName.value) return sessionName.value
  if (form.host) return `${form.username || 'user'}@${form.host}`
  return '新建连接'
})

const sessionInfoText = computed(() => {
  if (lastError.value) return lastError.value
  if (isConnected.value) return `${form.username}@${form.host}:${form.port}`
  if (form.host) return `${form.host}:${form.port}`
  return '未建立会话'
})

const assistantContextText = computed(() => {
  if (isConnected.value) return `当前会话为 ${form.username}@${form.host}:${form.port}。`
  if (form.host) return `已填写目标 ${form.host}:${form.port}，连接后可分析命令输出。`
  return '连接后这里会显示当前主机、认证方式和终端上下文。'
})

const terminalOutputSummary = computed(() => {
  const text = terminalOutputChunks.value.join('')
  return text.length > MAX_TERMINAL_CONTEXT_CHARS ? text.slice(-MAX_TERMINAL_CONTEXT_CHARS) : text
})

const assistantMonitorSummary = computed(() => {
  const snapshot = monitorSnapshot.value
  const latest = monitorHistory.value.at(-1)
  return {
    cpuUsage: snapshot?.cpu.usagePercent,
    memoryUsage: snapshot?.memory.usedPercent,
    diskUsage: snapshot?.disk.usedPercent,
    load1: snapshot?.cpu.load1,
    uptime: snapshot?.uptime,
    networkRxRate: latest?.networkRxRate,
    networkTxRate: latest?.networkTxRate
  }
})

const assistantProcessSummary = computed(() => processRows.value.slice(0, 8))

const buildConfig = () => ({
  name: form.name || `${form.username}@${form.host}`,
  host: form.host,
  port: form.port,
  username: form.username,
  password: authType.value === 'password' ? form.password : undefined,
  privateKey: authType.value === 'privateKey' ? form.privateKey : undefined,
  passphrase: authType.value === 'privateKey' ? form.passphrase : undefined,
  timeout: form.timeout,
  cols: terminalSize.cols,
  rows: terminalSize.rows
})

const formatPercent = (value?: number) => `${(Number.isFinite(value) ? value || 0 : 0).toFixed(1)}%`

const formatBytes = (bytes?: number) => {
  const value = Number.isFinite(bytes) ? Math.max(0, bytes || 0) : 0
  if (value === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${(value / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

const getMonitorRates = (current: SshMonitorSnapshot, previous: SshMonitorSnapshot | null) => {
  if (!previous || current.timestamp <= previous.timestamp) {
    return {
      diskRate: 0,
      networkRxRate: 0,
      networkTxRate: 0
    }
  }

  const seconds = (current.timestamp - previous.timestamp) / 1000
  const diskReadRate = (current.disk.readBytes - previous.disk.readBytes) / seconds
  const diskWriteRate = (current.disk.writeBytes - previous.disk.writeBytes) / seconds

  return {
    diskRate: Math.max(0, diskReadRate + diskWriteRate),
    networkRxRate: Math.max(0, (current.network.rxBytes - previous.network.rxBytes) / seconds),
    networkTxRate: Math.max(0, (current.network.txBytes - previous.network.txBytes) / seconds)
  }
}

const processRows = computed(() => {
  return (monitorSnapshot.value?.processes || []).map((process) => ({
    name: process.name,
    pid: String(process.pid || '--'),
    cpu: formatPercent(process.cpuPercent),
    cpuValue: process.cpuPercent,
    memoryPercent: formatPercent(process.memoryPercent),
    memoryPercentValue: process.memoryPercent,
    memory: formatBytes(process.memoryRss),
    startTime: process.startTime || '--',
    elapsedTime: process.elapsedTime || '--',
    user: process.username || '--',
    status: process.status || '--',
    command: process.command || process.name
  }))
})

const monitorCharts = computed(() => {
  const snapshot = monitorSnapshot.value
  const latest = monitorHistory.value.at(-1)

  return {
    cpu: {
      usagePercent: snapshot?.cpu.usagePercent || 0,
      cores: snapshot?.cpu.cores || 0,
      load1: snapshot?.cpu.load1 || 0,
      uptime: snapshot?.uptime || '--'
    },
    memory: {
      total: snapshot?.memory.total || 0,
      used: snapshot?.memory.used || 0,
      free: snapshot?.memory.free || 0,
      usedPercent: snapshot?.memory.usedPercent || 0
    },
    disk: {
      total: snapshot?.disk.total || 0,
      used: snapshot?.disk.used || 0,
      free: snapshot?.disk.free || 0,
      usedPercent: snapshot?.disk.usedPercent || 0,
      ioRate: latest?.diskRate || 0,
      history: monitorHistory.value.map((item) => item.diskRate)
    },
    network: {
      rxBytes: snapshot?.network.rxBytes || 0,
      txBytes: snapshot?.network.txBytes || 0,
      rxRate: latest?.networkRxRate || 0,
      txRate: latest?.networkTxRate || 0,
      rxHistory: monitorHistory.value.map((item) => item.networkRxRate),
      txHistory: monitorHistory.value.map((item) => item.networkTxRate)
    }
  }
})

const resetMonitorPanel = () => {
  monitorRequestToken += 1
  monitorSnapshot.value = null
  previousMonitorSnapshot.value = null
  monitorHistory.value = []
  monitorOperatingPid.value = ''
  monitorLoading.value = false
  monitorError.value = ''
  stopMonitorTimer()
}

const loadMonitorSnapshot = async () => {
  if (!sessionId.value) {
    resetMonitorPanel()
    return
  }

  const currentToken = ++monitorRequestToken
  monitorLoading.value = true
  monitorError.value = ''

  try {
    const snapshot = await window.api?.sshGetMonitorSnapshot(sessionId.value)
    if (currentToken !== monitorRequestToken || !snapshot) return
    const previousSnapshot = monitorSnapshot.value
    previousMonitorSnapshot.value = previousSnapshot
    monitorSnapshot.value = snapshot
    const rates = getMonitorRates(snapshot, previousSnapshot)
    monitorHistory.value = [
      ...monitorHistory.value,
      {
        timestamp: snapshot.timestamp,
        ...rates
      }
    ].slice(-MAX_MONITOR_HISTORY)
  } catch (error) {
    if (currentToken !== monitorRequestToken) return
    monitorError.value =
      error instanceof Error ? error.message : String(error || '资源监控加载失败')
  } finally {
    if (currentToken === monitorRequestToken) {
      monitorLoading.value = false
    }
  }
}

const startMonitorTimer = () => {
  stopMonitorTimer()
  monitorTimer = window.setInterval(() => {
    void loadMonitorSnapshot()
  }, 5000)
}

const stopMonitorTimer = () => {
  if (monitorTimer) {
    window.clearInterval(monitorTimer)
    monitorTimer = null
  }
}

const handleMonitorRefresh = () => {
  void loadMonitorSnapshot()
}

const handleKillProcess = async (row: { pid: string; name: string }) => {
  if (!sessionId.value) return
  const pid = Number(row.pid)
  if (!Number.isInteger(pid) || pid <= 0) {
    ElMessage.error('进程 PID 无效')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确定要终止进程「${row.name}」（PID ${row.pid}）吗？此操作不可恢复。`,
      '终止进程',
      {
        confirmButtonText: '终止',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    monitorOperatingPid.value = row.pid
    await window.api?.sshKillProcess(sessionId.value, pid)
    ElMessage.success('进程已终止')
    await loadMonitorSnapshot()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    const message = error instanceof Error ? error.message : String(error || '终止进程失败')
    ElMessage.error(message)
  } finally {
    if (monitorOperatingPid.value === row.pid) {
      monitorOperatingPid.value = ''
    }
  }
}

const handleSendProcessSignal = async (row: { pid: string; name: string }, signal: string) => {
  if (!sessionId.value) return
  const pid = Number(row.pid)
  const normalizedSignal = String(signal || '')
    .trim()
    .toUpperCase()
  if (!Number.isInteger(pid) || pid <= 0) {
    ElMessage.error('进程 PID 无效')
    return
  }

  try {
    if (normalizedSignal === 'KILL') {
      await ElMessageBox.confirm(
        `确定向进程「${row.name}」（PID ${row.pid}）发送 SIGKILL 吗？`,
        '发送进程信号',
        {
          confirmButtonText: '发送',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )
    }

    monitorOperatingPid.value = row.pid
    await window.api?.sshSendProcessSignal(sessionId.value, pid, normalizedSignal)
    ElMessage.success(`已发送 SIG${normalizedSignal}`)
    await loadMonitorSnapshot()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    const message = error instanceof Error ? error.message : String(error || '发送信号失败')
    ElMessage.error(message)
  } finally {
    if (monitorOperatingPid.value === row.pid) {
      monitorOperatingPid.value = ''
    }
  }
}

const loadConnectionRecords = async () => {
  connectionRecordsLoading.value = true
  try {
    connectionRecords.value = (await window.api?.sshListConnections()) || []
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || '连接记录加载失败')
    ElMessage.error(message)
  } finally {
    connectionRecordsLoading.value = false
  }
}

const selectConnectionRecord = (record: SshConnectionRecord) => {
  if (isConnected.value) return
  selectedConnectionId.value = record.id
  form.name = record.name
  form.host = record.host
  form.port = record.port
  form.username = record.username
  form.password = record.password || ''
  form.privateKey = record.privateKey || ''
  form.passphrase = record.passphrase || ''
  form.timeout = record.timeout || 30
  authType.value = record.privateKey ? 'privateKey' : 'password'
  lastError.value = ''
}

const saveConnectionRecord = async (id?: string) => {
  const target = id || selectedConnectionId.value

  try {
    if (target) {
      const savedRecord = await window.api?.sshSaveConnection(target)
      selectedConnectionId.value = savedRecord?.id || target
    } else {
      const savedRecord = await window.api?.sshSaveConnection(buildConfig())
      selectedConnectionId.value = savedRecord?.id || ''
    }
    await loadConnectionRecords()
    ElMessage.success('连接记录已保存')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || '保存失败')
    ElMessage.error(message)
  }
}

const deleteConnectionRecord = async (id: string) => {
  if (!id) return

  try {
    await ElMessageBox.confirm('确定删除这条连接记录吗？', '删除连接记录', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await window.api?.sshDeleteConnection(id)
    if (selectedConnectionId.value === id) {
      selectedConnectionId.value = ''
    }
    await loadConnectionRecords()
    ElMessage.success('连接记录已删除')
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    const message = error instanceof Error ? error.message : String(error || '删除失败')
    ElMessage.error(message)
  }
}

const normalizeRemotePath = (path: string) => {
  const trimmed = String(path || '').trim()
  if (!trimmed) return '/'
  const normalized = trimmed.replace(/\\/g, '/').replace(/\/+/g, '/')
  if (normalized === '/') return '/'
  return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized
}

const getParentPath = (path: string) => {
  const normalized = normalizeRemotePath(path)
  if (normalized === '/') return '/'
  const parent = normalized.slice(0, normalized.lastIndexOf('/'))
  return parent || '/'
}

const formatFileSize = (size: number) => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = Number.isFinite(size) ? Math.max(0, size) : 0
  let unitIndex = 0

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }

  return unitIndex === 0
    ? `${value} ${units[unitIndex]}`
    : `${value.toFixed(1)} ${units[unitIndex]}`
}

const formatFileTime = (timestamp: number) => {
  if (!timestamp) return '--'
  return new Date(timestamp).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

const toFileRow = (file: SshRemoteFile): SshFileRow => ({
  ...file,
  sizeText: formatFileSize(file.size),
  timeText: formatFileTime(file.modifyTime),
  icon: file.isDirectory ? 'ri:folder-3-fill' : file.isSymbolicLink ? 'ri:link' : 'ri:file-line'
})

const resetFilePanel = () => {
  fileRequestToken += 1
  filePath.value = '/'
  fileRows.value = []
  fileLoading.value = false
  fileError.value = ''
}

const loadDirectory = async (targetPath = filePath.value) => {
  if (!sessionId.value) {
    resetFilePanel()
    return
  }

  const normalizedPath = normalizeRemotePath(targetPath)
  const currentToken = ++fileRequestToken
  filePath.value = normalizedPath
  fileLoading.value = true
  fileError.value = ''

  try {
    const result = await window.api?.sshListDirectory(sessionId.value, normalizedPath)
    if (currentToken !== fileRequestToken) return
    fileRows.value = (result?.files || []).map(toFileRow)
  } catch (error) {
    if (currentToken !== fileRequestToken) return
    const message = error instanceof Error ? error.message : String(error || '目录加载失败')
    fileError.value = message
    fileRows.value = []
    ElMessage.error(message)
  } finally {
    if (currentToken === fileRequestToken) {
      fileLoading.value = false
    }
  }
}

const handleFileRefresh = () => {
  void loadDirectory(filePath.value)
}

const handleFileGoParent = () => {
  void loadDirectory(getParentPath(filePath.value))
}

const handleFileOpenDirectory = (row: { path: string; isDirectory: boolean }) => {
  if (!row.isDirectory) return
  void loadDirectory(row.path)
}

const handleFileChangePath = (path: string) => {
  void loadDirectory(path)
}

const {
  fileOperating,
  fileOperationText,
  createDirectory,
  uploadFiles,
  downloadFile,
  renameFile,
  deleteFile
} = useSshFileOperations({
  sessionId,
  currentPath: filePath,
  reloadDirectory: loadDirectory
})

const openLocalFilePicker = () => {
  if (!isConnected.value) {
    ElMessage.warning('请先连接 SSH 会话')
    return
  }
  fileInputRef.value?.click()
}

const handleLocalFileInput = (event: Event) => {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files || [])
  target.value = ''
  void uploadFiles(files)
}

const openConnectionDialog = () => {
  connectionDialogVisible.value = true
}

const validate = () => {
  const message = !form.host.trim()
    ? '请输入主机地址'
    : !Number.isInteger(Number(form.port)) || form.port < 1 || form.port > 65535
      ? '端口号必须在 1-65535 之间'
      : !form.username.trim()
        ? '请输入用户名'
        : authType.value === 'password' && !form.password
          ? '请输入密码'
          : authType.value === 'privateKey' && !form.privateKey.trim()
            ? '请输入私钥内容'
            : ''

  if (message) {
    lastError.value = message
    ElMessage.error(message)
    return false
  }

  return true
}

const handleTerminalMounted = (element: HTMLElement) => {
  terminalRef.value = element
  if (terminalReady.value) {
    scheduleFit()
  }
}

const initTerminal = async () => {
  if (terminal && terminalReady.value) return

  await nextTick()
  if (!terminalRef.value) {
    throw new Error('终端容器尚未就绪，请稍后重试')
  }

  terminal = new Terminal({
    fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
    fontSize: 14,
    cursorBlink: true,
    scrollback: 10000,
    convertEol: true,
    theme: {
      background: getCssVar('--ssh-terminal-bg', getCssVar('--default-box-color', '#ffffff')),
      foreground: getCssVar('--nuist-gray-900', '#323251'),
      cursor: getCssVar('--theme-color', '#409eff'),
      selectionBackground: getCssVar('--nuist-active-color', '#f2f4f5'),
      black: getCssVar('--nuist-gray-900', '#323251'),
      red: '#fc8181',
      green: '#48bb78',
      yellow: '#fbd38d',
      blue: getCssVar('--theme-color', '#409eff'),
      magenta: '#9f7aea',
      cyan: '#90cdf4',
      white: getCssVar('--default-box-color', '#ffffff')
    }
  })
  fitAddon = new FitAddon()
  terminal.loadAddon(fitAddon)
  terminal.open(terminalRef.value)
  terminalReady.value = true
  terminal.onData((data) => {
    if (sessionId.value) {
      void window.api?.sshWrite(sessionId.value, data)
    }
  })
  terminal.onResize(({ cols, rows }) => {
    terminalSize.cols = cols
    terminalSize.rows = rows
    if (sessionId.value) {
      void window.api?.sshResize(sessionId.value, cols, rows)
    }
  })

  resizeObserver = new ResizeObserver(() => scheduleFit())
  resizeObserver.observe(terminalRef.value)
  await nextTick()
  scheduleFit()
}

const scheduleFit = () => {
  if (resizeTimer) window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    if (!terminal || !fitAddon || !terminalRef.value) return
    if (!terminalRef.value.clientWidth || !terminalRef.value.clientHeight) return
    fitAddon.fit()
    terminalSize.cols = terminal.cols
    terminalSize.rows = terminal.rows
    if (sessionId.value) {
      void window.api?.sshResize(sessionId.value, terminal.cols, terminal.rows)
    }
  }, 60)
}

const writeLine = (text: string) => {
  terminal?.writeln(text)
}

const rememberTerminalOutput = (data: string) => {
  if (!data) return
  terminalOutputChunks.value.push(data)
  let totalLength = terminalOutputChunks.value.reduce((sum, item) => sum + item.length, 0)
  while (terminalOutputChunks.value.length > 1 && totalLength > MAX_TERMINAL_CONTEXT_CHARS) {
    totalLength -= terminalOutputChunks.value.shift()?.length || 0
  }
}

const resetForm = () => {
  if (isConnected.value) return
  Object.assign(form, createDefaultForm())
  authType.value = 'password'
  selectedConnectionId.value = ''
  sessionName.value = ''
  lastError.value = ''
  status.value = 'idle'
  terminal?.clear()
  terminalOutputChunks.value = []
  resetFilePanel()
  resetMonitorPanel()
}

const handleTest = async () => {
  if (!validate()) return

  try {
    testing.value = true
    lastError.value = ''
    const result = await window.api?.sshTestConnection(buildConfig())
    if (result?.success) {
      ElMessage.success('连接测试成功')
      return
    }
    const message = result?.error || '连接测试失败'
    lastError.value = message
    ElMessage.error(message)
  } finally {
    testing.value = false
  }
}

const handleConnect = async () => {
  if (!validate()) return

  try {
    await initTerminal()
    connecting.value = true
    status.value = 'connecting'
    lastError.value = ''
    terminal?.clear()
    terminalOutputChunks.value = []
    writeLine(`正在连接 ${form.username}@${form.host}:${form.port} ...`)
    const info = await window.api?.sshConnect(buildConfig())
    if (!info?.sessionId) throw new Error('SSH 会话创建失败')
    sessionId.value = info.sessionId
    sessionName.value = info.name
    status.value = 'connected'
    connectionDialogVisible.value = false
    writeLine('连接成功。')
    terminal?.focus()
    scheduleFit()
    void loadDirectory('/')
    void loadConnectionRecords()
    void loadMonitorSnapshot()
    startMonitorTimer()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || '连接失败')
    status.value = 'error'
    lastError.value = message
    writeLine(`连接失败：${message}`)
    ElMessage.error(message)
  } finally {
    connecting.value = false
  }
}

const handleDisconnect = async () => {
  if (sessionId.value) {
    await window.api?.sshDisconnect(sessionId.value)
  }
  sessionId.value = ''
  status.value = 'closed'
  resetFilePanel()
  resetMonitorPanel()
  terminalOutputChunks.value = []
  writeLine('已断开连接。')
}

const handleReconnect = async () => {
  if (sessionId.value) {
    await window.api?.sshDisconnect(sessionId.value)
    sessionId.value = ''
  }
  await handleConnect()
}

const clearTerminal = () => {
  terminal?.clear()
  terminal?.focus()
}

const copySelection = async () => {
  const text = terminal?.getSelection()
  if (!text) {
    ElMessage.info('请先选择终端内容')
    return
  }
  await navigator.clipboard.writeText(text)
  ElMessage.success('已复制选中内容')
}

const handleSshData = (payload: { sessionId: string; data: string }) => {
  if (payload.sessionId !== sessionId.value) return
  rememberTerminalOutput(payload.data)
  if (!terminal && terminalRef.value) {
    void initTerminal().then(() => terminal?.write(payload.data))
    return
  }
  terminal?.write(payload.data)
}

const handleSshError = (payload: { sessionId: string; error: string }) => {
  if (payload.sessionId !== sessionId.value) return
  status.value = 'error'
  lastError.value = payload.error
  writeLine(`\r\n${payload.error}`)
}

const handleSshClosed = (payload: { sessionId: string; reason: string }) => {
  if (payload.sessionId !== sessionId.value) return
  sessionId.value = ''
  status.value = 'closed'
  resetFilePanel()
  resetMonitorPanel()
  terminalOutputChunks.value = []
  writeLine(`\r\n${payload.reason}`)
}

onMounted(() => {
  window.api?.onSshData(handleSshData)
  window.api?.onSshError(handleSshError)
  window.api?.onSshClosed(handleSshClosed)
  void loadConnectionRecords()
})

onUnmounted(() => {
  if (sessionId.value) {
    void window.api?.sshDisconnect(sessionId.value)
  }
  window.api?.removeSshListeners()
  if (resizeTimer) window.clearTimeout(resizeTimer)
  stopMonitorTimer()
  resizeObserver?.disconnect()
  terminal?.dispose()
  terminalReady.value = false
  terminal = null
  fitAddon = null
})
</script>

<style scoped lang="scss">
.nuist-ssh-tool {
  --bg-app: var(--default-bg-color);
  --bg-panel: var(--default-box-color);
  --bg-panel-solid: var(--default-box-color);
  --bg-toolbar: var(--nuist-gray-100);
  --bg-input: var(--default-box-color);
  --bg-input-focus: var(--nuist-gray-100);
  --toolbar-1: var(--default-box-color);
  --toolbar-2: var(--nuist-gray-100);
  --toolbar-3: var(--default-box-color);
  --toolbar-4: var(--nuist-gray-200);
  --google-tab-active-bg: var(--el-color-primary-light-9);
  --bg-terminal: var(--ssh-terminal-bg, var(--default-box-color));
  --surface-hover: var(--nuist-hover-color);
  --surface-1: var(--nuist-gray-100);
  --surface-2: var(--nuist-gray-200);
  --text-primary: var(--nuist-gray-900);
  --text-secondary: var(--nuist-gray-700);
  --text-muted: var(--nuist-gray-500);
  --text-disabled: var(--nuist-gray-400);
  --text-on-accent: #ffffff;
  --accent-primary: var(--theme-color);
  --primary-light: var(--theme-color);
  --primary-bg: color-mix(in srgb, var(--theme-color) 12%, transparent);
  --primary-bg-hover: color-mix(in srgb, var(--theme-color) 18%, transparent);
  --accent-success: var(--el-color-success);
  --success-light: var(--el-color-success-light-3);
  --success-bg: var(--el-color-success-light-9);
  --accent-warning: var(--el-color-warning);
  --warning-light: var(--el-color-warning-light-3);
  --warning-bg: var(--el-color-warning-light-9);
  --accent-danger: var(--el-color-danger);
  --danger-bg: var(--el-color-danger-light-9);
  --border-subtle: var(--nuist-gray-200);
  --border-default: var(--nuist-gray-300);
  --border-strong: var(--nuist-gray-400);
  --border-accent: color-mix(in srgb, var(--theme-color) 42%, transparent);
  --scrollbar-thumb: var(--nuist-gray-400);
  --scrollbar-thumb-hover: var(--nuist-gray-500);
  --ssh-terminal-bg: var(--default-box-color);

  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  color: var(--text-primary);
  background: var(--bg-app);
}

.ssh-workspace {
  display: grid;
  grid-template-rows: minmax(0, 4fr) minmax(13.5rem, 3fr);
  flex: 1;
  min-height: 0;
  gap: 1px;
  overflow: hidden;
  background: var(--border-subtle);
}

.workspace-top-row {
  display: grid;
  grid-template-areas: 'terminal assistant';
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  min-height: 0;
  gap: 1px;
}

.workspace-bottom-row {
  display: grid;
  grid-template-areas: 'monitor files processes';
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) minmax(0, 3fr);
  min-height: 0;
  gap: 1px;
}

:deep(button),
:deep(input),
:deep(textarea) {
  font: inherit;
}

:deep(button) {
  user-select: none;
}

:deep(.panel-frame) {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--toolbar-3);
}

:deep(.panel-icon-btn),
:deep(.toolbar-btn),
:deep(.action-btn) {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 0.25rem;
  transition:
    color 0.2s,
    background 0.2s,
    opacity 0.2s;

  &:hover:not(:disabled) {
    color: var(--text-primary);
    background: var(--surface-hover);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.35;
  }
}

:deep(.panel-icon-btn) {
  width: 1.5rem;
  height: 1.5rem;
  flex-shrink: 0;

  svg {
    width: 0.8125rem;
    height: 0.8125rem;
  }
}

:deep(.table-shell),
:deep(.scroll-shell) {
  scrollbar-width: thin;
  scrollbar-color: var(--scrollbar-thumb) transparent;

  &::-webkit-scrollbar {
    width: 0.5rem;
    height: 0.25rem;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--scrollbar-thumb);
    border-radius: 0.25rem;
  }

  &::-webkit-scrollbar-thumb:hover {
    background: var(--scrollbar-thumb-hover);
  }
}

.hidden-file-input {
  display: none;
}

@media (max-width: 1180px) {
  .ssh-workspace {
    grid-template-rows: minmax(0, 4fr) minmax(12.5rem, 3fr);
  }
}
</style>
