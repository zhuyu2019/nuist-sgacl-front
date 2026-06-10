<template>
  <div class="latex-file-tree" @click.capture="handleTreeShellClick" @click.stop>
    <!-- Header -->
    <div class="tree-header">
      <span class="tree-title">文件</span>
      <div class="tree-header-actions">
        <ElTooltip content="刷新" placement="bottom" :show-after="500">
          <NuistIconButton icon="ri:refresh-line" @click="loadFileTree" />
        </ElTooltip>
        <ElDropdown trigger="click" @command="handleHeaderCommand">
          <NuistIconButton icon="ri:add-line" />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="newFile">
                <div class="flex items-center gap-2">
                  <NuistSvgIcon icon="ri:file-add-line" />
                  <span>新建 .tex 文件</span>
                </div>
              </ElDropdownItem>
              <ElDropdownItem command="newFolder">
                <div class="flex items-center gap-2">
                  <NuistSvgIcon icon="ri:folder-add-line" />
                  <span>新建文件夹</span>
                </div>
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
        <ElTooltip content="删除选中文件" placement="bottom" :show-after="500">
          <NuistIconButton
            icon="ri:delete-bin-line"
            class="delete-btn"
            @click="handleDeleteSelected"
          />
        </ElTooltip>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="tree-loading">
      <ElIcon class="loading-icon"><Refresh /></ElIcon>
      <span>加载中...</span>
    </div>

    <!-- Tree -->
    <ElScrollbar v-else class="tree-scrollbar" @contextmenu="handleBlankContextMenu">
      <ElTree
        ref="treeRef"
        :key="treeRenderKey"
        :data="treeData"
        :props="{ children: 'children', label: 'label' }"
        node-key="id"
        highlight-current
        default-expand-all
        @current-change="handleCurrentChange"
        @node-click="handleNodeClick"
        @node-dblclick="handleNodeDblClick"
        @node-contextmenu="handleContextMenu"
      >
        <template #default="{ data }">
          <span class="custom-tree-node">
            <!-- Inline rename -->
            <template v-if="editingNodeId === data.id">
              <ElInput
                ref="renameInputRef"
                v-model="editingName"
                size="small"
                @keyup.enter="confirmRename"
                @keyup.escape="cancelRename"
                @blur="confirmRename"
              />
            </template>
            <!-- Normal display -->
            <template v-else>
              <ElIcon :class="['file-icon', `file-icon--${data.fileType}`]">
                <component :is="getFileIcon(data.fileType)" />
              </ElIcon>
              <span class="file-name">{{ data.label }}</span>
              <span v-if="isMainFileNode(data)" class="main-file-badge">主文件</span>
            </template>
          </span>
        </template>
      </ElTree>
    </ElScrollbar>

    <NuistMenuRight
      ref="contextMenuRef"
      :menu-items="contextMenuItems"
      :menu-width="160"
      :border-radius="10"
      @select="handleContextMenuSelect"
    />

    <ElImageViewer
      v-if="imagePreviewVisible"
      :url-list="imagePreviewUrls"
      :initial-index="0"
      teleported
      hide-on-click-modal
      @close="closeImagePreview"
    />

    <!-- Hidden file input for image upload -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/*"
      style="display: none"
      @change="handleFileUploadChange"
    />
  </div>
</template>

<script setup lang="ts">
import {
  ref,
  reactive,
  watch,
  computed,
  nextTick
} from 'vue'
import { ElMessageBox } from 'element-plus'
import {
  Folder,
  Document,
  Picture,
  Refresh
} from '@element-plus/icons-vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import NuistMenuRight, {
  type MenuItemType
} from '@/components/core/others/nuist-menu-right/index.vue'
import {
  fetchGetLatexFileTree,
  fetchCreateLatexFile,
  fetchUpdateLatexFile,
  fetchDeleteLatexFile,
  fetchUploadLatexFile
} from '@/api/latex-manage'

defineOptions({ name: 'LatexFileTree' })

/* ─── Props & Emits ──────────────────────────────────── */
const props = defineProps<{
  projectId: string
  mainFile?: string | null
}>()

const emit = defineEmits<{
  (e: 'select-file', fileId: string, fileName: string, filePath: string): void
  (e: 'insert-image-reference', imagePath: string): void
  (e: 'tree-changed', files: Array<{ id: string; name: string; path: string }>): void
  (e: 'file-deleted', fileIds: string[]): void
  (e: 'set-main-file', filePath: string): void
}>()

