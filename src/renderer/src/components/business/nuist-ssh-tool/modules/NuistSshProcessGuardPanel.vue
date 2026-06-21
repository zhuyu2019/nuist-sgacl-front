<template>
  <div class="process-guard-panel">
    <div class="guard-toolbar">
      <div class="guard-title">
        <NuistSvgIcon icon="ri:shield-user-line" />
        <span>进程守护</span>
        <span v-if="guardians.length > 0" class="guard-badge">{{ guardians.length }}</span>
      </div>
      <div class="guard-actions">
        <button
          class="guard-action-btn"
          :class="{ active: autoRefresh }"
          :disabled="!connected"
          title="自动刷新"
          @click="toggleAutoRefresh"
        >
          <NuistSvgIcon icon="ri:refresh-line" />
        </button>
        <button
          class="guard-action-btn primary"
          :disabled="!connected || operating"
          @click="openCreateDialog"
        >
          <NuistSvgIcon icon="ri:add-line" />
          <span>创建守护</span>
        </button>
        <button class="guard-action-btn" :disabled="!connected || loading" @click="loadGuardians">
          <NuistSvgIcon icon="ri:refresh-line" :class="{ spinning: loading }" />
          <span>刷新</span>
        </button>
      </div>
    </div>

    <div class="guard-content scroll-shell">
      <div v-if="!connected" class="guard-empty">
        <NuistSvgIcon icon="ri:shield-cross-line" />
        <span>连接后管理远程进程守护</span>
      </div>
      <div v-else-if="loading && guardians.length === 0" class="guard-empty">
        <NuistSvgIcon icon="ri:loader-4-line" class="spinning" />
        <span>正在检测守护进程...</span>
      </div>
      <div v-else-if="guardians.length === 0" class="guard-empty">
        <NuistSvgIcon icon="ri:shield-user-line" />
        <span>暂无守护进程</span>
        <small>创建守护进程可确保关键服务持续运行</small>
      </div>

      <div v-else class="guard-list">
        <article
          v-for="item in guardians"
          :key="item.id"
          class="guard-card"
          :class="`status-${item.status}`"
        >
          <div class="guard-card-header">
            <div class="guard-card-info">
              <strong :title="item.name">{{ item.name }}</strong>
              <span class="guard-status" :class="`status-${item.status}`">
                {{ statusLabel(item.status) }}
              </span>
            </div>
            <div class="guard-card-actions">
              <button
                v-if="item.status === 'running'"
                class="row-action-btn warning"
                title="停止"
                :disabled="operatingId === item.id"
                @click="stopGuardian(item)"
              >
                <NuistSvgIcon icon="ri:pause-fill" />
              </button>
              <button
                v-else
                class="row-action-btn success"
                title="启动"
                :disabled="operatingId === item.id"
                @click="startGuardian(item)"
              >
                <NuistSvgIcon icon="ri:play-fill" />
              </button>
              <button
                class="row-action-btn"
                title="重启"
                :disabled="operatingId === item.id"
                @click="restartGuardian(item)"
              >
                <NuistSvgIcon icon="ri:restart-line" />
              </button>
              <button
                class="row-action-btn"
                title="日志"
                :disabled="operatingId === item.id"
                @click="viewLogs(item)"
              >
                <NuistSvgIcon icon="ri:file-list-3-line" />
              </button>
              <button
                class="row-action-btn danger"
                title="删除"
                :disabled="operatingId === item.id"
                @click="deleteGuardian(item)"
              >
                <NuistSvgIcon icon="ri:delete-bin-6-line" />
              </button>
            </div>
          </div>
          <p class="guard-command" :title="item.command">{{ item.command || '--' }}</p>
          <div class="guard-meta">
            <span v-if="item.pid">PID {{ item.pid }}</span>
            <span>{{ item.autoRestart ? '自动重启' : '不自动重启' }}</span>
            <span v-if="item.restarts > 0" class="restart-count">重启 {{ item.restarts }} 次</span>
            <span v-if="item.workDir" :title="item.workDir">{{ item.workDir }}</span>
          </div>
        </article>
      </div>
    </div>

    <div class="guard-footer">
      <span v-if="autoRefresh" class="auto-badge">自动刷新</span>
      <span>{{ runningCount }} 运行 / {{ guardians.length }} 总计</span>
    </div>

    <ElDialog
      v-model="dialogVisible"
      title="创建守护进程"
      width="540px"
      align-center
      append-to-body
      :close-on-click-modal="false"
    >
      <ElForm label-position="top" class="guard-form">
        <ElFormItem label="名称">
          <ElInput v-model="form.name" placeholder="如 my-app、nginx-monitor" clearable />
        </ElFormItem>
        <ElFormItem label="启动命令">
          <ElInput
            v-model="form.command"
            class="mono-input"
            placeholder="如 python3 /opt/app/main.py"
            clearable
          />
        </ElFormItem>
        <ElFormItem label="工作目录">
          <ElInput
            v-model="form.workDir"
            class="mono-input"
            placeholder="留空默认 /tmp，建议填写绝对路径"
            clearable
          />
        </ElFormItem>
        <ElFormItem class="restart-form-item">
          <ElCheckbox v-model="form.autoRestart">异常退出自动重启（3 秒后重试）</ElCheckbox>
        </ElFormItem>
      </ElForm>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="dialogVisible = false">取消</ElButton>
          <ElButton type="primary" :loading="submitting" @click="submitGuardian">
            {{ submitting ? '创建中...' : '创建' }}
          </ElButton>
        </div>
      </template>
    </ElDialog>

    <ElDialog
      v-model="logDialogVisible"
      :title="`${logName || '守护进程'} - 运行日志`"
      width="760px"
      align-center
      append-to-body
    >
      <pre ref="logRef" class="log-content">{{ logContent || '暂无日志' }}</pre>
      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="logDialogVisible = false">关闭</ElButton>
          <ElButton type="primary" :loading="logLoading" @click="refreshLogs">刷新</ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshProcessGuardPanel' })

