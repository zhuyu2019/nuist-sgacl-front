import type { AppRouteRecord } from '@/types/router'
import { useMenuStore } from '@/store/modules/menu'
import { formatMenuTitle } from '@/utils/router'
import { useDebounceFn } from '@vueuse/core'
import { fetchGetPaperList } from '@/api/paper-manage'
import { fetchGetNotebookList, fetchGetNoteList } from '@/api/note-manage'
import { fetchGetConversations } from '@/api/ai-chat'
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

  const searchConversations = async (val: string): Promise<any[]> => {
    try {
      const res = await fetchGetConversations({ title: val } as any)
      return res.records || []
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
