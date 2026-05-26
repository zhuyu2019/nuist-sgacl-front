<template>
  <div class="nuist-latex-editor">
    <!-- File Tree Sidebar -->
    <FileTreeSidebar v-model:collapsed="fileTreeCollapsed">
      <LatexFileTree
        :key="fileTreeKey"
        :projectId="props.projectId"
        :ref="(el: any) => { if (el) fileTreeComponent = el }"
        @select-file="onSelectFile"
      />
    </FileTreeSidebar>

    <!-- Editor + Preview + Statusbar -->
    <div class="editor-main">

<!-- Floating Toolbar (仅在选中文件时显示) -->
<div v-if="currentFileId" class="latex-editor-toolbar">
  <div class="toolbar-scroll bg-[var(--default-box-color)] nuist-card-xs shadow-md">
    <div class="toolbar-inner p-1.5">
      <ElTooltip content="编译 (Ctrl+B)" placement="bottom" :show-after="500">
        <span @click.stop="handleCompile">
          <NuistIconButton
            :icon="compileStatus === 'compiling' ? 'ri:loader-4-line' : 'ri:play-circle-line'"
            :class="{ 'is-active': compileStatus === 'compiling' }"
          />
        </span>
      </ElTooltip>
      <ElDivider direction="vertical" />
      <ElTooltip content="快照历史" placement="bottom" :show-after="500">
        <span @click="snapshotPanelVisible = true">
          <NuistIconButton icon="ri:history-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="创建快照" placement="bottom" :show-after="500">
        <span @click="handleManualSnapshot">
          <NuistIconButton icon="ri:add-circle-line" />
        </span>
      </ElTooltip>
      <ElDivider direction="vertical" />
      <ElTooltip content="插入图片" placement="bottom" :show-after="500">
        <span @click="triggerImageUpload">
          <NuistIconButton icon="ri:image-add-line" />
        </span>
      </ElTooltip>
      <input
        ref="imageInputRef"
        type="file"
        accept="image/*"
        style="display:none"
        @change="handleImageUpload"
      />
    </div>
  </div>
</div>

<!-- Editor + Preview row -->
<div class="editor-preview-row">
  <!-- Editor -->
  <div class="editor-section" :style="{ width: leftPanelWidth + 'px' }">
    <LatexMonacoEditor
      v-if="currentFileId"
      ref="editorRef"
      v-model="editorContent"
      :fileName="currentFileName"
      @save="onSave"
      @upload-image="handleImageUpload"
    />
    <div v-else class="editor-placeholder">
      <el-icon :size="48"><Tickets /></el-icon>
      <p>选择文件开始编辑</p>
    </div>
    <LatexKatexPreview v-if="currentFileId" :editor="monacoEditor" />
  </div>

  <!-- Resizable Vertical Divider -->
  <div class="resize-divider" @mousedown="startResize"></div>

  <!-- Right Panel: PDF Preview -->
  <div class="right-panel">
    <SimplePdfViewer v-if="pdfUrl" :src="pdfUrl" />
    <div v-else class="pdf-placeholder">
      <el-icon :size="48"><Tickets /></el-icon>
      <p>编译后可预览 PDF</p>
    </div>
  </div>
</div>

<!-- Status Bar (spans editor + preview only) -->
<div v-if="currentFileId" class="editor-statusbar">
  <div class="statusbar-left">
    <span class="save-status" :class="saveStatus">{{ saveStatusText }}</span>
  </div>
  <div class="statusbar-right">
    <span class="compile-status" :class="compileStatus">{{ compileStatusText }}</span>
</div>
  </div>
</div>

<!-- Snapshot Panel -->
<LatexSnapshotPanel
  v-model:visible="snapshotPanelVisible"
  :projectId="projectId"
  :currentFileId="currentFileId"
  :currentFileContent="editorContent"
  @restore-complete="onRestoreComplete"
/>
<NuistProgressDialog
  v-model="compileProgressVisible"
  title="正在编译"
  :progress="compileProgress"
  :message="compileProgressMessage"
  :error="compileError"
/>
<ElDialog
  v-model="compileErrorVisible"
  title="编译失败"
  width="800px"
  :close-on-click-modal="false"
  class="compile-error-dialog"
>
  <div class="compile-error-body">
    <pre class="compile-error-log">{{ compileErrorLog }}</pre>
  </div>
  <template #footer>
    <ElButton @click="handleCopyError">复制错误信息</ElButton>
    <ElButton type="primary" @click="compileErrorVisible = false">确定</ElButton>
  </template>