type GuardianStatus = 'running' | 'stopped' | 'failed' | 'unknown'

interface GuardianProcess {
  id: string
  name: string
  command: string
  workDir: string
  status: GuardianStatus
  pid: number
  autoRestart: boolean
  logPath: string
  createdAt: number
  restarts: number
}

interface Props {
  sessionId: string
  connected: boolean
}

const props = defineProps<Props>()

const loading = ref(false)
const submitting = ref(false)
const operatingId = ref('')
const autoRefresh = ref(false)
const dialogVisible = ref(false)
const logDialogVisible = ref(false)
const logLoading = ref(false)
const logName = ref('')
const logContent = ref('')
const logRef = ref<HTMLElement>()
const guardians = ref<GuardianProcess[]>([])
const form = reactive({
  name: '',
  command: '',
  workDir: '',
  autoRestart: true
})

let refreshTimer: number | null = null

const operating = computed(() => !!operatingId.value || submitting.value)
const runningCount = computed(
  () => guardians.value.filter((item) => item.status === 'running').length
)

watch(
  () => props.connected,
  (connected) => {
    if (connected) {
      void loadGuardians()
    } else {
      stopAutoRefresh()
      guardians.value = []
      dialogVisible.value = false
      logDialogVisible.value = false
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  stopAutoRefresh()
})

const loadGuardians = async () => {
  if (!props.sessionId) return
  loading.value = true
  try {
    guardians.value = ((await window.api?.sshListGuardians(props.sessionId)) ||
      []) as GuardianProcess[]
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '守护进程加载失败'))
  } finally {
    loading.value = false
  }
}

const openCreateDialog = () => {
  if (!props.connected) return
  form.name = ''
  form.command = ''
  form.workDir = ''
  form.autoRestart = true
  dialogVisible.value = true
}