/* ─── Types ──────────────────────────────────────────── */
type FileType = Api.LatexManage.LatexFileItem['fileType']

interface TreeNode {
  id: string
  label: string
  fileType: FileType
  filePath: string
  fileUrl?: string
  projectPath?: string
  parentId?: string
  children: TreeNode[]
}

interface ContextMenuState {
  node: TreeNode | null
  source: 'node' | 'blank' | null
}

/* ─── State ──────────────────────────────────────────── */
const treeRef = ref<any>(null)
const renameInputRef = ref<any>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const contextMenuRef = ref<{ show: (event: MouseEvent) => void; hide: () => void } | null>(null)
const treeData = ref<TreeNode[]>([])
/** 强制 ElTree 重新渲染的 key（每次刷新数据时递增） */
const treeRenderKey = ref(0)
const loading = ref(false)

// Inline rename
const editingNodeId = ref<string | null>(null)
const editingName = ref('')

// Context menu
const contextMenu = reactive<ContextMenuState>({
  node: null,
  source: null
})

/** 当前选中的节点 ID（用于新建文件/文件夹时确定父目录） */
const selectedNodeId = ref<string | null>(null)
const pendingUploadParentId = ref<string | null | undefined>(undefined)
const imagePreviewVisible = ref(false)
const imagePreviewUrls = ref<string[]>([])
const TEXT_FILE_TYPES = new Set<FileType>(['latex', 'bib', 'cls', 'sty'])

/* ─── Helpers ────────────────────────────────────────── */
/** Build nested tree from flat file list */
function transformTree(nodes: Api.LatexManage.LatexFileTreeNode[]): TreeNode[] {
  return nodes.map((n) => ({
    id: n.id,
    label: n.name,
    fileType: n.fileType,
    filePath: n.projectPath || n.filePath,
    fileUrl: n.fileUrl,
    projectPath: n.projectPath || n.filePath,
    parentId: n.parentId,
    children: transformTree(n.children)
  }))
}

/** Get icon component based on file type */
function getFileIcon(fileType: FileType) {
  switch (fileType) {
    case 'dir':
      return Folder
    case 'figure':
      return Picture
    default:
      return Document
  }
}

function isEditableTextFile(fileType: FileType): boolean {
  return TEXT_FILE_TYPES.has(fileType)
}

function isImageFile(fileType: FileType): boolean {
  return fileType === 'figure'
}

