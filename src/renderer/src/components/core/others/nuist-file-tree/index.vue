<template>
  <div class="nuist-file-tree h-full flex flex-col" @contextmenu.prevent="handleRootContextMenu">
    <div v-if="showHeader" class="file-tree-header flex-shrink-0">{{ resolvedHeaderText }}</div>

    <ElScrollbar v-if="rootPath" class="flex-1">
      <ElTree
        ref="treeRef"
        :data="rootNodes"
        :props="{ children: 'children', label: 'name', isLeaf: 'leaf' }"
        node-key="path"
        :load="loadChildNode"
        lazy
        highlight-current
        :indent="16"
        @node-click="handleNodeClick"
        @node-contextmenu="handleNodeContextMenu"
        @node-expand="(data) => expandedPaths.add(data.path)"
        @node-collapse="(data) => expandedPaths.delete(data.path)"
      >
        <template #default="{ node, data }">
          <span class="file-node">
            <NuistSvgIcon
              :icon="getNodeIcon(data, node.expanded)"
              class="file-icon"
              :class="getNodeIconClass(data)"
            />
            <ElInput
              v-if="editingPath === data.path"
              ref="editInputRef"
              v-model="editingName"
              size="small"
              class="rename-input"
              @keyup.enter="confirmRename"
              @blur="cancelRename"
              @keyup.escape="cancelRename"
              @click.stop
            />
            <span v-else class="file-label truncate">{{ data.name }}</span>
          </span>
        </template>
      </ElTree>
    </ElScrollbar>

    <div v-else class="flex-1 flex items-center justify-center text-sm text-gray-400">
      {{ emptyText }}
    </div>

    <NuistMenuRight ref="menuRef" :menu-items="contextMenuItems" @select="handleMenuSelect" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, reactive } from 'vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import NuistMenuRight from '../nuist-menu-right/index.vue'
import type { MenuItemType } from '../nuist-menu-right/index.vue'
import { listOpenCodeFiles, type OpenCodeFileItem } from '../nuist-opencode-ui/useOpenCodeAi'

interface Props {
  rootPath?: string
  showHeader?: boolean
  headerText?: string
  emptyText?: string
}

interface Emits {
  (e: 'node-click', node: FileNode): void
}

interface FileNode {
  name: string
  path: string
  isDirectory: boolean
  leaf: boolean
  absolute?: string
  extension?: string
  size?: number
  mtimeMs?: number
}

interface FileApiResult {
  success?: boolean
  error?: string
}

interface FileApi {
  readDirectory?: (dirPath: string) => Promise<FileNode[]>
  createFile?: (filePath: string) => Promise<FileApiResult>
  createDirectory?: (dirPath: string) => Promise<FileApiResult>
  renameFile?: (oldPath: string, newPath: string) => Promise<FileApiResult>
  deleteFile?: (filePath: string) => Promise<FileApiResult>
}

const props = withDefaults(defineProps<Props>(), {
  showHeader: true,
  headerText: '',
  emptyText: '请先选择目录'
})

const emit = defineEmits<Emits>()

const treeRef = ref()
const menuRef = ref<InstanceType<typeof NuistMenuRight>>()
const editInputRef = ref()

const rootNodes = ref<FileNode[]>([])
const contextNode = ref<FileNode | null>(null)
const expandedPaths = reactive(new Set<string>())
const editingPath = ref('')
const editingName = ref('')
const directoryCache = new Map<string, FileNode[]>()

const resolvedHeaderText = computed(() => {
  if (props.headerText) return props.headerText
  if (props.rootPath) {
    const parts = props.rootPath.replace(/\\/g, '/').split('/').filter(Boolean)
    return parts.pop() || '文件树'
  }
  return '文件树'
})

watch(
  () => props.rootPath,
  async (val) => {
    editingPath.value = ''
    contextNode.value = null
    expandedPaths.clear()
    directoryCache.clear()
    if (val) {
      rootNodes.value = await readDir(val)
    } else {
      rootNodes.value = []
    }
  },
  { immediate: true }
)

function getFileExt(name: string): string {
  const i = name.lastIndexOf('.')
  return i > 0 ? name.slice(i + 1).toLowerCase() : ''
}

