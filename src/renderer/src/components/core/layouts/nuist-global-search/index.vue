<template>
  <div class="layout-search">
    <ElDialog
      v-if="showSearchDialog"
      v-model="showSearchDialog"
      width="620"
      :show-close="false"
      :lock-scroll="false"
      modal-class="search-modal"
      @close="resetSearch"
    >
      <ElInput
        v-model.trim="searchVal"
        placeholder="搜索页面、论文、笔记库、AI 会话..."
        @input="onSearchInput"
        ref="searchInput"
        :prefix-icon="Search"
        class="h-12"
      >
        <template #suffix>
          <div class="h-4.5 flex-cc rounded border border-g-300 dark:!bg-g-200/50 !bg-box px-1.5 text-g-500">
            <NuistSvgIcon icon="fluent:arrow-enter-left-20-filled" />
          </div>
        </template>
      </ElInput>
      <ElScrollbar ref="scrollbarRef" class="mt-5" max-height="420px" always>
        <div v-if="searchVal && results.pages.length" class="result-group">
          <p class="group-title">页面</p>
          <div v-for="(item, index) in results.pages" :key="'p-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'pages' && highlightedIndex === index }"
            @click="goPage(item)"
            @mouseenter="!isKeyboardNavigating && (highlightedGroup = 'pages', highlightedIndex = index)"
          >{{ formatMenuTitle(item.meta.title) }}</div>
        </div>

        <div v-if="searchVal && results.papers.length" class="result-group">
          <p class="group-title">论文</p>
          <div v-for="(item, index) in results.papers" :key="'pp-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'papers' && highlightedIndex === index }"
            @click="goPaper(item)"
            @mouseenter="!isKeyboardNavigating && (highlightedGroup = 'papers', highlightedIndex = index)"
          >
            <NuistSvgIcon icon="ri:file-pdf-2-line" class="text-red-400 shrink-0" :size="16" />
            <span class="truncate">{{ item.title || '未命名' }}</span>
          </div>
        </div>

        <div v-if="searchVal && results.notebooks.length" class="result-group">
          <p class="group-title">笔记库</p>
          <div v-for="(item, index) in results.notebooks" :key="'nb-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'notebooks' && highlightedIndex === index }"
            @click="goNotebook(item)"
            @mouseenter="!isKeyboardNavigating && (highlightedGroup = 'notebooks', highlightedIndex = index)"
          >
            <NuistSvgIcon icon="ri:book-open-line" class="text-blue-400 shrink-0" :size="16" />
            <span class="truncate">{{ item.notebook.name }}</span>
            <span v-if="item.matchedNoteTitle" class="text-g-400 text-xs ml-2">→ {{ item.matchedNoteTitle }}</span>
          </div>
        </div>

        <div v-if="searchVal && results.conversations.length" class="result-group">
          <p class="group-title">AI 会话</p>
          <div v-for="(item, index) in results.conversations" :key="'cv-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'conversations' && highlightedIndex === index }"
            @click="goConversation(item)"
            @mouseenter="!isKeyboardNavigating && (highlightedGroup = 'conversations', highlightedIndex = index)"
          >
            <NuistSvgIcon :icon="contextIcon(item.contextType)" class="shrink-0" :size="16" />
            <span class="truncate">{{ item.title || '新对话' }}</span>
            <span class="text-g-400 text-xs ml-2">{{ contextLabel(item.contextType) }}</span>
          </div>
        </div>

        <div v-if="!searchVal && historyResult.length > 0">
          <div class="flex items-center justify-between mb-1">
            <p class="text-xs text-g-500">{{ $t('search.historyTitle') }}</p>
            <span class="text-xs text-g-400 cursor-pointer hover:text-red-400 transition-colors" @click="clearHistory">清除全部</span>
          </div>
          <div class="w-full">
            <div v-for="(item, index) in historyResult" :key="'h-' + index"
              class="history-item"
              :class="{ highlighted: historyHIndex === index }"
              @click="goHistoryItem(item)"
              @mouseenter="!isKeyboardNavigating && (historyHIndex = index)"
            >
              <NuistSvgIcon v-if="item._type === 'page' && item.meta?.icon" :icon="item.meta.icon" :size="16" class="shrink-0" />
              <NuistSvgIcon v-else-if="item._type === 'paper'" icon="ri:file-pdf-2-line" :size="16" class="shrink-0 text-red-400" />
              <NuistSvgIcon v-else-if="item._type === 'notebook'" icon="ri:book-open-line" :size="16" class="shrink-0 text-blue-400" />
              <NuistSvgIcon v-else-if="item._type === 'conversation'" :icon="contextIcon(item.contextType)" :size="16" class="shrink-0" />
              <span class="truncate max-w-[80%] ml-1">{{ item._type === 'page' ? formatMenuTitle(item.meta?.title) : item.title }}</span>
              <span class="text-xs shrink-0 ml-auto mr-3" :class="historyHIndex === index ? 'text-white/60' : 'text-g-400'">{{ typeLabel(item._type) }}</span>
              <div class="history-del-btn"
                @click.stop="deleteHistory(index)">
                <NuistSvgIcon icon="ri:close-large-fill" class="text-xs" />
              </div>
            </div>
          </div>
        </div>

        <div v-if="searchVal && totalCount === 0" class="text-center text-g-400 py-8 text-sm">
          未找到相关结果
        </div>
      </ElScrollbar>

      <template #footer>
        <div class="dialog-footer box-border flex-c border-t-d pt-4.5 pb-1">
          <div class="flex-cc">
            <NuistSvgIcon icon="fluent:arrow-enter-left-20-filled" class="keyboard" />
            <span class="mr-3.5 text-xs text-g-700">确认</span>
          </div>
          <div class="flex-c">
            <NuistSvgIcon icon="ri:arrow-up-wide-fill" class="keyboard" />
            <NuistSvgIcon icon="ri:arrow-down-wide-fill" class="keyboard" />
            <span class="mr-3.5 text-xs text-g-700">切换</span>
          </div>
          <div class="flex-c">
            <i class="keyboard !w-8 flex-cc"><p class="text-[10px] font-medium">ESC</p></i>
            <span class="mr-3.5 text-xs text-g-700">关闭</span>
          </div>
        </div>
      </template>
    </ElDialog>
  </div>
