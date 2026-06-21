<template>
  <div class="firewall-panel">
    <div class="firewall-toolbar">
      <div class="toolbar-title">
        <NuistSvgIcon icon="ri:shield-keyhole-line" />
        <span>防火墙</span>
        <span
          v-if="firewallInfo.type !== 'unknown'"
          class="status-badge"
          :class="`status-${firewallInfo.status}`"
        >
          {{ firewallTypeName }} · {{ firewallStatusText }}
        </span>
      </div>
      <div class="toolbar-actions">
        <button
          v-if="firewallInfo.type !== 'unknown'"
          class="toolbar-action-btn"
          :class="firewallInfo.status === 'active' ? 'warning' : 'success'"
          :disabled="!connected || operating"
          @click="toggleFirewall"
        >
          {{ firewallInfo.status === 'active' ? '关闭防火墙' : '开启防火墙' }}
        </button>
        <button
          class="toolbar-action-btn primary"
          :disabled="!connected || firewallInfo.type === 'unknown' || operating"
          @click="openCreateDialog"
        >
          <NuistSvgIcon icon="ri:add-line" />
          <span>添加规则</span>
        </button>
        <button
          class="toolbar-action-btn"
          :disabled="!connected || loading"
          @click="() => loadFirewallInfo({ clearCommandResult: true })"
        >
          <NuistSvgIcon icon="ri:refresh-line" :class="{ spinning: loading }" />
          <span>刷新</span>
        </button>
      </div>
    </div>

    <div class="firewall-content table-shell">
      <div v-if="!connected" class="panel-empty">
        <NuistSvgIcon icon="ri:shield-cross-line" />
        <span>连接后检测远程防火墙</span>
      </div>
      <div v-else-if="loading && !hasLoaded" class="panel-empty">
        <NuistSvgIcon icon="ri:loader-4-line" class="spinning" />
        <span>正在检测防火墙...</span>
      </div>
      <div v-else-if="firewallInfo.type === 'unknown'" class="panel-empty">
        <NuistSvgIcon icon="ri:shield-keyhole-line" />
        <span>未检测到支持的防火墙</span>
        <small>支持 iptables / firewalld / ufw</small>
      </div>
      <div v-else class="firewall-body">
        <div v-if="firewallInfo.rules.length === 0" class="panel-empty inline">
          <NuistSvgIcon icon="ri:shield-check-line" />
          <span>暂无防火墙规则</span>
        </div>

        <table v-else>
          <thead>
            <tr>
              <th>#</th>
              <th>{{ firewallInfo.type === 'firewalld' ? '区域' : '方向' }}</th>
              <th>动作</th>
              <th>协议</th>
              <th>端口/服务</th>
              <th>来源</th>
              <th class="action-column">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rule in firewallInfo.rules" :key="`${rule.chain}-${rule.index}-${rule.raw}`">
              <td class="mono muted">{{ rule.index }}</td>
              <td>
                <span class="chain-tag">{{ chainLabel(rule.chain) }}</span>
              </td>
              <td>
                <span class="target-tag" :class="targetClass(rule.target)">
                  {{ targetLabel(rule.target) }}
                </span>
              </td>
              <td>{{ protocolLabel(rule.protocol) }}</td>
              <td class="mono">{{ rule.port || '-' }}</td>
              <td class="mono">{{ rule.source || '-' }}</td>
              <td class="action-cell">
                <button
                  class="row-action-btn danger"
                  title="删除规则"
                  :disabled="operating"
                  @click="deleteRule(rule)"
                >
                  <NuistSvgIcon icon="ri:delete-bin-6-line" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <details class="raw-section">
          <summary>查看原始输出</summary>
          <pre>{{ firewallInfo.rawOutput || '无' }}</pre>
        </details>
      </div>
    </div>

    <div class="command-bar">
      <ElInput
        v-model="customCommand"
        size="small"
        :disabled="!connected || firewallInfo.type === 'unknown' || commandRunning"
        placeholder="输入自定义防火墙命令，例如 ufw status numbered"
        @keyup.enter="runCustomCommand"
      />
      <ElButton
        size="small"
        :loading="commandRunning"
        :disabled="!customCommand.trim()"
        @click="runCustomCommand"
      >
        执行
      </ElButton>
    </div>

    <div class="firewall-footer">
      <span v-if="commandResult" :class="{ error: commandError }">{{ commandResult }}</span>
      <span v-else>{{ footerText }}</span>
    </div>

    <ElDialog
      v-model="dialogVisible"
      title="添加防火墙规则"
      width="520px"
      align-center
      append-to-body
      :close-on-click-modal="false"
    >
      <ElForm label-position="top" class="firewall-form">
        <ElFormItem v-if="firewallInfo.type === 'iptables'" label="方向">
          <ElSelect v-model="form.chain">
            <ElOption label="入站 (INPUT)" value="INPUT" />
            <ElOption label="出站 (OUTPUT)" value="OUTPUT" />
            <ElOption label="转发 (FORWARD)" value="FORWARD" />
          </ElSelect>
        </ElFormItem>

        <ElFormItem v-if="firewallInfo.type === 'firewalld'" label="区域">
          <ElSelect v-model="form.chain">
            <ElOption
              v-for="chain in firewallInfo.chains"
              :key="chain"
              :label="zoneLabel(chain)"
              :value="chain"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem v-if="firewallInfo.type !== 'firewalld'" label="动作">
          <ElSelect v-model="form.target">
            <ElOption label="允许" :value="firewallInfo.type === 'ufw' ? 'allow' : 'ACCEPT'" />
            <ElOption label="拒绝" :value="firewallInfo.type === 'ufw' ? 'deny' : 'DROP'" />
            <ElOption v-if="firewallInfo.type === 'iptables'" label="拒绝并响应" value="REJECT" />
          </ElSelect>
        </ElFormItem>

        <ElFormItem label="协议">
          <ElSelect v-model="form.protocol">
            <ElOption label="TCP" value="tcp" />
            <ElOption label="UDP" value="udp" />
            <ElOption label="TCP + UDP" value="tcp+udp" />
          </ElSelect>
        </ElFormItem>

        <ElFormItem label="端口/服务">
          <ElInput v-model="form.port" placeholder="如 22、80、443、8000-9000 或 ssh" />
        </ElFormItem>

        <ElFormItem label="来源地址">
          <ElInput v-model="form.source" placeholder="留空表示允许所有来源" />
        </ElFormItem>

        <ElFormItem v-if="firewallInfo.type === 'iptables'" label="备注">
          <ElInput v-model="form.comment" placeholder="可选，便于识别规则用途" />
        </ElFormItem>
      </ElForm>

      <template #footer>
        <div class="dialog-footer">
          <ElButton @click="dialogVisible = false">取消</ElButton>
          <ElButton type="primary" :loading="submitting" @click="submitRule">
            {{ submitting ? '添加中...' : '添加' }}
          </ElButton>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshFirewallPanel' })

