<template>
  <ElDrawer
    class="latex-snapshot-drawer"
    :model-value="visible"
    @update:model-value="$emit('update:visible', $event)"
    title="快照历史"
    size="860px"
    :with-header="true"
    @closed="handleDrawerClosed"
  >
    <!-- ======== 列表视图 ======== -->
    <template v-if="view === 'list'">
      <!-- 加载状态 -->
      <div v-if="loading" class="status-container">
        <ElIcon class="is-loading" :size="24"><Loading /></ElIcon>
        <span class="status-text">加载快照列表...</span>
      </div>

      <!-- 空状态 -->
      <div v-else-if="snapshots.length === 0" class="status-container">
        <NuistSvgIcon icon="ri:camera-line" class="empty-icon" />
        <span class="status-text">暂无快照记录</span>
        <ElButton :loading="creating" @click="handleCreateSnapshot" v-ripple>
          {{ creating ? '创建中...' : '创建快照' }}
        </ElButton>
      </div>

      <div v-else class="snapshot-panel-body">
        <div class="snapshot-summary">
          <div class="summary-item">
            <span class="summary-value">{{ snapshots.length }}</span>
            <span class="summary-label">全部版本</span>
          </div>
          <div class="summary-item">
            <span class="summary-value">{{ manualSnapshotCount }}</span>
            <span class="summary-label">手动快照</span>
          </div>
          <div class="summary-item">
            <span class="summary-value">{{ autoSnapshotCount }}</span>
            <span class="summary-label">自动快照</span>
          </div>
          <ElButton
            class="snapshot-create-button"
            :loading="creating"
            @click="handleCreateSnapshot"
            v-ripple
          >
            <span>{{ creating ? '创建中...' : '创建快照' }}</span>
          </ElButton>
        </div>

        <div class="snapshot-filter">
          <ElRadioGroup v-model="snapshotFilter" size="small">
            <ElRadioButton label="all">全部</ElRadioButton>
            <ElRadioButton label="manual">手动</ElRadioButton>
            <ElRadioButton label="auto">自动</ElRadioButton>
            <ElRadioButton label="backup">回退备份</ElRadioButton>
          </ElRadioGroup>
        </div>

        <!-- 快照列表 -->
        <div v-if="filteredSnapshots.length" class="snapshot-list">
        <div
          v-for="snap in filteredSnapshots"
          :key="snap.id"
          class="snapshot-item"
        >
          <div class="snapshot-icon-wrapper">
            <NuistSvgIcon :icon="getSnapshotIcon(snap)" class="snapshot-type-icon" />
          </div>
          <div class="snapshot-main">
            <div class="snapshot-header">
              <span class="snapshot-name">{{ snap.snapshotName }}</span>
              <ElTag
                :type="getSnapshotTagType(snap)"
                size="small"
                effect="plain"
                round
              >
                {{ getSnapshotTypeLabel(snap) }}
              </ElTag>
            </div>
            <div v-if="snap.description" class="snapshot-description">
              {{ snap.description }}
            </div>
            <div class="snapshot-meta">
              <span class="snapshot-time">{{ formatTime(snap.createdAt) }}</span>
              <span class="meta-divider">·</span>
              <span class="snapshot-files">{{ snap.fileCount }} 个文件</span>
              <template v-if="snap.mainFile">
                <span class="meta-divider">·</span>
                <span class="snapshot-main-file">{{ snap.mainFile }}</span>
              </template>
            </div>
          </div>
          <div class="snapshot-actions">
            <ElTooltip content="查看差异" placement="top" :show-after="500">
              <NuistIconButton icon="ri:eye-line" @click="handleViewSnapshot(snap)" />
            </ElTooltip>
            <ElTooltip content="回退到此快照" placement="top" :show-after="500">
              <NuistIconButton icon="ri:history-line" @click="handleRestoreSnapshot(snap)" />
            </ElTooltip>
          </div>
        </div>

        </div>
        <div v-else class="status-container snapshot-filter-empty">
          <NuistSvgIcon icon="ri:filter-3-line" class="empty-icon" />
          <span class="status-text">当前筛选下暂无快照</span>
        </div>
      </div>
    </template>

    <!-- ======== 差异对比视图 ======== -->
    <template v-else-if="view === 'diff'">
      <div class="diff-view">
        <div class="diff-header">
          <ElButton class="diff-back-button" @click="switchToListView" v-ripple>
            <NuistSvgIcon icon="ri:arrow-left-line" />
            <span>返回</span>
          </ElButton>
          <div class="diff-heading">
            <span class="diff-title">{{ selectedSnapshot?.snapshotName }}</span>
            <span class="diff-meta">
              {{ selectedSnapshot ? formatTime(selectedSnapshot.createdAt) : '' }}
              <template v-if="selectedSnapshot?.mainFile">
                · 主文件 {{ selectedSnapshot.mainFile }}
              </template>
            </span>
          </div>
        </div>

        <!-- 文件选择器（快照包含多个文件时） -->
        <div v-if="diffableSnapshotFiles.length > 1" class="file-selector">
          <span class="file-selector-label">
            <NuistSvgIcon icon="ri:file-search-line" />
            <span>对比文件</span>
          </span>
          <ElSelect
            v-model="selectedFileId"
            size="small"
            class="file-selector-control"
            @change="handleFileChange"
          >
            <ElOption
              v-for="f in diffableSnapshotFiles"
              :key="f.id"
              :label="getSnapshotFileLabel(f)"
              :value="f.id"
            />
          </ElSelect>
        </div>

        <!-- Monaco DiffEditor 容器 -->
        <div v-if="diffableSnapshotFiles.length" ref="diffContainerRef" class="diff-editor-container"></div>
        <div v-else class="status-container">
          <NuistSvgIcon icon="ri:file-list-3-line" class="empty-icon" />
          <span class="status-text">该快照没有可对比的文本文件</span>
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
/**
 * LaTeX 快照历史面板
 *
 * Collapsible side panel 展示项目快照列表，支持创建快照、
 * 查看与当前内容的差异对比、以及回退操作。
 */
