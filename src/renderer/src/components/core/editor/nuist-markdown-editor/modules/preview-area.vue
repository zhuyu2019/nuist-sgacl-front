<template>
  <div class="preview-container" :class="{ 'read-mode': isReadMode }" ref="containerRef">
    <div ref="previewRef" class="markdown-body nuist-md-preview" v-html="renderedContent" @click="handleClick"></div>
    
    <ElImageViewer
      v-if="showImageViewer"
      :url-list="[previewImageSrc]"
      @close="showImageViewer = false"
      teleported
    />
  </div>
</template>

<script setup lang="ts">
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import { ElImageViewer } from 'element-plus'
import 'github-markdown-css/github-markdown-light.css'
import 'highlight.js/styles/github.min.css'
import 'katex/dist/katex.min.css'
import markdownItKatex from '@traptitech/markdown-it-katex'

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
}>()

const containerRef = ref<HTMLElement>()
const previewRef = ref<HTMLElement>()
const showImageViewer = ref(false)
const previewImageSrc = ref('')

const getFullUrl = (url: string) => {
  if (!url) return ''
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url
  }
  const baseUrl = import.meta.env.VITE_API_PROXY_URL || 'http://localhost:8080'
  return `${baseUrl}${url}`
}

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight: (str, lang) => {
    let codeHtml: string
    if (lang && hljs.getLanguage(lang)) {
      try {
        codeHtml = hljs.highlight(str, { language: lang, ignoreIllegals: true }).value
      } catch {
        codeHtml = md.utils.escapeHtml(str)
      }
    } else {
      codeHtml = md.utils.escapeHtml(str)
    }

    const langLabel = lang ? md.utils.escapeHtml(lang) : ''
    const encodedCode = encodeURIComponent(str)

    return (
      '<div class="code-block-wrapper">' +
      '<div class="code-block-header">' +
      (langLabel ? '<span class="lang-label">' + langLabel + '</span>' : '') +
      '<button class="copy-btn" data-code="' + encodedCode + '">复制</button>' +
      '</div>' +
      '<pre class="hljs"><code>' + codeHtml + '</code></pre>' +
      '</div>'
    )
  }
}).use(markdownItKatex, { throwOnError: false })

const renderedContent = computed(() => {
  if (!props.content) return ''
  return md.render(props.content)
})

const parseStyle = (style: string): { width?: number; widthUnit?: 'px' | '%'; align?: 'left' | 'center' | 'right'; border?: boolean } => {
  const result: { width?: number; widthUnit?: 'px' | '%'; align?: 'left' | 'center' | 'right'; border?: boolean } = {}

  const widthMatch = style.match(/width:\s*(\d+)(px|%)/i)
  if (widthMatch) {
    result.width = parseInt(widthMatch[1])
    result.widthUnit = widthMatch[2] as 'px' | '%'
  }

  result.border = /border\s*:/.test(style)

  if (style.includes('margin: 0 auto') || style.includes('margin:0 auto')) {
    result.align = 'center'
  } else if (style.includes('margin-left: auto') || style.includes('margin-left:auto')) {
    result.align = 'right'
  } else {
    result.align = 'left'
  }

  return result
}

const findRawText = (url: string, alt: string): string => {
  const content = props.content

  const mdPattern = new RegExp(`!\\[${escapeRegex(alt)}\\]\\(${escapeRegex(url)}\\)`)
  const mdMatch = content.match(mdPattern)
  if (mdMatch) return mdMatch[0]

  const htmlPattern = new RegExp(`<img[^>]+src=["']${escapeRegex(url)}["'][^>]*>`, 'i')
  const htmlMatch = content.match(htmlPattern)
  if (htmlMatch) return htmlMatch[0]

  return ''
}

const escapeRegex = (str: string) => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const handleClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement

  if (target.tagName === 'IMG') {
    handleImageClick(target as HTMLImageElement, e)
    return
  }

  if (target.classList.contains('copy-btn')) {
    handleCopyClick(target as HTMLElement)
    return
  }
}

