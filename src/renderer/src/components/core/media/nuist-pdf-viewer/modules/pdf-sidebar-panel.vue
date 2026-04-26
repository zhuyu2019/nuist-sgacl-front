<template>
  <div
    class="sidebar-panel w-64 bg-white border-r border-gray-200 flex flex-col h-full transition-all duration-300 ease-in-out"
    :class="showPanel ? 'w-64' : 'w-0'"
  >
    <div class="sidebar-header shrink-0">
      <div class="tabs-container px-3 pb-3 mt-3">
        <div class="tabs-wrapper bg-gray-100 rounded-lg p-1 flex gap-1">
          <button
            @click="activeTab = 'toc'"
            :class="[
              'tab-button flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all duration-200',
              activeTab === 'toc'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-800 hover:bg-gray-200/50'
            ]"
          >
            <span class="flex items-center justify-center gap-1.5">
              <i class="ri-list-check text-base"></i>
              目录
            </span>
          </button>
          <button
            @click="activeTab = 'thumbnails'"
            :class="[
              'tab-button flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all duration-200',
              activeTab === 'thumbnails'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-800 hover:bg-gray-200/50'
            ]"
          >
            <span class="flex items-center justify-center gap-1.5">
              <i class="ri-image-line text-base"></i>
              缩略图
            </span>
          </button>
        </div>
      </div>
    </div>

    <div v-show="activeTab === 'toc'" class="sidebar-content p-4 overflow-y-auto flex-1">
      <div v-if="tableOfContents.length > 0">
        <div
          v-for="(item, index) in tableOfContents"
          :key="index"
          class="toc-item cursor-pointer py-1 px-2 rounded hover:bg-gray-100 text-sm transition-colors flex justify-between items-center"
          :style="{ paddingLeft: `${(item.level - 1) * 16 + 5}px` }"
          @click="handleJumpToPage(item.page)"
        >
          <span>{{ item.title }}</span>
          <span class="text-xs ml-2 text-gray-500">{{ item.page }}</span>
        </div>
      </div>
      <div
        v-else
        class="no-toc-message flex items-center justify-center h-full text-gray-500 text-sm"
      >
        <div class="text-center">
          <svg
            class="w-12 h-12 mx-auto mb-2 text-gray-300"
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

    <div v-show="activeTab === 'thumbnails'" class="sidebar-content p-4 overflow-y-auto flex-1">
      <div
        v-for="(thumbnail, _idx) in thumbnails"
        :key="thumbnail.pageNumber"
        class="thumbnail-item cursor-pointer mb-3 p-2 rounded hover:bg-gray-100 transition-colors"
        :class="{ 'ring-2 ring-blue-500': currentPage === thumbnail.pageNumber }"
        @click="handleJumpToPage(thumbnail.pageNumber)"
      >
        <div class="thumbnail-container rounded w-full aspect-3/4 overflow-hidden">
          <img
            :src="thumbnail.dataUrl"
            class="w-full h-full object-contain"
            alt="第 {{ thumbnail.pageNumber }} 页"
          />
        </div>
        <div class="text-xs text-center mt-1">{{ thumbnail.pageNumber }}</div>
      </div>
    </div>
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
}

.sidebar-panel.w-0 {
  overflow: hidden;
  flex-shrink: 0;
}

.sidebar-panel.w-64 {
  overflow: visible;
}

.close-button {
  &:hover {
    i {
      color: #374151;
    }
  }
}
</style>
