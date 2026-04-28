<template>
  <div class="preview-container">
    <div ref="previewRef" class="markdown-body" v-html="renderedContent"></div>
  </div>
</template>

<script setup lang="ts">
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import 'katex/dist/katex.min.css'
import markdownItKatex from '@traptitech/markdown-it-katex'

interface Props {
  content?: string
}

const props = withDefaults(defineProps<Props>(), {
  content: ''
})

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight: (str, lang) => {
    if (lang && hljs.getLanguage(lang)) {
      try {
        return `<pre class="hljs"><code>${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`
      } catch {
        // ignore
      }
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(str)}</code></pre>`
  }
}).use(markdownItKatex, { throwOnError: false })

const renderedContent = computed(() => {
  if (!props.content) return ''
  return md.render(props.content)
})
</script>

<style scoped lang="scss">
.preview-container {
  height: 100%;
  padding: 20px 24px;
  background: var(--default-box-color);
  overflow-y: auto;
}

.markdown-body {
  max-width: 800px;
  margin: 0 auto;
  line-height: 1.8;
  color: var(--nuist-gray-800);
  word-wrap: break-word;
  white-space: pre-wrap;

  :deep(h1),
  :deep(h2),
  :deep(h3),
  :deep(h4),
  :deep(h5),
  :deep(h6) {
    margin-top: 24px;
    margin-bottom: 16px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--nuist-gray-900);
    white-space: normal;
  }

  :deep(h1) {
    font-size: 28px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--nuist-gray-200);
  }

  :deep(h2) {
    font-size: 24px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--nuist-gray-200);
  }

  :deep(h3) {
    font-size: 20px;
  }

  :deep(h4) {
    font-size: 18px;
  }

  :deep(p) {
    margin-bottom: 16px;
  }

  :deep(a) {
    color: var(--el-color-primary);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  :deep(strong) {
    font-weight: 600;
  }

  :deep(em) {
    font-style: italic;
  }

  :deep(ul),
  :deep(ol) {
    margin-bottom: 16px;
    padding-left: 24px;
  }

  :deep(li) {
    margin-bottom: 4px;
  }

  :deep(blockquote) {
    margin: 16px 0;
    padding: 8px 16px;
    border-left: 4px solid var(--el-color-primary);
    background: var(--nuist-gray-50);
    color: var(--nuist-gray-600);
  }

  :deep(code) {
    padding: 2px 6px;
    font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
    font-size: 0.9em;
    background: var(--nuist-gray-100);
    border-radius: 4px;
  }

  :deep(pre) {
    margin: 16px 0;
    padding: 16px;
    overflow-x: auto;
    background: var(--nuist-gray-900);
    border-radius: 8px;

    code {
      padding: 0;
      background: transparent;
      color: #e5e7eb;
    }
  }

  :deep(table) {
    width: 100%;
    margin: 16px 0;
    border-collapse: collapse;

    th,
    td {
      padding: 10px 14px;
      border: 1px solid var(--nuist-gray-200);
      text-align: left;
    }

    th {
      background: var(--nuist-gray-50);
      font-weight: 600;
    }

    tr:nth-child(even) {
      background: var(--nuist-gray-50);
    }
  }

  :deep(hr) {
    margin: 24px 0;
    border: none;
    border-top: 1px solid var(--nuist-gray-200);
  }

  :deep(img) {
    max-width: 100%;
    border-radius: 8px;
  }

  :deep(.katex-block) {
    overflow-x: auto;
    overflow-y: hidden;
    padding: 8px 0;
    text-align: center;
  }

  :deep(.katex-error) {
    color: #e74c3c;
    font-size: 0.9em;
  }
}

:global(.dark) .markdown-body {
  color: var(--nuist-gray-200);

  :deep(h1),
  :deep(h2),
  :deep(h3),
  :deep(h4),
  :deep(h5),
  :deep(h6) {
    color: var(--nuist-gray-100);
  }

  :deep(h1),
  :deep(h2) {
    border-bottom-color: var(--nuist-gray-700);
  }

  :deep(blockquote) {
    background: var(--nuist-gray-800);
    color: var(--nuist-gray-400);
  }

  :deep(code) {
    background: var(--nuist-gray-800);
  }

  :deep(table) {
    th,
    td {
      border-color: var(--nuist-gray-700);
    }

    th {
      background: var(--nuist-gray-800);
    }

    tr:nth-child(even) {
      background: var(--nuist-gray-800);
    }
  }

  :deep(hr) {
    border-top-color: var(--nuist-gray-700);
  }

  :deep(.katex-error) {
    color: #ff6b6b;
  }
}
</style>