type FirewallType = 'iptables' | 'firewalld' | 'ufw' | 'unknown'
type FirewallStatus = 'active' | 'inactive' | 'unknown' | 'error'

interface FirewallRule {
  index: number
  chain: string
  target: string
  protocol: string
  source: string
  dest: string
  port: string
  comment: string
  raw: string
}

interface FirewallInfo {
  type: FirewallType
  status: FirewallStatus
  rules: FirewallRule[]
  rawOutput: string
  chains: string[]
}

interface Props {
  sessionId: string
  connected: boolean
}

const props = defineProps<Props>()

const createEmptyInfo = (): FirewallInfo => ({
  type: 'unknown',
  status: 'unknown',
  rules: [],
  rawOutput: '',
  chains: []
})

const loading = ref(false)
const operating = ref(false)
const submitting = ref(false)
const commandRunning = ref(false)
const dialogVisible = ref(false)
const hasLoaded = ref(false)
const customCommand = ref('')
const commandResult = ref('')
const commandError = ref(false)
const firewallInfo = ref<FirewallInfo>(createEmptyInfo())
const form = reactive({
  chain: 'INPUT',
  target: 'ACCEPT',
  protocol: 'tcp',
  port: '',
  source: '',
  comment: ''
})

const firewallTypeName = computed(() => {
  const map: Record<FirewallType, string> = {
    iptables: 'iptables',
    firewalld: 'Firewalld',
    ufw: 'UFW',
    unknown: '未知'
  }
  return map[firewallInfo.value.type]
})

