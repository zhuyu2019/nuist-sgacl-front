import type { AppRouteRecord } from '@/types/router'
import { useMenuStore } from '@/store/modules/menu'
import { formatMenuTitle } from '@/utils/router'
import { useDebounceFn } from '@vueuse/core'
import { fetchGetPaperDetail, fetchGetPaperList } from '@/api/paper-manage'
import { fetchGetNotebookList, fetchGetNoteDetail, fetchGetNoteList } from '@/api/note-manage'
import { fetchLocalAiConversations, fetchLocalAiMessages } from '@/api/local-ai-chat'
import { fetchSearchFlashcards } from '@/api/flashcard'

export interface SearchResults {
  pages: AppRouteRecord[]
  papers: any[]
  notebooks: { notebook: any; matchedNoteTitle?: string; matchedNoteId?: string }[]
  conversations: any[]
  flashcards: any[]
}

export function useSearchData() {
  const { menuList } = storeToRefs(useMenuStore())

  const results = ref<SearchResults>({
    pages: [],
    papers: [],
    notebooks: [],
    conversations: [],
    flashcards: []
  })
  const highlightedGroup = ref<string>('pages')
  const highlightedIndex = ref(0)
  const isKeyboardNavigating = ref(false)
  const paperDetailCache = new Map<string, Promise<any | null>>()
  const noteDetailCache = new Map<string, Promise<any | null>>()

  const totalCount = computed(
    () =>
      results.value.pages.length +
      results.value.papers.length +
      results.value.notebooks.length +
      results.value.conversations.length +
      results.value.flashcards.length
  )

  const flatList = computed(() => {
    const list: { group: string; index: number }[] = []
    for (const group of ['pages', 'papers', 'notebooks', 'conversations', 'flashcards'] as const) {
      for (let i = 0; i < results.value[group].length; i++) {
        list.push({ group, index: i })
      }
    }
    return list
  })

  const onSearchInput = useDebounceFn(async (val: string) => {
    if (!val) {
      results.value = { pages: [], papers: [], notebooks: [], conversations: [], flashcards: [] }
      return
    }
    const [pages, papers, notebooksData, conversations, flashcards] = await Promise.all([
      searchPages(val),
      searchPapers(val),
      searchNotebooks(val),
      searchConversations(val),
      searchFlashcards(val)
    ])
    results.value = { pages, papers, notebooks: notebooksData, conversations, flashcards }
    highlightedIndex.value = 0
    highlightedGroup.value = flatList.value.length > 0 ? flatList.value[0].group : 'pages'
  }, 300)

  const searchPages = (val: string): AppRouteRecord[] => {
    return flattenAndFilterMenuItems(menuList.value, val)
  }

  const flattenAndFilterMenuItems = (items: AppRouteRecord[], val: string): AppRouteRecord[] => {
    const lowerVal = val.toLowerCase()
    const result: AppRouteRecord[] = []
    const flattenAndMatch = (item: AppRouteRecord) => {
      if (item.meta?.isHide) return
      const lowerItemTitle = formatMenuTitle(item.meta.title).toLowerCase()
      if (item.children && item.children.length > 0) {
        item.children.forEach(flattenAndMatch)
        return
      }
      if (
        lowerItemTitle.includes(lowerVal) &&
        ((item.path && item.path.trim()) || item.meta.link || item.meta.isIframe)
      ) {
        result.push({ ...item, children: undefined })
      }
    }
    items.forEach(flattenAndMatch)
    return result
  }

  const searchPapers = async (val: string): Promise<any[]> => {
    try {
      const [titleRes, tagRes] = await Promise.all([
        fetchGetPaperList({ title: val, size: 10 } as any),
        fetchGetPaperList({ tag: val, size: 10 } as any)
      ])
      const map = new Map<string, any>()
      ;[...(titleRes.records || []), ...(tagRes.records || [])].forEach((p) => map.set(p.id, p))
      return Array.from(map.values())
    } catch {
      return []
    }
  }

  const searchNotebooks = async (
    val: string
  ): Promise<{ notebook: any; matchedNoteTitle?: string; matchedNoteId?: string }[]> => {
    try {
      const [nameRes, tagRes] = await Promise.all([
        fetchGetNotebookList({ name: val, size: 10 }),
        fetchGetNotebookList({ tag: val, size: 10 })
      ])
      const map = new Map<string, any>()
      ;[...(nameRes.records || []), ...(tagRes.records || [])].forEach((nb) => {
        if (!map.has(nb.id)) map.set(nb.id, { notebook: nb })
      })

      const allRes = await fetchGetNotebookList({ size: 100 })
      for (const nb of allRes.records || []) {
        if (map.has(nb.id)) continue
        try {
          const notes = await fetchGetNoteList(nb.id, { title: val, size: 3 })
          if (notes.records?.length) {
            map.set(nb.id, {
              notebook: nb,
              matchedNoteTitle: notes.records[0].title,
              matchedNoteId: notes.records[0].id
            })
          }
        } catch {
          continue
        }
      }
      return Array.from(map.values())
    } catch {
      return []
    }
  }

  const loadPaperDetail = (paperId: string) => {
    if (!paperDetailCache.has(paperId)) {
      paperDetailCache.set(
        paperId,
        fetchGetPaperDetail(paperId).catch((error) => {
          console.error('加载论文详情失败:', error)
          return null
        })
      )
    }
    return paperDetailCache.get(paperId)!
  }

  const loadNoteDetail = (noteId: string) => {
    if (!noteDetailCache.has(noteId)) {
      noteDetailCache.set(
        noteId,
        fetchGetNoteDetail(noteId).catch((error) => {
          console.error('加载笔记详情失败:', error)
          return null
        })
      )
    }
    return noteDetailCache.get(noteId)!
  }

  const enrichConversation = async (conversation: any) => {
    const contextId = String(conversation.contextId || '')
    if (conversation.contextType === 'pdf' && contextId) {
      const paper = await loadPaperDetail(contextId)
      const paperTitle = paper?.title || paper?.pdfName || conversation.title
      return {
        ...conversation,
        paperId: String(paper?.id || contextId),
        paperTitle,
        pdfUrl: paper?.pdfUrl || conversation.pdfUrl || '',
        sourceTypeLabel: '论文',
        sourceTitle: paperTitle,
        sourceLabel: paperTitle ? `论文：${paperTitle}` : '论文'
      }
    }

    if (conversation.contextType === 'markdown' && contextId) {
      const note = await loadNoteDetail(contextId)
      const noteTitle = note?.title || conversation.title
      return {
        ...conversation,
        noteId: String(note?.id || contextId),
        notebookId: note?.notebookId ? String(note.notebookId) : conversation.notebookId,
        noteTitle,
        sourceTypeLabel: '笔记',
        sourceTitle: noteTitle,
        sourceLabel: noteTitle ? `笔记：${noteTitle}` : '笔记'
      }
    }

    return {
      ...conversation,
      sourceTypeLabel: '独立对话',
      sourceTitle: '',
      sourceLabel: '独立对话'
    }
  }

  const getMessageSearchText = (message: any) => {
    const segmentsText = Array.isArray(message.segments)
      ? message.segments
          .map((segment: any) =>
            [
              segment?.thinkingContent,
              segment?.result,
              segment?.output,
              segment?.stdout,
              segment?.stderr
            ]
              .filter(Boolean)
              .join('\n')
          )
          .filter(Boolean)
          .join('\n')
      : ''
    return [message.content, message.thinkingContent, segmentsText].filter(Boolean).join('\n')
  }

  const buildMatchSnippet = (text: string, keyword: string) => {
    const content = String(text || '')
      .replace(/\s+/g, ' ')
      .trim()
    const index = content.toLowerCase().indexOf(keyword)
    if (index === -1) return content.slice(0, 80)

    const start = Math.max(0, index - 28)
    const end = Math.min(content.length, index + keyword.length + 48)
    const prefix = start > 0 ? '...' : ''
    const suffix = end < content.length ? '...' : ''
    return `${prefix}${content.slice(start, end)}${suffix}`
  }

  const findConversationMessageMatch = async (conversationId: string, keyword: string) => {
    try {
      const res = await fetchLocalAiMessages(conversationId)
      const records = res.records || []
      const matched = records.find((message: any) =>
        getMessageSearchText(message).toLowerCase().includes(keyword)
      )
      if (!matched) return null

      return {
        matchMessageId: matched.id,
        matchRole: matched.role,
        matchSnippet: buildMatchSnippet(getMessageSearchText(matched), keyword)
      }
    } catch (error) {
      console.error('搜索本地 AI 消息失败:', error)
      return null
    }
  }

  const searchConversations = async (val: string): Promise<any[]> => {
    try {
      const keyword = val.toLowerCase()
      const res = await fetchLocalAiConversations({ sortOrder: 'time-desc' })
      const matchedConversations: any[] = []
      const searchableConversations = (res.records || []).slice(0, 80)

      for (const conversation of searchableConversations) {
        const titleMatched = String(conversation.title || '')
          .toLowerCase()
          .includes(keyword)
        const messageMatch = await findConversationMessageMatch(conversation.id, keyword)
        if (!titleMatched && !messageMatch) continue

        matchedConversations.push({
          ...conversation,
          matchType: messageMatch ? 'message' : 'title',
          ...(messageMatch || {})
        })

        if (matchedConversations.length >= 10) break
      }

      return Promise.all(matchedConversations.map(enrichConversation))
    } catch {
      return []
    }
  }

  const searchFlashcards = async (val: string): Promise<any[]> => {
    try {
      return await fetchSearchFlashcards(val)
    } catch {
      return []
    }
  }

  const contextIcon = (type?: string) => {
    const icons: Record<string, string> = {
      global: 'ri:chat-3-line',
      pdf: 'ri:file-pdf-2-line',
      markdown: 'ri:markdown-line'
    }
    return icons[type || ''] || 'ri:chat-3-line'
  }

  const contextLabel = (type?: string) => {
    const labels: Record<string, string> = {
      global: 'AI 对话',
      pdf: 'PDF 助手',
      markdown: '笔记助手'
    }
    return labels[type || ''] || 'AI 对话'
  }

  const typeLabel = (type?: string) => {
    const labels: Record<string, string> = {
      page: '页面',
      paper: '论文',
      notebook: '笔记库',
      conversation: '对话',
      flashcard: '闪卡'
    }
    return labels[type || ''] || ''
  }

  return {
    results,
    highlightedGroup,
    highlightedIndex,
    isKeyboardNavigating,
    totalCount,
    flatList,
    onSearchInput,
    contextIcon,
    contextLabel,
    typeLabel
  }
}