const handleImageClick = (img: HTMLImageElement, e: MouseEvent) => {
  e.preventDefault()

  if (props.isReadMode) return

  const src = img.getAttribute('src') || ''
  const alt = img.getAttribute('alt') || ''
  const style = img.getAttribute('style') || ''

  if (src.startsWith('data:')) return

  const parsedStyle = parseStyle(style)
  const rawText = findRawText(src, alt)

  emit('edit-image', {
    url: src,
    alt,
    width: parsedStyle.width,
    widthUnit: parsedStyle.widthUnit || 'px',
    align: parsedStyle.align || 'left',
    border: parsedStyle.border,
    rawText
  })
}

const handleCopyClick = (btn: HTMLElement) => {
  const encodedCode = btn.getAttribute('data-code') || ''
  const code = decodeURIComponent(encodedCode)
  if (!code) return

  navigator.clipboard.writeText(code).then(() => {
    const originalText = btn.textContent
    btn.textContent = '已复制'
    btn.classList.add('copied')
    setTimeout(() => {
      btn.textContent = originalText
      btn.classList.remove('copied')
    }, 1500)
  }).catch(() => {
    // fallback
  })
}

onMounted(() => {
  if (previewRef.value) {
    previewRef.value.addEventListener('mouseover', handleMouseOver)
    previewRef.value.addEventListener('mouseout', handleMouseOut)
  }
})

onUnmounted(() => {
  if (previewRef.value) {
    previewRef.value.removeEventListener('mouseover', handleMouseOver)
    previewRef.value.removeEventListener('mouseout', handleMouseOut)
  }
})

const handleMouseOver = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  if (target.tagName !== 'IMG') return

  const img = target as HTMLImageElement
  
  let wrapper = img.parentElement
  if (!wrapper?.classList.contains('img-wrapper')) {
    wrapper = document.createElement('div')
    wrapper.className = 'img-wrapper'
    img.parentNode?.insertBefore(wrapper, img)
    wrapper.appendChild(img)
  }

  let btn = wrapper.querySelector('.img-preview-btn') as HTMLElement
  if (!btn) {
    btn = document.createElement('div')
    btn.className = 'img-preview-btn'
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27a6.5 6.5 0 0 0 1.48-5.34c-.47-2.78-2.79-5-5.59-5.34a6.505 6.505 0 0 0-7.27 7.27c.34 2.8 2.56 5.12 5.34 5.59a6.5 6.5 0 0 0 5.34-1.48l.27.28v.79l4.25 4.25c.41.41 1.08.41 1.49 0 .41-.41.41-1.08 0-1.49L15.5 14zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/><path fill="currentColor" d="M12 10h-2v2H9v-2H7V9h2V7h1v2h2v1z"/></svg>'
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation()
      const src = img.getAttribute('src') || ''
      previewImageSrc.value = src.startsWith('data:') ? src : getFullUrl(src)
      showImageViewer.value = true
    })
    wrapper.appendChild(btn)
  }
}

const handleMouseOut = (e: MouseEvent) => {
  const target = e.target as HTMLElement
  if (target.tagName !== 'IMG') return
}
</script>

<style scoped lang="scss">
.preview-container {
  height: 100%;
  padding: 20px 24px;
  background: var(--default-box-color);
  overflow-y: auto;
  border-top: 1px solid var(--nuist-gray-200);
  position: relative;

  &:not(.read-mode) {
    :deep(img) {
      cursor: pointer;

      &:hover {
        box-shadow: 0 0 0 2px var(--el-color-primary);
      }
    }
  }
}

