<template>
  <div class="port-forward-panel">
    <div class="port-toolbar">
      <div class="port-title">
        <NuistSvgIcon icon="ri:global-line" />
        <span>端口转发</span>
      </div>
      <button
        class="port-primary-btn"
        :disabled="!connected"
        title="添加端口转发"
        @click="openCreateDialog"
      >
        <NuistSvgIcon icon="ri:add-line" />
        <span>添加</span>
      </button>
    </div>

    <div class="port-table-shell">
      <div v-if="!connected" class="port-empty">
        <NuistSvgIcon icon="ri:link-unlink-m" />
        <span>连接后配置端口转发</span>
      </div>
      <div v-else-if="loading" class="port-empty">
        <NuistSvgIcon icon="ri:loader-4-line" class="spinning" />
        <span>正在读取转发规则...</span>
      </div>
      <div v-else-if="forwards.length === 0" class="port-empty">
        <NuistSvgIcon icon="ri:global-line" />
        <span>暂无端口转发规则</span>
        <button class="port-primary-btn small" @click="openCreateDialog">添加转发</button>
      </div>

      <table v-else>
        <thead>
          <tr>
            <th>名称</th>
            <th>类型</th>
            <th>监听地址</th>
            <th>目标地址</th>
            <th>连接</th>
            <th>流量</th>
            <th>状态</th>
            <th class="action-column">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in forwards" :key="item.id" :class="`row-${item.status}`">
            <td class="name-cell" :title="item.name || '--'">{{ item.name || '--' }}</td>
            <td>
              <span class="type-tag" :class="`type-${item.type}`">
                {{ getTypeLabel(item.type) }}
              </span>
            </td>
            <td class="mono">{{ item.bindAddr }}:{{ item.bindPort }}</td>
            <td class="mono">{{ item.remoteHost }}:{{ item.remotePort }}</td>
            <td class="mono">
              <span :class="{ active: item.activeConns > 0 }">{{ item.activeConns || 0 }}</span>
              <span class="muted">/{{ item.totalConns || 0 }}</span>
            </td>
            <td class="traffic">
              <span class="up">{{ formatBytes(item.bytesSent) }}</span>
              <span class="muted"> / </span>
              <span class="down">{{ formatBytes(item.bytesRecv) }}</span>
            </td>
            <td>
              <span class="status-tag" :class="`status-${item.status}`">
                {{ getStatusLabel(item.status) }}
              </span>
              <span v-if="item.error" class="error-text" :title="item.error">错误</span>
            </td>
            <td class="action-cell">
              <button
                v-if="item.status !== 'running'"
                class="row-action-btn success"
                title="启动"
                :disabled="operatingId === item.id"
                @click="startForward(item)"
              >
                <NuistSvgIcon icon="ri:play-fill" />
              </button>
              <button
                v-else
                class="row-action-btn warning"
                title="停止"
                :disabled="operatingId === item.id"
                @click="stopForward(item)"
              >
                <NuistSvgIcon icon="ri:pause-fill" />
              </button>
              <button
                class="row-action-btn"
                title="编辑"
                :disabled="item.status === 'running' || operatingId === item.id"
                @click="openEditDialog(item)"
              >
                <NuistSvgIcon icon="ri:edit-2-line" />
              </button>
              <button
                class="row-action-btn danger"
                title="删除"
                :disabled="operatingId === item.id"
                @click="removeForward(item)"
              >
                <NuistSvgIcon icon="ri:delete-bin-6-line" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="port-footer">
      <span>{{ forwards.length }} 条规则</span>
      <span>{{ runningCount }} 运行中</span>
    </div>

    <ElDialog
      v-model="dialogVisible"
      :title="editingId ? '编辑端口转发' : '添加端口转发'"
      width="560px"
      align-center
      append-to-body
      :close-on-click-modal="false"
    >
      <ElForm label-position="top" class="forward-form">
        <ElFormItem label="名称">
          <ElInput v-model="form.name" placeholder="例如：数据库、Web 服务、Redis" clearable />
        </ElFormItem>

        <ElFormItem label="转发类型" class="forward-type-item">
          <ElSegmented v-model="form.type" :options="forwardTypeOptions" block />
          <div class="form-hint">
            {{
              form.type === 'local'
                ? '本机监听端口，通过 SSH 访问远程内网服务。'
                : '远程服务器监听端口，把流量转回本机服务。'
            }}
          </div>
        </ElFormItem>

        <ElFormItem :label="form.type === 'local' ? '本地监听地址' : '远程开放地址'">
          <div class="forward-address-row">
            <ElInput
              v-model="form.bindAddr"
              :placeholder="form.type === 'local' ? '127.0.0.1' : '0.0.0.0'"
            />
            <ElInputNumber
              v-model="form.bindPort"
              :min="form.type === 'local' ? 0 : 1"
              :max="65535"
              :controls="false"
              placeholder="端口"
            />
          </div>
        </ElFormItem>

        <ElFormItem :label="form.type === 'local' ? '远程目标地址' : '本地服务地址'">
          <div class="forward-address-row">
            <ElInput v-model="form.remoteHost" placeholder="127.0.0.1" />
            <ElInputNumber
              v-model="form.remotePort"
              :min="1"
              :max="65535"
              :controls="false"
              placeholder="端口"
            />
          </div>
        </ElFormItem>
      </ElForm>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="dialogVisible = false">取消</ElButton>
          <ElButton type="primary" :loading="submitting" @click="submitForward">
            {{ submitting ? '保存中...' : editingId ? '保存' : '添加' }}
          </ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshPortForwardPanel' })

