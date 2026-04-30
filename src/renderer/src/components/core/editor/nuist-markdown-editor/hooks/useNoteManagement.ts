import { ref, computed, watch } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { ElMessage, ElMessageBox } from 'element-plus'
import { fetchGetNoteDetail, fetchUpdateNote } from '@/api/note-manage'

export function useNoteManagement(
  notebookId: import('vue').Ref<string>,
  content: import('vue').WritableComputedRef<string>,
  emit: (event: string, ...args: any[]) => void
) {
  const currentNoteId = ref('')
  const currentNoteTitle = ref('')
  const currentLastEditedAt = ref('-')
  const isSaving = ref(false)
  const isLoadingNote = ref(false)
  const savedContent = ref('')

  const isDirty = computed(() => savedContent.value !== content.value)

  const saveStatusText = computed(() => {
    if (!currentNoteId.value) return ''
    return isSaving.value ? '保存中...' : '已保存'
  })

  const handleSelectNote = async (noteId: string) => {
    if (noteId === currentNoteId.value) return

    if (isDirty.value) {
      try {
        await ElMessageBox.confirm('当前笔记有未保存的更改，是否放弃更改并切换？', '未保存更改', {
          confirmButtonText: '放弃并切换',
          cancelButtonText: '取消',
          type: 'warning'
        })
      } catch {
        return
      }
    }

    if (!noteId) {
      currentNoteId.value = ''
      currentNoteTitle.value = ''
      content.value = ''
      savedContent.value = ''
      emit('note-change', { id: '', title: '', wordCount: 0, lastEditedAt: '-', isSaved: true })
      return
    }

    isLoadingNote.value = true
    try {
      const note = await fetchGetNoteDetail(noteId)
      currentNoteId.value = note.id
      currentNoteTitle.value = note.title
      content.value = note.content || ''
      savedContent.value = note.content || ''
      currentLastEditedAt.value = note.lastEditedAt || '-'
      emit('note-change', {
        id: note.id,
        title: note.title,
        wordCount: note.wordCount || content.value.length,
        lastEditedAt: note.lastEditedAt || '-',
        isSaved: true
      })
    } catch (error) {
      console.error('加载笔记详情失败:', error)
      ElMessage.error('加载笔记详情失败')
    } finally {
      isLoadingNote.value = false
    }
  }

  const handleNoteCreated = (noteId: string) => {
    handleSelectNote(noteId)
  }

  const doSave = async () => {
    if (!currentNoteId.value) return
    isSaving.value = true
    emit('note-change', {
      id: currentNoteId.value,
      title: currentNoteTitle.value,
      wordCount: content.value.length,
      lastEditedAt: currentLastEditedAt.value,
      isSaved: false
    })
    try {
      await fetchUpdateNote(currentNoteId.value, { content: content.value })
      const now = new Date()
      const lastEdited = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      currentLastEditedAt.value = lastEdited
      savedContent.value = content.value
      emit('note-change', {
        id: currentNoteId.value,
        title: currentNoteTitle.value,
        wordCount: content.value.length,
        lastEditedAt: lastEdited,
        isSaved: true
      })
    } catch (error) {
      console.error('保存失败:', error)
      ElMessage.error('笔记保存失败，请检查网络后重试')
      emit('note-change', {
        id: currentNoteId.value,
        title: currentNoteTitle.value,
        wordCount: content.value.length,
        lastEditedAt: currentLastEditedAt.value,
        isSaved: false
      })
    } finally {
      isSaving.value = false
    }
  }

  const autoSave = useDebounceFn(doSave, 1000)

  watch(content, () => {
    if (!notebookId.value || !currentNoteId.value) return
    emit('note-change', {
      id: currentNoteId.value,
      title: currentNoteTitle.value,
      wordCount: content.value.length,
      lastEditedAt: currentLastEditedAt.value,
      isSaved: false
    })
    autoSave()
  })

  watch(
    notebookId,
    () => {
      currentNoteId.value = ''
      currentNoteTitle.value = ''
      currentLastEditedAt.value = '-'
      if (!notebookId.value) {
        content.value = ''
      }
    },
    { immediate: true }
  )

  return {
    currentNoteId,
    currentNoteTitle,
    currentLastEditedAt,
    isSaving,
    isLoadingNote,
    savedContent,
    isDirty,
    saveStatusText,
    doSave,
    autoSave,
    handleSelectNote,
    handleNoteCreated
  }
}