import * as monaco from 'monaco-editor'
import { computed, ref, watch, onBeforeUnmount, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Loading } from '@element-plus/icons-vue'
import { formatTime } from '@/utils/time-format'
import {
  fetchGetLatexSnapshotList,
  fetchGetLatexSnapshotDetail,
  fetchCreateLatexSnapshot,
  fetchRestoreLatexSnapshot
} from '@/api/latex-manage'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

defineOptions({ name: 'LatexSnapshotPanel' })

// ── Props ────────────────────────────────────────────
const props = defineProps<{
  projectId: string
  currentFileId: string | null
  currentFilePath?: string | null
  currentFileContent: string
  visible: boolean
  beforeCreateSnapshot?: () => Promise<boolean>
  beforeRestoreSnapshot?: () => Promise<boolean>
  getCurrentFileContentBySnapshotFile?: (
    file: Api.LatexManage.LatexSnapshotFileItem
  ) => Promise<string>
}>()

// ── Emits ────────────────────────────────────────────
const emit = defineEmits<{
  'update:visible': [value: boolean]
  'restore-complete': []
}>()

// ── View 状态 ───────────────────────────────────────
type PanelView = 'list' | 'diff'
type SnapshotFilter = 'all' | 'manual' | 'auto' | 'backup'
const view = ref<PanelView>('list')
const loading = ref(false)
const creating = ref(false)
const snapshotFilter = ref<SnapshotFilter>('all')
const snapshots = ref<Api.LatexManage.LatexSnapshotItem[]>([])
const autoSnapshotCount = computed(() =>
  snapshots.value.filter((snapshot) => isAutoSnapshot(snapshot)).length
)
const manualSnapshotCount = computed(() => snapshots.value.length - autoSnapshotCount.value)
const filteredSnapshots = computed(() => {
  switch (snapshotFilter.value) {
    case 'manual':
      return snapshots.value.filter(
        (snapshot) => !isAutoSnapshot(snapshot) && !isPreRestoreSnapshot(snapshot)
      )
    case 'auto':
      return snapshots.value.filter((snapshot) => isAutoSnapshot(snapshot))
    case 'backup':
      return snapshots.value.filter((snapshot) => isPreRestoreSnapshot(snapshot))
    default:
      return snapshots.value
  }
})

