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
        :sync-scroll="windowSettings.editorSyncScroll"
        class="editor-wrapper"
        @note-change="handleNoteChange"
        @menu-command="handleMenuCommand"
        @toggle-ai-assistant="showAiPanel = !showAiPanel"
      >
        <template #floating-menu>
          <NoteFloatingMenu :current-notebook-id="notebookId" @command="handleMenuCommand" />
        </template>
      </NuistMarkdownEditor>

      <Transition name="slide-fade">
        <NuistAiAssistant
          v-if="showAiPanel && notebookId && currentNoteId"
          class="ai-panel"
          context-type="markdown"
          :context-id="currentNoteId"
          :context-title="currentNoteTitle"
          @close="showAiPanel = false"
          @insert-text="handleAiInsert"
        />
      </Transition>
    </div>
    <EditorSettingsDialog v-model:visible="showSettingsDialog" />
  </div>
</template>

<script setup lang="ts">
import NuistLogo from '@/components/core/base/nuist-logo/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistMarkdownEditor from '@/components/core/editor/nuist-markdown-editor/index.vue'
import NuistAiAssistant from '@/components/core/ai/nuist-ai-assistant/index.vue'
import NoteFloatingMenu from './modules/note-floating-menu.vue'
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

defineOptions({ name: 'NoteEditor' })

const route = useRoute()
const router = useRouter()

const notebookId = computed(() => (route.query.notebookId as string) || '')

const isMaximized = ref(false)
const showSettingsDialog = ref(false)
const showAiPanel = ref(false)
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

const handleMinimize = () => window.api?.minimizeWindow()
const handleClose = () => {
  studyTimer?.endSession()
  window.api?.closeWindow()
}

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const getExportBaseUrl = () => {
  return import.meta.env.VITE_API_PROXY_URL || window.location.origin
}

const exportMarkdown = async () => {
  if (!currentNoteInfo.value.id) {
    ElMessage.warning('请先选择笔记')
    return
  }
  try {
    const res = await fetchExportNote(currentNoteInfo.value.id)
    const base = getExportBaseUrl()
    window.api?.openDownloadWindow(base + res.url, res.name)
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
    const base = getExportBaseUrl()
    window.api?.openDownloadWindow(base + res.url, res.name)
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
  display: flex;
  overflow: hidden;
  position: relative;
}

.editor-wrapper {
  flex: 1;
  min-width: 0;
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

.slide-fade-enter-active {
  animation: slideIn 0.2s ease-out;
}

.slide-fade-leave-active {
  animation: slideOut 0.15s ease-in;
}

@keyframes slideIn {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

@keyframes slideOut {
  from {
    transform: translateX(0);
    opacity: 1;
  }
  to {
    transform: translateX(100%);
    opacity: 0;
  }
}

.window-control-btn {
  &:hover :deep(.nuist-svg-icon) {
    color: var(--el-color-primary);
  }
}

.close-btn {
  &:hover {
    background-color: var(--el-color-danger) !important;

    :deep(.nuist-svg-icon) {
      color: #fff !important;
    }
  }
}
</style>