</ElDialog>
</div>
</template>

<script setup lang="ts">
import LatexMonacoEditor from '@/components/business/latex-monaco-editor/index.vue'
import SimplePdfViewer from '@/components/core/media/simple-pdf-viewer/index.vue'
import LatexSnapshotPanel from '@/components/business/latex-snapshot-panel/index.vue'
import LatexKatexPreview from '@/components/business/latex-katex-preview/index.vue'
import FileTreeSidebar from '@/components/business/file-tree-sidebar/index.vue'
import LatexFileTree from '@/components/business/latex-file-tree/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistProgressDialog from '@/components/core/progress/nuist-progress-dialog/index.vue'
import * as monaco from 'monaco-editor'
import { Tickets } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  fetchGetLatexFileContent,
  fetchSaveLatexFileContent,
  fetchCreateLatexSnapshot,
  fetchUploadLatexFile
} from '@/api/latex-manage'
import { compileLatex, configureLatexCompiler } from '@/utils/latex-compiler'

defineOptions({ name: 'NuistLatexEditor' })

const props = defineProps<{
  projectId: string
}>()

// projectId 作为计算属性，方便后续用 .value 访问
const projectId = computed(() => props.projectId)

// ──────────────────────────────────────────────
// Editor Refs (for KaTeX preview)
// ──────────────────────────────────────────────

const editorRef = ref<InstanceType<typeof LatexMonacoEditor> | null>(null)
const monacoEditor = computed(() => {
  const instance = editorRef.value as any
  return instance?.getEditor?.() ?? null
})

// ──────────────────────────────────────────────
// File Editing State
// ──────────────────────────────────────────────

const currentFileId = ref('')
const currentFileName = ref('')
const editorContent = ref('')
const saveStatus = ref<'saved' | 'unsaved' | 'saving'>('saved')

/** Skip save-status watch on programmatic content loads */
let skipSaveWatch = false

// ──────────────────────────────────────────────
// Snapshot State
// ──────────────────────────────────────────────

/** Timestamp of the last snapshot (auto or manual) */
const lastSnapshotTime = ref<Date | null>(null)

/** Hash of the last saved content to detect actual changes */
const contentHash = ref('')

/** Minimum interval between auto-snapshots (5 minutes) */
const AUTO_SNAPSHOT_INTERVAL = 5 * 60 * 1000

/** Prevent concurrent snapshot creation */
const creatingSnapshot = ref(false)

const saveStatusText = computed(() => {
  switch (saveStatus.value) {
    case 'saved':
      return '已保存'
    case 'unsaved':
      return '未保存'
    case 'saving':
      return '保存中...'
  }
})

const compileStatusText = computed(() => {
  switch (compileStatus.value) {
    case 'idle':
      return ''
    case 'compiling':
      return `编译中 ${compileProgress.value}%`
    case 'success':
      return '编译成功'
    case 'error':
      return '编译失败'
  }
})

// ──────────────────────────────────────────────
// Compile State
// ──────────────────────────────────────────────

const compileStatus = ref<'idle' | 'compiling' | 'success' | 'error'>('idle')

/** Compilation progress percentage (0-100), used during 'compiling' status */
const compileProgress = ref(0)

/** 编译进度弹框是否可见 */
const compileProgressVisible = ref(false)
/** 编译进度弹框消息 */
const compileProgressMessage = ref('准备编译...')
/** 编译是否出错 */
const compileError = ref(false)

/** Compiled PDF URL to pass to preview */
const pdfUrl = ref<string | null>(null)

/** Raw compilation log for error display */
const compileLog = ref<string | null>(null)

/** 编译错误弹框 */
const compileErrorVisible = ref(false)
const compileErrorLog = ref('')

// ──────────────────────────────────────────────
// Layout State
// ──────────────────────────────────────────────

/** Left panel width in pixels (draggable split) */
const leftPanelWidth = ref(520)
const snapshotPanelVisible = ref(false)

// ── File Tree State ──
const fileTreeCollapsed = ref(false)
const fileTreeKey = ref(0)
const fileTreeComponent = ref<any>(null)
const imageInputRef = ref<HTMLInputElement | null>(null)

// ──────────────────────────────────────────────
// Snapshot Helpers
// ──────────────────────────────────────────────

/** Simple string hash to detect content changes */
function simpleHash(content: string): string {
  let hash = 0
  for (let i = 0; i < content.length; i++) {
    const chr = content.charCodeAt(i)
    hash = ((hash << 5) - hash) + chr
    hash |= 0
  }
  return hash.toString(16)
}