const firewallStatusText = computed(() => {
  const map: Record<FirewallStatus, string> = {
    active: '运行中',
    inactive: '已关闭',
    unknown: '未知',
    error: '异常'
  }
  return map[firewallInfo.value.status]
})

const footerText = computed(() => {
  if (!props.connected) return '未连接'
  if (firewallInfo.value.type === 'unknown') return '未检测到支持的防火墙'
  return `${firewallInfo.value.rules.length} 条规则`
})

watch(
  () => props.connected,
  (connected) => {
    if (connected) {
      void loadFirewallInfo({ clearCommandResult: true })
    } else {
      firewallInfo.value = createEmptyInfo()
      hasLoaded.value = false
      dialogVisible.value = false
    }
  },
  { immediate: true }
)

const loadFirewallInfo = async (options: { clearCommandResult?: boolean } = {}) => {
  if (!props.sessionId) return
  loading.value = true
  if (options.clearCommandResult) {
    commandResult.value = ''
    commandError.value = false
  }
  try {
    firewallInfo.value = ((await window.api?.sshGetFirewallInfo(props.sessionId)) ||
      createEmptyInfo()) as FirewallInfo
    hasLoaded.value = true
    if (firewallInfo.value.chains.length > 0) {
      form.chain = firewallInfo.value.chains[0]
    }
  } catch (error) {
    firewallInfo.value = {
      ...createEmptyInfo(),
      status: 'error',
      rawOutput: error instanceof Error ? error.message : String(error || '防火墙检测失败')
    }
    ElMessage.error(firewallInfo.value.rawOutput)
  } finally {
    loading.value = false
  }
}

const openCreateDialog = () => {
  if (!props.connected || firewallInfo.value.type === 'unknown') return
  form.chain =
    firewallInfo.value.type === 'firewalld' ? firewallInfo.value.chains[0] || 'public' : 'INPUT'
  form.target = firewallInfo.value.type === 'ufw' ? 'allow' : 'ACCEPT'
  form.protocol = 'tcp'
  form.port = ''
  form.source = ''
  form.comment = ''
  dialogVisible.value = true
}

const submitRule = async () => {
  if (!form.port.trim()) {
    ElMessage.warning('请填写端口或服务名称')
    return
  }

  submitting.value = true
  try {
    await window.api?.sshAddFirewallRule(props.sessionId, { ...form })
    ElMessage.success('防火墙规则已添加')
    dialogVisible.value = false
    await loadFirewallInfo({ clearCommandResult: true })
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error || '添加规则失败'))
  } finally {
    submitting.value = false
  }
}

const deleteRule = async (rule: FirewallRule) => {
  try {
    await ElMessageBox.confirm(
      `确定删除第 ${rule.index} 条规则吗？${chainLabel(rule.chain)} · ${targetLabel(rule.target)} · ${rule.port || '-'}`,
      '删除防火墙规则',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    operating.value = true
    await window.api?.sshDeleteFirewallRule(props.sessionId, {
      chain: rule.chain,
      index: rule.index,
      port: rule.port,
      protocol: rule.protocol
    })
    ElMessage.success('防火墙规则已删除')
    await loadFirewallInfo({ clearCommandResult: true })
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error || '删除规则失败'))
  } finally {
    operating.value = false
  }
}