.markdown-body {
  max-width: 800px;
  margin: 0 auto;
  background: transparent !important;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;

  :deep(.img-wrapper) {
    position: relative;
  }

  :deep(.img-preview-btn) {
    position: absolute;
    top: 8px;
    right: 8px;
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    width: 28px;
    height: 28px;
    border-radius: 4px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.2s, background 0.2s;

    &:hover {
      background: rgba(0, 0, 0, 0.8);
    }
  }

  :deep(.img-wrapper:hover .img-preview-btn) {
    opacity: 1;
  }

  :deep(img) {
    display: block;
    border-radius: 8px;
    max-width: 100%;
    margin-bottom: 12px !important;
    transition: box-shadow 0.2s;
  }

  :deep(.katex-block) {
    overflow-x: auto;
    overflow-y: hidden;
  }

  :deep(ol) {
    list-style-type: decimal;
    list-style-position: outside;
    padding-left: 2em;
  }

  :deep(ul) {
    list-style-type: disc;
    list-style-position: outside;
    padding-left: 2em;
  }

  :deep(.code-block-wrapper) {
    position: relative;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid #e1e4e8;
  }

  :deep(.code-block-header) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 16px;
    background: var(--nuist-gray-100);
    color: var(--nuist-gray-600);
    font-size: 12px;
    border-bottom: 1px solid var(--nuist-gray-200);
  }

  :deep(.lang-label) {
    color: var(--nuist-gray-500);
    font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
    font-size: 12px;
    text-transform: lowercase;
  }

  :deep(.copy-btn) {
    padding: 2px 8px;
    font-size: 12px;
    color: var(--nuist-gray-500);
    background: transparent;
    border: 1px solid var(--nuist-gray-300);
    border-radius: 4px;
    cursor: pointer;
    transition: all 0.2s;
    line-height: 20px;
    opacity: 0;

    &:hover {
      color: var(--nuist-gray-700);
      border-color: var(--nuist-gray-400);
      background: var(--nuist-gray-50);
    }

    &.copied {
      color: var(--el-color-success);
      border-color: var(--el-color-success);
      opacity: 1;
    }
  }

  :deep(.code-block-wrapper:hover .copy-btn) {
    opacity: 1;
  }

  :deep(pre) {
    margin: 0 !important;
    border-radius: 0 0 8px 8px !important;
    overflow-x: auto;
    padding: 0;
    white-space: pre;
  }

  :deep(.hljs) {
    background: #ffffff;
    padding: 16px;
    overflow: visible !important;
    display: block;
  }

  :deep(pre.hljs code),
  :deep(pre code) {
    background: transparent !important;
    margin: 0 !important;
    border-radius: 0 !important;
    font-size: 13px;
    line-height: 1.6;
    font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
  }

  :deep(code):not(pre code) {
    background: var(--nuist-gray-100);
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 0.875em;
    color: var(--el-color-error);
  }
}

:global(.dark) .preview-container {
  border-top-color: var(--nuist-gray-700);
}