/** Format a Date to 'YYYY-MM-DD HH:MM' for snapshot names */
function formatSnapshotTime(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const h = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${h}:${min}`
}

/**
 * Create an auto-snapshot with standardised name "自动快照 - {timestamp}".
 * Silently fails on error — auto-snapshots are non-critical.
 */
async function createAutoSnapshot() {
  if (!projectId.value || creatingSnapshot.value) return

  creatingSnapshot.value = true
  try {
    const now = new Date()
    await fetchCreateLatexSnapshot({
      projectId: projectId.value,
      snapshotName: '自动快照 - ' + formatSnapshotTime(now)
    })
    lastSnapshotTime.value = now
  } catch {
    console.warn('[LatexEditor] Auto-snapshot creation failed')
  } finally {
    creatingSnapshot.value = false
  }
}

/**
 * Handle manual snapshot creation via toolbar button.
 * Shows a prompt for the snapshot name, then creates it.
 */
async function handleManualSnapshot() {
  if (!projectId.value) return

  try {
    const { value: name } = await ElMessageBox.prompt('输入快照名称', '创建快照', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputPlaceholder: '例如：v1.0 初稿完成',
      inputValidator: (val: string) => (val.trim() ? true : '快照名称不能为空')
    })
    if (!name) return

    await fetchCreateLatexSnapshot({
      projectId: projectId.value,
      snapshotName: name.trim()
    })
    ElMessage.success('快照创建成功')
  } catch {
    // User cancelled or creation failed — no feedback needed
  }
}

// ──────────────────────────────────────────────
// Image Upload
// ──────────────────────────────────────────────

/** Trigger the hidden file input to select an image */
const triggerImageUpload = () => {
  imageInputRef.value?.click()
}

/** Upload image and insert \includegraphics at cursor (支持文件选择器和拖拽) */
const handleImageUpload = async (payload: Event | File) => {
  let file: File | undefined
  let isFileInput = false
  let fileInput: HTMLInputElement | null = null

  if (payload instanceof File) {
    // 拖拽上传：收到的是 File 对象
    file = payload
  } else {
    // 文件选择器：收到的是 Event
    isFileInput = true
    fileInput = payload.target as HTMLInputElement
    file = fileInput.files?.[0]
  }

  if (!file) return
  if (!file.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }

  try {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('project_id', props.projectId)
    // 取文件树选中的文件夹 ID 作为 parentId
    const parentId = fileTreeComponent?.getSelectedFolderId?.() || null
    if (parentId) {
      formData.append('parentId', parentId)
    }
    const result = await fetchUploadLatexFile(formData)
    const fileName = (result as any).name || file.name

    // 在 Monaco 编辑器光标位置插入 \includegraphics
    const editor = editorRef.value?.getEditor?.()
    if (editor) {
      const selection = editor.getSelection()
      if (selection) {
        const range = new monaco.Range(
          selection.positionLineNumber,
          selection.positionColumn,
          selection.positionLineNumber,
          selection.positionColumn
        )
        editor.executeEdits('image-upload', [
          { range, text: `\\includegraphics{${fileName}}\n`, forceMoveMarkers: true }
        ])
        editor.focus()
      }
    }
    ElMessage.success('图片上传成功')
  } catch {
    ElMessage.error('图片上传失败')
  } finally {
    if (isFileInput && fileInput) {
      fileInput.value = ''
    }
  }
}

// ──────────────────────────────────────────────
// On Mount: load project info
// ──────────────────────────────────────────────

/**
 * `beforeunload` handler to warn on unsaved changes when window is closing
 * via OS-level close (Ctrl+W, Alt+F4, etc.), not our custom button.
 */
const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (saveStatus.value === 'unsaved') {
    e.preventDefault()
    // Modern browsers ignore custom message, but the prompt still shows
    e.returnValue = ''
  }
}

onMounted(async () => {
  configureLatexCompiler({ baseUrl: 'https://manuels.github.io/texlive.js' })

  if (!projectId.value) return

  window.addEventListener('beforeunload', handleBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  if (saveStatus.value === 'unsaved') {
    console.warn('[LatexEditor] Component unmounting with unsaved changes')
  }
})

// ──────────────────────────────────────────────
// File Selection
// ──────────────────────────────────────────────

const onSelectFile = async (fileId: string, fileName: string, _filePath: string) => {
  // Auto-save current file before switching
  if (currentFileId.value && saveStatus.value === 'unsaved') {
    try {
      await onSave()
    } catch {
      // If save fails, allow switching anyway
    }
  }

  currentFileId.value = fileId
  currentFileName.value = fileName
  // 切换文件时清除旧 PDF 预览
  pdfUrl.value = null
  compileStatus.value = 'idle'
  try {
    const result = await fetchGetLatexFileContent(fileId)
    skipSaveWatch = true
    editorContent.value = typeof result === 'string' ? result : (result as any).content ?? ''
    saveStatus.value = 'saved'
  } catch (e) {
    console.error('[LatexEditor] Failed to load file content:', e)
    ElMessage.error('加载文件内容失败')
  }
}

// ──────────────────────────────────────────────
// File Save
// ──────────────────────────────────────────────

const onSave = async () => {
  if (!currentFileId.value || saveStatus.value === 'saving') return

  saveStatus.value = 'saving'
  try {
    await fetchSaveLatexFileContent(currentFileId.value, editorContent.value || '')
    saveStatus.value = 'saved'

    // Auto-snapshot: only if content actually changed and it's been ≥5 min
    const currentHash = simpleHash(editorContent.value)
    if (currentHash !== contentHash.value) {
      contentHash.value = currentHash
      const now = new Date()
      if (
        !lastSnapshotTime.value ||
        now.getTime() - lastSnapshotTime.value.getTime() > AUTO_SNAPSHOT_INTERVAL
      ) {
        await createAutoSnapshot()
      }
    }
  } catch (e) {
    console.error('[LatexEditor] Failed to save file:', e)
    ElMessage.error('保存失败')
    saveStatus.value = 'unsaved'
  }
}

// ──────────────────────────────────────────────
// Editor content → save status tracking
// ──────────────────────────────────────────────

watch(editorContent, () => {
  if (skipSaveWatch) {
    skipSaveWatch = false
    return
  }
  if (saveStatus.value !== 'saving') {
    saveStatus.value = 'unsaved'
  }
})

// ──────────────────────────────────────────────
// Compilation
// ──────────────────────────────────────────────

const handleCompile = async () => {
  if (compileStatus.value === 'compiling') return
  if (!projectId.value) return

  // Save current work before compiling
  if (saveStatus.value === 'unsaved') {
    await onSave()
  }

  compileStatus.value = 'compiling'
  compileProgress.value = 0
  pdfUrl.value = null
  compileLog.value = null
  compileProgressVisible.value = true
  compileError.value = false
  compileProgressMessage.value = '正在编译...'

  try {
    // Determine main file
    let mainFile: string | undefined
    if (currentFileId.value && currentFileName.value && currentFileName.value.endsWith('.tex')) {
      mainFile = currentFileName.value
    }

    const result = await compileLatex(
      {
        projectId: projectId.value,
        mainFile
      },
      (progress) => {
        compileProgress.value = progress.percent
        if (progress.percent >= 50) {
          compileProgressMessage.value = '正在生成 PDF...'
        }
      }
    )

    compileProgress.value = 100
    compileProgressMessage.value = '编译完成'

    if (result.success) {
      pdfUrl.value = result.pdfUrl ?? null
      compileStatus.value = 'success'
    } else {
      pdfUrl.value = null
      compileStatus.value = 'error'
      compileError.value = true
      compileProgressMessage.value = '编译失败'
      // 弹窗显示编译错误日志（等进度弹窗关闭后）
      setTimeout(() => {
        compileErrorLog.value = result.log || result.error || '未知错误'
        compileErrorVisible.value = true
      }, 2200)
    }
  } catch (e) {
    console.error('[LatexEditor] Compile error:', e)
    compileStatus.value = 'error'
    pdfUrl.value = null
    compileError.value = true
    compileProgressMessage.value = '编译异常'
    compileProgress.value = 100
    setTimeout(() => {
      compileErrorLog.value = e instanceof Error ? e.message : String(e)
      compileErrorVisible.value = true
    }, 2200)
  }
}

// ── 复制编译错误信息 ──
const handleCopyError = async () => {
  try {
    await navigator.clipboard.writeText(compileErrorLog.value)
    ElMessage.success('已复制到剪贴板')
  } catch {
    ElMessage.error('复制失败')
  }
}

// ──────────────────────────────────────────────
// Keyboard Shortcuts
// ──────────────────────────────────────────────

// Ctrl+S / Cmd+S → save (page-level, for when Monaco editor does not have focus)
onKeyStroke('s', (e) => {
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault()
    onSave()
  }
})

// Ctrl+B / Cmd+B → compile
onKeyStroke('b', (e) => {
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault()
    handleCompile()
  }
})

// ──────────────────────────────────────────────
// Snapshot Restore
// ──────────────────────────────────────────────

const onRestoreComplete = () => {
  currentFileId.value = ''
  currentFileName.value = ''
  editorContent.value = ''
  saveStatus.value = 'saved'
  compileStatus.value = 'idle'
  pdfUrl.value = null
  compileLog.value = null
  // Force file tree re-mount to reload from backend
  ElMessage.success('快照恢复成功')
}

// ──────────────────────────────────────────────
// Resizable Split Divider
// ──────────────────────────────────────────────

const startResize = (e: MouseEvent) => {
  e.preventDefault()

  const startX = e.clientX
  const startWidth = leftPanelWidth.value

  const onMouseMove = (ev: MouseEvent) => {
    const delta = ev.clientX - startX
    const newWidth = startWidth + delta
    const maxWidth = window.innerWidth - 300 // ensure right panel >= 300px
    leftPanelWidth.value = Math.max(400, Math.min(newWidth, maxWidth))
  }

  const onMouseUp = () => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
}
// ── 暴露给父组件的接口 ──
defineExpose({
  onSave
})

</script>

<style scoped lang="scss">
.nuist-latex-editor {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

/* ── Floating Toolbar (matching markdown editor) ── */

.latex-editor-toolbar {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 20;
  display: flex;
  justify-content: center;
  width: auto;
  max-width: calc(100% - 40px);
  overflow: hidden;

  .toolbar-scroll {
    display: flex;
    border-radius: 10px;
    overflow-x: auto;
    overflow-y: hidden;
    flex-shrink: 0;
    scrollbar-width: none;
    -ms-overflow-style: none;
    &::-webkit-scrollbar {
      display: none;
    }
  }

  .toolbar-inner {
    display: flex;
    align-items: center;
    gap: 2px;
    > * {
      flex-shrink: 0;
    }
  }
}

:deep(.el-divider--vertical) {
  margin: 0 6px;
  height: 16px;
}

:deep(.is-active) {
  background-color: var(--el-color-primary-light-9) !important;
  border-radius: 8px !important;
  color: var(--el-color-primary) !important;
}

:deep(.is-active) .nuist-svg-icon {
  color: var(--el-color-primary) !important;
}

:global(.dark) :deep(.is-active) {
  background-color: transparent !important;
  box-shadow: inset 0 0 0 1px var(--nuist-gray-500) !important;
  color: #fff !important;
}

:global(.dark) :deep(.is-active) .nuist-svg-icon {
  color: #fff !important;
}

/* ── Status Bar (full width, spans both panels) ── */

.editor-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 28px;
  padding: 0 16px;
  background: var(--default-box-color);
  border-top: 1px solid var(--nuist-border-color);
  font-size: 12px;
  color: var(--nuist-gray-500);
  flex-shrink: 0;
}

.save-status {
  color: var(--nuist-gray-400);

  &.saved {
    color: var(--el-color-success);
  }

  &.unsaved {
    color: var(--el-color-warning);
  }

  &.saving {
    color: var(--el-color-primary);
  }
}

.compile-status {
  &.success {
    color: var(--el-color-success);
  }

  &.error {
    color: var(--el-color-danger);
  }

  &.compiling {
    color: var(--el-color-primary);
  }
}

/* ── Body Split Layout ── */


.editor-main {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  position: relative;
}

.editor-preview-row {
  display: flex;
  flex: 1;
  overflow: hidden;
  min-height: 0;
}
/* ── Editor Section ── */

.editor-section {
  flex-shrink: 0;
  overflow: hidden;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.editor-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 12px;
  color: var(--nuist-gray-400);
  user-select: none;

  p {
    margin: 0;
    font-size: 14px;
  }
}

/* ── Resizable Divider ── */

.resize-divider {
  width: 4px;
  cursor: col-resize;
  background: transparent;
  transition: background 0.15s;
  flex-shrink: 0;
  position: relative;

  &:hover,
  &:active {
    background: var(--el-color-primary-light-5);
  }
}

/* ── Right Panel ── */

.right-panel {
  flex: 1;
  min-width: 300px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.pdf-placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--nuist-gray-400);
  user-select: none;

  p {
    margin: 0;
    font-size: 14px;
  }
}

/* ── 编译错误弹框 ── */
:deep(.compile-error-dialog .el-dialog__body) {
  padding: 16px 20px;
}

.compile-error-body {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.compile-error-log {
  margin: 0;
  padding: 12px 16px;
  font-size: 12px;
  line-height: 1.6;
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--el-text-color-primary);
}
</style>
