<template>
  <div class="preview-container" :class="{ 'read-mode': isReadMode }">
    <ElScrollbar ref="scrollbarRef" class="preview-scrollbar">
      <div class="preview-inner" style="padding: 20px 24px">
        <div
          ref="previewRef"
          class="markdown-body nuist-md-preview markstream-vue markstream-preview"
          :data-theme="isDark ? 'dark' : 'light'"
          @click="handleClick"
        >
          <MarkdownRender
            v-if="content"
            :content="content"
            custom-id="editor"
            class="markstream-render"
          />
          <div v-else class="empty-placeholder">
            <ElIcon :size="48"><Document /></ElIcon>
            <span class="placeholder-text">开始编写你的文档...</span>
          </div>
        </div>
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
import { Document } from '@element-plus/icons-vue'
import MarkdownRender, { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import 'markstream-vue/index.css'
import 'katex/dist/katex.min.css'

import { useHljsTheme } from '../hooks/useHljsTheme'
import { usePreviewImage } from '../hooks/usePreviewImage'

setCustomComponents('editor', {
  code_block: MarkdownCodeBlockNode
})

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

const { loadHljsTheme, isDark } = useHljsTheme()
const { showImageViewer, previewImageSrc, handleClick, handleMouseOver, handleMouseOut } = usePreviewImage(isReadMode, contentRef, emit)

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

.markstream-preview {
  max-width: 800px;
  margin: 0 auto;
  background: transparent !important;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;

  .markstream-render {
    :deep(h1),
    :deep(h2),
    :deep(h3),
    :deep(h4),
    :deep(h5),
    :deep(h6) {
      margin-top: 24px;
      margin-bottom: 16px;
      font-weight: 600;
      line-height: 1.25;
    }

    :deep(h1) {
      font-size: 2em;
      padding-bottom: 0.3em;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    :deep(h2) {
      font-size: 1.5em;
      padding-bottom: 0.3em;
      border-bottom: 1px solid var(--el-border-color-lighter);
    }

    :deep(h3) {
      font-size: 1.25em;
    }

    :deep(h4) {
      font-size: 1em;
    }

    :deep(p) {
      margin: 5px 0;
      line-height: 1.8;
    }

    :deep(ul),
    :deep(ol) {
      margin-bottom: 16px;
      padding-left: 2em;
    }

    :deep(ul) {
      list-style-type: disc;
      list-style-position: outside;
    }

    :deep(ol) {
      list-style-type: decimal;
      list-style-position: outside;
    }

    :deep(li) {
      margin-bottom: 4px;
      line-height: 1.6;
    }

    :deep(blockquote) {
      margin: 0 0 16px;
      padding: 0 1em;
      color: var(--el-text-color-secondary);
      border-left: 4px solid var(--el-border-color);
    }

    :deep(code) {
      padding: 2px 6px;
      font-size: 0.875em;
      border-radius: 4px;
      font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
    }

    :deep(pre) {
      margin-bottom: 16px;
      padding: 16px;
      overflow-x: auto;
      border-radius: 8px;
      background: #f6f8fa;
    }

    :deep(.shiki) {
      background: transparent !important;
      margin-top: 0 !important;
      margin-bottom: 0 !important;
    }

    :deep(.shiki .line) {
      background: transparent !important;
      min-height: auto !important;
    }

    :deep(.code-block-header) {
      background: #f0f0f0;
      border-bottom-color: #e1e4e8;
      color: #666;
    }

    :deep(.lang-label) {
      color: #666;
    }

    :deep(table) {
      width: 100%;
      margin-bottom: 16px;
      border-collapse: collapse;

      th,
      td {
        padding: 8px 12px;
        border: 1px solid var(--el-border-color-lighter);
      }

      th {
        background: var(--el-fill-color-light);
        font-weight: 600;
      }

      tr:nth-child(2n) {
        background: var(--el-fill-color-lighter);
      }
    }

    :deep(a) {
      color: var(--el-color-primary);
      text-decoration: none;

      &:hover {
        text-decoration: underline;
      }
    }

    :deep(img) {
      max-width: 100%;
      height: auto;
      border-radius: 8px;
      margin-bottom: 16px;
    }

    :deep(hr) {
      height: 1px;
      margin: 24px 0;
      border: none;
      background: var(--el-border-color-lighter);
    }
  }

  .empty-placeholder {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    color: var(--el-text-color-placeholder);

    .placeholder-text {
      margin-top: 16px;
      font-size: 14px;
    }
  }
}

:global(.dark .markdown-body) {
  color-scheme: dark;
  color: #f0f6fc;

  .markstream-render {
    :deep(pre) {
      background: #161618;
    }

    :deep(.shiki) {
      background-color: #161618 !important;
    }

    :deep(.code-block-header) {
      background: #2d2d2d;
      border-bottom-color: #3d3d3d;
      color: #8b949e;
    }

    :deep(.lang-label) {
      color: #8b949e;
    }
  }
}
</style>

<style lang="scss">
.dark .markdown-body pre.shiki,
.dark .markdown-body .shiki {
  background-color: #161618 !important;
  margin: 0 !important;
}

.dark .markdown-body .code-block-header {
  background: #2d2d2d !important;
  border-bottom-color: #3d3d3d !important;
  color: #8b949e !important;
}

.dark .markdown-body .lang-label {
  color: #8b949e !important;
}
</style>