</template>

<script lang="ts" setup>
import { useUserStore } from '@/store/modules/user'
import type { AppRouteRecord } from '@/types/router'
import { Search } from '@element-plus/icons-vue'
import { mittBus } from '@/utils/sys'
import { useMenuStore } from '@/store/modules/menu'
import { formatMenuTitle } from '@/utils/router'
import { useDebounceFn } from '@vueuse/core'
import { fetchGetPaperList } from '@/api/paper-manage'
import { fetchGetNotebookList, fetchGetNoteList } from '@/api/note-manage'
import { fetchGetConversations } from '@/api/ai-chat'

defineOptions({ name: 'NuistGlobalSearch' })

let _nextId = 0
const router = useRouter()

const userStore = useUserStore()
const { menuList } = storeToRefs(useMenuStore())

const showSearchDialog = ref(false)
const searchVal = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const scrollbarRef = ref<any>(null)
const isKeyboardNavigating = ref(false)
const historyMaxLength = 10
const { searchHistory: historyResult } = storeToRefs(userStore)
const instanceId = ref(++_nextId)

const isChildWindow = computed(() => {
  const path = router.currentRoute.value.path
  return ['/note-editor', '/pdf-reader', '/ai-assistant', '/download'].some(p => path.startsWith(p))
})

interface SearchResults {
  pages: AppRouteRecord[]
  papers: any[]
  notebooks: { notebook: any; matchedNoteTitle?: string; matchedNoteId?: string }[]
  conversations: any[]
}

const results = ref<SearchResults>({ pages: [], papers: [], notebooks: [], conversations: [] })
const highlightedGroup = ref<string>('pages')
const highlightedIndex = ref(0)
const historyHIndex = ref(0)

const totalCount = computed(() =>
  results.value.pages.length + results.value.papers.length +
  results.value.notebooks.length + results.value.conversations.length
)

const flatList = computed(() => {
  const list: { group: string; index: number }[] = []
  for (const group of ['pages', 'papers', 'notebooks', 'conversations'] as const) {
    for (let i = 0; i < results.value[group].length; i++) {
      list.push({ group, index: i })
    }
  }
  return list
})

onMounted(() => {
  console.log('[GS] mounted instanceId:', instanceId.value)
  mittBus.on('openSearchDialog', openSearchDialog)
  document.addEventListener('keydown', handleKeydown)
  window.api?.onNavigateMain((path) => { router.push(path) })
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
  window.api?.removeNavigateMainListeners()
})