type ForwardType = 'local' | 'remote'
type ForwardStatus = 'running' | 'stopped' | 'error'

interface PortForward {
  id: string
  sessionId: string
  name: string
  type: ForwardType
  bindAddr: string
  bindPort: number
  remoteHost: string
  remotePort: number
  status: ForwardStatus
  error?: string
  createdAt: number
  activeConns: number
  totalConns: number
  bytesSent: number
  bytesRecv: number
}

interface Props {
  sessionId: string
  connected: boolean
}

const props = defineProps<Props>()

const loading = ref(false)
const dialogVisible = ref(false)
const submitting = ref(false)
const editingId = ref('')
const operatingId = ref('')
const forwards = ref<PortForward[]>([])
const form = reactive({
  name: '',
  type: 'local' as ForwardType,
  bindAddr: '127.0.0.1',
  bindPort: undefined as number | undefined,
  remoteHost: '127.0.0.1',
  remotePort: undefined as number | undefined
})
const forwardTypeOptions = [
  { label: '本地转发', value: 'local' },
  { label: '远程转发', value: 'remote' }
]

const runningCount = computed(
  () => forwards.value.filter((item) => item.status === 'running').length
)

watch(
  () => props.connected,
  (connected) => {
    if (connected) {
      void loadForwards()
    } else {
      forwards.value = []
      dialogVisible.value = false
    }
  },
  { immediate: true }
)

watch(
  () => form.type,
  (type) => {
    form.bindAddr = type === 'local' ? '127.0.0.1' : '0.0.0.0'
  }
)

