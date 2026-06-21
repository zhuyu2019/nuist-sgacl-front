<template>
  <section class="process-panel panel-frame">
    <div class="mini-panel-header">
      <span>进程列表</span>
      <span v-if="loading" class="loading-text">刷新中...</span>
    </div>

    <div class="table-shell process-table">
      <table>
        <thead>
          <tr>
            <th>名称</th>
            <th>PID</th>
            <th>CPU %</th>
            <th>内存 %</th>
            <th>内存使用</th>
            <th>启动时间</th>
            <th>运行时长</th>
            <th>用户</th>
            <th>状态</th>
            <th class="action-column">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading && processRows.length === 0">
            <td colspan="10" class="table-empty">正在获取远程进程...</td>
          </tr>
          <tr v-else-if="!connected">
            <td colspan="10" class="table-empty">连接后显示远程进程</td>
          </tr>
          <tr v-else-if="processRows.length === 0">
            <td colspan="10" class="table-empty">暂无进程数据</td>
          </tr>
          <tr v-for="item in processRows" v-else :key="item.pid">
            <td class="process-name" :title="item.command">{{ item.name }}</td>
            <td>{{ item.pid }}</td>
            <td>
              <span :class="getUsageClass(item.cpuValue)">{{ item.cpu }}</span>
            </td>
            <td>
              <span :class="getUsageClass(item.memoryPercentValue)">
                {{ item.memoryPercent }}
              </span>
            </td>
            <td>{{ item.memory }}</td>
            <td>{{ item.startTime }}</td>
            <td>{{ item.elapsedTime }}</td>
            <td>{{ item.user }}</td>
            <td>
              <span class="process-state">{{ item.status }}</span>
            </td>
            <td class="action-cell">
              <el-dropdown
                trigger="click"
                size="small"
                :disabled="!connected || operatingPid === item.pid"
                @command="(signal: string) => emit('send-signal', item, signal)"
              >
                <button class="process-action-btn" title="发送信号">
                  <NuistSvgIcon icon="ri:pulse-line" />
                  <span>信号</span>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="TERM">SIGTERM 正常终止</el-dropdown-item>
                    <el-dropdown-item command="HUP">SIGHUP 挂起</el-dropdown-item>
                    <el-dropdown-item command="INT">SIGINT 中断</el-dropdown-item>
                    <el-dropdown-item command="QUIT">SIGQUIT 退出</el-dropdown-item>
                    <el-dropdown-item command="STOP">SIGSTOP 停止</el-dropdown-item>
                    <el-dropdown-item command="CONT">SIGCONT 继续</el-dropdown-item>
                    <el-dropdown-item command="KILL" divided> SIGKILL 强制终止 </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <button
                class="process-action-btn danger"
                title="终止进程"
                :disabled="!connected || operatingPid === item.pid"
                @click="emit('kill-process', item)"
              >
                <NuistSvgIcon
                  :icon="operatingPid === item.pid ? 'ri:loader-4-line' : 'ri:stop-circle-line'"
                  :class="{ spinning: operatingPid === item.pid }"
                />
                <span>终止</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshProcessListPanel' })

interface ProcessRow {
  name: string
  pid: string
  cpu: string
  cpuValue: number
  memoryPercent: string
  memoryPercentValue: number
  memory: string
  startTime: string
  elapsedTime: string
  user: string
  status: string
  command: string
}

interface Props {
  processRows: ProcessRow[]
  loading: boolean
  connected: boolean
  operatingPid: string
}

defineProps<Props>()

const emit = defineEmits<{
  'kill-process': [row: ProcessRow]
  'send-signal': [row: ProcessRow, signal: string]
}>()

const getUsageClass = (percent: number) => {
  if (percent >= 80) return 'usage-high'
  if (percent >= 50) return 'usage-medium'
  return 'usage-low'
}
</script>

<style scoped lang="scss">
.process-panel {
  grid-area: processes;
  display: flex;
  flex-direction: column;
}

.mini-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 2rem;
  flex-shrink: 0;
  gap: 0.5rem;
  padding: 0 0.625rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--text-primary);
  background: var(--toolbar-2);
  border-bottom: 1px solid var(--border-default);
}

.loading-text {
  font-size: 0.6875rem;
  font-weight: 400;
  color: var(--text-muted);
}

.table-shell {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

table {
  width: 100%;
  min-width: 50rem;
  border-collapse: collapse;
  font-size: 0.75rem;
}

th,
td {
  height: 2rem;
  padding: 0 0.625rem;
  color: var(--text-secondary);
  text-align: left;
  border-bottom: 1px solid var(--border-subtle);
}

.table-empty {
  height: 4.5rem;
  color: var(--text-muted);
  text-align: center;
}

th {
  position: sticky;
  top: 0;
  z-index: 1;
  font-weight: 500;
  color: var(--text-primary);
  background: var(--toolbar-2);
}

tbody tr:hover {
  background: var(--surface-1);
}

.process-name {
  max-width: 9rem;
  overflow: hidden;
  font-family: Consolas, monospace;
  color: var(--text-primary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usage-low {
  color: var(--accent-success);
}

.usage-medium {
  color: var(--accent-warning);
}

.usage-high {
  font-weight: 600;
  color: var(--accent-danger);
}

.process-state {
  display: inline-flex;
  align-items: center;
  height: 1.25rem;
  padding: 0 0.5rem;
  color: var(--text-secondary);
  background: var(--surface-2);
  border-radius: 0.25rem;
}

.action-column {
  position: sticky;
  right: 0;
  z-index: 3;
  width: 8.5rem;
  min-width: 8.5rem;
  text-align: center;
  background: var(--toolbar-2);
}

.action-cell {
  position: sticky;
  right: 0;
  z-index: 2;
  min-width: 8.5rem;
  text-align: center;
  vertical-align: middle;
  white-space: nowrap;
  background: var(--bg-panel);
  box-shadow: -1px 0 0 var(--border-subtle);
}

tbody tr:hover .action-cell {
  background: var(--surface-1);
}

.action-cell :deep(.el-dropdown) {
  margin-right: 0.375rem;
  vertical-align: middle;
}

.process-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.375rem;
  height: 1.5rem;
  gap: 0.25rem;
  padding: 0;
  font-size: 0.6875rem;
  line-height: 1;
  color: var(--accent-primary);
  vertical-align: middle;
  white-space: nowrap;
  cursor: pointer;
  background: var(--primary-bg);
  border: 1px solid var(--border-accent);
  border-radius: 0.25rem;
  transition:
    color 0.2s,
    background 0.2s,
    border-color 0.2s,
    opacity 0.2s;

  &:hover:not(:disabled) {
    background: var(--primary-bg-hover);
  }

  &.danger {
    color: var(--accent-danger);
    background: var(--danger-bg);
    border-color: color-mix(in srgb, var(--accent-danger) 36%, transparent);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  :deep(svg) {
    width: 0.75rem;
    height: 0.75rem;
    flex-shrink: 0;
  }

  span {
    display: inline-block;
    white-space: nowrap;
  }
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
