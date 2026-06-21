<template>
  <section class="file-panel panel-frame">
    <div class="panel-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="panel-tab"
        :class="{ active: activeTab === tab.key }"
        @click="emit('update:active-tab', tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>
    <slot v-if="activeTab !== 'files'" :name="activeTab"></slot>
    <div v-if="activeTab === 'files'" class="file-toolbar">
      <button
        class="panel-icon-btn"
        title="返回上级"
        :disabled="!connected || loading || currentPath === '/'"
        @click="emit('go-parent')"
      >
        <NuistSvgIcon icon="ri:arrow-left-line" />
      </button>
      <input
        v-model="pathDraft"
        class="path-box"
        :disabled="!connected || loading"
        spellcheck="false"
        @keyup.enter="emitPathChange"
      />
      <button
        class="panel-icon-btn"
        title="刷新"
        :disabled="!connected || loading"
        @click="emit('refresh')"
      >
        <NuistSvgIcon icon="ri:refresh-line" />
      </button>
      <span class="toolbar-divider"></span>
      <button
        class="panel-icon-btn"
        title="新建文件夹"
        :disabled="!connected || loading || operating"
        @click="emit('create-directory')"
      >
        <NuistSvgIcon icon="ri:folder-add-line" />
      </button>
      <button
        class="panel-icon-btn"
        title="上传文件"
        :disabled="!connected || loading || operating"
        @click="emit('upload-files')"
      >
        <NuistSvgIcon icon="ri:upload-cloud-2-line" />
      </button>
    </div>
    <div
      v-if="activeTab === 'files'"
      class="table-shell"
      :class="{ 'drag-over': isDragOver && connected && !loading && !operating }"
      @dragenter.prevent="handleDragEnter"
      @dragover.prevent="handleDragOver"
      @dragleave.prevent="handleDragLeave"
      @drop.prevent="handleDrop"
    >
      <div v-if="operating" class="operation-mask">
        <NuistSvgIcon icon="ri:loader-4-line" class="state-icon spinning" />
        <span>{{ operationText || '正在处理文件...' }}</span>
      </div>

      <div v-if="isDragOver && connected && !loading && !operating" class="drop-mask">
        <NuistSvgIcon icon="ri:upload-cloud-2-line" />
        <span>松开上传到 {{ currentPath }}</span>
      </div>

      <div v-if="loading" class="state-box">
        <NuistSvgIcon icon="ri:loader-4-line" class="state-icon spinning" />
        <span>正在读取远程目录...</span>
      </div>

      <div v-else-if="error" class="state-box error">
        <NuistSvgIcon icon="ri:error-warning-line" class="state-icon" />
        <span>{{ error }}</span>
      </div>

      <div v-else-if="!connected" class="state-box">
        <NuistSvgIcon icon="ri:folder-lock-line" class="state-icon" />
        <span>连接后显示远程文件</span>
      </div>

      <div v-else-if="fileRows.length === 0" class="state-box">
        <NuistSvgIcon icon="ri:folder-open-line" class="state-icon" />
        <span>当前目录为空</span>
      </div>

      <table v-else>
        <thead>
          <tr>
            <th>名称</th>
            <th>大小</th>
            <th>修改时间</th>
            <th>权限</th>
            <th class="action-column">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in fileRows"
            :key="item.path"
            :class="{ clickable: item.isDirectory }"
            @dblclick="emit('open-directory', item)"
          >
            <td>
              <span class="file-name">
                <NuistSvgIcon :icon="item.icon" :class="{ file: !item.isDirectory }" />
                {{ item.name }}
              </span>
            </td>
            <td>{{ item.isDirectory ? '--' : item.sizeText }}</td>
            <td>{{ item.timeText }}</td>
            <td>{{ item.mode }}</td>
            <td class="action-cell">
              <span class="action-buttons">
                <button
                  class="row-action-btn"
                  title="下载"
                  :disabled="item.isDirectory || operating"
                  @click.stop="emit('download-file', item)"
                >
                  <NuistSvgIcon icon="ri:download-2-line" />
                </button>
                <button
                  class="row-action-btn"
                  title="重命名"
                  :disabled="operating"
                  @click.stop="emit('rename-file', item)"
                >
                  <NuistSvgIcon icon="ri:edit-2-line" />
                </button>
                <button
                  class="row-action-btn danger"
                  title="删除"
                  :disabled="operating"
                  @click.stop="emit('delete-file', item)"
                >
                  <NuistSvgIcon icon="ri:delete-bin-6-line" />
                </button>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistSshFileToolsPanel' })

interface FileRow {
  name: string
  path: string
  sizeText: string
  timeText: string
  mode: string
  icon: string
  isDirectory: boolean
  isSymbolicLink: boolean
}

interface Props {
  activeTab: string
  fileRows: FileRow[]
  currentPath: string
  loading: boolean
  error: string
  connected: boolean
  operating: boolean
  operationText: string
}