const formatBytes = (bytes?: number) => {
  const value = Number.isFinite(bytes) ? Math.max(0, bytes || 0) : 0
  if (value === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${(value / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

const getTypeLabel = (type: ForwardType) => (type === 'local' ? '本地转发' : '远程转发')
const getStatusLabel = (status: ForwardStatus) =>
  ({ running: '运行中', stopped: '已停止', error: '错误' })[status] || status

const resetForm = () => {
  editingId.value = ''
  form.name = ''
  form.type = 'local'
  form.bindAddr = '127.0.0.1'
  form.bindPort = undefined
  form.remoteHost = '127.0.0.1'
  form.remotePort = undefined
}

const loadForwards = async () => {
  if (!props.sessionId) {
    forwards.value = []
    return
  }
  loading.value = true
  try {
    forwards.value = ((await window.api?.sshListPortForwards(props.sessionId)) ||
      []) as PortForward[]
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '端口转发加载失败'))
  } finally {
    loading.value = false
  }
}

const openCreateDialog = () => {
  if (!props.connected) return
  resetForm()
  dialogVisible.value = true
}

const openEditDialog = (item: PortForward) => {
  editingId.value = item.id
  form.name = item.name || ''
  form.type = item.type
  form.bindAddr = item.bindAddr
  form.bindPort = item.bindPort
  form.remoteHost = item.remoteHost
  form.remotePort = item.remotePort
  dialogVisible.value = true
}

const validateForm = () => {
  if (!props.sessionId) return '请先连接 SSH 会话'
  if (form.bindPort === undefined || form.bindPort === null) return '请填写监听端口'
  if (form.remotePort === undefined || form.remotePort === null) return '请填写目标端口'
  return ''
}

const submitForward = async () => {
  const message = validateForm()
  if (message) {
    ElMessage.warning(message)
    return
  }

  submitting.value = true
  try {
    if (editingId.value) {
      await window.api?.sshRemovePortForward(props.sessionId, editingId.value)
    }

    await window.api?.sshAddPortForward(props.sessionId, {
      name: form.name,
      type: form.type,
      bindAddr: form.bindAddr,
      bindPort: Number(form.bindPort),
      remoteHost: form.remoteHost,
      remotePort: Number(form.remotePort)
    })
    dialogVisible.value = false
    await loadForwards()
    ElMessage.success(editingId.value ? '转发规则已保存' : '转发规则已添加')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '保存失败'))
  } finally {
    submitting.value = false
  }
}

const startForward = async (item: PortForward) => {
  operatingId.value = item.id
  try {
    await window.api?.sshStartPortForward(props.sessionId, item.id)
    ElMessage.success('转发已启动')
    await loadForwards()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '启动失败'))
  } finally {
    operatingId.value = ''
  }
}

const stopForward = async (item: PortForward) => {
  operatingId.value = item.id
  try {
    await window.api?.sshStopPortForward(props.sessionId, item.id)
    ElMessage.success('转发已停止')
    await loadForwards()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '停止失败'))
  } finally {
    operatingId.value = ''
  }
}

const removeForward = async (item: PortForward) => {
  try {
    await ElMessageBox.confirm(`确定删除端口转发「${item.name || item.id}」吗？`, '删除端口转发', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning'
    })
    operatingId.value = item.id
    await window.api?.sshRemovePortForward(props.sessionId, item.id)
    ElMessage.success('转发已删除')
    await loadForwards()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error || '删除失败'))
  } finally {
    operatingId.value = ''
  }
}

const handleStatus = (payload: { sessionId: string; forwards: PortForward[] }) => {
  if (payload.sessionId !== props.sessionId) return
  forwards.value = payload.forwards || []
}

onMounted(() => {
  window.api?.onSshPortForwardStatus(handleStatus)
})

onUnmounted(() => {
  window.api?.removeSshPortForwardListeners()
})
</script>

<style scoped lang="scss">
.port-forward-panel {
  display: flex;
  flex: 1;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: var(--bg-panel);
}

.port-toolbar,
.port-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  border-bottom: 1px solid var(--border-default);
  background: var(--toolbar-3);
}

.port-toolbar {
  height: 2.25rem;
  padding: 0 0.625rem;
}

.port-footer {
  height: 1.75rem;
  padding: 0 0.75rem;
  font-size: 0.6875rem;
  color: var(--text-muted);
  border-top: 1px solid var(--border-default);
  border-bottom: none;
}

.port-title {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);

  :deep(svg) {
    width: 0.875rem;
    height: 0.875rem;
    color: var(--accent-primary);
  }
}

