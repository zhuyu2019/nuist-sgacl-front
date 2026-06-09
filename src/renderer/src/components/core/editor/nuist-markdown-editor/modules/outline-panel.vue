<template>
  <div ref="panelRef" class="outline-panel">
    <div class="outline-header">
      <div class="outline-title">目录</div>
      <div class="outline-count">{{ headings.length }} 个标题</div>
    </div>
    <ElScrollbar ref="scrollbarRef" class="outline-content">
      <div v-if="headings.length === 0" class="outline-empty">
        <div class="outline-empty-icon">H</div>
        <div>暂无标题</div>
        <span>添加 Markdown 标题后会自动生成目录</span>
      </div>
      <div
        v-for="(heading, index) in headings"
        :key="index"
        class="outline-item"
        :class="{ active: activeIndex === index }"
        :style="{ paddingLeft: (heading.level - 1) * 14 + 14 + 'px' }"
        @click="handleClick(heading, index)"
      >
        <span class="outline-marker">{{ heading.marker }}</span>
        <span class="outline-text">{{ heading.text }}</span>
      </div>
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
interface Heading {
  level: number
  text: string
  marker: string
  line: number
}

interface Props {
  content?: string
}

interface Emits {
  (e: 'navigate', heading: Heading): void
}

const props = withDefaults(defineProps<Props>(), {
  content: ''
})

const emit = defineEmits<Emits>()

const activeIndex = ref(-1)
const panelRef = ref<HTMLElement>()
const scrollbarRef = ref()
const headings = ref<Heading[]>([])
let parseTimer: ReturnType<typeof setTimeout> | null = null
let scrollFrame = 0
let cachedPreviewEl: Element | null = null
let cachedContainerEl: Element | null = null
let cachedHeadingEls: HTMLElement[] = []

const parseHeadings = (content: string): Heading[] => {
  if (!content) return []

  const result: Heading[] = []
  const lines = content.split('\n')

  lines.forEach((line, index) => {
    const match = line.match(/^(#{1,6})\s+(.+)$/m)
    if (match) {
      result.push({
        level: match[1].length,
        text: match[2].trim(),
        marker: 'H' + match[1].length,
        line: index
      })
    }
  })

  return result
}

const updateHeadings = () => {
  headings.value = parseHeadings(props.content)
  invalidateHeadingElementCache()
  if (activeIndex.value >= headings.value.length) {
    setActiveIndex(headings.value.length - 1)
  }
}

const invalidateHeadingElementCache = () => {
  cachedPreviewEl = null
  cachedContainerEl = null
  cachedHeadingEls = []
}

watch(
  () => props.content,
  () => {
    if (parseTimer) {
      clearTimeout(parseTimer)
    }
    parseTimer = setTimeout(updateHeadings, 160)
  },
  { immediate: true }
)

const handleClick = (heading: Heading, index: number) => {
  setActiveIndex(index)
  emit('navigate', heading)
}

const keepActiveItemVisible = () => {
  const wrapEl = panelRef.value?.querySelector<HTMLElement>('.el-scrollbar__wrap')
  const activeEl = panelRef.value?.querySelector<HTMLElement>('.outline-item.active')
  if (!wrapEl || !activeEl) return

  const padding = 12
  const itemTop = activeEl.offsetTop
  const itemBottom = itemTop + activeEl.offsetHeight
  const viewTop = wrapEl.scrollTop
  const viewBottom = viewTop + wrapEl.clientHeight
  const setScrollTop = (top: number) => {
    if (typeof scrollbarRef.value?.setScrollTop === 'function') {
      scrollbarRef.value.setScrollTop(top)
    } else {
      wrapEl.scrollTop = top
    }
  }

  if (itemTop < viewTop + padding) {
    setScrollTop(Math.max(itemTop - padding, 0))
  } else if (itemBottom > viewBottom - padding) {
    setScrollTop(itemBottom - wrapEl.clientHeight + padding)
  }
}

const setActiveIndex = (index: number) => {
  if (activeIndex.value === index) return
  activeIndex.value = index
  if (index >= 0) {
    nextTick(keepActiveItemVisible)
  }
}

const setActiveByLine = (line: number) => {
  let index = -1
  for (let i = 0; i < headings.value.length; i++) {
    if (headings.value[i].line <= line) {
      index = i
    } else {
      break
    }
  }
  setActiveIndex(index)
}

const getPreviewHeadingCache = () => {
  const previewEl =
    document.querySelector('.preview-container .markstream-vue') ||
    document.querySelector('.nuist-tiptap-markdown-editor .ProseMirror')

  if (!previewEl) return null

  const containerEl =
    previewEl.closest('.preview-scrollbar') ||
    previewEl.closest('.editor-panel-wrap') ||
    previewEl.closest('.editor-panel')
  if (!containerEl) return null

  if (cachedPreviewEl !== previewEl || cachedContainerEl !== containerEl) {
    cachedPreviewEl = previewEl
    cachedContainerEl = containerEl
    cachedHeadingEls = Array.from(
      previewEl.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')
    )
  }

  if (cachedHeadingEls.length !== headings.value.length) {
    cachedHeadingEls = Array.from(
      previewEl.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')
    )
  }

  return {
    headingEls: cachedHeadingEls,
    containerEl
  }
}

const updateActiveByScroll = () => {
  scrollFrame = 0
  const cache = getPreviewHeadingCache()
  if (!cache) return

  const containerRect = cache.containerEl.getBoundingClientRect()

  let idx = -1
  const activationOffset = 80

  for (let i = 0; i < cache.headingEls.length; i++) {
    const elTop = cache.headingEls[i].getBoundingClientRect().top - containerRect.top
    if (elTop <= activationOffset) {
      idx = i
    } else {
      break
    }
  }
  if (idx >= 0 && idx < headings.value.length) {
    setActiveIndex(idx)
  }
}

const setActiveByScrollTop = (_scrollTop: number) => {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(updateActiveByScroll)
}

onBeforeUnmount(() => {
  if (parseTimer) {
    clearTimeout(parseTimer)
  }
  if (scrollFrame) {
    cancelAnimationFrame(scrollFrame)
  }
})

defineExpose({ headings, setActiveByLine, setActiveByScrollTop })
</script>

<style scoped lang="scss">
@use '../styles/outline-panel.scss';
</style>