interface Emits {
  'update:active-tab': [tab: string]
  refresh: []
  'go-parent': []
  'open-directory': [row: FileRow]
  'change-path': [path: string]
  'create-directory': []
  'upload-files': []
  'upload-dropped-files': [files: File[]]
  'download-file': [row: FileRow]
  'rename-file': [row: FileRow]
  'delete-file': [row: FileRow]
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const pathDraft = ref(props.currentPath)
const isDragOver = ref(false)
let dragDepth = 0

const tabs = [
  { key: 'files', label: '文件管理' },
  { key: 'portForward', label: '端口转发' },
  { key: 'firewall', label: '防火墙' },
  { key: 'processGuard', label: '进程守护' }
]

watch(
  () => props.currentPath,
  (path) => {
    pathDraft.value = path
  }
)

const emitPathChange = () => {
  emit('change-path', pathDraft.value)
}

const canAcceptDrop = () => props.connected && !props.loading && !props.operating

const handleDragEnter = (event: DragEvent) => {
  if (!canAcceptDrop() || !event.dataTransfer?.types.includes('Files')) return
  dragDepth += 1
  isDragOver.value = true
}

const handleDragOver = (event: DragEvent) => {
  if (!canAcceptDrop() || !event.dataTransfer) return
  event.dataTransfer.dropEffect = 'copy'
  isDragOver.value = true
}

const handleDragLeave = () => {
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) {
    isDragOver.value = false
  }
}

const handleDrop = (event: DragEvent) => {
  dragDepth = 0
  isDragOver.value = false
  if (!canAcceptDrop()) return

  const files = Array.from(event.dataTransfer?.files || []).filter((file) => file.size >= 0)
  if (files.length > 0) {
    emit('upload-dropped-files', files)
  }
}
</script>

<style scoped lang="scss">
.file-panel {
  grid-area: files;
  display: flex;
  flex-direction: column;
}

.panel-tabs {
  display: flex;
  align-items: center;
  height: 2rem;
  flex-shrink: 0;
  gap: 0.125rem;
  padding: 0;
  background: var(--toolbar-2);
  border-bottom: 1px solid var(--border-default);
}

.panel-tab {
  height: 2rem;
  padding: 0 1rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  cursor: pointer;
  background: transparent;
  border: none;
  border-right: 1px solid var(--border-subtle);
  border-bottom: 2px solid transparent;

  &.active {
    color: var(--text-primary);
    background: var(--toolbar-4);
    border-bottom-color: var(--accent-primary);
  }
}

.file-toolbar {
  display: flex;
  align-items: center;
  height: 2.25rem;
  flex-shrink: 0;
  gap: 0.375rem;
  padding: 0 0.5rem;
  background: var(--toolbar-3);
  border-bottom: 1px solid var(--border-default);
}

.toolbar-divider {
  width: 1px;
  height: 1rem;
  flex-shrink: 0;
  background: var(--border-default);
}

.path-box {
  min-width: 0;
  flex: 1;
  height: 1.625rem;
  padding: 0 0.625rem;
  overflow: hidden;
  font-size: 0.75rem;
  line-height: 1.625rem;
  color: var(--text-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--bg-input);
  border: 1px solid var(--border-default);
  border-radius: 0.25rem;
  outline: none;

  &:focus {
    border-color: var(--accent-primary);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }
}

.table-shell {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;

  &.drag-over {
    outline: 2px dashed var(--accent-primary);
    outline-offset: -0.375rem;
  }
}

.state-box {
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

  &.error {
    color: var(--accent-danger);
  }
}

.operation-mask,
.drop-mask {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
  text-align: center;
  background: color-mix(in srgb, var(--bg-panel) 78%, transparent);
}

.drop-mask {
  z-index: 4;
  color: var(--accent-primary);
  background: color-mix(in srgb, var(--primary-bg) 70%, var(--bg-panel));
  pointer-events: none;

  :deep(svg) {
    width: 2rem;
    height: 2rem;
  }
}

.state-icon {
  width: 1.5rem;
  height: 1.5rem;
}

.spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

table {
  width: 100%;
  min-width: 28rem;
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

th {
  position: sticky;
  top: 0;
  z-index: 1;
  font-weight: 500;
  color: var(--text-primary);
  background: var(--toolbar-2);
}

.action-column {
  position: sticky;
  right: 0;
  z-index: 3;
  width: 6.5rem;
  min-width: 6.5rem;
  text-align: center;
  background: var(--toolbar-2);
}

tbody tr:hover {
  background: var(--surface-1);
}

tbody tr.clickable {
  cursor: pointer;
}

.file-name {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  color: var(--text-primary);

  :deep(svg) {
    width: 0.875rem;
    height: 0.875rem;
    color: var(--accent-warning);

    &.file {
      color: var(--primary-light);
    }
  }
}

.action-cell {
  position: sticky;
  right: 0;
  z-index: 2;
  min-width: 6.5rem;
  text-align: center;
  white-space: nowrap;
  background: var(--bg-panel);
  box-shadow: -1px 0 0 var(--border-subtle);
}

tbody tr:hover .action-cell {
  background: var(--surface-1);
}

.action-buttons {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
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
  transition:
    color 0.2s,
    background 0.2s,
    opacity 0.2s;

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
</style>
