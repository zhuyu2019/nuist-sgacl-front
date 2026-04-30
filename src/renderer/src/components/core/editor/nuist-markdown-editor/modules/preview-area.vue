<template>
  <div class="preview-container" :class="{ 'read-mode': isReadMode }">
    <ElScrollbar ref="scrollbarRef" class="preview-scrollbar">
      <div class="preview-inner" style="padding: 20px 24px">
        <div
          ref="previewRef"
          class="markdown-body nuist-md-preview"
          :data-theme="isDark ? 'dark' : 'light'"
          v-html="renderedContent"
          @click="handleClick"
        ></div>
      </div>
    </ElScrollbar>

    <ElImageViewer
      v-if="showImageViewer"
      :url-list="[previewImageSrc]"
      @close="showImageViewer = false"
      teleported
    />
  </div>
</template>

<script setup lang="ts">
import { ElImageViewer } from 'element-plus'
import 'github-markdown-css/github-markdown.css'
import 'katex/dist/katex.min.css'

import { useMarkdownRenderer } from '../hooks/useMarkdownRenderer'
import { useHljsTheme } from '../hooks/useHljsTheme'
import { usePreviewImage } from '../hooks/usePreviewImage'
import { useCodeCopy } from '../hooks/useCodeCopy'

interface ImageInfo {
  url: string
  alt: string
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
  rawText: string
}

interface Props {
  content?: string
  isReadMode?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  content: '',
  isReadMode: false
})

const emit = defineEmits<{
  (e: 'edit-image', info: ImageInfo): void
  (e: 'delete-image', rawText: string): void
  (e: 'scroll', scrollTop: number, scrollHeight: number): void
}>()

const previewRef = ref<HTMLElement>()
const scrollbarRef = ref<any>(null)

const isReadMode = computed(() => props.isReadMode)
const contentRef = computed(() => props.content)

const { renderedContent } = useMarkdownRenderer(contentRef)
const { loadHljsTheme, isDark } = useHljsTheme()
const { showImageViewer, previewImageSrc, handleClick, handleMouseOver, handleMouseOut } = usePreviewImage(isReadMode, contentRef, emit)
const { handleCopyClick } = useCodeCopy()

const handleScroll = () => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (wrap) {
    const maxScroll = wrap.scrollHeight - wrap.clientHeight
    emit('scroll', wrap.scrollTop, maxScroll)
  }
}

const setScrollRatio = (ratio: number) => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (wrap) {
    const maxScroll = wrap.scrollHeight - wrap.clientHeight
    if (maxScroll > 0) {
      wrap.scrollTop = ratio * maxScroll
    }
  }
}

onMounted(() => {
  nextTick(() => {
    const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
    if (wrap) {
      wrap.addEventListener('scroll', handleScroll)
    }
  })

  if (previewRef.value) {
    previewRef.value.addEventListener('mouseover', handleMouseOver)
    previewRef.value.addEventListener('mouseout', handleMouseOut)
  }

  loadHljsTheme(isDark.value)
})

onUnmounted(() => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (wrap) {
    wrap.removeEventListener('scroll', handleScroll)
  }

  if (previewRef.value) {
    previewRef.value.removeEventListener('mouseover', handleMouseOver)
    previewRef.value.removeEventListener('mouseout', handleMouseOut)
  }

  const hljsStyle = document.getElementById('nuist-hljs-theme')
  if (hljsStyle) hljsStyle.remove()
})

defineExpose({ setScrollRatio })
</script>

<style scoped lang="scss">
@use '../styles/markdown-preview.scss';

:global(.dark .markdown-body) {
  color-scheme: dark;
  color: #f0f6fc;
  --fgColor-accent: #4493f8;
  --bgColor-attention-muted: #bb800926;
  --bgColor-default: #0d1117;
  --bgColor-muted: #151b23;
  --bgColor-neutral-muted: #656c7633;
  --borderColor-accent-emphasis: #1f6feb;
  --borderColor-attention-emphasis: #9e6a03;
  --borderColor-danger-emphasis: #da3633;
  --borderColor-default: #3d444d;
  --borderColor-done-emphasis: #8957e5;
  --borderColor-success-emphasis: #238636;
  --color-prettylights-syntax-brackethighlighter-angle: #9198a1;
  --color-prettylights-syntax-brackethighlighter-unmatched: #f85149;
  --color-prettylights-syntax-carriage-return-bg: #b62324;
  --color-prettylights-syntax-carriage-return-text: #f0f6fc;
  --color-prettylights-syntax-comment: #9198a1;
  --color-prettylights-syntax-constant: #79c0ff;
  --color-prettylights-syntax-constant-other-reference-link: #a5d6ff;
  --color-prettylights-syntax-entity: #d2a8ff;
  --color-prettylights-syntax-entity-tag: #7ee787;
  --color-prettylights-syntax-invalid-illegal-bg: #8e1519;
  --color-prettylights-syntax-invalid-illegal-text: #f0f6fc;
  --color-prettylights-syntax-keyword: #ff7b72;
  --color-prettylights-syntax-markup-bold: #f0f6fc;
  --color-prettylights-syntax-markup-changed-bg: #5a1e02;
  --color-prettylights-syntax-markup-changed-text: #ffdfb6;
  --color-prettylights-syntax-markup-deleted-bg: #67060c;
  --color-prettylights-syntax-markup-deleted-text: #ffdcd7;
  --color-prettylights-syntax-markup-heading: #1f6feb;
  --color-prettylights-syntax-markup-ignored-bg: #1158c7;
  --color-prettylights-syntax-markup-ignored-text: #f0f6fc;
  --color-prettylights-syntax-markup-inserted-bg: #033a16;
  --color-prettylights-syntax-markup-inserted-text: #aff5b4;
  --color-prettylights-syntax-markup-italic: #f0f6fc;
  --color-prettylights-syntax-markup-list: #f2cc60;
  --color-prettylights-syntax-meta-diff-range: #d2a8ff;
  --color-prettylights-syntax-storage-modifier-import: #f0f6fc;
  --color-prettylights-syntax-string: #a5d6ff;
  --color-prettylights-syntax-string-regexp: #7ee787;
  --color-prettylights-syntax-sublimelinter-gutter-mark: #3d444d;
  --color-prettylights-syntax-variable: #ffa657;
  --fgColor-attention: #d29922;
  --fgColor-danger: #f85149;
  --fgColor-default: #f0f6fc;
  --fgColor-done: #ab7df8;
  --fgColor-muted: #9198a1;
  --fgColor-success: #3fb950;
  --borderColor-muted: #3d444db3;
}
</style>