const FILE_ICON_META: Record<string, { icon: string; className: string }> = {
  pdf: { icon: 'ri:file-pdf-2-line', className: 'file-icon-pdf' },
  zip: { icon: 'ri:file-zip-line', className: 'file-icon-archive' },
  rar: { icon: 'ri:file-zip-line', className: 'file-icon-archive' },
  '7z': { icon: 'ri:file-zip-line', className: 'file-icon-archive' },
  tar: { icon: 'ri:file-zip-line', className: 'file-icon-archive' },
  gz: { icon: 'ri:file-zip-line', className: 'file-icon-archive' },
  md: { icon: 'ri:markdown-line', className: 'file-icon-md' },
  txt: { icon: 'ri:file-text-line', className: 'file-icon-text' },
  log: { icon: 'ri:file-list-3-line', className: 'file-icon-text' },
  json: { icon: 'ri:file-json-line', className: 'file-icon-json' },
  xml: { icon: 'ri:code-box-line', className: 'file-icon-code' },
  yaml: { icon: 'ri:settings-3-line', className: 'file-icon-config' },
  yml: { icon: 'ri:settings-3-line', className: 'file-icon-config' },
  toml: { icon: 'ri:settings-3-line', className: 'file-icon-config' },
  jpg: { icon: 'ri:file-image-line', className: 'file-icon-image' },
  jpeg: { icon: 'ri:file-image-line', className: 'file-icon-image' },
  png: { icon: 'ri:file-image-line', className: 'file-icon-image' },
  gif: { icon: 'ri:file-image-line', className: 'file-icon-image' },
  webp: { icon: 'ri:file-image-line', className: 'file-icon-image' },
  svg: { icon: 'ri:image-line', className: 'file-icon-image' },
  ico: { icon: 'ri:image-line', className: 'file-icon-image' },
  bmp: { icon: 'ri:file-image-line', className: 'file-icon-image' },
  mp4: { icon: 'ri:file-video-line', className: 'file-icon-video' },
  avi: { icon: 'ri:file-video-line', className: 'file-icon-video' },
  mov: { icon: 'ri:file-video-line', className: 'file-icon-video' },
  mkv: { icon: 'ri:file-video-line', className: 'file-icon-video' },
  webm: { icon: 'ri:file-video-line', className: 'file-icon-video' },
  mp3: { icon: 'ri:file-music-line', className: 'file-icon-audio' },
  wav: { icon: 'ri:file-music-line', className: 'file-icon-audio' },
  flac: { icon: 'ri:file-music-line', className: 'file-icon-audio' },
  ogg: { icon: 'ri:file-music-line', className: 'file-icon-audio' },
  m4a: { icon: 'ri:file-music-line', className: 'file-icon-audio' },
  doc: { icon: 'ri:file-word-line', className: 'file-icon-doc' },
  docx: { icon: 'ri:file-word-line', className: 'file-icon-doc' },
  xls: { icon: 'ri:file-excel-line', className: 'file-icon-sheet' },
  xlsx: { icon: 'ri:file-excel-line', className: 'file-icon-sheet' },
  csv: { icon: 'ri:file-chart-line', className: 'file-icon-sheet' },
  ppt: { icon: 'ri:file-ppt-line', className: 'file-icon-ppt' },
  pptx: { icon: 'ri:file-ppt-line', className: 'file-icon-ppt' },
  html: { icon: 'ri:html5-line', className: 'file-icon-html' },
  css: { icon: 'ri:css3-line', className: 'file-icon-css' },
  scss: { icon: 'ri:code-s-slash-line', className: 'file-icon-style' },
  js: { icon: 'ri:javascript-line', className: 'file-icon-js' },
  ts: { icon: 'ri:code-s-slash-line', className: 'file-icon-ts' },
  jsx: { icon: 'ri:reactjs-line', className: 'file-icon-code' },
  tsx: { icon: 'ri:reactjs-line', className: 'file-icon-code' },
  vue: { icon: 'ri:vuejs-line', className: 'file-icon-vue' },
  py: { icon: 'ri:code-s-slash-line', className: 'file-icon-python' },
  java: { icon: 'ri:code-s-slash-line', className: 'file-icon-code' },
  cpp: { icon: 'ri:code-s-slash-line', className: 'file-icon-code' },
  c: { icon: 'ri:code-s-slash-line', className: 'file-icon-code' },
  h: { icon: 'ri:code-s-slash-line', className: 'file-icon-code' },
  hpp: { icon: 'ri:code-s-slash-line', className: 'file-icon-code' },
  cs: { icon: 'ri:code-s-slash-line', className: 'file-icon-code' },
  go: { icon: 'ri:code-s-slash-line', className: 'file-icon-go' },
  rs: { icon: 'ri:code-s-slash-line', className: 'file-icon-rust' },
  sh: { icon: 'ri:terminal-box-line', className: 'file-icon-shell' },
  bat: { icon: 'ri:terminal-box-line', className: 'file-icon-shell' },
  ps1: { icon: 'ri:terminal-box-line', className: 'file-icon-shell' },
  sql: { icon: 'ri:database-2-line', className: 'file-icon-sql' },
  exe: { icon: 'ri:file-settings-line', className: 'file-icon-binary' },
  dll: { icon: 'ri:file-settings-line', className: 'file-icon-binary' },
  cfg: { icon: 'ri:settings-3-line', className: 'file-icon-config' },
  conf: { icon: 'ri:settings-3-line', className: 'file-icon-config' },
  env: { icon: 'ri:settings-3-line', className: 'file-icon-config' }
}

