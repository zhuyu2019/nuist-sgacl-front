<template>
  <div class="nuist-latex-editor">
    <!-- File Tree Sidebar -->
    <FileTreeSidebar v-model:collapsed="fileTreeCollapsed">
      <LatexFileTree
        :key="fileTreeKey"
        :projectId="props.projectId"
        :main-file="projectMainFile"
        :ref="(el: any) => { if (el) fileTreeComponent = el }"
        @select-file="onSelectFile"
        @tree-changed="onLatexTreeChanged"
        @file-deleted="handleLatexFilesDeleted"
        @set-main-file="handleSetMainFileFromTree"
      />
    </FileTreeSidebar>

    <!-- Editor + Preview + Statusbar -->
    <div class="editor-main">

<!-- Floating Toolbar (仅在选中文件时显示) -->
<div v-if="currentFileId" class="latex-editor-toolbar">
  <div class="toolbar-scroll bg-[var(--default-box-color)] nuist-card-xs shadow-md">
    <div class="toolbar-inner p-1.5">
      <ElTooltip content="保存 (Ctrl+S)" placement="bottom" :show-after="500">
        <span @click.stop="handleToolbarSave">
          <NuistIconButton
            :icon="saveStatus === 'saving' ? 'ri:loader-4-line' : 'ri:save-line'"
            :class="{ 'is-active': saveStatus === 'unsaved' || saveStatus === 'saving' }"
          />
        </span>
      </ElTooltip>
      <ElDivider direction="vertical" />
      <ElTooltip content="撤销 (Ctrl+Z)" placement="bottom" :show-after="500">
        <span @click.stop="runEditorCommand('undo')">
          <NuistIconButton icon="ri:arrow-go-back-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="重做 (Ctrl+Y)" placement="bottom" :show-after="500">
        <span @click.stop="runEditorCommand('redo')">
          <NuistIconButton icon="ri:arrow-go-forward-line" />
        </span>
      </ElTooltip>
      <ElDivider direction="vertical" />
      <ElTooltip :content="compileTargetTooltip" placement="bottom" :show-after="500">
        <span class="compile-target-pill" :class="{ 'is-current-file': compileTargetIsCurrentFile }">
          <NuistSvgIcon icon="ri:file-paper-2-line" />
          <span>{{ compileTargetLabel }}</span>
        </span>
      </ElTooltip>
      <ElTooltip content="编译主文件 (Ctrl+B)" placement="bottom" :show-after="500">
        <span @click.stop="handleCompile()">
          <NuistIconButton
            :icon="compileStatus === 'compiling' ? 'ri:loader-4-line' : 'ri:play-circle-line'"
            :class="{ 'is-active': compileStatus === 'compiling' }"
          />
        </span>
      </ElTooltip>
      <ElTooltip content="编译选项" placement="bottom" :show-after="500">
        <ElDropdown trigger="click" @command="handleCompileCommand">
          <span>
            <NuistIconButton icon="ri:arrow-down-s-line" />
          </span>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="main">编译主文件</ElDropdownItem>
              <ElDropdownItem command="current" :disabled="!currentFileIsTex">
                将当前文件设为主文件并编译
              </ElDropdownItem>
              <ElDropdownItem command="settings">主文件设置</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </ElTooltip>
      <ElTooltip content="自动编译" placement="bottom" :show-after="500">
        <span class="auto-compile-toggle" @click.stop>
          <NuistSvgIcon icon="ri:flashlight-line" />
          <ElSwitch v-model="autoCompileEnabled" size="small" />
        </span>
      </ElTooltip>
      <ElTooltip content="查看编译日志" placement="bottom" :show-after="500">
        <span @click.stop="openCompileLog">
          <NuistIconButton icon="ri:file-list-3-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="清理编译缓存" placement="bottom" :show-after="500">
        <span @click.stop="handleCleanCompileCache">
          <NuistIconButton icon="ri:delete-bin-6-line" />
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
      <ElTooltip content="主文件设置" placement="bottom" :show-after="500">
        <span @click="openMainFileDialog">
          <NuistIconButton icon="ri:file-settings-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="插入常用结构" placement="bottom" :show-after="500">
        <ElDropdown trigger="click" @command="insertLatexStructure">
          <span>
            <NuistIconButton icon="ri:code-box-line" />
          </span>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="section">章节</ElDropdownItem>
              <ElDropdownItem command="equation">公式环境</ElDropdownItem>
              <ElDropdownItem command="table">表格环境</ElDropdownItem>
              <ElDropdownItem command="citation">引用</ElDropdownItem>
              <ElDropdownItem command="bibliography">参考文献</ElDropdownItem>
              <ElDropdownItem command="figure">图片环境</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </ElTooltip>
      <ElDivider direction="vertical" />
      <ElTooltip content="插入图片" placement="bottom" :show-after="500">
        <span @click="triggerImageUpload">
          <NuistIconButton icon="ri:image-add-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="刷新 PDF 预览" placement="bottom" :show-after="500">
        <span @click.stop="refreshPdfPreview">
          <NuistIconButton icon="ri:refresh-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="打开 PDF" placement="bottom" :show-after="500">
        <span @click.stop="openPdfPreview">
          <NuistIconButton icon="ri:file-pdf-2-line" />
        </span>
      </ElTooltip>
      <ElTooltip content="AI 助手" placement="bottom" :show-after="500">
        <span @click.stop="emit('toggle-ai-assistant')">
          <NuistIconButton icon="ri:ai-generate" :class="{ 'is-active': props.showAiPanel }" />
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
    <SimplePdfViewer
      v-if="pdfUrl"
      :src="pdfUrl"
      :initial-page="pdfPreviewPage"
      @page-change="handlePdfPageChange"
    />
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
  :currentFilePath="currentFilePath"
  :currentFileContent="editorContent"
  :before-create-snapshot="prepareSnapshotCreation"
  :before-restore-snapshot="createSnapshotBeforeRestore"
  :get-current-file-content-by-snapshot-file="getCurrentFileContentBySnapshotFile"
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
  :title="compileDialogTitle"
  width="800px"
  :close-on-click-modal="false"
  class="compile-error-dialog"