const toggleFirewall = async () => {
  const enable = firewallInfo.value.status !== 'active'
  const action = enable ? '开启' : '关闭'
  try {
    await ElMessageBox.confirm(
      enable ? '开启后将按规则过滤网络流量。' : '关闭后所有网络流量将不受当前规则限制。',
      `${action}防火墙`,
      {
        confirmButtonText: action,
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    operating.value = true
    await window.api?.sshToggleFirewall(props.sessionId, enable)
    ElMessage.success(`防火墙已${action}`)
    await loadFirewallInfo({ clearCommandResult: true })
  } catch (error) {
    if (error === 'cancel' || error === 'close') return
    ElMessage.error(error instanceof Error ? error.message : String(error || `${action}失败`))
  } finally {
    operating.value = false
  }
}

const runCustomCommand = async () => {
  const command = customCommand.value.trim()
  if (!command) return

  commandRunning.value = true
  commandResult.value = ''
  commandError.value = false
  try {
    const result = await window.api?.sshRunFirewallCommand(props.sessionId, command)
    commandResult.value = result?.output || '执行成功（无输出）'
    customCommand.value = ''
    ElMessage.success('防火墙命令执行成功')
    await loadFirewallInfo()
  } catch (error) {
    commandError.value = true
    commandResult.value = error instanceof Error ? error.message : String(error || '命令执行失败')
    ElMessage.error('防火墙命令执行失败')
  } finally {
    commandRunning.value = false
  }
}

const targetLabel = (target: string) => {
  const map: Record<string, string> = {
    ACCEPT: '允许',
    allow: '允许',
    ALLOW: '允许',
    DROP: '拒绝',
    deny: '拒绝',
    DENY: '拒绝',
    REJECT: '拒绝(响应)'
  }
  return map[target] || target || '-'
}

const targetClass = (target: string) => {
  const normalized = String(target || '').toLowerCase()
  if (['accept', 'allow', 'allow in', 'allow out'].includes(normalized)) return 'allow'
  if (['drop', 'deny', 'deny in', 'deny out'].includes(normalized)) return 'deny'
  if (normalized.includes('reject')) return 'reject'
  return ''
}

const chainLabel = (chain: string) => {
  const map: Record<string, string> = {
    INPUT: '入站',
    OUTPUT: '出站',
    FORWARD: '转发',
    IN: '入站',
    OUT: '出站',
    public: '公共',
    trusted: '信任',
    drop: '丢弃',
    block: '阻塞',
    dmz: '隔离',
    home: '家庭',
    work: '工作',
    internal: '内部',
    external: '外部'
  }
  return map[chain] || chain || '-'
}

const protocolLabel = (protocol: string) => {
  const map: Record<string, string> = {
    tcp: 'TCP',
    udp: 'UDP',
    icmp: 'ICMP',
    all: '全部',
    service: '服务',
    'tcp+udp': 'TCP + UDP'
  }
  return map[protocol] || protocol || '-'
}

const zoneLabel = (zone: string) => {
  const text = chainLabel(zone)
  return text === zone ? zone : `${text} (${zone})`
}
</script>

<style scoped lang="scss">
.firewall-panel {
  display: flex;
  flex: 1;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: var(--bg-panel);
}

.firewall-toolbar,
.firewall-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  background: var(--toolbar-3);
  border-bottom: 1px solid var(--border-default);
}

.firewall-toolbar {
  height: 2.25rem;
  gap: 0.5rem;
  padding: 0 0.625rem;
}

.toolbar-title,
.toolbar-actions {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.375rem;
}

.toolbar-title {
  overflow: hidden;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);

  :deep(svg) {
    width: 0.875rem;
    height: 0.875rem;
    color: var(--accent-warning);
  }
}

