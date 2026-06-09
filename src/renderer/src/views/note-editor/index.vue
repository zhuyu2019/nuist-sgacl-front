<template>
  <div class="note-editor-page">
    <div class="note-editor-header">
      <div class="header-left">
        <NuistLogo :size="28" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">{{ headerTitle }}</span>
      <div class="header-right">
        <NuistIconButton
          :icon="isPinned ? 'ri:pushpin-2-fill' : 'ri:pushpin-2-line'"
          class="window-control-btn"
          :class="{ 'is-pinned': isPinned }"
          @click="togglePin"
        />
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="handleMinimize"
        />
        <NuistIconButton
          :icon="isMaximized ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-fill'"
          class="window-control-btn"
          @click="handleMaximize"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="handleClose"
        />
      </div>
    </div>
    <div class="note-editor-body">
      <NuistMarkdownEditor
        ref="editorRef"
        :notebook-id="notebookId"
        :initial-note-id="noteIdParam"
        :sync-scroll="windowSettings.editorSyncScroll"
        class="editor-wrapper"
        :style="{ width: showAiPanel ? 100 - aiPanelWidth + '%' : '100%' }"
        :show-ai-panel="showAiPanel"
        @note-change="handleNoteChange"
        @menu-command="handleMenuCommand"
        @markdown-ai-action="handleMarkdownAiAction"
        @toggle-ai-assistant="showAiPanel = !showAiPanel"
      />

      <NuistAiWorkspace
        v-if="showAiPanel && notebookId && currentNoteId"
        ref="aiWorkspaceRef"
        class="ai-panel"
        :style="{ width: aiPanelWidth + '%' }"
        mode="panel"
        context-type="markdown"
        :context-id="currentNoteId"
        :context-title="currentNoteTitle"
        :initial-conv-id="convIdParam"
        :initial-message-id="messageIdParam"
        @close="showAiPanel = false"
        @resize="handleAiPanelResize"
        @insert-text="handleAiInsert"
        @apply-markdown-ai-result="handleApplyMarkdownAiResult"
      />
    </div>
    <EditorSettingsDialog v-model:visible="showSettingsDialog" />

    <NuistProgressDialog
      v-model="exportVisible"
      :progress="exportProgress"
      :message="exportMessage"
      :error="exportError"
    />
  </div>
</template>

<script setup lang="ts">
import NuistLogo from '@/components/core/base/nuist-logo/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistMarkdownEditor from '@/components/core/editor/nuist-markdown-editor/index.vue'
import { NuistAiWorkspace } from '@/components/core/ai'
import EditorSettingsDialog from './modules/EditorSettingsDialog.vue'
import {
  fetchGetNotebookDetail,
  fetchGetNoteList,
  fetchExportNote,
  fetchExportNotebook
} from '@/api/note-manage'
import { useNotebookHistoryStore } from '@/store/modules/notebookHistory'
import { useWindowSettingsStore } from '@/store/modules/windowSettings'
import { useStudyTimer } from '@/hooks/useStudyTimer'
import { fetchTaskStatus } from '@/api/knowledge'
import { useTaskStore } from '@/store/modules/task'
import NuistProgressDialog from '@/components/core/progress/nuist-progress-dialog/index.vue'
import type { MarkdownAiApplyPayload, MarkdownSelectionPayload } from '@/types/markdown-ai'

defineOptions({ name: 'NoteEditor' })

const route = useRoute()
const router = useRouter()

const notebookId = computed(() => (route.query.notebookId as string) || '')
const noteIdParam = computed(() => (route.query.noteId as string) || '')
const convIdParam = computed(() => (route.query.convId as string) || '')
const messageIdParam = computed(() => (route.query.messageId as string) || '')

const isMaximized = ref(false)
const showSettingsDialog = ref(false)
const showAiPanel = ref(!!route.query.convId)
const aiPanelWidth = ref(50)
const notebookName = ref('')
const currentNoteId = ref('')
const currentNoteTitle = ref('')

const currentNoteInfo = ref({
  id: '',
  title: '',
  wordCount: 0,
  lastEditedAt: '-',
  isSaved: true
})

const historyStore = useNotebookHistoryStore()
const windowSettings = useWindowSettingsStore()
const editorRef = ref<InstanceType<typeof NuistMarkdownEditor>>()
const aiWorkspaceRef = ref<InstanceType<typeof NuistAiWorkspace>>()

let studyTimer: ReturnType<typeof useStudyTimer> | null = null

const headerTitle = computed(() => {
  if (!notebookName.value) return ''
  if (!currentNoteInfo.value.title) return notebookName.value
  return `${notebookName.value}：${currentNoteInfo.value.title}`
})

const handleNoteChange = (info: {
  id: string
  title: string
  wordCount: number
  lastEditedAt: string
  isSaved: boolean
}) => {
  if (currentNoteInfo.value.id && currentNoteInfo.value.id !== info.id) {
    studyTimer?.endSession()
    studyTimer = null
  }

  if (info.id && info.id !== currentNoteInfo.value.id) {
    studyTimer = useStudyTimer('note', info.id)
    studyTimer.startSession()
  }

  currentNoteInfo.value = info
  currentNoteId.value = info.id
  currentNoteTitle.value = info.title
}

const handleAiInsert = (text: string) => {
  editorRef.value?.insertText(text)
}

const handleMarkdownAiAction = async (payload: MarkdownSelectionPayload) => {
  if (!payload.selectedText.trim()) return
  showAiPanel.value = true
  await nextTick()
  await aiWorkspaceRef.value?.sendMarkdownSelectionAction?.(payload)
}