:global(.dark) .markdown-body {
  color-scheme: dark;
  --color-prettylights-syntax-comment: #8b949e;
  --color-prettylights-syntax-constant: #79c0ff;
  --color-prettylights-syntax-entity: #d2a8ff;
  --color-prettylights-syntax-storage-modifier-import: #c9d1d9;
  --color-prettylights-syntax-entity-tag: #7ee787;
  --color-prettylights-syntax-keyword: #ff7b72;
  --color-prettylights-syntax-string: #a5d6ff;
  --color-prettylights-syntax-variable: #ffa657;
  --color-prettylights-syntax-brackethighlighter-unmatched: #f85149;
  --color-prettylights-syntax-invalid-illegal-text: #f0f6fc;
  --color-prettylights-syntax-invalid-illegal-bg: #8e1519;
  --color-prettylights-syntax-carriage-return-text: #f0f6fc;
  --color-prettylights-syntax-carriage-return-bg: #b62324;
  --color-prettylights-syntax-string-regexp: #7ee787;
  --color-prettylights-syntax-markup-list: #f2cc60;
  --color-prettylights-syntax-markup-heading: #1f6feb;
  --color-prettylights-syntax-markup-italic: #c9d1d9;
  --color-prettylights-syntax-markup-bold: #c9d1d9;
  --color-prettylights-syntax-markup-deleted-text: #ffdcd7;
  --color-prettylights-syntax-markup-deleted-bg: #67060c;
  --color-prettylights-syntax-markup-inserted-text: #aff5b4;
  --color-prettylights-syntax-markup-inserted-bg: #033a16;
  --color-prettylights-syntax-markup-changed-text: #ffdfb6;
  --color-prettylights-syntax-markup-changed-bg: #5a1e02;
  --color-prettylights-syntax-markup-ignored-text: #c9d1d9;
  --color-prettylights-syntax-markup-ignored-bg: #1158c7;
  --color-prettylights-syntax-meta-diff-range: #d2a8ff;
  --color-prettylights-syntax-brackethighlighter-angle: #8b949e;
  --color-prettylights-syntax-sublimelinter-gutter-mark: #484f58;
  --color-prettylights-syntax-constant-other-reference-link: #a5d6ff;
  --color-fg-default: #e6edf3;
  --color-fg-muted: #7d8590;
  --color-fg-subtle: #484f58;
  --color-canvas-default: transparent;
  --color-canvas-subtle: #21262d;
  --color-border-default: #30363d;
  --color-border-muted: #21262d;
  --color-neutral-muted: rgba(110, 118, 129, 0.4);
  --color-accent-fg: #2f81f7;
  --color-accent-emphasis: #1f6feb;
  --color-attention-subtle: rgba(187, 128, 9, 0.15);
  --color-danger-fg: #f85149;
}

:global(.dark) .markdown-body {
  :deep(.code-block-wrapper) {
    border-color: #30363d;
  }

  :deep(.code-block-header) {
    background: #161b22;
    color: #8b949e;
    border-color: #30363d;
  }

  :deep(.lang-label) {
    color: #8b949e;
  }

  :deep(.copy-btn) {
    color: #8b949e;
    border-color: rgba(255, 255, 255, 0.1);

    &:hover {
      color: #e6edf3;
      border-color: rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.06);
    }

    &.copied {
      color: #7ee787;
      border-color: #7ee787;
    }
  }

  :deep(.code-block-header) {
    background: #161b22;
    color: #8b949e;
  }

  :deep(.lang-label) {
    color: #8b949e;
  }

  :deep(.copy-btn) {
    color: #8b949e;
    border-color: rgba(255, 255, 255, 0.1);

    &:hover {
      color: #e6edf3;
      border-color: rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.06);
    }

    &.copied {
      color: #7ee787;
      border-color: #7ee787;
    }
  }

  :deep(code):not(pre code) {
    background: var(--nuist-gray-700);
    color: var(--el-color-error-light-3);
  }

  /* highlight.js dark theme token overrides */
  :deep(.hljs) {
    background: #0d1117;
    color: #e6edf3;
  }

  :deep(.hljs-keyword),
  :deep(.hljs-selector-tag),
  :deep(.hljs-type) { color: #ff7b72; }

  :deep(.hljs-string),
  :deep(.hljs-addition) { color: #a5d6ff; }

  :deep(.hljs-number),
  :deep(.hljs-literal) { color: #79c0ff; }

  :deep(.hljs-comment),
  :deep(.hljs-quote) { color: #8b949e; }

  :deep(.hljs-built_in),
  :deep(.hljs-title) { color: #d2a8ff; }

  :deep(.hljs-attr),
  :deep(.hljs-attribute) { color: #79c0ff; }

  :deep(.hljs-variable),
  :deep(.hljs-template-variable) { color: #ffa657; }

  :deep(.hljs-deletion) { color: #ffdcd7; background: #67060c; }

  :deep(.hljs-regexp),
  :deep(.hljs-symbol) { color: #a5d6ff; }

  :deep(.hljs-link) { color: #2f81f7; }

  :deep(.hljs-meta) { color: #8b949e; }

  :deep(.hljs-emphasis) { font-style: italic; }

  :deep(.hljs-strong) { font-weight: bold; }

  :deep(.hljs-section) { color: #1f6feb; }
}
</style>