>
  <div class="compile-error-body">
    <div v-if="compileErrorLocations.length" class="compile-error-summary">
      <button
        v-for="(item, index) in compileErrorLocations"
        :key="`${item.filePath || 'current'}-${item.line}-${index}`"
        type="button"
        class="compile-error-item"
        @click="jumpToCompileError(item)"
      >
        <span class="compile-error-location">
          {{ item.filePath || currentFilePath || currentFileName }}:{{ item.line }}
        </span>
        <span class="compile-error-message">{{ item.message }}</span>
      </button>
    </div>
    <pre class="compile-error-log">{{ compileErrorLog }}</pre>
  </div>
  <template #footer>
    <ElButton @click="handleCopyError">复制错误信息</ElButton>
    <ElButton type="primary" @click="compileErrorVisible = false">确定</ElButton>
  </template>
</ElDialog>
<ElDialog
  v-model="mainFileDialogVisible"
  :title="mainFileDialogMode === 'compile' ? '选择主文件' : '主文件设置'"
  width="480px"
  :close-on-click-modal="false"
  @close="closeMainFileDialog"
>
  <ElForm label-width="84px">
    <ElFormItem label="主文件">
      <ElSelect
        v-model="mainFileDraft"
        placeholder="请选择主文件"
        clearable
        filterable
        class="w-full"
      >
        <ElOption
          v-for="filePath in latexFileOptions"
          :key="filePath"
          :label="filePath"
          :value="filePath"
        />
      </ElSelect>
    </ElFormItem>
  </ElForm>
  <template #footer>
    <ElButton @click="closeMainFileDialog">取消</ElButton>
    <ElButton type="primary" :loading="savingMainFile" @click="saveMainFile">
      {{ mainFileDialogMode === 'compile' ? '保存并编译' : '保存' }}
    </ElButton>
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
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import NuistProgressDialog from '@/components/core/progress/nuist-progress-dialog/index.vue'
import * as monaco from 'monaco-editor'
import { Tickets } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  fetchGetLatexProjectDetail,
  fetchGetLatexFileContent,
  fetchSaveLatexFileContent,
  fetchCreateLatexSnapshot,
  fetchUploadLatexFile,
  fetchUpdateLatexProject,
  fetchCleanLatexCompileCache
} from '@/api/latex-manage'
import { compileLatex, configureLatexCompiler } from '@/utils/latex-compiler'

defineOptions({ name: 'NuistLatexEditor' })

interface Props {
  projectId: string
  showAiPanel?: boolean
}

interface LatexEditorContext {
  currentFileId: string
  currentFileName: string
  currentFilePath: string
  selectedText: string
}

interface Emits {
  (e: 'toggle-ai-assistant'): void
  (e: 'context-change', context: LatexEditorContext): void
}

const props = withDefaults(defineProps<Props>(), {
  showAiPanel: false
})

const emit = defineEmits<Emits>()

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
const currentFilePath = ref('')
const editorContent = ref('')
const selectedText = ref('')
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
const autoCompileEnabled = ref(false)

interface CompileErrorLocation {
  filePath?: string
  line: number
  column?: number
  message: string
  raw: string
}

interface LatexFileEntry {
  id: string
  name: string
  path: string
  fileType?: Api.LatexManage.LatexFileItem['fileType']
}

interface ChineseLatexCompatibilityFix {
  fixedContent: string
  originalClass?: string
  fixedClass?: string
  removedInputenc: boolean
}

const compileErrorLocations = ref<CompileErrorLocation[]>([])
const compileMarkerOwner = 'nuist-latex-compile'

/** 项目主文件设置 */
const projectMainFile = ref<string | null>(null)
const mainFileDialogVisible = ref(false)
const mainFileDialogMode = ref<'settings' | 'compile'>('settings')
const mainFileDraft = ref<string | null>(null)
const latexFileOptions = ref<string[]>([])
const latexFileEntries = ref<LatexFileEntry[]>([])
const projectTextFileEntries = ref<LatexFileEntry[]>([])
const projectFileEntries = ref<LatexFileEntry[]>([])
const latexFileTreeLoaded = ref(false)
const savingMainFile = ref(false)
const pdfPreviewPage = ref(1)
let autoCompileTimer: number | null = null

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
let selectionChangeDisposable: { dispose: () => void } | null = null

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

    const ready = await prepareSnapshotCreation()
    if (!ready) return

    await fetchCreateLatexSnapshot({
      projectId: projectId.value,
      snapshotName: name.trim()
    })
    ElMessage.success('快照创建成功')
  } catch {
    // User cancelled or creation failed — no feedback needed
  }
}

async function prepareSnapshotCreation(): Promise<boolean> {
  if (saveStatus.value === 'saving') {
    ElMessage.warning('正在保存，请稍后再创建快照')
    return false
  }

  if (saveStatus.value === 'unsaved') {
    const saved = await onSave()
    if (!saved) {
      ElMessage.warning('当前文件保存失败，已取消创建快照')
      return false
    }
  }

  return true
}

async function createSnapshotBeforeRestore(): Promise<boolean> {
  const ready = await prepareSnapshotCreation()
  if (!ready) return false

  if (!projectId.value) return false

  try {
    await fetchCreateLatexSnapshot({
      projectId: projectId.value,
      snapshotName: '回退前备份 - ' + formatSnapshotTime(new Date())
    })
    return true
  } catch {
    ElMessage.error('回退前备份创建失败，已取消回退')
    return false
  }
}