.toolbar-actions {
  flex-shrink: 0;
}

.toolbar-action-btn {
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

  &.primary {
    color: var(--accent-primary);
    background: var(--primary-bg);
    border-color: var(--border-accent);
  }

  &.success {
    color: var(--accent-success);
    background: var(--success-bg);
  }

  &.warning {
    color: var(--accent-warning);
    background: var(--warning-bg);
  }

  :deep(svg) {
    width: 0.8125rem;
    height: 0.8125rem;
  }
}

.status-badge {
  max-width: 10rem;
  padding: 0.125rem 0.5rem;
  overflow: hidden;
  font-size: 0.625rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 0.25rem;

  &.status-active {
    color: var(--accent-success);
    background: var(--success-bg);
  }

  &.status-inactive,
  &.status-unknown {
    color: var(--text-secondary);
    background: var(--surface-2);
  }

  &.status-error {
    color: var(--accent-danger);
    background: var(--danger-bg);
  }
}

.firewall-content {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.firewall-body {
  min-height: 100%;
  padding: 0.625rem;
}

.panel-empty {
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

  &.inline {
    position: static;
    min-height: 8rem;
  }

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

table {
  width: 100%;
  min-width: 38rem;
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

.mono {
  font-family: Consolas, monospace;
  font-size: 0.6875rem;
}

.muted {
  color: var(--text-muted);
}

.chain-tag,
.target-tag {
  display: inline-flex;
  align-items: center;
  height: 1.25rem;
  padding: 0 0.5rem;
  font-size: 0.625rem;
  font-weight: 600;
  border-radius: 0.25rem;
}

.chain-tag {
  color: var(--accent-primary);
  background: var(--primary-bg);
}

.target-tag {
  color: var(--text-secondary);
  background: var(--surface-2);

  &.allow {
    color: var(--accent-success);
    background: var(--success-bg);
  }

  &.deny {
    color: var(--accent-danger);
    background: var(--danger-bg);
  }

  &.reject {
    color: var(--accent-warning);
    background: var(--warning-bg);
  }
}

.action-column {
  position: sticky;
  right: 0;
  z-index: 3;
  width: 4rem;
  min-width: 4rem;
  text-align: center;
  background: var(--toolbar-2);
}

.action-cell {
  position: sticky;
  right: 0;
  z-index: 2;
  min-width: 4rem;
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
  color: var(--text-muted);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 0.25rem;

  &:hover:not(:disabled) {
    color: var(--text-primary);
    background: var(--surface-hover);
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

.raw-section {
  margin-top: 0.625rem;
  overflow: hidden;
  border: 1px solid var(--border-subtle);
  border-radius: 0.375rem;

  summary {
    padding: 0.5rem 0.75rem;
    font-size: 0.75rem;
    color: var(--text-muted);
    cursor: pointer;
    background: var(--surface-1);
  }

  pre {
    max-height: 9rem;
    padding: 0.75rem;
    margin: 0;
    overflow: auto;
    font-family: Consolas, monospace;
    font-size: 0.6875rem;
    line-height: 1.5;
    color: var(--text-secondary);
    white-space: pre;
    background: var(--bg-input);
  }
}

.command-bar {
  display: flex;
  flex-shrink: 0;
  gap: 0.5rem;
  padding: 0.5rem 0.625rem;
  background: var(--toolbar-3);
  border-top: 1px solid var(--border-default);
}

.firewall-footer {
  height: 1.75rem;
  padding: 0 0.75rem;
  overflow: hidden;
  font-family: Consolas, monospace;
  font-size: 0.6875rem;
  color: var(--text-muted);
  border-top: 1px solid var(--border-default);
  border-bottom: none;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .error {
    color: var(--accent-danger);
  }
}

.firewall-form {
  :deep(.el-form-item) {
    margin-bottom: 1rem;
  }

  :deep(.el-select) {
    width: 100%;
  }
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
