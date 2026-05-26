<template>
  <div class="latex-file-tree" @click.stop>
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
    <ElScrollbar v-else class="tree-scrollbar">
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
            </template>
          </span>
        </template>
      </ElTree>
    </ElScrollbar>

    <!-- Context Menu -->
    <Teleport to="body">
      <div
        v-if="contextMenu.visible"
        class="context-menu"
        :style="{
          left: contextMenu.x + 'px',
          top: contextMenu.y + 'px'
        }"
        @click.stop
      >
        <div class="context-menu-item" @click="createNewFile">
          <ElIcon><DocumentAdd /></ElIcon>
          <span>新建文件</span>
        </div>
        <div class="context-menu-item" @click="createNewFolder">
          <ElIcon><FolderAdd /></ElIcon>
          <span>新建文件夹</span>
        </div>
        <div class="context-menu-divider" />
        <div class="context-menu-item" @click="uploadImage">
          <ElIcon><Picture /></ElIcon>
          <span>上传图片</span>
        </div>
        <div class="context-menu-divider" />
        <div class="context-menu-item" @click="startRename">
          <ElIcon><Edit /></ElIcon>
          <span>重命名</span>
        </div>
        <div class="context-menu-item" @click="deleteNode">
          <ElIcon><Delete /></ElIcon>
          <span>删除</span>
        </div>
      </div>
    </Teleport>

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
  onMounted,
  onUnmounted,
  nextTick
} from 'vue'
import { ElMessageBox } from 'element-plus'
import {
  Folder,
  Document,
  Picture,
  DocumentAdd,
  FolderAdd,
  Edit,
  Delete,
  Refresh
} from '@element-plus/icons-vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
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
}>()

const emit = defineEmits<{
  (e: 'select-file', fileId: string, fileName: string, filePath: string): void
}>()

/* ─── Types ──────────────────────────────────────────── */
type FileType = Api.LatexManage.LatexFileItem['fileType']

interface TreeNode {
  id: string
  label: string
  fileType: FileType
  filePath: string
  parentId?: string
  children: TreeNode[]
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  node: TreeNode | null
}

/* ─── State ──────────────────────────────────────────── */
const treeRef = ref<any>(null)
const renameInputRef = ref<any>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const treeData = ref<TreeNode[]>([])
/** 强制 ElTree 重新渲染的 key（每次刷新数据时递增） */
const treeRenderKey = ref(0)
const loading = ref(false)

// Inline rename
const editingNodeId = ref<string | null>(null)
const editingName = ref('')

// Context menu
const contextMenu = reactive<ContextMenuState>({
  visible: false,
  x: 0,
  y: 0,
  node: null
})

/** 当前选中的节点 ID（用于新建文件/文件夹时确定父目录） */
const selectedNodeId = ref<string | null>(null)

/* ─── Helpers ────────────────────────────────────────── */
/** Build nested tree from flat file list */
function transformTree(nodes: Api.LatexManage.LatexFileTreeNode[]): TreeNode[] {
  return nodes.map((n) => ({
    id: n.id,
    label: n.name,
    fileType: n.fileType,
    filePath: n.filePath,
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

/* ─── Context Menu ──────────────────────────────────── */
function handleContextMenu(
  event: Event,
  data: TreeNode,
  _node: unknown,
  _component: unknown
) {
  event.preventDefault()
  contextMenu.node = data
  const mouseEvent = event as MouseEvent
  contextMenu.x = mouseEvent.clientX
  contextMenu.y = mouseEvent.clientY
  contextMenu.visible = true

  // Select the right-clicked node
  treeRef.value?.setCurrentKey(data.id)
}

function closeContextMenu() {
  contextMenu.visible = false
  contextMenu.node = null
}

// Close context menu on any click outside
function onDocumentClick() {
  if (contextMenu.visible) {
    closeContextMenu()
  }
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
})

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
})

/* ─── Tree Loading ──────────────────────────────────── */
async function loadFileTree() {
  if (!props.projectId) return
  loading.value = true
  try {
    const items = await fetchGetLatexFileTree(props.projectId)
    treeData.value = transformTree(items ?? [])
    treeRenderKey.value++
  } catch {
    ElMessage.error('加载文件列表失败')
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
  emit('select-file', data.id, data.label, data.filePath)
}

/* ─── CRUD Operations ────────────────────────────────── */

/** Prompt user and create a new file */
async function createNewFile() {
  const parentId = contextMenu.node?.id || selectedNodeId.value || treeRef.value?.getCurrentKey?.() || null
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
    const fileType: FileType = fileName.endsWith('.bib')
      ? 'bib'
      : fileName.endsWith('.cls')
        ? 'cls'
        : fileName.endsWith('.sty')
          ? 'sty'
          : 'latex'

    await fetchCreateLatexFile({
      projectId: props.projectId,
      parentId,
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
  const parentId = contextMenu.node?.id || selectedNodeId.value || treeRef.value?.getCurrentKey?.() || null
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
      parentId,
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
  if (newName.trim() === treeData.value.flat().find((n) => n.id === nodeId)?.label) return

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
    await loadFileTree()
  } catch {
    ElMessage.error('删除失败')
  }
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
  closeContextMenu()
  fileInputRef.value?.click()
}

/** Handle selected image file upload */
async function handleFileUploadChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  // Validate file type
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }

  const parentId = contextMenu.node?.id

  const formData = new FormData()
  formData.append('file', file)
  formData.append('projectId', props.projectId)
  if (parentId) {
    formData.append('parentId', parentId)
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
  }
}

/** 获取当前选中的目录 ID（用于外部上传等场景） */
function getSelectedFolderId(): string | null {
  return contextMenu.node?.id || selectedNodeId.value || treeRef.value?.getCurrentKey?.() || null
}

defineExpose({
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

/* Custom tree node */
.custom-tree-node {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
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
  flex: 1;
  min-width: 0;
}

/* Context Menu */
.context-menu {
  position: fixed;
  z-index: 9999;
  min-width: 160px;
  background-color: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  box-shadow: var(--el-box-shadow-light);
  padding: 4px 0;
}

.context-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 13px;
  color: var(--el-text-color-primary);
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover {
    background-color: var(--el-fill-color-light);
  }

  .el-icon {
    font-size: 15px;
    color: var(--el-text-color-secondary);
  }
}

.context-menu-divider {
  height: 1px;
  margin: 4px 0;
  background-color: var(--el-border-color-light);
}

/* Override El-Tree styles */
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
