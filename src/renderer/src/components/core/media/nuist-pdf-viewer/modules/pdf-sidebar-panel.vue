<template>
  <div
    class="sidebar-panel bg-[var(--default-box-color)] border-r border-g-300 flex flex-col h-full transition-all duration-300 ease-in-out"
    :class="showPanel ? 'is-open' : 'w-0'"
  >
    <div class="sidebar-header shrink-0">
      <div class="tabs-container px-3 pb-3 mt-3">
        <div class="tabs-wrapper bg-g-200 rounded-lg p-1 flex gap-1">
          <button
            :class="[
              'tab-button flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all duration-200',
              activeTab === 'toc'
                ? 'bg-[var(--default-box-color)] text-blue-600 dark:text-white shadow-sm tab-panel-active'
                : 'text-g-600 hover:text-g-800 hover:bg-g-200/50'
            ]"
            @click="activeTab = 'toc'"
          >
            <span class="flex items-center justify-center gap-1.5">
              <i class="ri-list-check text-base"></i>
              目录
            </span>
          </button>
          <button
            :class="[
              'tab-button flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all duration-200',
              activeTab === 'thumbnails'
                ? 'bg-[var(--default-box-color)] text-blue-600 dark:text-white shadow-sm tab-panel-active'
                : 'text-g-600 hover:text-g-800 hover:bg-g-200/50'
            ]"
            @click="activeTab = 'thumbnails'"
          >
            <span class="flex items-center justify-center gap-1.5">
              <i class="ri-image-line text-base"></i>
              缩略图
            </span>
          </button>
        </div>
      </div>
    </div>

    <ElScrollbar v-show="activeTab === 'toc'" class="sidebar-content flex-1">
      <div class="p-4">
        <div v-if="tableOfContents.length > 0">
          <div
            v-for="(item, index) in tableOfContents"
            :key="index"
            class="toc-item cursor-pointer py-1 px-2 rounded text-sm transition-colors flex justify-between items-center gap-1 overflow-hidden"
            :class="{
              'hover:bg-g-200': activeTocIndex !== index,
              'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300':
                activeTocIndex === index
            }"
            :style="{ paddingLeft: `${(item.level - 1) * 16 + 5}px` }"
            @click="handleJumpToPage(item.page)"
          >
            <el-tooltip
              :content="item.title"
              :disabled="!isTextOverflowed(index)"
              placement="right"
            >
              <span
                :ref="(el) => setTitleRef(el, index)"
                class="truncate flex-1 min-w-0"
                :class="
                  activeTocIndex === index ? 'text-blue-700 dark:text-blue-300' : 'text-g-900'
                "
                >{{ item.title }}</span
              >
            </el-tooltip>
            <span
              class="text-xs ml-2 shrink-0"
              :class="activeTocIndex === index ? 'text-blue-500' : 'text-g-500'"
              >{{ item.page }}</span
            >
          </div>
        </div>
        <div v-else class="no-toc-message flex items-center justify-center h-64 text-g-500 text-sm">
          <div class="text-center">
            <svg
              class="w-12 h-12 mx-auto mb-2 text-g-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.5"
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              ></path>
            </svg>
            该PDF文档没有目录
          </div>
        </div>
      </div>
    </ElScrollbar>

    <ElScrollbar v-show="activeTab === 'thumbnails'" class="sidebar-content flex-1">
      <div class="p-4 flex flex-col items-center">
        <div
          v-for="thumbnail in thumbnails"
          :key="thumbnail.pageNumber"
          :ref="(el) => setThumbRef(el, thumbnail.pageNumber)"
          class="thumbnail-item cursor-pointer mb-2 p-1 rounded hover:bg-g-200 transition-colors border border-g-200 shadow-sm"
          :class="{
            'ring-2 ring-blue-500 border-transparent': currentPage === thumbnail.pageNumber
          }"
          @click="handleJumpToPage(thumbnail.pageNumber)"
        >
          <div
            class="thumbnail-container rounded overflow-hidden"
            style="width: 121px; aspect-ratio: 3/4"
          >
            <img
              :src="thumbnail.dataUrl"
              class="w-full h-full object-contain"
              alt="第 {{ thumbnail.pageNumber }} 页"
            />
          </div>
          <div class="text-xs text-center mt-0.5 text-g-600">{{ thumbnail.pageNumber }}</div>
        </div>
      </div>
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
import { usePdfViewer } from '../composables/usePdfViewer'
import { usePdfControls } from '../composables/usePdfControls'
import { useSideBar } from '../composables/useSideBar'

const props = defineProps<{
  showPanel: boolean
  defaultTab?: 'toc' | 'thumbnails'
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { tableOfContents, thumbnails, currentPage, setJumpToPage } = usePdfViewer()

const { jumpToPage } = usePdfControls()

const { toggleTableOfContents, toggleThumbnails } = useSideBar()

const activeTab = ref<'toc' | 'thumbnails'>(props.defaultTab || 'toc')

const overflowMap = new Map<number, boolean>()

const setTitleRef = (el: unknown, index: number) => {
  if (el instanceof HTMLElement) {
    overflowMap.set(index, el.scrollWidth > el.clientWidth)
  }
}

const isTextOverflowed = (index: number) => {
  return overflowMap.get(index) ?? false
}

const activeTocIndex = computed(() => {
  const items = tableOfContents.value
  let idx = -1
  for (let i = 0; i < items.length; i++) {
    if (items[i].page <= currentPage.value) {
      idx = i
    } else {
      break
    }
  }
  return idx
})

const thumbRefMap = new Map<number, HTMLElement>()

const setThumbRef = (el: unknown, pageNumber: number) => {
  if (el instanceof HTMLElement) {
    thumbRefMap.set(pageNumber, el)
  }
}

watch(currentPage, (page) => {
  if (activeTab.value === 'thumbnails') {
    const el = thumbRefMap.get(page)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }
})

watch(
  () => props.defaultTab,
  (newTab) => {
    if (newTab) {
      activeTab.value = newTab
    }
  }
)

onMounted(() => {
  toggleThumbnails()
  toggleTableOfContents()
})

const handleJumpToPage = (page: number) => {
  setJumpToPage(page)
  jumpToPage()
}
</script>

<style scoped lang="scss">
.sidebar-panel {
  overflow: hidden;
  flex-shrink: 0;
  width: 0;

  &.is-open {
    width: 19.25rem;
    overflow: visible;
  }
}

:global(.dark .tab-panel-active) {
  box-shadow:
    inset 0 0 0 1px var(--nuist-gray-500),
    0 1px 2px 0 rgb(0 0 0 / 0.05) !important;
}
</style>
