<template>
  <div class="layout-search">
    <ElDialog
      v-model="showSearchDialog"
      width="620"
      :show-close="false"
      :lock-scroll="false"
      modal-class="search-modal"
      @close="closeSearchDialog"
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
      <ElScrollbar class="mt-5" max-height="420px" always>
        <div v-if="searchVal && results.pages.length" class="result-group">
          <p class="group-title">📄 页面</p>
          <div v-for="(item, index) in results.pages" :key="'p-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'pages' && highlightedIndex === index }"
            @click="goPage(item)"
            @mouseenter="!isKeyboardNavigating && (highlightedGroup = 'pages', highlightedIndex = index)"
          >{{ formatMenuTitle(item.meta.title) }}</div>
        </div>

        <div v-if="searchVal && results.papers.length" class="result-group">
          <p class="group-title">📝 论文</p>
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
          <p class="group-title">📓 笔记库</p>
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
          <p class="group-title">💬 AI 会话</p>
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
          <p class="text-xs text-g-500 mb-2">{{ $t('search.historyTitle') }}</p>
          <div v-for="(item, index) in historyResult" :key="'h-' + index"
            class="result-item"
            :class="{ highlighted: !searchVal && historyHIndex === index }"
            @click="searchGoPage(item)"
            @mouseenter="!isKeyboardNavigating && (historyHIndex = index)"
          >
            <span class="truncate">{{ formatMenuTitle(item.meta.title) }}</span>
            <NuistSvgIcon icon="ri:close-line" class="text-g-400 shrink-0 ml-auto" @click.stop="deleteHistory(index)" />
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

const router = useRouter()

const userStore = useUserStore()
const { menuList } = storeToRefs(useMenuStore())

const showSearchDialog = ref(false)
const searchVal = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const isKeyboardNavigating = ref(false)
const historyMaxLength = 10
const { searchHistory: historyResult } = storeToRefs(userStore)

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
  mittBus.on('openSearchDialog', openSearchDialog)
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})

const handleKeydown = (event: KeyboardEvent) => {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
  const isCommandKey = isMac ? event.metaKey : event.ctrlKey

  if (isCommandKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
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

const highlightPrevious = () => {
  isKeyboardNavigating.value = true
  const flat = flatList.value
  if (flat.length === 0) return
  const currentIdx = flat.findIndex(f => f.group === highlightedGroup.value && f.index === highlightedIndex.value)
  const prevIdx = (currentIdx - 1 + flat.length) % flat.length
  highlightedGroup.value = flat[prevIdx].group
  highlightedIndex.value = flat[prevIdx].index
  setTimeout(() => { isKeyboardNavigating.value = false }, 100)
}

const highlightNext = () => {
  isKeyboardNavigating.value = true
  const flat = flatList.value
  if (flat.length === 0) return
  const currentIdx = flat.findIndex(f => f.group === highlightedGroup.value && f.index === highlightedIndex.value)
  const nextIdx = (currentIdx + 1) % flat.length
  highlightedGroup.value = flat[nextIdx].group
  highlightedIndex.value = flat[nextIdx].index
  setTimeout(() => { isKeyboardNavigating.value = false }, 100)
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
    searchGoPage(historyResult.value[historyHIndex.value])
  }
}

const getHighlightedItem = () => {
  const items = results.value[highlightedGroup.value as keyof SearchResults] as any[]
  if (items[highlightedIndex.value]) return { group: highlightedGroup.value, item: items[highlightedIndex.value] }
  return null
}

const goPage = (item: AppRouteRecord) => {
  showSearchDialog.value = false
  addHistory(item)
  if (item.path) router.push(item.path)
  resetSearch()
}

const goPaper = (item: any) => {
  showSearchDialog.value = false
  resetSearch()
  if (!item.pdfUrl) {
    ElMessage.warning('该论文暂无 PDF 文件')
    return
  }
  window.api?.openPdfReader(item.pdfUrl, item.title || item.pdfName, String(item.id))
}

const goNotebook = (item: { notebook: any; matchedNoteId?: string }) => {
  showSearchDialog.value = false
  resetSearch()
  const notebookId = item.notebook.id
  const noteId = item.matchedNoteId
  if (noteId) {
    window.api?.openNoteEditor(notebookId, noteId)
  } else {
    window.api?.openNoteEditor(notebookId)
  }
}

const goConversation = (item: any) => {
  showSearchDialog.value = false
  resetSearch()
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
}

const searchGoPage = (item: AppRouteRecord) => {
  showSearchDialog.value = false
  addHistory(item)
  if (item.path) router.push(item.path)
  resetSearch()
}

const resetSearch = () => {
  searchVal.value = ''
  results.value = { pages: [], papers: [], notebooks: [], conversations: [] }
  highlightedIndex.value = 0
  historyHIndex.value = 0
}

const addHistory = (item: AppRouteRecord) => {
  const itemKey = item.path || String(item.meta.link || '')
  const idx = historyResult.value.findIndex((h: AppRouteRecord) => (h.path || String(h.meta.link || '')) === itemKey)
  if (idx !== -1) historyResult.value.splice(idx, 1)
  else if (historyResult.value.length >= historyMaxLength) historyResult.value.pop()
  const cleaned = { ...item }
  delete cleaned.children
  delete cleaned.meta.authList
  historyResult.value.unshift(cleaned)
  userStore.setSearchHistory(historyResult.value)
}

const deleteHistory = (index: number) => {
  historyResult.value.splice(index, 1)
  userStore.setSearchHistory(historyResult.value)
}

const openSearchDialog = () => {
  showSearchDialog.value = true
  focusInput()
}

const closeSearchDialog = () => {
  resetSearch()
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
    }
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
</style>