// ── Diff 状态 ────────────────────────────────────────
const selectedSnapshot = ref<Api.LatexManage.LatexSnapshotDetailItem | null>(null)
const snapshotFiles = ref<Api.LatexManage.LatexSnapshotFileItem[]>([])
const selectedFileId = ref<string | null>(null)
const modifiedFileContent = ref('')

const diffableSnapshotFiles = computed(() =>
  snapshotFiles.value.filter((file) => isDiffableSnapshotFile(file))
)

const selectedSnapshotFile = computed(() =>
  diffableSnapshotFiles.value.find((file) => file.id === selectedFileId.value) ?? null
)

let diffEditor: monaco.editor.IStandaloneDiffEditor | null = null
const diffContainerRef = ref<HTMLDivElement | null>(null)

// ── 加载快照列表 ─────────────────────────────────────
async function loadSnapshots() {
  if (!props.projectId) return
  loading.value = true
  try {
    const res = await fetchGetLatexSnapshotList(props.projectId)
    snapshots.value = (res as unknown as Api.LatexManage.LatexSnapshotItem[]) || []
  } catch {
    ElMessage.error('获取快照列表失败')
    snapshots.value = []
  } finally {
    loading.value = false
  }
}

function isAutoSnapshot(snapshot: Api.LatexManage.LatexSnapshotItem): boolean {
  return snapshot.snapshotName.includes('自动')
}

function isPreRestoreSnapshot(snapshot: Api.LatexManage.LatexSnapshotItem): boolean {
  return snapshot.snapshotName.includes('回退前备份')
}

function getSnapshotIcon(snapshot: Api.LatexManage.LatexSnapshotItem): string {
  if (isPreRestoreSnapshot(snapshot)) return 'ri:shield-check-line'
  return isAutoSnapshot(snapshot) ? 'ri:time-line' : 'ri:bookmark-line'
}

function getSnapshotTypeLabel(snapshot: Api.LatexManage.LatexSnapshotItem): string {
  if (isPreRestoreSnapshot(snapshot)) return '备份'
  return isAutoSnapshot(snapshot) ? '自动' : '手动'
}

function getSnapshotTagType(
  snapshot: Api.LatexManage.LatexSnapshotItem
): 'success' | 'info' | 'warning' {
  if (isPreRestoreSnapshot(snapshot)) return 'warning'
  return isAutoSnapshot(snapshot) ? 'info' : 'success'
}

// ── 创建快照 ─────────────────────────────────────────
async function handleCreateSnapshot() {
  try {
    const { value: name } = await ElMessageBox.prompt('请输入快照名称', '创建快照', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputPlaceholder: '例如：v1.0 初稿完成',
      inputValidator: (val: string) => (val.trim() ? true : '快照名称不能为空')
    })
    if (!name) return

    if (props.beforeCreateSnapshot) {
      const ready = await props.beforeCreateSnapshot()
      if (!ready) return
    }

    creating.value = true
    await fetchCreateLatexSnapshot({
      projectId: props.projectId,
      snapshotName: name.trim()
    })
    ElMessage.success('快照创建成功')
    await loadSnapshots()
  } catch {
    // 用户取消或创建失败
  } finally {
    creating.value = false
  }
}

