<template>
  <ElDrawer
    :model-value="visible"
    @update:model-value="$emit('update:visible', $event)"
    title="快照历史"
    size="800px"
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
        <ElButton type="primary" size="small" @click="handleCreateSnapshot" :disabled="creating">
          <ElIcon v-if="creating" class="is-loading"><Loading /></ElIcon>
          {{ creating ? '创建中...' : '创建快照' }}
        </ElButton>
      </div>

      <!-- 快照列表 -->
      <div v-else class="snapshot-list">
        <div
          v-for="snap in snapshots"
          :key="snap.id"
          class="snapshot-item"
        >
          <div class="snapshot-icon-wrapper">
            <NuistSvgIcon :icon="snap.snapshotName.includes('自动') ? 'ri:time-line' : 'ri:bookmark-line'" class="snapshot-type-icon" />
          </div>
          <div class="snapshot-main">
            <div class="snapshot-header">
              <span class="snapshot-name">{{ snap.snapshotName }}</span>
              <ElTag
                :type="snap.snapshotName.includes('自动') ? 'info' : 'success'"
                size="small"
                effect="plain"
                round
              >
                {{ snap.snapshotName.includes('自动') ? '自动' : '手动' }}
              </ElTag>
            </div>
            <div class="snapshot-meta">
              <span class="snapshot-time">{{ formatTime(snap.createdAt) }}</span>
              <span class="meta-divider">·</span>
              <span class="snapshot-files">{{ snap.fileCount }} 个文件</span>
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

        <!-- 创建快照按钮（列表底部） -->
        <div class="create-snapshot-card" @click="handleCreateSnapshot">
          <NuistSvgIcon icon="ri:add-circle-line" />
          <span>{{ creating ? '创建中...' : '创建快照' }}</span>
        </div>
      </div>
    </template>

    <!-- ======== 差异对比视图 ======== -->
    <template v-else-if="view === 'diff'">
      <div class="diff-header">
        <ElButton size="small" @click="switchToListView">
          返回列表
        </ElButton>
        <span class="diff-title">{{ selectedSnapshot?.snapshotName }}</span>
      </div>

      <!-- 文件选择器（快照包含多个文件时） -->
      <div v-if="snapshotFiles.length > 1" class="file-selector">
        <span class="file-selector-label">对比文件：</span>
        <ElSelect
          v-model="selectedFileId"
          size="small"
          style="width: 100%"
          @change="handleFileChange"
        >
          <ElOption
            v-for="f in snapshotFiles"
            :key="f.id"
            :label="f.fileName"
            :value="f.id"
          />
        </ElSelect>
      </div>

      <!-- Monaco DiffEditor 容器 -->
      <div ref="diffContainerRef" class="diff-editor-container"></div>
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
import { ref, watch, onBeforeUnmount, nextTick } from 'vue'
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
  currentFileContent: string
  visible: boolean
}>()

// ── Emits ────────────────────────────────────────────
const emit = defineEmits<{
  'update:visible': [value: boolean]
  'restore-complete': []
}>()

// ── View 状态 ───────────────────────────────────────
type PanelView = 'list' | 'diff'
const view = ref<PanelView>('list')
const loading = ref(false)
const creating = ref(false)
const snapshots = ref<Api.LatexManage.LatexSnapshotItem[]>([])

// ── Diff 状态 ────────────────────────────────────────
const selectedSnapshot = ref<Api.LatexManage.LatexSnapshotDetailItem | null>(null)
const snapshotFiles = ref<Api.LatexManage.LatexSnapshotFileItem[]>([])
const selectedFileId = ref<string | null>(null)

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
    if (props.currentFileId) {
      const matched = snapshotFiles.value.find(
        (f) => f.fileId === props.currentFileId
      )
      selectedFileId.value = matched?.id ?? snapshotFiles.value[0]?.id ?? null
    } else {
      selectedFileId.value = snapshotFiles.value[0]?.id ?? null
    }

    view.value = 'diff'

    // 等待 DOM 更新后创建 diff 编辑器
    await nextTick()
    createDiffEditor()
  } catch {
    ElMessage.error('获取快照详情失败')
  }
}

// ── 切换文件 ─────────────────────────────────────────
function handleFileChange() {
  updateDiffEditor()
}

// ── 返回列表视图 ─────────────────────────────────────
function switchToListView() {
  disposeDiffEditor()
  selectedSnapshot.value = null
  snapshotFiles.value = []
  selectedFileId.value = null
  view.value = 'list'
}

// ── Monaco DiffEditor ────────────────────────────────
function getSelectedFileContent(): string {
  if (!selectedFileId.value) return ''
  const file = snapshotFiles.value.find((f) => f.id === selectedFileId.value)
  return file?.content || ''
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

  updateDiffEditor()
}

function updateDiffEditor() {
  if (!diffEditor) return

  const originalContent = getSelectedFileContent()
  const modifiedContent = props.currentFileContent

  const originalModel = monaco.editor.createModel(originalContent, 'latex')
  const modifiedModel = monaco.editor.createModel(modifiedContent, 'latex')

  diffEditor.setModel({
    original: originalModel,
    modified: modifiedModel
  })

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

/* ── 快照列表 ── */

.snapshot-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.snapshot-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  background: var(--default-box-color);
  transition: all 0.2s;

  &:hover {
    border-color: var(--nuist-gray-300);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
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

.snapshot-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--nuist-gray-500);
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

/* ── 创建快照卡片 ── */

.create-snapshot-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  border: 1px dashed var(--nuist-gray-300);
  border-radius: 8px;
  cursor: pointer;
  color: var(--nuist-gray-500);
  font-size: 13px;
  transition: all 0.2s;

  &:hover {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

/* ── Diff 视图 ── */

.diff-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.diff-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--nuist-gray-800);
}

.file-selector {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.file-selector-label {
  font-size: 13px;
  color: var(--nuist-gray-500);
  white-space: nowrap;
}

.diff-editor-container {
  width: 100%;
  height: calc(100vh - 180px);
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  overflow: hidden;
}
</style>

<!-- 非 scoped：Monaco Editor scrollbar 样式覆盖 -->
<style lang="scss">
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