const submitGuardian = async () => {
  if (!form.name.trim() || !form.command.trim()) {
    ElMessage.warning('请填写名称和启动命令')
    return
  }

  submitting.value = true
  try {
    await window.api?.sshCreateGuardian(props.sessionId, { ...form })
    ElMessage.success('守护进程已创建')
    dialogVisible.value = false
    await loadGuardians()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '创建守护进程失败'))
  } finally {
    submitting.value = false
  }
}

const runGuardianAction = async (
  item: GuardianProcess,
  text: string,
  action: () => Promise<unknown> | undefined
) => {
  operatingId.value = item.id
  try {
    await action()
    ElMessage.success(text)
    await loadGuardians()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || `${text}失败`))
  } finally {
    operatingId.value = ''
  }
}

const startGuardian = (item: GuardianProcess) => {
  void runGuardianAction(item, '守护进程已启动', () =>
    window.api?.sshStartGuardian(props.sessionId, item.name)
  )
}

const stopGuardian = async (item: GuardianProcess) => {
  try {
    await ElMessageBox.confirm(`确定停止守护进程「${item.name}」吗？`, '停止守护进程', {
      confirmButtonText: '停止',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await runGuardianAction(item, '守护进程已停止', () =>
      window.api?.sshStopGuardian(props.sessionId, item.name)
    )
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error || '停止失败'))
  }
}

const restartGuardian = (item: GuardianProcess) => {
  void runGuardianAction(item, '守护进程已重启', () =>
    window.api?.sshRestartGuardian(props.sessionId, item.name)
  )
}

const deleteGuardian = async (item: GuardianProcess) => {
  try {
    await ElMessageBox.confirm(
      `确定删除守护进程「${item.name}」吗？将停止服务并删除 systemd 配置。`,
      '删除守护进程',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    await runGuardianAction(item, '守护进程已删除', () =>
      window.api?.sshDeleteGuardian(props.sessionId, item.name)
    )
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error || '删除失败'))
  }
}

const viewLogs = async (item: GuardianProcess) => {
  logName.value = item.name
  logContent.value = ''
  logDialogVisible.value = true
  await refreshLogs()
}

const refreshLogs = async () => {
  if (!logName.value) return
  logLoading.value = true
  try {
    logContent.value =
      (await window.api?.sshGetGuardianLogs(props.sessionId, logName.value, 500)) || '暂无日志'
    await nextTick()
    if (logRef.value) {
      logRef.value.scrollTop = logRef.value.scrollHeight
    }
  } catch (error) {
    logContent.value = error instanceof Error ? error.message : String(error || '获取日志失败')
  } finally {
    logLoading.value = false
  }
}

const toggleAutoRefresh = () => {
  if (autoRefresh.value) {
    stopAutoRefresh()
    ElMessage.info('已关闭自动刷新')
  } else {
    autoRefresh.value = true
    refreshTimer = window.setInterval(() => {
      void loadGuardians()
    }, 5000)
    ElMessage.info('已开启自动刷新（5 秒）')
  }
}

const stopAutoRefresh = () => {
  if (refreshTimer) {
    window.clearInterval(refreshTimer)
    refreshTimer = null
  }
  autoRefresh.value = false
}

const statusLabel = (status: GuardianStatus) =>
  ({
    running: '运行中',
    stopped: '已停止',
    failed: '失败',
    unknown: '未知'
  })[status] || status
</script>

<style scoped lang="scss">
.process-guard-panel {
  display: flex;
  flex: 1;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: var(--bg-panel);
}

.guard-toolbar,
.guard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  background: var(--toolbar-3);
  border-bottom: 1px solid var(--border-default);
}

.guard-toolbar {
  height: 2.25rem;
  gap: 0.5rem;
  padding: 0 0.625rem;
}

.guard-footer {
  height: 1.75rem;
  padding: 0 0.75rem;
  font-size: 0.6875rem;
  color: var(--text-muted);
  border-top: 1px solid var(--border-default);
  border-bottom: none;
}

.guard-title,
.guard-actions {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.375rem;
}

.guard-title {
  overflow: hidden;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);

  :deep(svg) {
    width: 0.875rem;
    height: 0.875rem;
    color: var(--accent-primary);
  }
}

