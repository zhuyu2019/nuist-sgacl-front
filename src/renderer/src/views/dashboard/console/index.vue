<template>
  <div class="console-page nuist-full-height">
    <!-- 搜索区域 -->
    <ProjectSearch v-model="searchForm" @search="handleSearch" @reset="resetSearch" />

    <!-- 主体区域：左侧项目卡片 + 右侧终端 -->
    <div class="flex-1 min-h-0 flex gap-5 mt-3">
      <div class="project-sidebar flex-shrink-0">
        <ProjectTable :keyword="searchKeyword" @select="handleProjectSelect" />
      </div>

      <ElCard class="nuist-table-card h-full flex flex-col !mt-0" :body-style="{ display: 'flex', flexDirection: 'column', height: '100%' }">
        <template v-if="selectedProjectDir">
          <div class="flex-cb flex-shrink-0 pb-2">
            <div class="flex-wrap">
              <ElSpace wrap>
                <ElButton @click="() => addPane(selectedProjectId)" v-ripple>新建终端</ElButton>
              </ElSpace>
            </div>
            <div class="flex items-center gap-2">
              <ElButton size="small" @click="fitAll" v-if="panes.length > 0">重置布局</ElButton>
              <ElButton
                size="small"
                :type="opencodeState.status === 'running' ? 'success' : 'default'"
                @click="openCodeDrawer = true"
              >
                OpenCode
                <ElTag
                  :type="opencodeState.status === 'running' ? 'success' : 'info'"
                  size="small"
                  class="ml-1"
                >
                  {{ opencodeState.status === 'running' ? '运行中' : '已停止' }}
                </ElTag>
              </ElButton>
            </div>
          </div>

          <div class="flex-1 min-h-0 flex border-t border-[var(--nuist-card-border)]">
            <div class="flex-1 min-w-0 border-r border-[var(--nuist-card-border)] flex flex-col" style="max-width: 25%">
              <div class="flex-shrink-0 flex items-center px-3 border-b border-[var(--nuist-card-border)]" style="height: 40px">
                <span class="text-sm font-medium truncate text-[var(--nuist-gray-700)]">{{ projectDisplayName }}</span>
              </div>
              <div class="flex-1 min-h-0">
                <ProjectFileTree :directoryPath="selectedProjectDir" />
              </div>
            </div>

            <div class="flex-1 min-w-0 flex flex-col" style="max-width: 75%">
            <ElTabs
              v-model="activePaneId"
              type="card"
              class="terminal-tabs"
              :closable="panes.length > 1"
              @tab-remove="handleTabRemove"
              @tab-click="handleTabClick"
            >
              <ElTabPane
                v-for="pane in panes"
                :key="pane.id"
                :label="pane.title"
                :name="pane.id"
              />
            </ElTabs>

            <div class="flex-1 min-h-0 relative">
              <div v-if="panes.length === 0" class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400">
                <ElIcon :size="48" color="#909399"><Monitor /></ElIcon>
                <span class="text-sm">没有打开的终端</span>
              </div>
              <div
                v-for="pane in panes"
                :key="pane.id"
                v-show="pane.id === activePaneId"
                class="absolute inset-0"
              >
                <div :id="pane.containerId" class="xterm-pane h-full"></div>
              </div>
            </div>
          </div>
        </div>
        </template>
        <div v-else class="h-full flex items-center justify-center text-sm text-gray-400">
          请先选择项目
        </div>
      </ElCard>
    </div>

    <!-- OpenCode 面板 -->
    <ElDrawer v-model="openCodeDrawer" title="OpenCode 服务管理" size="400px" :close-on-click-modal="false">
      <div class="opencode-panel">
        <ElCard shadow="never" class="dark-card">
          <template #header><span>服务状态</span></template>
          <div class="status-grid">
            <div class="status-item"><span class="label">状态</span><ElTag :type="statusTagType" effect="dark">{{ statusText }}</ElTag></div>
            <div class="status-item"><span class="label">端口</span><span class="value">{{ opencodeState.port }}</span></div>
            <div class="status-item" v-if="opencodeState.pid"><span class="label">PID</span><span class="value">{{ opencodeState.pid }}</span></div>
          </div>
        </ElCard>
        <ElCard shadow="never" class="dark-card">
          <template #header><span>控制</span></template>
          <div class="control-row">
            <ElButton type="success" size="small" :loading="opencodeLoading" :disabled="opencodeState.status === 'running'" @click="opencodeStart">启动（端口 4096）</ElButton>
            <ElButton type="danger" size="small" :loading="opencodeLoading" :disabled="opencodeState.status !== 'running'" @click="opencodeStop">停止</ElButton>
          </div>
        </ElCard>
        <ElAlert v-if="opencodeState.error" :title="opencodeState.error" type="error" show-icon closable class="error-alert" />
        <ElCard shadow="never" class="dark-card">
          <template #header><div class="log-header"><span>日志</span><ElButton text size="small" @click="opencodeClearLogs">清除</ElButton></div></template>
          <div class="log-container" ref="logContainerRef">
            <div v-for="(log, idx) in opencodeState.logs" :key="idx" class="log-line">{{ log }}</div>
            <div v-if="opencodeState.logs.length === 0" class="log-empty">暂无日志</div>
          </div>
        </ElCard>
      </div>
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick, watch } from 'vue'
import { Monitor } from '@element-plus/icons-vue'
import '@xterm/xterm/css/xterm.css'
import { useTerminal } from './composables/useTerminal'
import { useConsoleState } from './composables/useConsoleState'
import { useOpenCode } from './composables/useOpenCode'
import ProjectTable from './modules/project-table.vue'
import ProjectSearch from './modules/project-search.vue'
import ProjectFileTree from './modules/project-file-tree.vue'

