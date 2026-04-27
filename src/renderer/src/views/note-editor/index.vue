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
      <NoteSidebar
        :notebook-id="notebookId"
        :current-note-id="currentNoteId"
        @select="handleSelectNote"
        @create="handleNoteCreated"
        @refresh="handleRefresh"
      >
        <template #floating-menu>
          <NoteFloatingMenu 
            :current-notebook-id="notebookId"
            @command="handleMenuCommand" 
          />
        </template>
      </NoteSidebar>
      <div v-if="!currentNoteId" class="editor-placeholder">
        <ElIcon :size="48"><Document /></ElIcon>
        <span class="placeholder-text">请选择或新建笔记</span>
      </div>
      <NuistMarkdownEditor
        v-else
        ref="editorRef"
        v-model="noteContent"
        class="flex-1"
        @save="saveNote"
      />
    </div>
    <div class="note-editor-footer">
      <div class="footer-left">
        <span class="save-status" :class="{ saved: isSaved }">{{ saveStatusText }}</span>
      </div>
      <div class="footer-right">
        <span class="word-count" v-if="currentNoteId">字数：{{ wordCount }}</span>
        <span class="divider" v-if="currentNoteId">|</span>
        <span class="last-edited" v-if="currentNoteId">最后编辑：{{ lastEditedAt }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Document } from '@element-plus/icons-vue'
import NuistLogo from '@/components/core/base/nuist-logo/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistMarkdownEditor from '@/components/core/editor/nuist-markdown-editor/index.vue'
import NoteSidebar from './modules/note-sidebar.vue'
import NoteFloatingMenu from './modules/note-floating-menu.vue'
import { useDebounceFn } from '@vueuse/core'
import { fetchGetNoteDetail, fetchUpdateNote, fetchGetNotebookDetail, fetchGetNoteList } from '@/api/note-manage'
import { useNotebookHistoryStore } from '@/store/modules/notebookHistory'

defineOptions({ name: 'NoteEditor' })

const route = useRoute()

const notebookId = computed(() => route.query.notebookId as string || '')
const initialNoteId = computed(() => route.query.noteId as string || '')

const isMaximized = ref(false)
const notebookName = ref('')
const currentNoteId = ref('')
const currentNoteTitle = ref('')
const noteContent = ref('')
const isSaved = ref(true)
const wordCount = ref(0)
const lastEditedAt = ref('-')

const historyStore = useNotebookHistoryStore()

const headerTitle = computed(() => {
  if (!notebookName.value) return ''
  if (!currentNoteTitle.value) return notebookName.value
  return `${notebookName.value}：${currentNoteTitle.value}`
})

const saveStatusText = computed(() => {
  if (!currentNoteId.value) return ''
  return isSaved.value ? '已保存' : '保存中...'
})

const handleMinimize = () => window.api?.minimizeWindow()
const handleClose = () => window.api?.closeWindow()

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const exportMarkdown = () => {
  if (!noteContent.value) {
    ElMessage.warning('笔记内容为空')
    return
  }
  const blob = new Blob([noteContent.value], { type: 'text/markdown' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${currentNoteTitle.value || 'note'}.md`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('导出成功')
}

const exportNotebook = async () => {
  if (!notebookId.value) return
  
  try {
    const res = await fetchGetNoteList(notebookId.value, { current: 1, size: 1000 })
    const notes = res.records || []
    
    if (notes.length === 0) {
      ElMessage.warning('笔记库中没有笔记')
      return
    }
    
    let allContent = `# ${notebookName.value}\n\n`
    notes.forEach((note) => {
      allContent += `## ${note.title}\n\n`
      allContent += note.content || '*暂无内容*'
      allContent += '\n\n---\n\n'
    })
    
    const blob = new Blob([allContent], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${notebookName.value}.md`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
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
    window.api?.openNoteEditor(id)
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

const loadNoteDetail = async (noteId: string) => {
  try {
    const note = await fetchGetNoteDetail(noteId)
    currentNoteId.value = note.id
    currentNoteTitle.value = note.title
    noteContent.value = note.content || ''
    wordCount.value = note.wordCount || 0
    lastEditedAt.value = note.lastEditedAt || '-'
    isSaved.value = true
  } catch (error) {
    console.error('加载笔记详情失败:', error)
  }
}

const handleSelectNote = (noteId: string) => {
  if (noteId === currentNoteId.value) return
  loadNoteDetail(noteId)
}

const handleNoteCreated = (noteId: string) => {
  loadNoteDetail(noteId)
}

const handleRefresh = () => {
  if (currentNoteId.value) {
    loadNoteDetail(currentNoteId.value)
  }
}

const saveNote = async () => {
  if (!currentNoteId.value) return
  
  isSaved.value = false
  try {
    await fetchUpdateNote(currentNoteId.value, {
      content: noteContent.value
    })
    wordCount.value = noteContent.value.length
    const now = new Date()
    lastEditedAt.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    isSaved.value = true
  } catch (error) {
    console.error('保存失败:', error)
    isSaved.value = true
  }
}

const autoSave = useDebounceFn(() => {
  saveNote()
}, 1000)

watch(noteContent, () => {
  if (!currentNoteId.value) return
  isSaved.value = false
  autoSave()
})

watch(notebookId, () => {
  loadNotebookInfo()
  if (notebookId.value && initialNoteId.value) {
    loadNoteDetail(initialNoteId.value)
  }
}, { immediate: true })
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
  position: relative;
  flex: 1;
  display: flex;
  overflow: hidden;
}

.editor-placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  background: var(--default-bg-color);
  color: var(--nuist-gray-400);

  .placeholder-text {
    font-size: 14px;
  }
}

.note-editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 28px;
  padding: 0 16px;
  background: var(--default-box-color);
  border-top: 1px solid var(--nuist-gray-300);
  font-size: 12px;
  color: var(--nuist-gray-500);

  .divider {
    margin: 0 12px;
    color: var(--nuist-gray-300);
  }

  .save-status {
    color: var(--nuist-gray-400);

    &.saved {
      color: var(--el-color-success);
    }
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