// ── 查看快照差异 ─────────────────────────────────────
async function handleViewSnapshot(snap: Api.LatexManage.LatexSnapshotItem) {
  try {
    const detail = await fetchGetLatexSnapshotDetail(snap.id)
    selectedSnapshot.value = detail as unknown as Api.LatexManage.LatexSnapshotDetailItem
    snapshotFiles.value = selectedSnapshot.value.files || []

    // 默认选中当前文件（如果快照中包含了当前文件）
    selectedFileId.value = resolveDefaultDiffFileId()
    await loadModifiedFileContent()

    view.value = 'diff'

    // 等待 DOM 更新后创建 diff 编辑器
    await nextTick()
    createDiffEditor()
  } catch {
    ElMessage.error('获取快照详情失败')
  }
}

// ── 切换文件 ─────────────────────────────────────────
async function handleFileChange() {
  await loadModifiedFileContent()
  updateDiffEditor()
}

// ── 返回列表视图 ─────────────────────────────────────
function switchToListView() {
  disposeDiffEditor()
  selectedSnapshot.value = null
  snapshotFiles.value = []
  selectedFileId.value = null
  modifiedFileContent.value = ''
  view.value = 'list'
}

// ── Monaco DiffEditor ────────────────────────────────
function getSelectedFileContent(): string {
  return selectedSnapshotFile.value?.content || ''
}

function isDiffableSnapshotFile(file: Api.LatexManage.LatexSnapshotFileItem): boolean {
  return ['latex', 'bib', 'cls', 'sty'].includes(file.fileType)
}

function getSnapshotFileLabel(file: Api.LatexManage.LatexSnapshotFileItem): string {
  return file.relativePath || file.fileName
}

function normalizeSnapshotPath(path?: string | null): string {
  return (path || '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/^files\//, '')
}

function resolveDefaultDiffFileId(): string | null {
  const files = diffableSnapshotFiles.value
  if (!files.length) return null

  const currentPath = normalizeSnapshotPath(props.currentFilePath)
  if (currentPath) {
    const matchedByPath = files.find(
      (file) => normalizeSnapshotPath(file.relativePath || file.fileName) === currentPath
    )
    if (matchedByPath) return matchedByPath.id
  }

  if (props.currentFileId) {
    const matchedById = files.find((file) => file.fileId === props.currentFileId)
    if (matchedById) return matchedById.id
  }

  return files[0].id
}

async function loadModifiedFileContent() {
  const file = selectedSnapshotFile.value
  if (!file) {
    modifiedFileContent.value = ''
    return
  }

  try {
    modifiedFileContent.value = props.getCurrentFileContentBySnapshotFile
      ? await props.getCurrentFileContentBySnapshotFile(file)
      : props.currentFileContent
  } catch {
    modifiedFileContent.value = ''
  }
}

function createDiffEditor() {
  if (!diffContainerRef.value) return
  if (diffEditor) disposeDiffEditor()

  diffEditor = monaco.editor.createDiffEditor(diffContainerRef.value, {
    originalEditable: false,
    readOnly: true,
    renderSideBySide: true,
    automaticLayout: true,
    scrollBeyondLastLine: false,
    fontSize: 13,
    minimap: { enabled: false },
    overviewRulerLanes: 0,
    hideCursorInOverviewRuler: true,
    overviewRulerBorder: false,
  })

  void updateDiffEditor()
}

function updateDiffEditor() {
  if (!diffEditor) return

  const originalContent = getSelectedFileContent()
  const modifiedContent = modifiedFileContent.value

  const originalModel = monaco.editor.createModel(originalContent, 'latex')
  const modifiedModel = monaco.editor.createModel(modifiedContent, 'latex')
  const previousModel = diffEditor.getModel()

  diffEditor.setModel({
    original: originalModel,
    modified: modifiedModel
  })

  previousModel?.original?.dispose()
  previousModel?.modified?.dispose()

  // 设置子编辑器的总览区域为 0 宽度
  diffEditor.getOriginalEditor().updateOptions({
    overviewRulerLanes: 0,
    minimap: { enabled: false },
    hideCursorInOverviewRuler: true
  })
  diffEditor.getModifiedEditor().updateOptions({
    overviewRulerLanes: 0,
    minimap: { enabled: false },
    hideCursorInOverviewRuler: true
  })
}

function disposeDiffEditor() {
  if (diffEditor) {
    // 释放当前 model
    const model = diffEditor.getModel()
    if (model) {
      model.original?.dispose()
      model.modified?.dispose()
    }
    diffEditor.dispose()
    diffEditor = null
  }
}

// ── 回退快照 ─────────────────────────────────────────
async function handleRestoreSnapshot(snap: Api.LatexManage.LatexSnapshotItem) {
  try {
    await ElMessageBox.confirm(
      '回退将覆盖当前未保存内容，是否继续？',
      '确认回退',
      {
        confirmButtonText: '确认回退',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    if (props.beforeRestoreSnapshot) {
      const ready = await props.beforeRestoreSnapshot()
      if (!ready) return
    }

    await fetchRestoreLatexSnapshot(snap.id)
    ElMessage.success('快照已恢复')
    emit('restore-complete')
  } catch {
    // 用户取消或恢复失败
  }
}

// ── 抽屉关闭时的清理 ─────────────────────────────────
function handleDrawerClosed() {
  // 如果在 diff 视图，确保 editor 被清理
  if (view.value === 'diff') {
    disposeDiffEditor()
    view.value = 'list'
    selectedSnapshot.value = null
    snapshotFiles.value = []
    selectedFileId.value = null
    modifiedFileContent.value = ''
  }
}

// ── Watch visible ────────────────────────────────────
watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      loadSnapshots()
    } else if (view.value === 'diff') {
      disposeDiffEditor()
      view.value = 'list'
      selectedSnapshot.value = null
      snapshotFiles.value = []
      selectedFileId.value = null
      modifiedFileContent.value = ''
    }
  },
  { immediate: true }
)