async function getCurrentFileContentBySnapshotFile(
  file: Api.LatexManage.LatexSnapshotFileItem
): Promise<string> {
  const currentEntries = getTextFileEntries()
  const snapshotPath = normalizeProjectPath(file.relativePath)

  const matchedByPath = snapshotPath
    ? currentEntries.find((entry) => normalizeProjectPath(entry.path) === snapshotPath)
    : undefined
  const matchedById = currentEntries.find((entry) => entry.id === file.fileId)
  const matchedByName = !snapshotPath
    ? currentEntries.filter((entry) => entry.name === file.fileName)
    : []
  const targetEntry = matchedByPath || matchedById || (matchedByName.length === 1 ? matchedByName[0] : undefined)

  if (!targetEntry) {
    return ''
  }

  if (targetEntry.id === currentFileId.value) {
    return editorContent.value
  }

  try {
    const result = await fetchGetLatexFileContent(targetEntry.id, { showErrorMessage: false })
    return typeof result === 'string' ? result : (result as any).content ?? ''
  } catch {
    return ''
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
    // 取文件树选中的文件夹 ID 作为 parent_id
    const parentId = fileTreeComponent.value?.getSelectedFolderId?.() || null
    if (parentId) {
      formData.append('parent_id', parentId)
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
  await loadProjectSettings()
})

const compileDialogTitle = computed(() => (compileStatus.value === 'error' ? '编译失败' : '编译日志'))

const currentNormalizedFilePath = computed(() =>
  normalizeProjectPath(currentFilePath.value || currentFileName.value)
)

const currentFileIsTex = computed(() => currentNormalizedFilePath.value.toLowerCase().endsWith('.tex'))

const latexEditorContext = computed<LatexEditorContext>(() => ({
  currentFileId: currentFileId.value,
  currentFileName: currentFileName.value,
  currentFilePath: currentFilePath.value,
  selectedText: selectedText.value
}))

function refreshSelectedText() {
  const editor = monacoEditor.value
  const selection = editor?.getSelection()
  const model = editor?.getModel()
  selectedText.value = selection && model ? model.getValueInRange(selection) : ''
}

watch(
  latexEditorContext,
  (context) => {
    emit('context-change', context)
  },
  { immediate: true }
)

watch(monacoEditor, (editor) => {
  selectionChangeDisposable?.dispose()
  selectionChangeDisposable = null
  if (!editor) {
    selectedText.value = ''
    return
  }
  selectionChangeDisposable = editor.onDidChangeCursorSelection(() => refreshSelectedText())
  refreshSelectedText()
})

const compileTargetPath = computed(() => projectMainFile.value || currentNormalizedFilePath.value)

const compileTargetIsCurrentFile = computed(() => {
  if (!currentNormalizedFilePath.value || !compileTargetPath.value) return false
  return normalizeProjectPath(compileTargetPath.value) === currentNormalizedFilePath.value
})

const compileTargetLabel = computed(() => {
  const target = compileTargetPath.value
  if (!target) return '未设置主文件'
  return compileTargetIsCurrentFile.value ? `当前文件：${target}` : `主文件：${target}`
})

const compileTargetTooltip = computed(() => {
  const target = compileTargetPath.value
  if (!target) return '未设置主文件，编译时会引导选择'
  if (compileTargetIsCurrentFile.value) return `当前会编译「${target}」`
  return `当前会编译主文件「${target}」，不是正在编辑的「${currentNormalizedFilePath.value}」`
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  selectionChangeDisposable?.dispose()
  selectionChangeDisposable = null
  if (autoCompileTimer) {
    window.clearTimeout(autoCompileTimer)
    autoCompileTimer = null
  }
  if (saveStatus.value === 'unsaved') {
    console.warn('[LatexEditor] Component unmounting with unsaved changes')
  }
})

// ──────────────────────────────────────────────
// File Selection
// ──────────────────────────────────────────────

const onSelectFile = async (fileId: string, fileName: string, filePath: string) => {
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
  currentFilePath.value = normalizeProjectPath(filePath || fileName)
  selectedText.value = ''
  // 切换文件时清除旧 PDF 预览
  pdfUrl.value = null
  compileStatus.value = 'idle'
  try {
    const result = await fetchGetLatexFileContent(fileId)
    skipSaveWatch = true
    editorContent.value = typeof result === 'string' ? result : (result as any).content ?? ''
    saveStatus.value = 'saved'
    await nextTick()
    applyCompileMarkers()
  } catch (e) {
    console.error('[LatexEditor] Failed to load file content:', e)
    ElMessage.error('加载文件内容失败')
  }
}

async function loadProjectSettings() {
  if (!projectId.value) return

  try {
    const project = await fetchGetLatexProjectDetail(projectId.value)
    projectMainFile.value = project.mainFile || null
    await validateProjectMainFile()
  } catch (e) {
    console.warn('[LatexEditor] Failed to load project settings:', e)
  }
}

function openMainFileDialog() {
  mainFileDialogMode.value = 'settings'
  syncLatexFileEntriesFromTree()
  latexFileOptions.value = latexFileEntries.value.map((item) => item.path)
  mainFileDraft.value =
    projectMainFile.value || latexFileOptions.value.find((path) => path.endsWith('main.tex')) || null
  mainFileDialogVisible.value = true
}

function openMainFileCompileDialog() {
  mainFileDialogMode.value = 'compile'
  syncLatexFileEntriesFromTree()
  latexFileOptions.value = latexFileEntries.value.map((item) => item.path)
  mainFileDraft.value =
    projectMainFile.value ||
    latexFileOptions.value.find((path) => path.endsWith('main.tex')) ||
    latexFileOptions.value[0] ||
    null
  mainFileDialogVisible.value = true
}

function closeMainFileDialog() {
  mainFileDialogVisible.value = false
  mainFileDialogMode.value = 'settings'
}

async function saveMainFile() {
  if (!projectId.value) return

  syncLatexFileEntriesFromTree()
  const mainFile = mainFileDraft.value ? normalizeProjectPath(mainFileDraft.value) : null
  if (mainFileDialogMode.value === 'compile' && !mainFile) {
    ElMessage.warning('请选择主文件后再编译')
    return
  }
  if (mainFile && !hasLatexFile(mainFile)) {
    ElMessage.warning('主文件不存在，请重新选择')
    return
  }

  savingMainFile.value = true
  const shouldCompileAfterSave = mainFileDialogMode.value === 'compile'
  try {
    const saved = await persistProjectMainFile(mainFile)
    if (!saved) return
    closeMainFileDialog()
    ElMessage.success('主文件已保存')
    if (shouldCompileAfterSave) {
      await handleCompile()
    }
  } finally {
    savingMainFile.value = false
  }
}

const onLatexTreeChanged = async (files: LatexFileEntry[]) => {
  projectTextFileEntries.value = getTextFileEntries().map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  projectFileEntries.value = getProjectFileEntries().map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  latexFileEntries.value = files.map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  latexFileTreeLoaded.value = true

  if (mainFileDialogVisible.value) {
    latexFileOptions.value = latexFileEntries.value.map((item) => item.path)
    if (mainFileDraft.value && !hasLatexFile(mainFileDraft.value)) {
      mainFileDraft.value = latexFileOptions.value.find((path) => path.endsWith('main.tex')) || null
    }
  }

  await validateProjectMainFile()
}

function handleLatexFilesDeleted(fileIds: string[]) {
  if (!currentFileId.value || !fileIds.includes(currentFileId.value)) return

  currentFileId.value = ''
  currentFileName.value = ''
  currentFilePath.value = ''
  editorContent.value = ''
  selectedText.value = ''
  saveStatus.value = 'saved'
  compileStatus.value = 'idle'
  pdfUrl.value = null
  compileLog.value = null
  clearCompileMarkers()
}

function hasLatexFile(path: string): boolean {
  const normalized = normalizeProjectPath(path)
  return Boolean(resolveLatexFilePath(normalized))
}

function resolveLatexFilePath(path: string): string | null {
  const normalized = normalizeProjectPath(path)
  if (!normalized) return null

  const entries = latexFileEntries.value.map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  const exact = entries.find((item) => item.path === normalized)
  if (exact) return exact.path

  const suffixMatches = entries.filter((item) => item.path.endsWith(`/${normalized}`))
  if (suffixMatches.length === 1) return suffixMatches[0].path

  return null
}

function syncLatexFileEntriesFromTree() {
  const files = getLatexFileEntries()
  const textFiles = getTextFileEntries()
  const projectFiles = getProjectFileEntries()
  if (files.length === 0 && latexFileTreeLoaded.value) return

  latexFileEntries.value = files.map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  projectTextFileEntries.value = textFiles.map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  projectFileEntries.value = projectFiles.map((item) => ({
    ...item,
    path: normalizeProjectPath(item.path)
  }))
  if (files.length > 0) {
    latexFileTreeLoaded.value = true
  }
}

async function handleSetMainFileFromTree(filePath: string) {
  syncLatexFileEntriesFromTree()
  const normalized = normalizeProjectPath(filePath)
  const mainFile = resolveLatexFilePath(normalized)
  if (!mainFile) {
    ElMessage.warning('只能将项目内的 .tex 文件设为主文件')
    return
  }

  const saved = await persistProjectMainFile(mainFile)
  if (saved) {
    ElMessage.success(`已将「${mainFile}」设为主文件`)
  }
}

async function persistProjectMainFile(mainFile: string | null): Promise<boolean> {
  if (!projectId.value) return false

  try {
    await fetchUpdateLatexProject(projectId.value, { mainFile })
    projectMainFile.value = mainFile
    return true
  } catch (e) {
    console.error('[LatexEditor] Failed to update main file:', e)
    ElMessage.error('主文件保存失败')
    return false
  }
}

async function validateProjectMainFile() {
  if (!projectId.value || !latexFileTreeLoaded.value || !projectMainFile.value) return
  if (hasLatexFile(projectMainFile.value)) return

  const staleMainFile = projectMainFile.value
  projectMainFile.value = null
  mainFileDraft.value = mainFileDialogVisible.value
    ? latexFileOptions.value.find((path) => path.endsWith('main.tex')) || null
    : null

  const cleared = await persistProjectMainFile(null)
  if (cleared) {
    ElMessage.warning(`主文件「${staleMainFile}」已不存在，已清空设置`)
  } else {
    projectMainFile.value = staleMainFile
  }
}

// ──────────────────────────────────────────────
// File Save
// ──────────────────────────────────────────────

const onSave = async (options: { triggerAutoCompile?: boolean } = {}): Promise<boolean> => {
  if (!currentFileId.value) return true
  if (saveStatus.value === 'saving') return false

  const triggerAutoCompile = options.triggerAutoCompile !== false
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
    if (triggerAutoCompile && autoCompileEnabled.value) {
      scheduleAutoCompile()
    }
    return true
  } catch (e) {
    console.error('[LatexEditor] Failed to save file:', e)
    ElMessage.error('保存失败')
    saveStatus.value = 'unsaved'
    return false
  }
}