function normalizeTreePath(path?: string | null): string {
  return (path || '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/^files\//, '')
}

function getApiBaseUrl(): string {
  const proxyUrl = import.meta.env.VITE_API_PROXY_URL?.trim()
  const apiUrl = import.meta.env.VITE_API_URL?.trim()
  if (proxyUrl) return proxyUrl.replace(/\/$/, '')
  if (apiUrl && apiUrl !== '/') return apiUrl.replace(/\/$/, '')
  return window.location.origin
}

function normalizeFileUrl(path?: string | null): string {
  const value = (path || '').trim()
  if (!value) return ''
  if (/^(https?:|data:|blob:)/i.test(value)) return value

  const normalized = value.replace(/\\/g, '/')
  if (normalized.startsWith('/files/')) return `${getApiBaseUrl()}${normalized}`
  if (normalized.startsWith('files/')) return `${getApiBaseUrl()}/${normalized}`
  return normalized
}

function previewImage(path: string) {
  const url = normalizeFileUrl(path)
  if (!url) {
    ElMessage.warning('图片地址为空，无法预览')
    return
  }
  imagePreviewUrls.value = [url]
  imagePreviewVisible.value = true
}

function closeImagePreview() {
  imagePreviewVisible.value = false
  imagePreviewUrls.value = []
}

function isMainFileNode(node: TreeNode): boolean {
  if (node.fileType !== 'latex') return false

  const mainFile = normalizeTreePath(props.mainFile)
  const nodePath = normalizeTreePath(node.filePath)
  if (!mainFile || !nodePath) return false
  if (nodePath === mainFile) return true

  const matchedNodes = getLatexFileEntries().filter((item) => {
    const itemPath = normalizeTreePath(item.path)
    return itemPath === mainFile || itemPath.endsWith(`/${mainFile}`)
  })
  return matchedNodes.length === 1 && normalizeTreePath(matchedNodes[0].path) === nodePath
}

function canSetAsMainFile(node?: TreeNode | null): node is TreeNode {
  return Boolean(node && node.fileType === 'latex' && !isMainFileNode(node))
}

/* ─── Context Menu ──────────────────────────────────── */
const contextMenuItems = computed<MenuItemType[]>(() => {
  if (!contextMenu.node) {
    return [
      { key: 'newFile', label: '新建文件', icon: 'ri:file-add-line' },
      { key: 'newFolder', label: '新建文件夹', icon: 'ri:folder-add-line' },
      { key: 'uploadImage', label: '上传图片', icon: 'ri:image-add-line', showLine: true },
      { key: 'refresh', label: '刷新', icon: 'ri:refresh-line', showLine: true },
      { key: 'rename', label: '重命名', icon: 'ri:edit-line', disabled: true },
      { key: 'delete', label: '删除', icon: 'ri:delete-bin-line', disabled: true }
    ]
  }

  const items: MenuItemType[] = [
    { key: 'newFile', label: '新建文件', icon: 'ri:file-add-line' },
    { key: 'newFolder', label: '新建文件夹', icon: 'ri:folder-add-line', showLine: true },
    { key: 'uploadImage', label: '上传图片', icon: 'ri:image-add-line', showLine: true }
  ]

  if (isImageFile(contextMenu.node.fileType)) {
    items.push(
      {
        key: 'insertImageReference',
        label: '插入图片引用',
        icon: 'ri:image-line',
        showLine: true
      },
      {
        key: 'copyImagePath',
        label: '复制引用路径',
        icon: 'ri:file-copy-line'
      }
    )
  }

  if (canSetAsMainFile(contextMenu.node)) {
    items.push({
      key: 'setAsMainFile',
      label: '设为主文件',
      icon: 'ri:file-text-line',
      showLine: true
    })
  }

  items.push(
    { key: 'rename', label: '重命名', icon: 'ri:edit-line' },
    { key: 'delete', label: '删除', icon: 'ri:delete-bin-line' }
  )

  return items
})

function handleContextMenu(
  event: Event,
  data: TreeNode,
  _node: unknown,
  _component: unknown
) {
  event.preventDefault()
  event.stopPropagation()
  contextMenu.node = data
  contextMenu.source = 'node'
  const mouseEvent = event as MouseEvent

  // Select the right-clicked node
  selectedNodeId.value = data.id
  treeRef.value?.setCurrentKey(data.id)
  contextMenuRef.value?.show(mouseEvent)
}

function handleBlankContextMenu(event: Event) {
  const target = event.target as Element | null
  if (target?.closest('.el-tree-node')) return

  event.preventDefault()
  contextMenu.node = null
  contextMenu.source = 'blank'
  contextMenuRef.value?.show(event as MouseEvent)
}

function closeContextMenu() {
  contextMenuRef.value?.hide()
  contextMenu.node = null
  contextMenu.source = null
}

function handleTreeShellClick(event: MouseEvent) {
  const target = event.target as Element | null
  if (target?.closest('.context-menu')) return
  closeContextMenu()
}

function handleContextMenuSelect(item: MenuItemType) {
  if (item.disabled) return

  if (item.key === 'newFile') {
    createNewFile()
  } else if (item.key === 'newFolder') {
    createNewFolder()
  } else if (item.key === 'uploadImage') {
    uploadImage()
  } else if (item.key === 'refresh') {
    closeContextMenu()
    loadFileTree()
  } else if (item.key === 'insertImageReference') {
    insertImageReference()
  } else if (item.key === 'copyImagePath') {
    copyImagePath()
  } else if (item.key === 'setAsMainFile') {
    setAsMainFile()
  } else if (item.key === 'rename') {
    startRename()
  } else if (item.key === 'delete') {
    deleteNode()
  }
}

function setAsMainFile() {
  const node = contextMenu.node
  closeContextMenu()
  if (!node || node.fileType !== 'latex') return
  emit('set-main-file', normalizeTreePath(node.filePath))
}

function getImageReferencePath(node: TreeNode): string {
  return normalizeTreePath(node.projectPath || node.filePath)
}

function insertImageReference() {
  const node = contextMenu.node
  closeContextMenu()
  if (!node || !isImageFile(node.fileType)) return
  emit('insert-image-reference', getImageReferencePath(node))
}

async function copyImagePath() {
  const node = contextMenu.node
  closeContextMenu()
  if (!node || !isImageFile(node.fileType)) return

  try {
    await navigator.clipboard.writeText(getImageReferencePath(node))
    ElMessage.success('已复制图片引用路径')
  } catch {
    ElMessage.error('复制失败')
  }
}

/* ─── Tree Loading ──────────────────────────────────── */
async function loadFileTree() {
  if (!props.projectId) return []
  loading.value = true
  try {
    const items = await fetchGetLatexFileTree(props.projectId)
    treeData.value = transformTree(items ?? [])
    treeRenderKey.value++
    emit('tree-changed', getLatexFileEntries())
    return getProjectFileEntries()
  } catch {
    ElMessage.error('加载文件列表失败')
    return []
  } finally {
    loading.value = false
  }
}

watch(
  () => props.projectId,
  (val) => {
    if (val) {
      loadFileTree()
    }
  },
  { immediate: true }
)

/* ─── Node Click ─────────────────────────────────────── */
/** 节点选中变更（highlight-current 变化时触发，比 node-click 更可靠） */
function handleCurrentChange(data: TreeNode | null) {
  selectedNodeId.value = data?.id ?? null
}

function handleNodeClick(data: TreeNode) {
  // 点击节点时同时设置选中状态
  selectedNodeId.value = data.id
  if (data.fileType === 'dir') return
  if (isImageFile(data.fileType)) {
    return
  }
  if (!isEditableTextFile(data.fileType)) {
    ElMessage.warning('该文件类型不能在文本编辑器中打开')
    return
  }
  emit('select-file', data.id, data.label, data.filePath)
}

function handleNodeDblClick(data: TreeNode) {
  selectedNodeId.value = data.id
  if (isImageFile(data.fileType)) {
    previewImage(data.fileUrl || data.filePath)
  }
}

/* ─── CRUD Operations ────────────────────────────────── */

/** Prompt user and create a new file */
function getTargetFolderId(): string | null {
  if (contextMenu.source === 'blank') return null

  const node =
    contextMenu.node ||
    findNodeById(selectedNodeId.value) ||
    findNodeById(treeRef.value?.getCurrentKey?.())
  if (!node) return null
  return node.fileType === 'dir' ? node.id : node.parentId ?? null
}

function findNodeById(id?: string | null): TreeNode | undefined {
  if (!id) return undefined

  function walk(nodes: TreeNode[]): TreeNode | undefined {
    for (const node of nodes) {
      if (node.id === id) return node
      const found = walk(node.children)
      if (found) return found
    }
    return undefined
  }

  return walk(treeData.value)
}

async function createNewFile() {
  const parentId = getTargetFolderId()
  closeContextMenu()

  try {
    const { value: name } = await ElMessageBox.prompt('输入文件名（默认 .tex）', '新建文件', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputPlaceholder: 'main',
      inputValidator: (val: string) => (val.trim() ? true : '文件名不能为空')
    })
    if (!name || !name.trim()) return

    const fileName = name.trim()
    const fullName = fileName.includes('.') ? fileName : `${fileName}.tex`
    const lowerName = fullName.toLowerCase()
    const fileType: FileType = lowerName.endsWith('.bib')
      ? 'bib'
      : lowerName.endsWith('.cls')
        ? 'cls'
        : lowerName.endsWith('.sty')
          ? 'sty'
          : 'latex'

    await fetchCreateLatexFile({
      projectId: props.projectId,
      parentId: parentId ?? undefined,
      name: fullName,
      fileType
    })
    ElMessage.success('文件创建成功')
    await loadFileTree()
  } catch {
    // 用户取消或创建失败
  }
}

