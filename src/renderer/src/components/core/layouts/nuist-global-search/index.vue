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
        placeholder="搜索页面、论文、笔记库、AI 会话、闪卡..."
        @input="onSearchInput"
        ref="searchInput"
        :prefix_icon="Search"
        class="h-12"
      >
        <template #suffix>
          <div
            class="h-4.5 flex-cc rounded border border-g-300 dark:!bg-g-200/50 !bg-box px-1.5 text-g-500"
          >
            <NuistSvgIcon icon="fluent:arrow-enter-left-20-filled" />
          </div>
        </template>
      </ElInput>
      <div
        v-if="!searchVal && historyResult.length > 0"
        class="flex items-center justify-between px-1 mb-1 mt-4"
      >
        <p class="text-xs text-g-500">{{ $t('search.historyTitle') }}</p>
        <span
          class="text-xs text-g-400 cursor-pointer hover:text-red-400 transition-colors"
          @click="clearHistory"
          >清除全部</span
        >
      </div>
      <ElScrollbar ref="scrollbarRef" class="mt-2 search-scrollbar" max-height="420px" always>
        <div v-if="searchVal && results.pages.length" class="result-group">
          <p class="group-title">页面</p>
          <div
            v-for="(item, index) in results.pages"
            :key="'p-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'pages' && highlightedIndex === index }"
            @click="goPage(item)"
            @mouseenter="
              !isKeyboardNavigating && ((highlightedGroup = 'pages'), (highlightedIndex = index))
            "
          >
            {{ formatMenuTitle(item.meta.title) }}
          </div>
        </div>

        <div v-if="searchVal && results.papers.length" class="result-group">
          <p class="group-title">论文</p>
          <div
            v-for="(item, index) in results.papers"
            :key="'pp-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'papers' && highlightedIndex === index }"
            @click="goPaper(item)"
            @mouseenter="
              !isKeyboardNavigating && ((highlightedGroup = 'papers'), (highlightedIndex = index))
            "
          >
            <NuistSvgIcon icon="ri:file-pdf-2-line" class="text-red-400 shrink-0" :size="16" />
            <span class="truncate">{{ item.title || '未命名' }}</span>
          </div>
        </div>

        <div v-if="searchVal && results.notebooks.length" class="result-group">
          <p class="group-title">笔记库</p>
          <div
            v-for="(item, index) in results.notebooks"
            :key="'nb-' + index"
            class="result-item"
            :class="{ highlighted: highlightedGroup === 'notebooks' && highlightedIndex === index }"
            @click="goNotebook(item)"
            @mouseenter="
              !isKeyboardNavigating &&
              ((highlightedGroup = 'notebooks'), (highlightedIndex = index))
            "
          >
            <NuistSvgIcon icon="ri:book-open-line" class="text-blue-400 shrink-0" :size="16" />
            <span class="truncate">{{ item.notebook.name }}</span>
            <span v-if="item.matchedNoteTitle" class="text-g-400 text-xs ml-2"
              >→ {{ item.matchedNoteTitle }}</span
            >
          </div>
        </div>

        <div v-if="searchVal && results.conversations.length" class="result-group">
          <p class="group-title">AI 会话</p>
          <div
            v-for="(item, index) in results.conversations"
            :key="'cv-' + index"
            class="result-item"
            :class="{
              highlighted: highlightedGroup === 'conversations' && highlightedIndex === index
            }"
            @click="goConversation(item)"
            @mouseenter="
              !isKeyboardNavigating &&
              ((highlightedGroup = 'conversations'), (highlightedIndex = index))
            "
          >
            <NuistSvgIcon :icon="contextIcon(item.contextType)" class="shrink-0" :size="16" />
            <div class="result-main">
              <div class="result-title-row">
                <span class="truncate">{{ item.title || '新对话' }}</span>
                <span class="conversation-context-tag">
                  {{ contextLabel(item.contextType) }}
                </span>
              </div>
              <span class="conversation-source" :title="item.sourceLabel">
                {{ item.sourceLabel || contextLabel(item.contextType) }}
              </span>
              <span v-if="item.matchSnippet" class="result-snippet">
                {{ item.matchRole === 'assistant' ? 'AI' : '我' }}：{{ item.matchSnippet }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="searchVal && results.flashcards.length" class="result-group">
          <p class="group-title">闪卡</p>
          <div
            v-for="(item, index) in results.flashcards"
            :key="'fc-' + index"
            class="result-item"
            :class="{
              highlighted: highlightedGroup === 'flashcards' && highlightedIndex === index
            }"
            @click="goFlashcard(item)"
            @mouseenter="
              !isKeyboardNavigating &&
              ((highlightedGroup = 'flashcards'), (highlightedIndex = index))
            "
          >
            <NuistSvgIcon icon="ri:exchange-line" class="text-orange-400 shrink-0" :size="16" />
            <span class="truncate">{{ item.front }}</span>
            <span class="text-g-400 text-xs ml-2">{{ item.deckName || '' }}</span>
          </div>
        </div>

        <div v-if="searchVal && totalCount === 0" class="text-center text-g-400 py-8 text-sm">
          未找到相关结果
        </div>
      </ElScrollbar>

      <div v-if="!searchVal && historyResult.length > 0" class="history-scroll-wrap">
        <ElScrollbar max-height="320px" always>
          <div
            v-for="(item, index) in historyResult"
            :key="'h-' + index"
            class="history-item"
            :class="{ highlighted: historyHIndex === index }"
            @click="goHistoryItem(item)"
            @mouseenter="!isKeyboardNavigating && (historyHIndex = index)"
          >
            <NuistSvgIcon
              v-if="item._type === 'page' && item.meta?.icon"
              :icon="item.meta.icon"
              :size="16"
              class="shrink-0"
            />
            <NuistSvgIcon
              v-else-if="item._type === 'paper'"
              icon="ri:file-pdf-2-line"
              :size="16"
              class="shrink-0 text-red-400"
            />
            <NuistSvgIcon
              v-else-if="item._type === 'notebook'"
              icon="ri:book-open-line"
              :size="16"
              class="shrink-0 text-blue-400"
            />
            <NuistSvgIcon
              v-else-if="item._type === 'conversation'"
              :icon="contextIcon(item.contextType)"
              :size="16"
              class="shrink-0"
            />
            <NuistSvgIcon
              v-else-if="item._type === 'flashcard'"
              icon="ri:exchange-line"
              :size="16"
              class="shrink-0 text-orange-400"
            />
            <span class="truncate max-w-[80%] ml-1">{{
              item._type === 'page' ? formatMenuTitle(item.meta?.title) : item.title
            }}</span>
            <span
              class="text-xs shrink-0 ml-auto mr-3"
              :class="historyHIndex === index ? 'text-white/60' : 'text-g-400'"
              >{{ typeLabel(item._type) }}</span
            >
            <div class="history-del-btn" @click.stop="deleteHistory(index)">
              <NuistSvgIcon icon="ri:close-large-fill" class="text-xs" />
            </div>
          </div>
        </ElScrollbar>
      </div>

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
import type { AppRouteRecord } from '@/types/router'
import { Search } from '@element-plus/icons-vue'
import { mittBus } from '@/utils/sys'
import { formatMenuTitle } from '@/utils/router'
import { useSearchData } from './hooks/useSearchData'
import { useSearchHistory } from './hooks/useSearchHistory'
import { useSearchNavigation } from './hooks/useSearchNavigation'
import type { SearchResults } from './hooks/useSearchData'

