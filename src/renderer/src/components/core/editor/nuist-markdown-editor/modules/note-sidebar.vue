<template>
  <div
    class="note-sidebar"
    :class="{ collapsed: isCollapsed, 'collapse-btn-always-visible': collapseAlwaysVisible }"
  >
    <div v-show="!isCollapsed" class="sidebar-content-wrapper">
      <ElScrollbar class="sidebar-scroll">
        <div v-if="loading" class="loading-state">
          <ElIcon class="is-loading" :size="24"><Loading /></ElIcon>
          <span>加载中...</span>
        </div>
        <template v-else>
          <div v-if="noteList.length === 0" class="empty-state">
            <ElIcon :size="40"><Notebook /></ElIcon>
            <span class="empty-text">暂无笔记</span>
          </div>
          <div v-else class="note-list">
            <div
              v-for="note in noteList"
              :key="note.id"
              class="note-item"
              :class="{ active: note.id === currentNoteId }"
              @click="handleSelect(note.id)"
            >
              <div class="note-title">{{ note.title }}</div>
              <div class="note-meta">
                <span class="note-time">{{
                  formatTime(note.lastEditedAt || note.createTime)
                }}</span>
                <ElDropdown trigger="click" @command="(cmd: string) => handleCommand(cmd, note)">
                  <ElIcon class="more-icon" @click.stop><MoreFilled /></ElIcon>
                  <template #dropdown>
                    <ElDropdownMenu>
                      <ElDropdownItem command="rename">
                        <ElIcon><Edit /></ElIcon>重命名
                      </ElDropdownItem>
                      <ElDropdownItem command="share">
                        <NuistSvgIcon icon="ri:share-forward-line" />分享
                      </ElDropdownItem>
                      <ElDropdownItem command="delete" divided>
                        <ElIcon color="var(--el-color-danger)"><Delete /></ElIcon>
                        <span style="color: var(--el-color-danger)">删除</span>
                      </ElDropdownItem>
                    </ElDropdownMenu>
                  </template>
                </ElDropdown>
              </div>
            </div>
          </div>
          <div class="create-card" @click="handleCreate">
            <ElIcon :size="16"><Plus /></ElIcon>
            <span>新建笔记</span>
          </div>
        </template>
      </ElScrollbar>
    </div>

    <div class="sidebar-collapse-btn" @click="toggleCollapse">
      <NuistSvgIcon :icon="isCollapsed ? 'ri:arrow-right-wide-fill' : 'ri:arrow-left-wide-fill'" />
    </div>

    <ElDialog
      v-model="renameDialogVisible"
      title="重命名笔记"
      width="400px"
      :close-on-click-modal="false"
    >
      <ElInput v-model="renameTitle" placeholder="请输入笔记标题" />
      <template #footer>
        <ElButton @click="renameDialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleRename">确定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { Plus, Loading, MoreFilled, Edit, Delete, Notebook } from '@element-plus/icons-vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import {
  fetchGetNoteList,
  fetchGetNoteDetail,
  fetchCreateNote,
  fetchUpdateNote,
  fetchDeleteNote
} from '@/api/note-manage'
import { ElMessageBox } from 'element-plus'
import { formatTime } from '@/utils/time-format'
import { useWindowSettingsStore } from '@/store/modules/windowSettings'

interface Props {
  notebookId: string
  currentNoteId?: string
  initialNoteId?: string
}

interface Emits {
  (e: 'select', noteId: string): void
  (e: 'create', noteId: string): void
  (e: 'refresh'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const windowSettings = useWindowSettingsStore()
const collapseAlwaysVisible = computed(() => windowSettings.noteSidebarCollapseAlwaysVisible)

const loading = ref(false)
const noteList = ref<Api.NoteManage.NoteListItem[]>([])
const renameDialogVisible = ref(false)
const renameTitle = ref('')
const currentRenameNote = ref<Api.NoteManage.NoteListItem | null>(null)
const isCollapsed = ref(false)

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const loadNoteList = async () => {
  if (!props.notebookId) return
  loading.value = true
  try {
    const res = await fetchGetNoteList(props.notebookId, { current: 1, size: 100 })
    noteList.value = res.records || []

    if (!props.currentNoteId) {
      if (props.initialNoteId && noteList.value.some((n) => n.id === props.initialNoteId)) {
        nextTick(() => emit('select', props.initialNoteId as string))
      } else if (noteList.value.length > 0) {
        const sorted = [...noteList.value].sort((a, b) => {
          const timeA = new Date(a.lastEditedAt || a.createTime || 0).getTime()
          const timeB = new Date(b.lastEditedAt || b.createTime || 0).getTime()
          return timeB - timeA
        })
        nextTick(() => emit('select', sorted[0].id))
      }
    }
  } catch (error) {
    console.error('加载笔记列表失败:', error)
    ElMessage.error('加载笔记列表失败')
  } finally {
    loading.value = false
  }
}

const handleSelect = (noteId: string) => {
  emit('select', noteId)
}

const handleCreate = async () => {
  if (!props.notebookId) {
    ElMessage.error('笔记库ID不能为空')
    return
  }
  try {
    const res = await fetchCreateNote(props.notebookId, {
      title: '新建笔记',
      content: ''
    })
    await loadNoteList()
    if (res.id) {
      emit('create', res.id)
    }
  } catch (error) {
    console.error('创建笔记失败:', error)
  }
}

const handleCommand = (command: string, note: Api.NoteManage.NoteListItem) => {
  if (command === 'rename') {
    currentRenameNote.value = note
    renameTitle.value = note.title
    renameDialogVisible.value = true
  } else if (command === 'share') {
    shareNote(note)
  } else if (command === 'delete') {
    handleDelete(note)
  }
}

const shareNote = async (note: Api.NoteManage.NoteListItem) => {
  try {
    const detail = await fetchGetNoteDetail(note.id)
    window.api?.openChat({
      share: {
        type: 'share',
        source: 'note',
        sourceId: detail.id,
        title: detail.title || '未命名笔记',
        summary: detail.content ? detail.content.replace(/\s+/g, ' ').slice(0, 80) : '',
        payload: {
          notebookId: props.notebookId,
          title: detail.title,
          content: detail.content || ''
        }
      } satisfies Api.Chat.RichMessageBlock
    })
  } catch {
    ElMessage.error('分享笔记失败')
  }
}

const handleRename = async () => {
  if (!currentRenameNote.value || !renameTitle.value.trim()) return
  try {
    await fetchUpdateNote(currentRenameNote.value.id, { title: renameTitle.value.trim() })
    renameDialogVisible.value = false
    await loadNoteList()
    emit('refresh')
  } catch (error) {
    console.error('重命名失败:', error)
  }
}

const handleDelete = async (note: Api.NoteManage.NoteListItem) => {
  try {
    await ElMessageBox.confirm(`确定要删除笔记 "${note.title}" 吗？`, '删除笔记', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await fetchDeleteNote(note.id)
    await loadNoteList()
    emit('refresh')
    if (props.currentNoteId === note.id) {
      emit('select', '')
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除失败:', error)
    }
  }
}

watch(
  () => props.notebookId,
  () => {
    loadNoteList()
  },
  { immediate: true }
)

defineExpose({ refresh: loadNoteList })
</script>

<style scoped lang="scss">
@use '../styles/note-sidebar.scss';
</style>
}