/** Create a new folder under selected node */
async function createNewFolder() {
  const parentId = getTargetFolderId()
  closeContextMenu()

  try {
    const { value: name } = await ElMessageBox.prompt('输入文件夹名称', '新建文件夹', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValidator: (val: string) => (val.trim() ? true : '文件夹名称不能为空')
    })
    if (!name || !name.trim()) return

    await fetchCreateLatexFile({
      projectId: props.projectId,
      parentId: parentId ?? undefined,
      name: name.trim(),
      fileType: 'dir'
    })
    ElMessage.success('文件夹创建成功')
    await loadFileTree()
  } catch {
    // 用户取消或创建失败
  }
}

/** Handle header dropdown command (new file / new folder) */
function handleHeaderCommand(command: string) {
  if (command === 'newFile') {
    createNewFile()
  } else if (command === 'newFolder') {
    createNewFolder()
  }
}

/** Start inline rename */
function startRename() {
  const node = contextMenu.node
  closeContextMenu()
  if (!node) return

  editingNodeId.value = node.id
  editingName.value = node.label

  // Focus the input after render
  nextTick(() => {
    renameInputRef.value?.focus()
  })
}

/** Confirm rename */
async function confirmRename() {
  const nodeId = editingNodeId.value
  const newName = editingName.value
  editingNodeId.value = null
  editingName.value = ''

  if (!nodeId || !newName || !newName.trim()) return
  if (newName.trim() === findNodeById(nodeId)?.label) return

  try {
    await fetchUpdateLatexFile(nodeId, { name: newName.trim() })
    ElMessage.success('重命名成功')
    await loadFileTree()
  } catch {
    ElMessage.error('重命名失败')
  }
}