function getFileMeta(name: string): { icon: string; className: string } {
  return (
    FILE_ICON_META[getFileExt(name)] || { icon: 'ri:file-line', className: 'file-icon-default' }
  )
}

function getNodeIcon(node: FileNode, expanded = false): string {
  if (node.isDirectory) return expanded ? 'ri:folder-open-line' : 'ri:folder-3-line'
  return getFileMeta(node.name).icon
}

function getNodeIconClass(node: FileNode): string {
  if (node.isDirectory) return 'file-icon-dir'
  return getFileMeta(node.name).className
}

function invalidateCache(dirPath: string): void {
  const normalized = dirPath.replace(/\\/g, '/').replace(/\/+$/, '')
  for (const key of directoryCache.keys()) {
    const current = key.replace(/\\/g, '/').replace(/\/+$/, '')
    if (current === normalized || current.startsWith(normalized + '/')) {
      directoryCache.delete(key)
    }
  }
}

function getFsPath(node: FileNode): string {
  return node.absolute || node.path
}

function toFileNode(item: OpenCodeFileItem): FileNode {
  const isDirectory = item.type === 'directory'
  return {
    name: item.name,
    path: item.path,
    absolute: item.absolute,
    isDirectory,
    leaf: !isDirectory,
    extension: isDirectory ? undefined : getFileExt(item.name)
  }
}

async function readDir(dirPath: string, force = false): Promise<FileNode[]> {
  if (props.rootPath) {
    const path = dirPath === props.rootPath ? '.' : dirPath
    const cacheKey = `opencode:${path}`
    if (!force && directoryCache.has(cacheKey)) return directoryCache.get(cacheKey) || []
    try {
      const nodes = (await listOpenCodeFiles(path, props.rootPath))
        .map(toFileNode)
        .sort((a, b) => {
          if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
          return a.name.localeCompare(b.name, 'zh-CN')
        })
      directoryCache.set(cacheKey, nodes)
      return nodes
    } catch {
      /* fallback to preload api below */
    }
  }

  const api = window.api as unknown as FileApi
  if (!api?.readDirectory) return []
  if (!force && directoryCache.has(dirPath)) return directoryCache.get(dirPath) || []
  try {
    const nodes = await api.readDirectory(dirPath)
    directoryCache.set(dirPath, nodes)
    return nodes
  } catch {
    return []
  }
}

function loadChildNode(
  node: { level: number; data: Partial<FileNode> },
  resolve: (data: FileNode[]) => void
): void {
  if (node.level === 0) {
    resolve([])
    return
  }
  if (!node.data.isDirectory || !node.data.path) {
    resolve([])
    return
  }
  readDir(node.data.path)
    .then(resolve)
    .catch(() => resolve([]))
}