defineOptions({ name: 'Console' })

const terminal = useTerminal()
const { selectedProjectDir, selectedProjectId, searchKeyword } = useConsoleState()
const opencode = useOpenCode()
const { panes, activePaneId, addPane, removePane, fitAll, reattachPanes, switchProject } = terminal

onMounted(() => {
  reattachPanes()
})

onActivated(() => {
  reattachPanes()
})

let searchForm = reactive<Api.ProjectManage.ProjectSearchParams>({
  keyword: undefined,
  page: 1,
  pageSize: 50
})

const projectDisplayName = computed(() => {
  if (!selectedProjectDir.value) return ''
  return selectedProjectDir.value.replace(/\\/g, '/').replace(/\/+$/, '').split('/').pop() || ''
})

const handleSearch = (params: Api.ProjectManage.ProjectSearchParams) => {
  searchKeyword.value = params.keyword || ''
}

const resetSearch = () => {
  searchKeyword.value = ''
}

function handleProjectSelect(row: Api.ProjectManage.ProjectItem) {
  selectedProjectId.value = row.id
  if (row.directoryPath) {
    selectedProjectDir.value = row.directoryPath
    switchProject(row.id)
  }
}

function handleTabRemove(name: string | number) {
  removePane(String(name))
}

function handleTabClick() {
  nextTick(() => {
    const pane = panes.value.find((p) => p.id === activePaneId.value)
    if (pane) {
      try { pane.fitAddon?.fit() } catch { /* ignore */ }
    }
  })
}

const opencodeState = opencode.state.value
const opencodeLoading = opencode.loading

function opencodeStart() { opencode.start() }
function opencodeStop() { opencode.stop() }
function opencodeClearLogs() { opencode.clearLogs() }

const openCodeDrawer = ref(false)
const logContainerRef = ref<HTMLElement | null>(null)

const statusTagType = computed(() => {
  const s = opencode.state.value.status
  if (s === 'running') return 'success'
  if (s === 'starting') return 'warning'
  if (s === 'error') return 'danger'
  return 'info'
})

const statusText = computed(() => {
  const s = opencode.state.value.status
  if (s === 'running') return '运行中'
  if (s === 'starting') return '启动中...'
  if (s === 'error') return '错误'
  return '已停止'
})

watch(() => opencode.state.value.logs.length, () => {
  nextTick(() => { if (logContainerRef.value) logContainerRef.value.scrollTop = logContainerRef.value.scrollHeight }
  )
})

opencode.refreshStatus()
</script>

<style scoped>
.console-page {
  .project-sidebar {
    width: 630px;
  }

  .terminal-tabs {
    flex-shrink: 0;

    :deep(.el-tabs__header) {
      margin: 0;
    }

    :deep(.el-tabs__nav-wrap::after) {
      display: none;
    }

    :deep(.el-tabs__content) {
      overflow: hidden;
      height: 0;
      padding: 0;
    }
  }
}

.terminal-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-auto-rows: 1fr;
  gap: 12px;
  min-height: 0;
}

.terminal-pane {
  display: flex;
  flex-direction: column;
  background: #1a1b1e;
  border: 1px solid #2e2f33;
  border-radius: 8px;
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.terminal-pane:hover {
  border-color: #404145;
}

.pane-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 10px;
  background: linear-gradient(180deg, #232427, #1f2023);
  border-bottom: 1px solid #2a2b2e;
  flex-shrink: 0;
  height: 30px;
  user-select: none;
}

.pane-title {
  font-size: 12px;
  color: #9b9b9b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: 0.3px;
}

.pane-close {
  color: #666;
  padding: 0 2px;
  min-height: auto;
  border-radius: 4px;
  transition: all 0.15s;
}
.pane-close:hover {
  color: #e06c75;
  background: rgba(224, 108, 117, 0.12);
}

.xterm-pane {
  flex: 1;
  min-height: 0;
  height: 100%;
  position: relative;
}
.xterm-pane .xterm {
  height: 100%;
  padding: 8px 10px;
}
.xterm-pane .xterm-viewport {
  scrollbar-width: thin;
  scrollbar-color: #3a3b3e transparent;
}
.xterm-pane .xterm-viewport::-webkit-scrollbar {
  width: 6px;
}
.xterm-pane .xterm-viewport::-webkit-scrollbar-thumb {
  background: #3a3b3e;
  border-radius: 3px;
}
.xterm-pane .xterm-viewport::-webkit-scrollbar-thumb:hover {
  background: #4a4b4e;
}
.xterm-pane .xterm-viewport::-webkit-scrollbar-track {
  background: transparent;
}

.workbench-empty { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 200px; }

.opencode-panel { display: flex; flex-direction: column; gap: 12px; }
.dark-card { background: #1e1e1e; border: 1px solid #333; color: #d4d4d4; }
.status-grid { display: flex; flex-direction: column; gap: 8px; }
.status-item { display: flex; justify-content: space-between; align-items: center; }
.status-item .label { color: #888; font-size: 13px; }
.status-item .value { font-family: Consolas, monospace; font-size: 13px; }
.control-row { display: flex; gap: 8px; align-items: center; }
.error-alert { margin: 0; }
.log-header { display: flex; justify-content: space-between; align-items: center; }
.log-container { max-height: 300px; overflow-y: auto; font-family: Consolas, monospace; font-size: 12px; line-height: 1.5; background: #0d0d0d; padding: 8px; border-radius: 4px; }
.log-line { white-space: pre-wrap; word-break: break-all; color: #ccc; }
.log-empty { color: #666; text-align: center; padding: 20px; }
</style>
