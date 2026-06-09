import type { AppRouteRecord } from '@/types/router'
import type { Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { fetchGetPaperDetail } from '@/api/paper-manage'
import { fetchGetNoteDetail } from '@/api/note-manage'

interface NavigationOptions {
  resetSearch: () => void
  showSearchDialog: Ref<boolean>
  addHistory: (item: any) => void
}

export function useSearchNavigation(options: NavigationOptions) {
  const router = useRouter()

  const isChildWindow = computed(() => {
    const path = router.currentRoute.value.path
    return ['/note-editor', '/pdf-reader', '/ai-assistant', '/download'].some((p) =>
      path.startsWith(p)
    )
  })

  const navigateToFlashcard = (cardData: {
    cardId: string
    front: string
    back: string
    deckName: string
  }) => {
    localStorage.setItem('_openFlashcardReview', JSON.stringify(cardData))
    const t = String(Date.now())
    const currentPath = router.currentRoute.value.path
    if (currentPath === '/study-space/flashcard') {
      router.replace({ path: '/study-space/flashcard', query: { t } }).catch(() => {})
    } else if (isChildWindow.value) {
      window.api?.navigateMain('/study-space/flashcard?t=' + t)
    } else {
      router.push({ path: '/study-space/flashcard', query: { t } }).catch(() => {})
    }
  }

  const goPage = (item: AppRouteRecord) => {
    options.resetSearch()
    options.showSearchDialog.value = false
    options.addHistory({ _type: 'page', ...item })
    setTimeout(() => {
      if (isChildWindow.value) {
        window.api?.navigateMain(item.path + '?t=' + Date.now())
      } else {
        router.push({ path: item.path, query: { t: Date.now() } }).catch(() => {})
      }
    }, 300)
  }

  const goPaper = (item: any) => {
    options.resetSearch()
    options.showSearchDialog.value = false
    options.addHistory({ _type: 'paper', title: item.title, id: item.id, pdfUrl: item.pdfUrl })
    setTimeout(() => {
      if (!item.pdfUrl) {
        ElMessage.warning('该论文暂无 PDF 文件')
        return
      }
      window.api?.openPdfReader(item.pdfUrl, item.title || item.pdfName, String(item.id))
    }, 300)
  }

  const goNotebook = (item: { notebook: any; matchedNoteId?: string }) => {
    options.resetSearch()
    options.showSearchDialog.value = false
    options.addHistory({
      _type: 'notebook',
      title: item.notebook.name,
      id: item.notebook.id,
      noteId: item.matchedNoteId
    })
    setTimeout(() => {
      const notebookId = item.notebook.id
      const noteId = item.matchedNoteId
      if (noteId) {
        window.api?.openNoteEditor(notebookId, noteId)
      } else {
        window.api?.openNoteEditor(notebookId)
      }
    }, 300)
  }

  const openConversation = async (item: any) => {
    const contextType = item.contextType || 'global'
    if (contextType === 'pdf') {
      const paperId = String(item.paperId || item.contextId || '')
      let pdfUrl = item.pdfUrl || ''
      let title = item.paperTitle || item.title

      if (!pdfUrl && paperId) {
        try {
          const paper = await fetchGetPaperDetail(paperId)
          pdfUrl = paper?.pdfUrl || ''
          title = paper?.title || paper?.pdfName || title
        } catch (error) {
          console.error('加载论文详情失败:', error)
        }
      }

      if (!pdfUrl) {
        ElMessage.warning('该论文暂无 PDF 文件')
        return
      }
      window.api?.openPdfReaderWithOptions?.({
        pdfUrl,
        title,
        paperId,
        convId: item.id,
        messageId: item.matchMessageId
      })
      return
    }

    if (contextType === 'markdown') {
      const noteId = String(item.noteId || item.contextId || '')
      let notebookId = item.notebookId || item.notebook?.id

      if (!notebookId && noteId) {
        try {
          const note = await fetchGetNoteDetail(noteId)
          notebookId = note?.notebookId
        } catch (error) {
          console.error('加载笔记详情失败:', error)
        }
      }

      if (!notebookId) {
        ElMessage.warning('未找到该笔记所属的笔记库')
        return
      }
      window.api?.openNoteEditorWithOptions?.({
        notebookId: String(notebookId),
        noteId: noteId || undefined,
        convId: item.id,
        messageId: item.matchMessageId
      })
      return
    }

    window.api?.openAiAssistantWithOptions?.({
      convId: item.id,
      messageId: item.matchMessageId
    })
  }

  const goConversation = (item: any) => {
    options.resetSearch()
    options.showSearchDialog.value = false
    options.addHistory({
      _type: 'conversation',
      title: item.title || '新对话',
      id: item.id,
      contextType: item.contextType,
      pdfUrl: item.pdfUrl,
      paperTitle: item.paperTitle,
      paperId: item.paperId,
      contextId: item.contextId,
      notebookId: item.notebookId,
      noteId: item.noteId,
      noteTitle: item.noteTitle,
      sourceLabel: item.sourceLabel,
      sourceTypeLabel: item.sourceTypeLabel,
      sourceTitle: item.sourceTitle,
      matchMessageId: item.matchMessageId,
      matchSnippet: item.matchSnippet,
      matchRole: item.matchRole
    })
    setTimeout(() => {
      void openConversation(item)
    }, 300)
  }

  const goFlashcard = (item: any) => {
    options.resetSearch()
    options.showSearchDialog.value = false
    options.addHistory({
      _type: 'flashcard',
      title: item.front,
      id: item.id,
      back: item.back,
      deckName: item.deckName
    })
    setTimeout(() => {
      navigateToFlashcard({
        cardId: item.id,
        front: item.front,
        back: item.back,
        deckName: item.deckName
      })
    }, 300)
  }

  const goHistoryItem = (item: any) => {
    if (item._type === 'page') {
      if (item.path) {
        options.resetSearch()
        options.showSearchDialog.value = false
        if (isChildWindow.value) {
          window.api?.navigateMain(item.path + '?t=' + Date.now())
        } else {
          router.push({ path: item.path, query: { t: Date.now() } }).catch(() => {})
        }
      }
    } else if (item._type === 'paper') {
      if (item.pdfUrl) {
        options.resetSearch()
        options.showSearchDialog.value = false
        setTimeout(() => {
          window.api?.openPdfReader(item.pdfUrl, item.title, String(item.id))
        }, 300)
      } else {
        ElMessage.warning('该论文暂无 PDF 文件')
      }
    } else if (item._type === 'notebook') {
      options.resetSearch()
      options.showSearchDialog.value = false
      setTimeout(() => {
        if (item.noteId) window.api?.openNoteEditor(item.id, item.noteId)
        else window.api?.openNoteEditor(item.id)
      }, 300)
    } else if (item._type === 'conversation') {
      options.resetSearch()
      options.showSearchDialog.value = false
      setTimeout(() => {
        void openConversation(item)
      }, 300)
    } else if (item._type === 'flashcard') {
      options.resetSearch()
      options.showSearchDialog.value = false
      setTimeout(() => {
        navigateToFlashcard({
          cardId: item.id,
          front: item.title,
          back: item.back || '',
          deckName: item.deckName || ''
        })
      }, 300)
    }
  }

  return {
    isChildWindow,
    goPage,
    goPaper,
    goNotebook,
    goConversation,
    goFlashcard,
    goHistoryItem
  }
}