.guard-actions {
  flex-shrink: 0;
}

.guard-badge,
.auto-badge {
  padding: 0.125rem 0.5rem;
  font-size: 0.625rem;
  font-weight: 600;
  color: var(--accent-primary);
  background: var(--primary-bg);
  border-radius: 0.25rem;
}

.auto-badge {
  padding: 0.0625rem 0.375rem;
  font-size: 0.5625rem;
}

.guard-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3125rem;
  height: 1.625rem;
  padding: 0 0.625rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  cursor: pointer;
  background: var(--surface-1);
  border: 1px solid var(--border-default);
  border-radius: 0.25rem;

  &:hover:not(:disabled) {
    color: var(--text-primary);
    background: var(--surface-hover);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  &.primary,
  &.active {
    color: var(--accent-primary);
    background: var(--primary-bg);
    border-color: var(--border-accent);
  }

  :deep(svg) {
    width: 0.8125rem;
    height: 0.8125rem;
  }
}

.guard-content {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.guard-empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1rem;
  font-size: 0.75rem;
  color: var(--text-muted);
  text-align: center;

  small {
    font-size: 0.6875rem;
    color: var(--text-disabled);
  }

  :deep(svg) {
    width: 1.75rem;
    height: 1.75rem;
    color: var(--text-disabled);
  }
}

.guard-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.625rem;
}

.guard-card {
  min-width: 0;
  padding: 0.625rem;
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-left-width: 3px;
  border-radius: 0.375rem;

  &.status-running {
    border-left-color: var(--accent-success);
  }

  &.status-stopped,
  &.status-unknown {
    border-left-color: var(--text-muted);
  }

  &.status-failed {
    border-left-color: var(--accent-danger);
  }
}

.guard-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.guard-card-info {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.5rem;

  strong {
    overflow: hidden;
    font-size: 0.8125rem;
    color: var(--text-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.guard-card-actions {
  display: inline-flex;
  flex-shrink: 0;
  gap: 0.1875rem;
}

.guard-status {
  display: inline-flex;
  align-items: center;
  height: 1.25rem;
  padding: 0 0.5rem;
  font-size: 0.625rem;
  font-weight: 600;
  border-radius: 0.25rem;

  &.status-running {
    color: var(--accent-success);
    background: var(--success-bg);
  }

  &.status-stopped,
  &.status-unknown {
    color: var(--text-secondary);
    background: var(--surface-2);
  }

  &.status-failed {
    color: var(--accent-danger);
    background: var(--danger-bg);
  }
}

.guard-command {
  margin: 0.375rem 0 0.25rem;
  overflow: hidden;
  font-family: Consolas, monospace;
  font-size: 0.75rem;
  color: var(--text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.guard-meta {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: 0.375rem 0.5rem;
  font-family: Consolas, monospace;
  font-size: 0.625rem;
  color: var(--text-muted);

  span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .restart-count {
    color: var(--accent-warning);
  }
}

.row-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.375rem;
  height: 1.375rem;
  color: var(--text-muted);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 0.25rem;

  &:hover:not(:disabled) {
    color: var(--text-primary);
    background: var(--surface-hover);
  }

  &.success {
    color: var(--accent-success);
  }

  &.warning {
    color: var(--accent-warning);
  }

  &.danger:hover:not(:disabled) {
    color: var(--accent-danger);
    background: var(--danger-bg);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.35;
  }

  :deep(svg) {
    width: 0.8125rem;
    height: 0.8125rem;
  }
}

.guard-form {
  :deep(.el-form-item) {
    margin-bottom: 1rem;
  }

  .mono-input {
    :deep(.el-input__inner) {
      font-family: Consolas, monospace;
    }
  }
}

.restart-form-item {
  margin-bottom: 0 !important;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.log-content {
  max-height: 26rem;
  min-height: 16rem;
  padding: 0.75rem;
  margin: 0;
  overflow: auto;
  font-family: Consolas, monospace;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--text-secondary);
  white-space: pre-wrap;
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: 0.375rem;
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