/** Cancel rename */
function cancelRename() {
  editingNodeId.value = null
  editingName.value = ''
}

/** Delete node with confirmation */
async function deleteNode() {
  const node = contextMenu.node
  closeContextMenu()
  if (!node) return
  const deletedIds = collectNodeIds(node)

  try {
    await ElMessageBox.confirm(
      `确定要删除「${node.label}」吗？${node.fileType === 'dir' ? '文件夹内的所有文件将被一并删除。' : ''}`,
      '删除确认',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
  } catch {
    // User cancelled
    return
  }

  try {
    await fetchDeleteLatexFile(node.id)
    ElMessage.success('删除成功')
    if (selectedNodeId.value && deletedIds.includes(selectedNodeId.value)) {
      selectedNodeId.value = null
    }
    emit('file-deleted', deletedIds)
    await loadFileTree()
  } catch {
    ElMessage.error('删除失败')
  }
}

function collectNodeIds(node: TreeNode): string[] {
  return [node.id, ...node.children.flatMap((child) => collectNodeIds(child))]
}

/** 从头部删除按钮触发：删除当前选中节点 */
async function handleDeleteSelected() {
  const nodeId = selectedNodeId.value || treeRef.value?.getCurrentKey?.() || null
  if (!nodeId) return

  // 从 treeData 中找到节点
  function findNode(nodes: TreeNode[], id: string): TreeNode | undefined {
    for (const n of nodes) {
      if (n.id === id) return n
      if (n.children.length > 0) {
        const found = findNode(n.children, id)
        if (found) return found
      }
    }
    return undefined
  }

  const node = findNode(treeData.value, nodeId)
  if (!node) return

  // 借用 contextMenu.node 给 deleteNode 使用
  contextMenu.node = node
  await deleteNode()
}

/* ─── Image Upload ────────────────────────────────────── */

/** Trigger file picker for image upload */
function uploadImage() {
  pendingUploadParentId.value = getTargetFolderId()
  closeContextMenu()
  fileInputRef.value?.click()
}

/** Handle selected image file upload */
async function handleFileUploadChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) {
    pendingUploadParentId.value = undefined
    return
  }

  // Validate file type
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    input.value = ''
    pendingUploadParentId.value = undefined
    return
  }

  const parentId =
    pendingUploadParentId.value !== undefined ? pendingUploadParentId.value : getTargetFolderId()

  const formData = new FormData()
  formData.append('file', file)
  formData.append('project_id', props.projectId)
  if (parentId) {
    formData.append('parent_id', parentId)
  }

  try {
    await fetchUploadLatexFile(formData)
    ElMessage.success('图片上传成功')
    await loadFileTree()
  } catch {
    ElMessage.error('图片上传失败')
  } finally {
    // Reset input so same file can be re-uploaded
    input.value = ''
    pendingUploadParentId.value = undefined
  }
}

/** 获取当前选中的目录 ID（用于外部上传等场景） */
function getSelectedFolderId(): string | null {
  return getTargetFolderId()
}