const handleApplyMarkdownAiResult = (payload: MarkdownAiApplyPayload) => {
  if (payload.noteId && payload.noteId !== currentNoteId.value) {
    ElMessage.warning('当前笔记已切换，无法写回上一次生成结果')
    return
  }
  editorRef.value?.applyMarkdownAiResult?.(payload)
  ElMessage.success(payload.applyMode === 'replace' ? '已替换原文' : '已插入内容')
}

const handleAiPanelResize = (delta: number) => {
  aiPanelWidth.value = Math.max(20, Math.min(50, aiPanelWidth.value + delta))
}

const isPinned = ref(false)

const togglePin = async () => {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
  }
}

const handleMinimize = () => window.api?.minimizeWindow()
const handleClose = async () => {
  const saved = await editorRef.value?.saveBeforeClose?.()
  if (saved === false) {
    try {
      await ElMessageBox.confirm('当前笔记保存失败，仍然要关闭窗口吗？', '保存失败', {
        confirmButtonText: '仍然关闭',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
  }
  studyTimer?.endSession()
  window.api?.closeWindow()
}

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const taskStore = useTaskStore()
const exportVisible = ref(false)
const exportProgress = ref(0)
const exportMessage = ref('')
const exportError = ref(false)

const getExportBaseUrl = () => {
  return import.meta.env.VITE_API_PROXY_URL || window.location.origin
}

function startExport(taskId: string) {
  exportVisible.value = true
  exportProgress.value = 0
  exportMessage.value = '正在请求…'
  exportError.value = false

  taskStore.subscribe(taskId)

  const stopWatch = watch(
    () => taskStore.getTask(taskId),
    (p) => {
      if (!p) return
      exportProgress.value = p.progress ?? 0
      exportMessage.value = p.message ?? ''
      if (p.state === 'SUCCESS') {
        exportProgress.value = 100
        exportMessage.value = '导出完成'
        stopWatch()
        fetchTaskStatus(taskId).then((d: any) => {
          if (d?.download_token) {
            window.api?.openDownloadWindow(
              `${getExportBaseUrl()}/api/notebook/download/${d.download_token}`,
              d.filename || 'export.zip'
            )
          }
        })
        // setTimeout(() => { exportVisible.value = false }, 2000)
      } else if (p.state === 'FAILURE') {
        exportMessage.value = p.message || '导出失败'
        exportError.value = true
        stopWatch()
        // setTimeout(() => { exportVisible.value = false }, 2000)
      }
    },
    { immediate: true }
  )
}

const exportMarkdown = async () => {
  if (!currentNoteInfo.value.id) {
    ElMessage.warning('请先选择笔记')
    return
  }
  try {
    const res = await fetchExportNote(currentNoteInfo.value.id)
    startExport(res.taskId)
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败')
  }
}

const exportNotebook = async () => {
  if (!notebookId.value) return

  try {
    const noteListRes = await fetchGetNoteList(notebookId.value, { current: 1, size: 1 })
    if (!noteListRes.records || noteListRes.records.length === 0) {
      ElMessage.warning('笔记库中没有笔记')
      return
    }

    const res = await fetchExportNotebook(notebookId.value)
    startExport(res.taskId)
  } catch (error) {
    console.error('导出笔记库失败:', error)
    ElMessage.error('导出失败')
  }
}

const handleMenuCommand = (cmd: string) => {
  if (cmd === 'exportMd') {
    exportMarkdown()
  } else if (cmd === 'exportNotebook') {
    exportNotebook()
  } else if (cmd.startsWith('history:')) {
    const id = cmd.slice(8)
    if (windowSettings.noteEditorMaxInstances === 1) {
      router.replace({ query: { notebookId: id } })
    } else {
      window.api?.openNoteEditor(id)
    }
  } else if (cmd === 'help') {
    ElMessage.info('快捷键功能开发中')
  } else if (cmd === 'settings') {
    showSettingsDialog.value = true
  }
}

const loadNotebookInfo = async () => {
  if (!notebookId.value) return
  try {
    const notebook = await fetchGetNotebookDetail(notebookId.value)
    notebookName.value = notebook.name
    historyStore.addRecord(notebookId.value, notebook.name)
  } catch (error) {
    console.error('加载笔记库信息失败:', error)
  }
}

watch(
  notebookId,
  () => {
    currentNoteInfo.value = { id: '', title: '', wordCount: 0, lastEditedAt: '-', isSaved: true }
    currentNoteId.value = ''
    currentNoteTitle.value = ''
    if (notebookId.value) {
      loadNotebookInfo()
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  studyTimer?.endSession()
})
</script>

<style scoped lang="scss">
.note-editor-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--default-bg-color);
}

.note-editor-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 48px;
  padding: 0 16px;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;

  .header-left {
    position: absolute;
    left: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    -webkit-app-region: no-drag;
    z-index: 1;
  }

  .app-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--nuist-gray-900);
  }

  .title {
    font-size: 14px;
    font-weight: 500;
    color: var(--nuist-gray-900);
    max-width: 400px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .header-right {
    position: absolute;
    right: 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    -webkit-app-region: no-drag;
  }
}

.note-editor-body {
  flex: 1;
  overflow: hidden;
  position: relative;
}

.editor-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;

  :deep(.editor-toolbar) {
    border-bottom: none;
  }
}

.ai-panel {
  position: absolute;
  top: 0;
  right: 0;
  height: 100%;
  border-left: 1px solid var(--el-border-color-light);
  background: var(--el-bg-color);
  z-index: 100;
  box-shadow: -4px 0 12px rgba(0, 0, 0, 0.08);
}

.window-control-btn {
}

.close-btn {
  &:hover {
    background: var(--el-color-danger);
    color: #fff;
    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}

.is-pinned {
  color: var(--el-color-primary) !important;
}
</style>
