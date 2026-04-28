<template>
  <div class="note-sidebar" :class="{ collapsed: isCollapsed }">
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
  fetchCreateNote,
  fetchUpdateNote,
  fetchDeleteNote
} from '@/api/note-manage'
import { ElMessageBox } from 'element-plus'

interface Props {
  notebookId: string
  currentNoteId?: string
}

interface Emits {
  (e: 'select', noteId: string): void
  (e: 'create', noteId: string): void
  (e: 'refresh'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const loading = ref(false)
const noteList = ref<Api.NoteManage.NoteListItem[]>([])
const renameDialogVisible = ref(false)
const renameTitle = ref('')
const currentRenameNote = ref<Api.NoteManage.NoteListItem | null>(null)
const isCollapsed = ref(false)

const formatTime = (time?: string) => {
  if (!time) return '-'
  const d = new Date(time)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const loadNoteList = async () => {
  if (!props.notebookId) return
  loading.value = true
  try {
    const res = await fetchGetNoteList(props.notebookId, { current: 1, size: 100 })
    noteList.value = res.records || []

    if (!props.currentNoteId && noteList.value.length > 0) {
      const sorted = [...noteList.value].sort((a, b) => {
        const timeA = new Date(a.lastEditedAt || a.createTime || 0).getTime()
        const timeB = new Date(b.lastEditedAt || b.createTime || 0).getTime()
        return timeB - timeA
      })
      nextTick(() => {
        emit('select', sorted[0].id)
      })
    }
  } catch (error) {
    console.error('加载笔记列表失败:', error)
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
  } else if (command === 'delete') {
    handleDelete(note)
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
.note-sidebar {
  position: relative;
  display: flex;
  height: 100%;
  background: var(--default-box-color);
  border-right: 1px solid var(--nuist-gray-200);
  transition: width 0.25s;

  &:not(.collapsed) {
    width: 220px;
  }

  &.collapsed {
    width: 0;
    border-right: none;
  }

  &:hover {
    .sidebar-collapse-btn {
      opacity: 1;
    }
  }
}

.sidebar-content-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.sidebar-scroll {
  flex: 1;
  padding: 12px 8px;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 150px;
  gap: 8px;
  color: var(--nuist-gray-400);
  font-size: 13px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  gap: 12px;
  color: var(--nuist-gray-400);

  .empty-text {
    font-size: 14px;
    color: var(--nuist-gray-500);
  }

  .create-card {
    margin-top: 8px;
  }
}

.note-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.note-item {
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--nuist-gray-200);
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: var(--nuist-gray-100);
    border-color: var(--nuist-gray-300);
  }

  &.active {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-5);
  }
}

.note-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--nuist-gray-800);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.note-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
}

.note-time {
  font-size: 11px;
  color: var(--nuist-gray-500);
}

.more-icon {
  font-size: 14px;
  color: var(--nuist-gray-500);
  cursor: pointer;

  &:hover {
    color: var(--nuist-gray-700);
  }
}

.create-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 12px;
  margin-top: 8px;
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

:global(.dark) .create-card {
  border-color: var(--nuist-gray-600);
  color: var(--nuist-gray-400);

  &:hover {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
  }
}

.sidebar-collapse-btn {
  position: absolute;
  top: 50%;
  right: -11px;
  z-index: 10;
  width: 11px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--default-box-color);
  border: 1px solid var(--nuist-gray-200);
  border-left: none;
  border-radius: 0 15px 15px 0;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
  transform: translateY(-50%);

  &:hover {
    .nuist-svg-icon {
      color: var(--nuist-gray-800) !important;
    }
  }

  .nuist-svg-icon {
    position: absolute;
    left: -4px;
    font-size: 14px;
    color: var(--nuist-gray-500);
    transition: color 0.3s;
  }
}

:global(.dark) .sidebar-collapse-btn {
  border-color: var(--nuist-gray-700);
}
</style>