.port-primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  height: 1.625rem;
  padding: 0 0.625rem;
  font-size: 0.75rem;
  color: var(--accent-primary);
  cursor: pointer;
  background: var(--primary-bg);
  border: 1px solid var(--border-accent);
  border-radius: 0.25rem;

  &:hover:not(:disabled) {
    background: var(--primary-bg-hover);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  &.small {
    height: 1.5rem;
  }

  :deep(svg) {
    width: 0.8125rem;
    height: 0.8125rem;
  }
}

.port-table-shell {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.port-empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  padding: 1rem;
  font-size: 0.75rem;
  color: var(--text-muted);
  text-align: center;

  :deep(svg) {
    width: 1.75rem;
    height: 1.75rem;
    color: var(--text-disabled);
  }
}

table {
  width: 100%;
  min-width: 48rem;
  border-collapse: collapse;
  font-size: 0.75rem;
}

th,
td {
  height: 2rem;
  padding: 0 0.625rem;
  color: var(--text-secondary);
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid var(--border-subtle);
}

th {
  position: sticky;
  top: 0;
  z-index: 1;
  font-weight: 500;
  color: var(--text-primary);
  background: var(--toolbar-2);
}

tbody tr:hover td {
  background: var(--surface-1);
}

.row-running td {
  background: color-mix(in srgb, var(--success-bg) 45%, transparent);
}

.row-error td {
  background: color-mix(in srgb, var(--danger-bg) 58%, transparent);
}

.mono,
.traffic {
  font-family: Consolas, monospace;
  font-size: 0.6875rem;
}

.name-cell {
  max-width: 8rem;
  overflow: hidden;
  color: var(--text-primary);
  text-overflow: ellipsis;
}

.type-tag,
.status-tag {
  display: inline-flex;
  align-items: center;
  height: 1.25rem;
  padding: 0 0.5rem;
  font-size: 0.625rem;
  font-weight: 600;
  border-radius: 0.25rem;
}

.type-local {
  color: var(--accent-primary);
  background: var(--primary-bg);
}

.type-remote {
  color: var(--accent-warning);
  background: var(--warning-bg);
}

.status-running,
.active {
  color: var(--accent-success);
}

.status-running {
  background: var(--success-bg);
}

.status-stopped {
  color: var(--text-secondary);
  background: var(--surface-2);
}

.status-error,
.error-text {
  color: var(--accent-danger);
}

.status-error {
  background: var(--danger-bg);
}

.error-text {
  margin-left: 0.375rem;
  font-size: 0.625rem;
}

.muted {
  color: var(--text-muted);
}

.up {
  color: var(--accent-warning);
}

.down {
  color: var(--accent-primary);
}

.action-column {
  position: sticky;
  right: 0;
  z-index: 3;
  width: 7rem;
  min-width: 7rem;
  text-align: center;
  background: var(--toolbar-2);
}

.action-cell {
  position: sticky;
  right: 0;
  z-index: 2;
  min-width: 7rem;
  text-align: center;
  background: var(--bg-panel);
  box-shadow: -1px 0 0 var(--border-subtle);
}

tbody tr:hover .action-cell {
  background: var(--surface-1);
}

.row-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.375rem;
  height: 1.375rem;
  margin: 0 0.0625rem;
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

.forward-form {
  :deep(.el-form-item) {
    margin-bottom: 1.125rem;
  }

  :deep(.el-input-number) {
    width: 8.5rem;
  }

  :deep(.el-input-number .el-input__inner) {
    text-align: left;
  }

  :deep(.forward-type-item .el-form-item__content) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.625rem;
  }
}

.forward-address-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 8.5rem;
  gap: 0.5rem;
  width: 100%;
}

.form-hint {
  width: 100%;
  padding: 0.5rem 0.625rem;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--text-muted);
  background: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: 0.25rem;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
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