function scheduleAutoCompile() {
  if (autoCompileTimer) {
    window.clearTimeout(autoCompileTimer)
  }
  autoCompileTimer = window.setTimeout(() => {
    autoCompileTimer = null
    if (autoCompileEnabled.value && compileStatus.value !== 'compiling') {
      void handleCompile({ skipSave: true })
    }
  }, 1500)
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
// 编译错误定位
// ──────────────────────────────────────────────

function normalizeProjectPath(path?: string | null): string {
  return (path || '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/^files\//, '')
}

function getLatexFileEntries(): Array<{ id: string; name: string; path: string }> {
  return fileTreeComponent.value?.getLatexFileEntries?.() || []
}

function getLatexFileEntryByPath(path?: string | null): LatexFileEntry | undefined {
  const normalized = normalizeProjectPath(path)
  if (!normalized) return undefined

  return projectTextFileEntries.value.find((item) => normalizeProjectPath(item.path) === normalized)
}

function getTextFileEntries(): LatexFileEntry[] {
  return fileTreeComponent.value?.getTextFileEntries?.() || getLatexFileEntries()
}

function getProjectFileEntries(): LatexFileEntry[] {
  return fileTreeComponent.value?.getProjectFileEntries?.() || getTextFileEntries()
}

function resolveCompileErrorFilePath(rawFile?: string): string | undefined {
  if (!rawFile) return projectMainFile.value || currentFilePath.value || currentFileName.value

  const normalized = normalizeProjectPath(rawFile)
  const entries = projectTextFileEntries.value.length ? projectTextFileEntries.value : getTextFileEntries()
  const matched = entries.find((item) => {
    const itemPath = normalizeProjectPath(item.path)
    return itemPath === normalized || itemPath.endsWith(`/${normalized}`) || normalized.endsWith(`/${itemPath}`)
  })

  return matched?.path || normalized
}

function resolveProjectAssetPath(reference: string, fromFile: string, extensions: string[] = []): string | null {
  const cleanRef = normalizeProjectPath(reference.trim().replace(/^['"]|['"]$/g, ''))
  if (!cleanRef) return null

  const fromDir = normalizeProjectPath(fromFile).split('/').slice(0, -1).join('/')
  const candidates = new Set<string>()
  const addCandidate = (path: string) => {
    const normalized = normalizeProjectPath(path).replace(/\/+/g, '/')
    if (!normalized) return
    candidates.add(normalized)
    extensions.forEach((ext) => {
      if (!normalized.toLowerCase().endsWith(ext)) candidates.add(`${normalized}${ext}`)
    })
  }

  addCandidate(cleanRef)
  if (fromDir) addCandidate(`${fromDir}/${cleanRef}`)
  return Array.from(candidates).find((candidate) =>
    projectFileEntries.value.some((item) => normalizeProjectPath(item.path) === candidate)
  ) || null
}

function collectLatexReferences(content: string): Array<{ type: 'include' | 'input' | 'image'; value: string }> {
  const refs: Array<{ type: 'include' | 'input' | 'image'; value: string }> = []
  const includePattern = /\\(include|input)\s*\{([^}]+)\}/g
  const imagePattern = /\\includegraphics(?:\[[^\]]*])?\s*\{([^}]+)\}/g
  let match: RegExpExecArray | null

  while ((match = includePattern.exec(content))) {
    refs.push({ type: match[1] as 'include' | 'input', value: match[2] })
  }
  while ((match = imagePattern.exec(content))) {
    refs.push({ type: 'image', value: match[1] })
  }

  return refs
}

async function ensureProjectResourceReferencesBeforeCompile(): Promise<boolean> {
  const targetPath = normalizeProjectPath(projectMainFile.value || currentNormalizedFilePath.value)
  if (!targetPath) return true

  syncLatexFileEntriesFromTree()
  const missing: string[] = []
  const visited = new Set<string>()

  async function visit(filePath: string) {
    const normalizedPath = normalizeProjectPath(filePath)
    if (!normalizedPath || visited.has(normalizedPath)) return
    visited.add(normalizedPath)

    const entryContent = await loadCompileEntryContent(normalizedPath)
    if (!entryContent) {
      missing.push(`找不到章节文件：${normalizedPath}`)
      return
    }

    for (const ref of collectLatexReferences(entryContent.content)) {
      if (ref.type === 'image') {
        const imagePath = resolveProjectAssetPath(ref.value, normalizedPath, [
          '.pdf',
          '.png',
          '.jpg',
          '.jpeg',
          '.eps'
        ])
        if (!imagePath) missing.push(`找不到图片：${ref.value}（引用自 ${normalizedPath}）`)
        continue
      }

      const includePath = resolveProjectAssetPath(ref.value, normalizedPath, ['.tex'])
      if (!includePath) {
        missing.push(`找不到 ${ref.type === 'include' ? 'include' : 'input'} 文件：${ref.value}（引用自 ${normalizedPath}）`)
        continue
      }
      await visit(includePath)
    }
  }

  await visit(targetPath)
  if (!missing.length) return true

  await ElMessageBox.alert(missing.slice(0, 8).join('\n'), '编译资源缺失', {
    confirmButtonText: '知道了',
    type: 'warning'
  })
  return false
}

function compactCompileMessage(message: string): string {
  const text = message.replace(/^!+\s*/, '').trim()
  if (!text) return 'LaTeX 编译错误'

  const fileNotFound = text.match(/LaTeX Error:\s*File [`']([^`']+)[`'] not found/i)
  if (fileNotFound) {
    return `找不到文件「${fileNotFound[1]}」，请检查图片、样式文件或 include/input 路径是否正确`
  }

  const undefinedEnvironment = text.match(/LaTeX Error:\s*Environment\s+([^\s]+)\s+undefined/i)
  if (undefinedEnvironment) {
    return `环境「${undefinedEnvironment[1]}」未定义，请检查拼写或是否缺少对应宏包`
  }

  const beginEndedBy = text.match(/LaTeX Error:\s*\\begin\{([^}]+)\}.*ended by\s*\\end\{([^}]+)\}/i)
  if (beginEndedBy) {
    return `环境未正确闭合：\\begin{${beginEndedBy[1]}} 被 \\end{${beginEndedBy[2]}} 结束`
  }

  if (/Undefined control sequence/i.test(text)) {
    return '存在未定义命令，请检查命令拼写或是否缺少对应宏包'
  }

  if (/Missing \$ inserted/i.test(text)) {
    return '正文中可能直接使用了数学符号，请用 $...$ 或公式环境包裹'
  }

  if (/Unicode character|not set up for use with LaTeX/i.test(text)) {
    return '当前模板可能不支持中文或 Unicode 字符，建议使用 ctexart/ctexrep 并用 XeLaTeX 编译'
  }

  if (/Runaway argument/i.test(text)) {
    return '参数没有正确结束，请检查花括号是否成对闭合'
  }

  if (/Emergency stop/i.test(text)) {
    return 'LaTeX 被迫停止，通常是文件结构未闭合或交互式错误没有被正常处理'
  }

  return text
}