// ── 组件卸载清理 ─────────────────────────────────────
onBeforeUnmount(() => {
  disposeDiffEditor()
})
</script>

<style lang="scss" scoped>
/* 去掉 ElDrawer body 的内边距，让 diff 编辑器铺满 */
:deep(.el-drawer__body) {
  padding: 0;
  overflow: hidden;
}

.status-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 0;
  gap: 12px;
  color: var(--nuist-gray-400);
}

.status-text {
  font-size: 14px;
  color: var(--nuist-gray-500);
}

.empty-icon {
  font-size: 48px;
  color: var(--nuist-gray-300);
}

.snapshot-panel-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  padding: 10px 12px 12px;
  min-height: 0;
  background: var(--el-fill-color-extra-light);
}

.snapshot-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  background: var(--el-bg-color);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.summary-value {
  font-size: 16px;
  line-height: 1;
  font-weight: 700;
  color: var(--nuist-gray-800);
}

.summary-label {
  font-size: 12px;
  line-height: 1;
  color: var(--nuist-gray-500);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── 快照列表 ── */

.snapshot-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow-y: auto;
  padding: 1px 2px 0 0;
}

.snapshot-filter {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex-shrink: 0;
  min-height: 32px;
}

.snapshot-filter-empty {
  flex: 1;
  min-height: 0;
}

.snapshot-item {
  display: flex;
  align-items: center;
  position: relative;
  padding: 10px 12px 10px 14px;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  background: var(--default-box-color);
  transition: all 0.2s;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 2px;
    background: var(--el-color-primary-light-5);
  }

  &:hover {
    border-color: var(--el-color-primary-light-5);
    box-shadow: 0 6px 14px rgba(15, 23, 42, 0.08);
  }
}

.snapshot-icon-wrapper {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--el-color-primary-light-9);
  flex-shrink: 0;
  margin-right: 12px;
}

.snapshot-type-icon {
  font-size: 18px;
  color: var(--el-color-primary);
}

.snapshot-main {
  flex: 1;
  min-width: 0;
}

.snapshot-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.snapshot-name {
  font-weight: 600;
  font-size: 13px;
  color: var(--nuist-gray-800);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.snapshot-description {
  margin-bottom: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--nuist-gray-600);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.snapshot-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--nuist-gray-500);
  min-width: 0;
}