defineOptions({ name: 'NuistGlobalSearch' })

const showSearchDialog = ref(false)
const searchVal = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const scrollbarRef = ref<any>(null)

const {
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
} = useSearchData()

const { historyResult, historyHIndex, addHistory, deleteHistory, clearHistory } = useSearchHistory()

const resetSearch = () => {
  ;(window as any).__gsOpen = false
  searchVal.value = ''
  results.value = { pages: [], papers: [], notebooks: [], conversations: [], flashcards: [] }
  highlightedIndex.value = 0
  historyHIndex.value = 0
}

const { goPage, goPaper, goNotebook, goConversation, goFlashcard, goHistoryItem } =
  useSearchNavigation({
    resetSearch,
    showSearchDialog,
    addHistory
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
    if ((window as any).__gsOpen) return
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

const highlightPrevious = () => {
  isKeyboardNavigating.value = true
  if (searchVal.value) {
    const flat = flatList.value
    if (flat.length === 0) return
    const currentIdx = flat.findIndex(
      (f) => f.group === highlightedGroup.value && f.index === highlightedIndex.value
    )
    const prevIdx = (currentIdx - 1 + flat.length) % flat.length
    highlightedGroup.value = flat[prevIdx].group
    highlightedIndex.value = flat[prevIdx].index
  } else {
    if (historyResult.value.length === 0) return
    historyHIndex.value =
      (historyHIndex.value - 1 + historyResult.value.length) % historyResult.value.length
    scrollToHistoryItem()
  }
  setTimeout(() => {
    isKeyboardNavigating.value = false
  }, 100)
}

const highlightNext = () => {
  isKeyboardNavigating.value = true
  if (searchVal.value) {
    const flat = flatList.value
    if (flat.length === 0) return
    const currentIdx = flat.findIndex(
      (f) => f.group === highlightedGroup.value && f.index === highlightedIndex.value
    )
    const nextIdx = (currentIdx + 1) % flat.length
    highlightedGroup.value = flat[nextIdx].group
    highlightedIndex.value = flat[nextIdx].index
  } else {
    if (historyResult.value.length === 0) return
    historyHIndex.value = (historyHIndex.value + 1) % historyResult.value.length
    scrollToHistoryItem()
  }
  setTimeout(() => {
    isKeyboardNavigating.value = false
  }, 100)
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
    const items = results.value[highlightedGroup.value as keyof SearchResults] as any[]
    const item = items[highlightedIndex.value]
    if (!item) return
    if (highlightedGroup.value === 'pages') goPage(item as AppRouteRecord)
    else if (highlightedGroup.value === 'papers') goPaper(item)
    else if (highlightedGroup.value === 'notebooks') goNotebook(item)
    else if (highlightedGroup.value === 'conversations') goConversation(item)
    else if (highlightedGroup.value === 'flashcards') goFlashcard(item)
  } else if (historyResult.value.length) {
    goHistoryItem(historyResult.value[historyHIndex.value])
  }
}

const openSearchDialog = () => {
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

  .search-scrollbar,
  .history-scroll-wrap {
    :deep(.el-scrollbar__wrap) {
      padding-right: 10px;
    }
  }

  :deep(.el-dialog__body) {
    padding: 5px 0 0 !important;
  }
  :deep(.el-dialog__header) {
    padding: 0;
  }

  .el-input :deep(.el-input__wrapper) {
    background-color: var(--nuist-gray-200);
    border: 1px solid var(--default-border-dashed);
    border-radius: calc(var(--custom-radius) / 2 + 2px) !important;
    box-shadow: none;
  }
  .el-input :deep(.el-input__inner) {
    color: var(--nuist-gray-800) !important;
  }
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
  :deep(.el-dialog) {
    background-color: #252526;
  }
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
    &:hover {
      background: var(--el-fill-color-light);
    }
    &.highlighted {
      background: var(--el-color-primary-light-8) !important;
      color: var(--el-color-primary);
      :deep(.text-g-400),
      .text-xs,
      .text-g-300,
      .text-g-500 {
        color: var(--el-color-primary) !important;
        opacity: 0.7;
      }
      .history-del {
        opacity: 1;
        color: var(--el-color-primary) !important;
      }
    }
    .history-del {
      opacity: 0;
      transition:
        opacity 0.15s,
        color 0.15s;
    }
    &:hover .history-del {
      opacity: 0.4;
    }
    &:hover .history-del:hover {
      opacity: 1;
      color: var(--el-color-danger) !important;
    }

    .result-main {
      display: flex;
      flex: 1;
      min-width: 0;
      flex-direction: column;
      gap: 3px;

      .result-title-row {
        display: flex;
        align-items: center;
        min-width: 0;

        .conversation-context-tag {
          flex-shrink: 0;
          margin-left: 8px;
          padding: 1px 6px;
          border-radius: 4px;
          background: var(--el-fill-color);
          color: var(--el-text-color-secondary);
          font-size: 11px;
          line-height: 18px;
        }
      }

      .conversation-source {
        overflow: hidden;
        max-width: 100%;
        font-size: 12px;
        line-height: 1.45;
        color: var(--el-text-color-placeholder);
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .result-snippet {
        overflow: hidden;
        max-width: 100%;
        font-size: 12px;
        line-height: 1.45;
        color: var(--el-text-color-secondary);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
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
  transition:
    background 0.15s,
    color 0.15s;

  &:hover {
    background: var(--el-color-primary-light-8);
  }

  &.highlighted {
    background: var(--el-color-primary);
    color: #fff;

    .history-del-btn {
      color: rgba(255, 255, 255, 0.6);
      &:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.15);
      }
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
  transition:
    background 0.15s,
    color 0.15s;
  user-select: none;

  &:hover {
    color: var(--el-color-danger);
    background: var(--el-fill-color);
  }
}
</style>