function handleNodeClick(data: FileNode): void {
  emit('node-click', data)
}

function handleNodeContextMenu(evt: Event, data: FileNode): void {
  evt.preventDefault()
  evt.stopPropagation()
  contextNode.value = data
  nextTick(() => menuRef.value?.show(evt as MouseEvent))
}

function handleRootContextMenu(event: MouseEvent): void {
  contextNode.value = null
  nextTick(() => menuRef.value?.show(event))
}

const contextMenuItems = computed((): MenuItemType[] => {
  const items: MenuItemType[] = [{ key: 'newFile', label: '新建文件', icon: 'ri:file-add-line' }]

  if (!contextNode.value || contextNode.value.isDirectory) {
    items.push({ key: 'newFolder', label: '新建文件夹', icon: 'ri:folder-add-line' })
  }

  if (contextNode.value) {
    items.push({ key: 'rename', label: '重命名', icon: 'ri:edit-line', showLine: true })
    items.push({ key: 'delete', label: '删除', icon: 'ri:delete-bin-line' })
  }

  return items
})

function getParentPath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').replace(/\/+$/, '')
  const idx = normalized.lastIndexOf('/')
  if (idx <= 0) return filePath
  return filePath.slice(0, idx)
}

async function handleMenuSelect(item: MenuItemType): Promise<void> {
  const action = item.key
  const api = window.api as unknown as FileApi

  if (action === 'newFile') {
    const parentPath = contextNode.value
      ? contextNode.value.isDirectory
        ? getFsPath(contextNode.value)
        : getParentPath(getFsPath(contextNode.value))
      : props.rootPath || ''
    try {
      const { value: fileName, action: promptAction } = await ElMessageBox.prompt(
        '请输入文件名',
        '新建文件',
        {
          inputPlaceholder: '例如: index.html',
          inputPattern: /^[^\\/:*?"<>|]+$/,
          inputErrorMessage: '文件名包含非法字符'
        }
      )
      if (promptAction === 'cancel' || !fileName) return
      const fullPath = parentPath + '\\' + fileName
      const result = await api.createFile?.(fullPath)
      if (result?.success) {
        ElMessage.success('文件创建成功')
        refreshNode(parentPath)
      } else {
        ElMessage.error(result?.error || '创建失败')
      }
    } catch {
      /* ignore */
    }
    return
  }

  if (action === 'newFolder') {
    const parentPath = contextNode.value
      ? contextNode.value.isDirectory
        ? getFsPath(contextNode.value)
        : getParentPath(getFsPath(contextNode.value))
      : props.rootPath || ''
    try {
      const { value: folderName, action: promptAction } = await ElMessageBox.prompt(
        '请输入文件夹名称',
        '新建文件夹',
        {
          inputPlaceholder: '文件夹名称',
          inputPattern: /^[^\\/:*?"<>|]+$/,
          inputErrorMessage: '名称包含非法字符'
        }
      )
      if (promptAction === 'cancel' || !folderName) return
      const fullPath = parentPath + '\\' + folderName
      const result = await api.createDirectory?.(fullPath)
      if (result?.success) {
        ElMessage.success('文件夹创建成功')
        refreshNode(parentPath)
      } else {
        ElMessage.error(result?.error || '创建失败')
      }
    } catch {
      /* ignore */
    }
    return
  }

  if (action === 'rename' && contextNode.value) {
    editingPath.value = contextNode.value.path
    editingName.value = contextNode.value.name
    nextTick(() => {
      editInputRef.value?.focus()
    })
    return
  }

  if (action === 'delete' && contextNode.value) {
    const node = contextNode.value
    const isDir = node.isDirectory
    try {
      await ElMessageBox.confirm(
        isDir ? `确定删除文件夹"${node.name}"及其所有内容？` : `确定删除文件"${node.name}"？`,
        '确认删除',
        { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
      )
      const result = await api.deleteFile?.(getFsPath(node))
      if (result?.success) {
        ElMessage.success('删除成功')
        refreshNode(getParentPath(getFsPath(node)))
      } else {
        ElMessage.error(result?.error || '删除失败')
      }
    } catch {
      /* ignore */
    }
    return
  }
}

async function refreshNode(dirPath: string): Promise<void> {
  if (!dirPath) return
  invalidateCache(dirPath)
  invalidateCache(getParentPath(dirPath))
  if (dirPath === props.rootPath) {
    rootNodes.value = await readDir(dirPath, true)
    return
  }
  const tree = treeRef.value
  if (!tree) {
    rootNodes.value = await readDir(props.rootPath || '', true)
    return
  }
  const node = tree.getNode(dirPath)
  if (node && node.expanded) {
    node.loaded = false
    node.childNodes = []
    node.loadData()
  } else if (node) {
    node.loaded = false
    node.data.leaf = false
    node.isLeaf = false
  } else {
    rootNodes.value = await readDir(props.rootPath || '', true)
  }
}

async function confirmRename(): Promise<void> {
  if (!editingPath.value || !editingName.value || !contextNode.value) {
    cancelRename()
    return
  }
  const oldPath = editingPath.value
  const parentPath = getParentPath(getFsPath(contextNode.value))
  const newFullPath = parentPath + '\\' + editingName.value

  if (editingName.value === contextNode.value.name) {
    cancelRename()
    return
  }

  const api = window.api as unknown as FileApi
  const result = await api.renameFile?.(getFsPath(contextNode.value), newFullPath)
  if (result?.success) {
    ElMessage.success('重命名成功')
    cancelRename()
    refreshNode(parentPath)
  } else {
    ElMessage.error(result?.error || '重命名失败')
  }
}

function cancelRename(): void {
  editingPath.value = ''
  editingName.value = ''
}
</script>

<style scoped>
.nuist-file-tree {
  user-select: none;
  background: #fff;
}

.file-tree-header {
  height: 48px;
  font-size: 13px;
  font-weight: 600;
  padding: 0 14px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--nuist-gray-200);
  color: var(--nuist-gray-800);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-node {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
  padding-right: 8px;
}

.file-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.file-icon-dir {
  color: var(--el-color-warning);
}
.file-icon-pdf {
  color: #f44336;
}
.file-icon-archive {
  color: #ff9800;
}
.file-icon-md {
  color: #42a5f5;
}
.file-icon-text {
  color: #9e9e9e;
}
.file-icon-json {
  color: #f6a700;
}
.file-icon-code {
  color: #66bb6a;
}
.file-icon-html {
  color: #e44d26;
}
.file-icon-css {
  color: #1572b6;
}
.file-icon-style {
  color: #cf649a;
}
.file-icon-js {
  color: #d4a106;
}
.file-icon-ts {
  color: #3178c6;
}
.file-icon-vue {
  color: #42b883;
}
.file-icon-python {
  color: #3776ab;
}
.file-icon-go {
  color: #00add8;
}
.file-icon-rust {
  color: #9b4f30;
}
.file-icon-shell {
  color: #607d8b;
}
.file-icon-sql {
  color: #26a69a;
}
.file-icon-image {
  color: #4caf50;
}
.file-icon-video {
  color: #ab47bc;
}
.file-icon-audio {
  color: #ec407a;
}
.file-icon-doc {
  color: #1e88e5;
}
.file-icon-sheet {
  color: #43a047;
}
.file-icon-ppt {
  color: #fb8c00;
}
.file-icon-binary {
  color: #78909c;
}
.file-icon-config {
  color: #bdbdbd;
}
.file-icon-default {
  color: #90a4ae;
}

.file-label {
  font-size: 13px;
  color: var(--nuist-gray-700);
  line-height: 1.4;
}

.rename-input {
  flex: 1;
  min-width: 0;
}

:deep(.el-tree-node__content) {
  height: 32px;
  margin: 1px 8px;
  border-radius: 6px;
}

:deep(.el-tree-node__content:hover) {
  background: var(--nuist-gray-100);
}

:deep(.el-tree-node.is-current > .el-tree-node__content) {
  background: #f2f6ff;
  color: var(--el-color-primary);
}

:deep(.el-tree-node.is-current > .el-tree-node__content .file-label) {
  color: var(--el-color-primary);
}
</style>