function parseCompileErrorLog(log: string): CompileErrorLocation[] {
  const lines = log.split(/\r?\n/)
  const errors: CompileErrorLocation[] = []
  let pendingMessage = ''

  for (const line of lines) {
    const bangMatch = line.match(/^!\s*(.+)$/)
    if (bangMatch) {
      pendingMessage = compactCompileMessage(bangMatch[1])
      continue
    }

    const fileLineMatch = line.match(/(?:^|\s)([^\s()]+\.tex):(\d+)(?::(\d+))?:?\s*(.*)$/)
    if (fileLineMatch) {
      const message = compactCompileMessage(fileLineMatch[4] || pendingMessage)
      errors.push({
        filePath: resolveCompileErrorFilePath(fileLineMatch[1]),
        line: Number(fileLineMatch[2]),
        column: fileLineMatch[3] ? Number(fileLineMatch[3]) : undefined,
        message,
        raw: line
      })
      pendingMessage = ''
      continue
    }

    const lineMatch = line.match(/^l\.(\d+)\s*(.*)$/)
    if (lineMatch) {
      errors.push({
        filePath: resolveCompileErrorFilePath(),
        line: Number(lineMatch[1]),
        message: compactCompileMessage(pendingMessage || lineMatch[2]),
        raw: line
      })
      pendingMessage = ''
    }
  }

  if (errors.length === 0 && /Emergency stop|No pages of output/.test(log)) {
    const inputFile = lines
      .map((line) => line.match(/^<\*>\s*(.+)$/)?.[1])
      .find(Boolean)
    const lastLine = Math.max(1, editorContent.value.split(/\r?\n/).length)
    const unclosedEnvironments = findUnclosedLatexEnvironments(editorContent.value)
    const missingHints = unclosedEnvironments.length
      ? `，可能缺少 ${unclosedEnvironments.map((name) => `\\end{${name}}`).join('、')}`
      : ''

    errors.push({
      filePath: resolveCompileErrorFilePath(inputFile),
      line: lastLine,
      message: `文件在 LaTeX 结构未闭合时结束${missingHints}，请检查末尾是否缺少 \\end{document}`,
      raw: 'Emergency stop'
    })
  }

  const seen = new Set<string>()
  return errors.filter((item) => {
    if (!Number.isFinite(item.line) || item.line < 1) return false
    const key = `${item.filePath || ''}:${item.line}:${item.message}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function findUnclosedLatexEnvironments(content: string): string[] {
  const stack: string[] = []
  const environmentPattern = /\\(begin|end)\s*\{([^}]+)\}/g
  let match: RegExpExecArray | null

  while ((match = environmentPattern.exec(content))) {
    const [, type, name] = match
    if (!name) continue

    if (type === 'begin') {
      stack.push(name)
      continue
    }

    const lastIndex = stack.lastIndexOf(name)
    if (lastIndex >= 0) {
      stack.splice(lastIndex, 1)
    }
  }

  return Array.from(new Set(stack.reverse()))
}

function hasChineseContent(content: string): boolean {
  return /[\u3400-\u9fff]/.test(content)
}

function buildChineseLatexCompatibilityFix(content: string): ChineseLatexCompatibilityFix | null {
  if (!hasChineseContent(content) || /\\(?:usepackage(?:\[[^\]]*])?\{ctex\}|documentclass(?:\[[^\]]*])?\{ctex)/.test(content)) {
    return null
  }

  const classMatch = content.match(/\\documentclass(\[[^\]]*])?\{([^}]+)\}/)
  if (!classMatch) return null

  const originalClass = classMatch[2]
  const classMap: Record<string, string> = {
    article: 'ctexart',
    report: 'ctexrep',
    book: 'ctexbook'
  }
  const fixedClass = classMap[originalClass]
  if (!fixedClass) return null

  const originalOptions = classMatch[1]?.slice(1, -1).trim() || ''
  const options = originalOptions
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => item.toLowerCase() !== 'utf8')
  const nextOptions = ['UTF8', ...options]
  let fixedContent = content.replace(
    classMatch[0],
    `\\documentclass[${Array.from(new Set(nextOptions)).join(',')}]${`{${fixedClass}}`}`
  )
  const beforeRemoveInputenc = fixedContent
  fixedContent = fixedContent.replace(/^\s*\\usepackage(?:\[[^\]]*])?\{inputenc\}\s*\r?\n?/gm, '')

  return {
    fixedContent,
    originalClass,
    fixedClass,
    removedInputenc: beforeRemoveInputenc !== fixedContent
  }
}

function getCurrentCompileContent(path: string): string | null {
  const normalized = normalizeProjectPath(path)
  if (normalized === currentNormalizedFilePath.value) return editorContent.value
  return null
}

async function loadCompileEntryContent(path: string): Promise<{ entry?: LatexFileEntry; content: string } | null> {
  const normalized = normalizeProjectPath(path)
  const currentContent = getCurrentCompileContent(normalized)
  if (currentContent !== null) {
    return {
      entry: getLatexFileEntryByPath(normalized),
      content: currentContent
    }
  }

  const entry = getLatexFileEntryByPath(normalized)
  if (!entry) return null

  try {
    const result = await fetchGetLatexFileContent(entry.id, { showErrorMessage: false })
    return {
      entry,
      content: typeof result === 'string' ? result : (result as any).content ?? ''
    }
  } catch {
    return null
  }
}

async function ensureChineseLatexCompatibilityBeforeCompile(): Promise<boolean> {
  const targetPath = normalizeProjectPath(projectMainFile.value || currentNormalizedFilePath.value)
  if (!targetPath) return true

  const entryContent = await loadCompileEntryContent(targetPath)
  if (!entryContent) return true

  const fix = buildChineseLatexCompatibilityFix(entryContent.content)
  if (!fix) return true

  try {
    await ElMessageBox.confirm(
      `检测到「${targetPath}」包含中文，但仍使用 ${fix.originalClass} 文档类。建议转换为 ${fix.fixedClass} 并移除 inputenc，避免中文乱码。`,
      '中文编译兼容提示',
      {
        confirmButtonText: '一键修复并编译',
        cancelButtonText: '仍然编译',
        distinguishCancelAndClose: true,
        type: 'warning'
      }
    )
  } catch (action) {
    return action === 'cancel'
  }

  const entryId = entryContent.entry?.id || (targetPath === currentNormalizedFilePath.value ? currentFileId.value : '')
  if (!entryId) {
    ElMessage.warning('未找到需要修复的主文件，已取消编译')
    return false
  }

  await fetchSaveLatexFileContent(entryId, fix.fixedContent)

  if (targetPath === currentNormalizedFilePath.value) {
    skipSaveWatch = true
    editorContent.value = fix.fixedContent
    saveStatus.value = 'saved'
    contentHash.value = simpleHash(fix.fixedContent)
    await nextTick()
  }

  ElMessage.success(`已转换为 ${fix.fixedClass}，中文将使用 XeLaTeX/ctex 编译`)
  return true
}

function clearCompileMarkers() {
  compileErrorLocations.value = []
  const editor = monacoEditor.value
  const model = editor?.getModel()
  if (model) {
    monaco.editor.setModelMarkers(model, compileMarkerOwner, [])
  }
}

function applyCompileMarkers() {
  const editor = monacoEditor.value
  const model = editor?.getModel()
  if (!model) return

  const currentPath = normalizeProjectPath(currentFilePath.value || currentFileName.value)
  const markers = compileErrorLocations.value
    .filter((item) => {
      const itemPath = normalizeProjectPath(item.filePath)
      return !itemPath || itemPath === currentPath || itemPath.endsWith(`/${currentPath}`)
    })
    .map((item) => {
      const line = Math.min(Math.max(1, item.line), model.getLineCount())
      const column = Math.max(1, item.column || 1)
      return {
        severity: monaco.MarkerSeverity.Error,
        message: item.message,
        startLineNumber: line,
        startColumn: column,
        endLineNumber: line,
        endColumn: model.getLineMaxColumn(line)
      }
    })

  monaco.editor.setModelMarkers(model, compileMarkerOwner, markers)
}

function setCompileErrorLog(log: string) {
  compileErrorLog.value = log
  compileErrorLocations.value = parseCompileErrorLog(log)
  nextTick(() => applyCompileMarkers())
}

function insertTextAtCursor(text: string) {
  const editor = monacoEditor.value
  if (!editor) return

  const selection = editor.getSelection()
  if (!selection) return

  editor.executeEdits('latex-toolbar', [
    {
      range: selection,
      text,
      forceMoveMarkers: true
    }
  ])
  editor.focus()
}

async function handleToolbarSave() {
  const saved = await onSave()
  if (saved) {
    ElMessage.success('已保存')
  }
}

async function handleCompileCommand(command: string) {
  if (command === 'main') {
    await handleCompile()
    return
  }

  if (command === 'current') {
    await compileCurrentFile()
    return
  }

  if (command === 'settings') {
    openMainFileDialog()
  }
}

async function compileCurrentFile() {
  if (compileStatus.value === 'compiling') return

  const currentFile = currentNormalizedFilePath.value
  if (!currentFile || !currentFileIsTex.value) {
    ElMessage.warning('当前文件不是 .tex 文件，无法作为编译入口')
    return
  }

  if (saveStatus.value === 'saving') {
    ElMessage.warning('正在保存，请稍后再编译')
    return
  }

  syncLatexFileEntriesFromTree()
  if (latexFileEntries.value.length > 0 && !hasLatexFile(currentFile)) {
    ElMessage.warning('当前文件不在项目文件树中，请刷新文件树后重试')
    return
  }

  if (saveStatus.value === 'unsaved') {
    const saved = await onSave({ triggerAutoCompile: false })
    if (!saved) {
      ElMessage.warning('请先保存当前文件后再编译')
      return
    }
  }

  if (normalizeProjectPath(projectMainFile.value) !== currentFile) {
    const saved = await persistProjectMainFile(currentFile)
    if (!saved) return
    ElMessage.success(`已将「${currentFile}」设为主文件`)
  }

  const compatible = await ensureChineseLatexCompatibilityBeforeCompile()
  if (!compatible) return

  const referencesReady = await ensureProjectResourceReferencesBeforeCompile()
  if (!referencesReady) return

  await runCompile()
}

function runEditorCommand(command: 'undo' | 'redo') {
  const editor = monacoEditor.value
  if (!editor) return
  editor.trigger('latex-toolbar', command, null)
  editor.focus()
}

function insertLatexStructure(command: string) {
  const snippets: Record<string, string> = {
    section: '\\section{标题}\n\n',
    equation: '\\begin{equation}\n  E = mc^2\n\\end{equation}\n',
    table:
      '\\begin{table}[htbp]\n  \\centering\n  \\caption{表格标题}\n  \\begin{tabular}{ccc}\n    \\hline\n    A & B & C \\\\\n    \\hline\n    1 & 2 & 3 \\\\\n    \\hline\n  \\end{tabular}\n\\end{table}\n',
    citation: '\\cite{key}',
    bibliography: '\\bibliographystyle{plain}\n\\bibliography{references}\n',
    figure:
      '\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.8\\textwidth]{image.png}\n  \\caption{图片标题}\n  \\label{fig:example}\n\\end{figure}\n'
  }

  const snippet = snippets[command]
  if (snippet) {
    insertTextAtCursor(snippet)
  }
}

function openCompileLog() {
  const log = compileLog.value || compileErrorLog.value || '暂无编译日志'
  setCompileErrorLog(log)
  compileErrorVisible.value = true
}

async function handleCleanCompileCache() {
  if (!projectId.value) return
  try {
    const result = await fetchCleanLatexCompileCache(projectId.value)
    pdfUrl.value = null
    compileLog.value = null
    compileErrorLog.value = ''
    compileStatus.value = 'idle'
    ElMessage.success(`已清理 ${result.deletedCount ?? 0} 个缓存文件`)
  } catch {
    ElMessage.error('清理编译缓存失败')
  }
}

function refreshPdfPreview() {
  if (!pdfUrl.value) {
    void handleCompile()
    return
  }

  const [base, query = ''] = pdfUrl.value.split('?')
  const params = new URLSearchParams(query)
  params.set('t', String(Date.now()))
  pdfUrl.value = `${base}?${params.toString()}`
}

function openPdfPreview() {
  if (!pdfUrl.value) {
    ElMessage.warning('请先编译生成 PDF')
    return
  }
  window.api?.openPdfReader?.(pdfUrl.value, currentFileName.value || 'LaTeX PDF')
}

function handlePdfPageChange(page: number) {
  pdfPreviewPage.value = Math.max(1, page || 1)
}

async function jumpToCompileError(item: CompileErrorLocation) {
  const targetPath = normalizeProjectPath(item.filePath)
  const currentPath = normalizeProjectPath(currentFilePath.value || currentFileName.value)

  if (targetPath && targetPath !== currentPath) {
    const target = (projectTextFileEntries.value.length ? projectTextFileEntries.value : getTextFileEntries()).find(
      (entry) => normalizeProjectPath(entry.path) === targetPath
    )
    if (target) {
      await onSelectFile(target.id, target.name, target.path)
    }
  }

  await nextTick()
  const editor = monacoEditor.value
  if (!editor) return

  const line = Math.max(1, item.line)
  const column = Math.max(1, item.column || 1)
  editor.revealLineInCenter(line)
  editor.setPosition({ lineNumber: line, column })
  editor.focus()
}

// ──────────────────────────────────────────────
// Compilation
// ──────────────────────────────────────────────

const handleCompile = async (options: { skipSave?: boolean } = {}) => {
  if (compileStatus.value === 'compiling') return
  if (!projectId.value) return
  if (saveStatus.value === 'saving') {
    ElMessage.warning('正在保存，请稍后再编译')
    return
  }

  // Save current work before compiling
  if (!options.skipSave && saveStatus.value === 'unsaved') {
    const saved = await onSave({ triggerAutoCompile: false })
    if (!saved) {
      ElMessage.warning('请先保存当前文件后再编译')
      return
    }
  }

  const ready = await ensureMainFileBeforeCompile()
  if (!ready) return

  const compatible = await ensureChineseLatexCompatibilityBeforeCompile()
  if (!compatible) return

  const referencesReady = await ensureProjectResourceReferencesBeforeCompile()
  if (!referencesReady) return

  await runCompile()
}

async function ensureMainFileBeforeCompile(): Promise<boolean> {
  syncLatexFileEntriesFromTree()

  if (projectMainFile.value && hasLatexFile(projectMainFile.value)) {
    return true
  }

  const texFiles = latexFileEntries.value
  if (texFiles.length === 0) {
    ElMessage.warning('请先创建 .tex 文件')
    return false
  }

  if (texFiles.length === 1) {
    const mainFile = normalizeProjectPath(texFiles[0].path)
    const saved = await persistProjectMainFile(mainFile)
    if (saved) {
      ElMessage.success(`已将「${mainFile}」设为主文件`)
    }
    return saved
  }

  openMainFileCompileDialog()
  return false
}

async function runCompile() {
  if (compileStatus.value === 'compiling') return
  if (!projectId.value) return

  compileStatus.value = 'compiling'
  compileProgress.value = 0
  pdfUrl.value = null
  compileLog.value = null
  compileProgressVisible.value = true
  compileError.value = false
  clearCompileMarkers()
  compileProgressMessage.value = `正在编译 ${projectMainFile.value || '主文件'}...`

  try {
    const result = await compileLatex(
      {
        projectId: projectId.value,
        mainFile: projectMainFile.value || undefined
      },
      (progress) => {
        compileProgress.value = progress.percent
        if (progress.percent >= 50) {
          compileProgressMessage.value = `正在生成 ${projectMainFile.value || '主文件'} 的 PDF...`
        }
      }
    )

    compileProgress.value = 100
    compileProgressMessage.value = '编译完成'
    compileLog.value = result.log || ''

    if (result.success) {
      pdfUrl.value = result.pdfUrl ?? null
      compileStatus.value = 'success'
      clearCompileMarkers()
    } else {
      pdfUrl.value = null
      compileStatus.value = 'error'
      compileError.value = true
      compileProgressMessage.value = '编译失败'
      // 弹窗显示编译错误日志（等进度弹窗关闭后）
      setTimeout(() => {
        setCompileErrorLog(result.log || result.error || '未知错误')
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
      setCompileErrorLog(e instanceof Error ? e.message : String(e))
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
  currentFilePath.value = ''
  editorContent.value = ''
  selectedText.value = ''
  saveStatus.value = 'saved'
  compileStatus.value = 'idle'
  pdfUrl.value = null
  compileLog.value = null
  // Force file tree re-mount to reload from backend
  fileTreeKey.value++
  fileTreeComponent.value?.loadFileTree?.()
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
  onSave,
  insertText: insertTextAtCursor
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
  z-index: 20;
  display: flex;
  justify-content: center;
  width: 100%;
  padding: 12px 20px 10px;
  overflow: hidden;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--nuist-gray-200);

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

.auto-compile-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 8px;
  border-radius: 8px;
  color: var(--nuist-gray-600);
  transition: background-color 0.2s;

  &:hover {
    background: var(--el-fill-color-light);
  }
}

.compile-target-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 220px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  color: var(--nuist-gray-600);
  background: var(--el-fill-color-extra-light);
  font-size: 12px;
  line-height: 1;
  cursor: default;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-current-file {
    color: var(--el-color-primary);
    border-color: var(--el-color-primary-light-7);
    background: var(--el-color-primary-light-9);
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

.compile-error-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--nuist-gray-200);
  background: var(--el-color-danger-light-9);
}

.compile-error-item {
  display: grid;
  grid-template-columns: minmax(120px, 220px) 1fr;
  gap: 12px;
  align-items: start;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--el-color-danger-light-5);
  border-radius: 6px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;

  &:hover {
    border-color: var(--el-color-danger);
    background: var(--el-color-danger-light-9);
  }
}

.compile-error-location {
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  font-size: 12px;
  color: var(--el-color-danger);
  word-break: break-all;
}

.compile-error-message {
  min-width: 0;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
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