const handleKeydown = (event: KeyboardEvent) => {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
  const isCommandKey = isMac ? event.metaKey : event.ctrlKey

  if (isCommandKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if ((window as any).__gsOpen) {
      console.log('[GS] Ctrl+K blocked by global flag, instanceId:', instanceId.value)
      return
    }
    console.log('[GS] Ctrl+K open, instanceId:', instanceId.value)
    ;(window as any).__gsOpen = true
    showSearchDialog.value = true
    focusInput()
  }

  if (showSearchDialog.value) {
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      highlightPrevious()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      highlightNext()
    } else if (event.key === 'Enter') {
      event.preventDefault()
      selectHighlighted()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      showSearchDialog.value = false
    }
  }
}

const focusInput = () => {
  setTimeout(() => searchInput.value?.focus(), 100)
}

const onSearchInput = useDebounceFn(async (val: string) => {
  if (!val) {
    results.value = { pages: [], papers: [], notebooks: [], conversations: [] }
    return
  }
  const [pages, papers, notebooksData, conversations] = await Promise.all([
    searchPages(val),
    searchPapers(val),
    searchNotebooks(val),
    searchConversations(val)
  ])
  results.value = { pages, papers, notebooks: notebooksData, conversations }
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
    if (lowerItemTitle.includes(lowerVal) && ((item.path && item.path.trim()) || item.meta.link || item.meta.isIframe)) {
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
    ;[...(titleRes.records || []), ...(tagRes.records || [])].forEach(p => map.set(p.id, p))
    return Array.from(map.values())
  } catch { return [] }
}

const searchNotebooks = async (val: string): Promise<{ notebook: any; matchedNoteTitle?: string; matchedNoteId?: string }[]> => {
  try {
    const [nameRes, tagRes] = await Promise.all([
      fetchGetNotebookList({ name: val, size: 10 }),
      fetchGetNotebookList({ tag: val, size: 10 })
    ])
    const map = new Map<string, any>()
    ;[...(nameRes.records || []), ...(tagRes.records || [])].forEach(nb => {
      if (!map.has(nb.id)) map.set(nb.id, { notebook: nb })
    })

    const allRes = await fetchGetNotebookList({ size: 100 })
    for (const nb of allRes.records || []) {
      if (map.has(nb.id)) continue
      try {
        const notes = await fetchGetNoteList(nb.id, { title: val, size: 3 })
        if (notes.records?.length) {
          map.set(nb.id, { notebook: nb, matchedNoteTitle: notes.records[0].title, matchedNoteId: notes.records[0].id })
        }
      } catch { continue }
    }
    return Array.from(map.values())
  } catch { return [] }
}

const searchConversations = async (val: string): Promise<any[]> => {
  try {
    const res = await fetchGetConversations({ title: val } as any)
    return res.records || []
  } catch { return [] }
}

const contextIcon = (type?: string) => {
  const icons: Record<string, string> = { 'global': 'ri:chat-3-line', 'pdf': 'ri:file-pdf-2-line', 'markdown': 'ri:markdown-line' }
  return icons[type || ''] || 'ri:chat-3-line'
}

const contextLabel = (type?: string) => {
  const labels: Record<string, string> = { 'global': 'AI 对话', 'pdf': 'PDF 助手', 'markdown': '笔记助手' }
  return labels[type || ''] || 'AI 对话'
}

const typeLabel = (type?: string) => {
  const labels: Record<string, string> = { 'page': '页面', 'paper': '论文', 'notebook': '笔记库', 'conversation': '对话' }
  return labels[type || ''] || ''
}

const highlightPrevious = () => {
  isKeyboardNavigating.value = true
  if (searchVal.value) {
    const flat = flatList.value
    if (flat.length === 0) return
    const currentIdx = flat.findIndex(f => f.group === highlightedGroup.value && f.index === highlightedIndex.value)
    const prevIdx = (currentIdx - 1 + flat.length) % flat.length
    highlightedGroup.value = flat[prevIdx].group
    highlightedIndex.value = flat[prevIdx].index
  } else {
    if (historyResult.value.length === 0) return
    historyHIndex.value = (historyHIndex.value - 1 + historyResult.value.length) % historyResult.value.length
    scrollToHistoryItem()
  }
  setTimeout(() => { isKeyboardNavigating.value = false }, 100)
}

const highlightNext = () => {
  isKeyboardNavigating.value = true
  if (searchVal.value) {
    const flat = flatList.value
    if (flat.length === 0) return
    const currentIdx = flat.findIndex(f => f.group === highlightedGroup.value && f.index === highlightedIndex.value)
    const nextIdx = (currentIdx + 1) % flat.length
    highlightedGroup.value = flat[nextIdx].group
    highlightedIndex.value = flat[nextIdx].index
  } else {
    if (historyResult.value.length === 0) return
    historyHIndex.value = (historyHIndex.value + 1) % historyResult.value.length
    scrollToHistoryItem()
  }
  setTimeout(() => { isKeyboardNavigating.value = false }, 100)
}

const scrollToHistoryItem = () => {
  nextTick(() => {
    const wrap = scrollbarRef.value?.wrapRef as HTMLElement | undefined
    if (!wrap) return
    const items = wrap.querySelectorAll('.history-item')
    if (!items[historyHIndex.value]) return
    const el = items[historyHIndex.value] as HTMLElement
    const itemTop = el.offsetTop
    const itemBottom = itemTop + el.offsetHeight
    const scrollTop = wrap.scrollTop
    const containerHeight = wrap.clientHeight
    if (itemTop < scrollTop) {
      wrap.scrollTop = itemTop
    } else if (itemBottom > scrollTop + containerHeight) {
      wrap.scrollTop = itemBottom - containerHeight
    }
  })
}

const selectHighlighted = () => {
  if (searchVal.value) {
    const item = getHighlightedItem()
    if (!item) return
    if (item.group === 'pages') goPage(item.item as AppRouteRecord)
    else if (item.group === 'papers') goPaper(item.item)
    else if (item.group === 'notebooks') goNotebook(item.item)
    else if (item.group === 'conversations') goConversation(item.item)
  } else if (historyResult.value.length) {
    goHistoryItem(historyResult.value[historyHIndex.value])
  }
}

const getHighlightedItem = () => {
  const items = results.value[highlightedGroup.value as keyof SearchResults] as any[]
  if (items[highlightedIndex.value]) return { group: highlightedGroup.value, item: items[highlightedIndex.value] }
  return null
}

const goPage = (item: AppRouteRecord) => {
  resetSearch()
  showSearchDialog.value = false
  addHistory({ _type: 'page', ...item })
  if (isChildWindow.value) {
    window.api?.navigateMain(item.path)
  } else {
    if (item.path) router.push(item.path)
  }
}

const goPaper = (item: any) => {
  resetSearch()
  showSearchDialog.value = false
  addHistory({ _type: 'paper', title: item.title, id: item.id, pdfUrl: item.pdfUrl })
  setTimeout(() => {
    if (!item.pdfUrl) {
      ElMessage.warning('该论文暂无 PDF 文件')
      return
    }
    window.api?.openPdfReader(item.pdfUrl, item.title || item.pdfName, String(item.id))
  }, 300)
}

const goNotebook = (item: { notebook: any; matchedNoteId?: string }) => {
  resetSearch()
  showSearchDialog.value = false
  addHistory({ _type: 'notebook', title: item.notebook.name, id: item.notebook.id, noteId: item.matchedNoteId })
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

const goConversation = (item: any) => {
  resetSearch()
  showSearchDialog.value = false
  addHistory({ _type: 'conversation', title: item.title || '新对话', id: item.id, contextType: item.contextType, pdfUrl: item.pdfUrl, paperTitle: item.paperTitle, paperId: item.paperId, contextId: item.contextId })
  setTimeout(() => {
    if (item.contextType === 'pdf') {
      if (item.pdfUrl) {
        window.api?.openPdfReader(item.pdfUrl, item.paperTitle || item.title, item.paperId, item.id)
      } else {
        ElMessage.warning('该论文暂无 PDF 文件')
      }
    } else if (item.contextType === 'markdown') {
      window.api?.openNoteEditor(item.contextId || '', item.id)
    } else {
      window.api?.openAiAssistant(item.id)
    }
  }, 300)
}

const goHistoryItem = (item: any) => {
  if (item._type === 'page') {
    if (item.path) {
      resetSearch()
      showSearchDialog.value = false
      if (isChildWindow.value) {
        window.api?.navigateMain(item.path)
      } else {
        router.push(item.path)
      }
    }
  } else if (item._type === 'paper') {
    if (item.pdfUrl) {
      resetSearch()
      showSearchDialog.value = false
      setTimeout(() => {
        window.api?.openPdfReader(item.pdfUrl, item.title, String(item.id))
      }, 300)
    } else {
      ElMessage.warning('该论文暂无 PDF 文件')
    }
  } else if (item._type === 'notebook') {
    resetSearch()
    showSearchDialog.value = false
    setTimeout(() => {
      if (item.noteId) window.api?.openNoteEditor(item.id, item.noteId)
      else window.api?.openNoteEditor(item.id)
    }, 300)
  } else if (item._type === 'conversation') {
    resetSearch()
    showSearchDialog.value = false
    setTimeout(() => {
      if (item.contextType === 'pdf' && item.pdfUrl) {
        window.api?.openPdfReader(item.pdfUrl, item.paperTitle || item.title, item.paperId, item.id)
      } else if (item.contextType === 'markdown') {
        window.api?.openNoteEditor(item.contextId || '', item.id)
      } else {
        window.api?.openAiAssistant(item.id)
      }
    }, 300)
  }
}

const resetSearch = () => {
  ;(window as any).__gsOpen = false
  searchVal.value = ''
  results.value = { pages: [], papers: [], notebooks: [], conversations: [] }
  highlightedIndex.value = 0
  historyHIndex.value = 0
}

const addHistory = (item: any) => {
  const itemKey = item._type + ':' + (item.id || item.path || '')
  const idx = historyResult.value.findIndex((h: any) => {
    const hKey = h._type + ':' + (h.id || h.path || '')
    return hKey === itemKey
  })
  if (idx !== -1) historyResult.value.splice(idx, 1)
  else if (historyResult.value.length >= historyMaxLength) historyResult.value.pop()
  historyResult.value.unshift(item)
  userStore.setSearchHistory(historyResult.value)
}

const deleteHistory = (index: number) => {
  historyResult.value.splice(index, 1)
  userStore.setSearchHistory(historyResult.value)
}

const clearHistory = () => {
  historyResult.value = []
  userStore.setSearchHistory([])
}

const openSearchDialog = () => {
  console.log('[GS] openSearchDialog via mittBus, instanceId:', instanceId.value, 'globalFlag:', (window as any).__gsOpen)
  if ((window as any).__gsOpen) return
  ;(window as any).__gsOpen = true
  showSearchDialog.value = true
  focusInput()
}
</script>

<style lang="scss" scoped>
.layout-search {
  :deep(.search-modal) {
    background-color: rgb(0 0 0 / 20%);
  }
  :deep(.el-dialog__body) { padding: 5px 0 0 !important; }
  :deep(.el-dialog__header) { padding: 0; }

  .el-input :deep(.el-input__wrapper) {
    background-color: var(--nuist-gray-200);
    border: 1px solid var(--default-border-dashed);
    border-radius: calc(var(--custom-radius) / 2 + 2px) !important;
    box-shadow: none;
  }
  .el-input :deep(.el-input__inner) { color: var(--nuist-gray-800) !important; }
}

.dark .layout-search {
  .el-input :deep(.el-input__wrapper) {
    background-color: #333;
    border: 1px solid #4c4d50;
  }
  :deep(.search-modal) {
    background-color: rgb(23 23 26 / 60%);
    backdrop-filter: none;
  }
  :deep(.el-dialog) { background-color: #252526; }
}

.result-group {
  .group-title {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    padding: 8px 0 4px;
    margin: 0;
  }
  .result-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    color: var(--el-text-color-primary);
    transition: background 0.15s;
    min-height: 40px;
    &:hover { background: var(--el-fill-color-light); }
    &.highlighted {
      background: var(--el-color-primary-light-8) !important;
      color: var(--el-color-primary);
      :deep(.text-g-400), .text-xs, .text-g-300, .text-g-500 {
        color: var(--el-color-primary) !important;
        opacity: 0.7;
      }
      .history-del { opacity: 1; color: var(--el-color-primary) !important; }
    }
    .history-del { opacity: 0; transition: opacity 0.15s, color 0.15s; }
    &:hover .history-del { opacity: 0.4; }
    &:hover .history-del:hover { opacity: 1; color: var(--el-color-danger) !important; }
  }
}

.keyboard {
  margin-right: 8px;
  box-sizing: border-box;
  height: 20px;
  width: 22px;
  border-radius: 4px;
  border: 1px solid var(--el-border-color);
  padding: 0 4px;
  color: var(--el-text-color-secondary);
  box-shadow: 0 2px 0 var(--default-border-dashed);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.history-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 16px;
  margin-top: 8px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  font-size: 14px;
  color: var(--el-text-color-primary);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;

  &:hover {
    background: var(--el-color-primary-light-8);
  }

  &.highlighted {
    background: var(--el-color-primary);
    color: #fff;

    .history-del-btn {
      color: rgba(255, 255, 255, 0.6);
      &:hover { color: #fff; background: rgba(255,255,255,0.15); }
    }
  }
}

.history-del-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  user-select: none;

  &:hover {
    color: var(--el-color-danger);
    background: var(--el-fill-color);
  }
}
</style>