/** 获取项目内所有 .tex 文件的相对路径，用于设置主文件 */
function getLatexFilePaths(): string[] {
  return getLatexFileEntries().map((item) => item.path)
}

/** 获取项目内所有 .tex 文件的基础信息，用于错误跳转等场景 */
function getLatexFileEntries(): Array<{ id: string; name: string; path: string }> {
  return getTextFileEntries()
    .filter((item) => item.fileType === 'latex')
    .map(({ id, name, path }) => ({ id, name, path }))
}

function getTextFileEntries(): Array<{ id: string; name: string; path: string; fileType: FileType }> {
  const entries: Array<{ id: string; name: string; path: string; fileType: FileType }> = []

  function walk(nodes: TreeNode[], prefix = '') {
    for (const node of nodes) {
      const currentPath = prefix ? `${prefix}/${node.label}` : node.label
      if (isEditableTextFile(node.fileType)) {
        entries.push({
          id: node.id,
          name: node.label,
          path: node.filePath || currentPath,
          fileType: node.fileType
        })
      }
      if (node.children.length > 0) {
        walk(node.children, currentPath)
      }
    }
  }

  walk(treeData.value)
  return entries.sort((a, b) => a.path.localeCompare(b.path))
}

function getProjectFileEntries(): Array<{ id: string; name: string; path: string; fileType: FileType }> {
  const entries: Array<{ id: string; name: string; path: string; fileType: FileType }> = []

  function walk(nodes: TreeNode[], prefix = '') {
    for (const node of nodes) {
      const currentPath = prefix ? `${prefix}/${node.label}` : node.label
      entries.push({
        id: node.id,
        name: node.label,
        path: node.filePath || currentPath,
        fileType: node.fileType
      })
      if (node.children.length > 0) {
        walk(node.children, currentPath)
      }
    }
  }

  walk(treeData.value)
  return entries.sort((a, b) => a.path.localeCompare(b.path))
}

defineExpose({
  getLatexFileEntries,
  getTextFileEntries,
  getProjectFileEntries,
  getLatexFilePaths,
  getSelectedFolderId,
  selectedNodeId,
  loadFileTree
})
</script>

<style lang="scss" scoped>
.latex-file-tree {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-light);
  user-select: none;
}

.tree-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 8px 12px;
  border-bottom: 1px solid var(--nuist-gray-200);
  flex-shrink: 0;
}

.tree-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--nuist-gray-800);
}

.tree-header-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.tree-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  color: var(--el-text-color-secondary);
  font-size: 13px;

  .loading-icon {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
}

.tree-scrollbar {
  flex: 1;
  padding: 8px 0;
}

/* 自定义树节点 */
.custom-tree-node {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  min-width: 0;
  font-size: 13px;
}

.file-icon {
  flex-shrink: 0;
  font-size: 16px;

  &--dir {
    color: var(--el-color-warning);
  }

  &--figure {
    color: var(--el-color-success);
  }

  &--latex {
    color: var(--el-color-primary);
  }

  &--bib {
    color: var(--el-color-success);
  }

  &--cls {
    color: var(--el-color-warning);
  }

  &--sty {
    color: var(--el-color-purple, #8b5cf6);
  }

  &--file {
    color: var(--el-text-color-secondary);
  }
}

.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1 1 auto;
  min-width: 0;
}

.main-file-badge {
  flex-shrink: 0;
  margin-left: 8px;
  margin-right: 10px;
  height: 16px;
  padding: 0 5px;
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 4px;
  background: transparent;
  color: var(--el-color-primary);
  font-size: 10px;
  line-height: 14px;
  font-weight: 500;
}

/* 覆盖 ElTree 样式 */
:deep(.el-tree-node__content) {
  height: auto;
  padding: 3px 0;
  border-radius: 4px;
  margin: 1px 8px;

  &:hover {
    background-color: var(--el-fill-color-light);
  }
}

:deep(.el-tree-node.is-current > .el-tree-node__content) {
  background-color: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

:deep(.el-tree-node__label) {
  font-size: 13px;
  padding-left: 2px;
}

/* 删除按钮 hover 红底白字（带透明度） */
:deep(.delete-btn:hover) {
  background-color: rgba(245, 108, 108, 0.15) !important;
  border-radius: 6px;
}
:deep(.delete-btn:hover .nuist-svg-icon) {
  color: var(--el-color-danger) !important;
}
</style>