.meta-divider {
  color: var(--nuist-gray-300);
}

.snapshot-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
  margin-left: 8px;
}

/* ── 创建快照按钮：对齐笔记库表格管理页“新增笔记库”按钮 ── */

.snapshot-create-button {
  align-self: center;
  min-width: 92px;
}

/* ── Diff 视图 ── */

.diff-view {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--el-bg-color);
}

.diff-header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 6px 12px;
  background: var(--el-bg-color);
}

.diff-back-button {
  gap: 5px;
}

.diff-heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.diff-title {
  font-weight: 600;
  font-size: 13px;
  line-height: 1.25;
  color: var(--nuist-gray-800);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.diff-meta {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.25;
  color: var(--nuist-gray-500);
}

.file-selector {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 6px 12px 0;
  padding: 8px 10px;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}

.file-selector-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 82px;
  font-size: 13px;
  font-weight: 500;
  color: var(--nuist-gray-600);
  white-space: nowrap;
}

.file-selector-control {
  flex: 1;
  min-width: 0;

  :deep(.el-select__wrapper) {
    min-height: 34px;
    padding: 0 10px;
    border-radius: 8px;
    background: var(--el-bg-color);
    box-shadow: 0 0 0 1px var(--nuist-gray-200) inset;
    transition:
      box-shadow 0.2s,
      background-color 0.2s;
  }

  :deep(.el-select__wrapper:hover) {
    box-shadow: 0 0 0 1px var(--el-color-primary-light-5) inset;
  }

  :deep(.el-select__wrapper.is-focused) {
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }

  :deep(.el-select__selected-item) {
    font-size: 13px;
    color: var(--nuist-gray-700);
  }
}

.diff-editor-container {
  flex: 1;
  min-height: 0;
  margin: 8px 10px 10px;
  width: calc(100% - 20px);
  border: 1px solid var(--nuist-gray-200);
  border-radius: 6px;
  overflow: hidden;
  background: var(--el-bg-color);
  box-shadow: none;
}
</style>

<!-- 非 scoped：Monaco Editor scrollbar 样式覆盖 -->
<style lang="scss">
.latex-snapshot-drawer.el-drawer,
.latex-snapshot-drawer .el-drawer {
  overflow: hidden;
  background: var(--el-bg-color);
}

.latex-snapshot-drawer.el-drawer .el-drawer__header,
.latex-snapshot-drawer .el-drawer__header {
  margin-bottom: 0;
  padding: 12px 18px 8px;
  border-bottom: 1px solid var(--nuist-gray-200);
}

.latex-snapshot-drawer.el-drawer .el-drawer__title,
.latex-snapshot-drawer .el-drawer__title {
  font-size: 15px;
  font-weight: 700;
  line-height: 24px;
  color: var(--nuist-gray-800);
}

.latex-snapshot-drawer.el-drawer .el-drawer__close-btn,
.latex-snapshot-drawer .el-drawer__close-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.latex-snapshot-drawer.el-drawer .el-drawer__close-btn:hover,
.latex-snapshot-drawer .el-drawer__close-btn:hover {
  background: var(--el-fill-color-light);
}

.latex-snapshot-drawer.el-drawer .el-drawer__body,
.latex-snapshot-drawer .el-drawer__body {
  padding: 0;
  overflow: hidden;
  background: var(--el-bg-color);
}

.diff-editor-container .monaco-editor .scrollbar > .slider {
  width: 6px !important;
  border-radius: 3px !important;
  background: rgba(144, 147, 153, 0.3) !important;
  transition: opacity 0.3s !important;
}
.diff-editor-container .monaco-editor .scrollbar.vertical {
  width: 8px !important;
}
.diff-editor-container .monaco-editor .scrollbar.horizontal {
  height: 8px !important;
}
.diff-editor-container .monaco-editor .scrollbar > .slider:hover {
  background: rgba(144, 147, 153, 0.5) !important;
}
</style>
