<template>
  <div class="preview-container">
    <div ref="previewRef" class="nuist-md-preview" v-html="renderedContent"></div>
  </div>
</template>

<script setup lang="ts">
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import 'katex/dist/katex.min.css'
import 'highlight.js/styles/github-dark.min.css'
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
  border-top: 1px solid var(--nuist-gray-200);
}

.nuist-md-preview {
  max-width: 800px;
  margin: 0 auto;
  background: transparent;
  font-size: 15px;
  color: var(--nuist-gray-800);
  line-height: 1.6;

  :deep(a) {
    color: var(--el-color-primary);
  }

  :deep(h1),
  :deep(h2) {
    border-bottom-color: var(--nuist-gray-200);
  }

  :deep(blockquote) {
    border-left-color: var(--el-color-primary);
    color: var(--nuist-gray-600);
    padding-left: 1em;
    margin-left: 0;
  }

  :deep(code) {
    font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
    background: var(--nuist-gray-100);
    padding: 0.2em 0.4em;
    border-radius: 3px;
  }

  :deep(pre) {
    border-radius: 8px;

    code {
      font-size: 13px;
      line-height: 1.6;
      background: transparent;
      padding: 0;
    }
  }

  :deep(table) {
    border-collapse: collapse;
    width: 100%;
    margin: 1em 0;

    th,
    td {
      border: 1px solid var(--nuist-gray-200);
      padding: 8px 12px;
    }

    th {
      background: var(--nuist-gray-50);
    }

    tr:nth-child(2n) {
      background: var(--nuist-gray-50);
    }
  }

  :deep(img) {
    border-radius: 8px;
    max-width: 100%;
  }

  :deep(hr) {
    border: none;
    border-top: 1px solid var(--nuist-gray-200);
    margin: 1.5em 0;
  }

  :deep(.katex-block) {
    overflow-x: auto;
    overflow-y: hidden;
  }

  :deep(ol),
  :deep(ul) {
    padding-left: 2em;
    margin: 0.5em 0;
    list-style-position: outside;
  }

  :deep(ol) {
    list-style-type: decimal !important;
  }

  :deep(ul) {
    list-style-type: disc !important;
  }

  :deep(li) {
    margin: 0.25em 0;
    display: list-item !important;
  }

  :deep(ol ol) {
    list-style-type: lower-roman !important;
  }

  :deep(ol ol ol) {
    list-style-type: lower-alpha !important;
  }

  :deep(ul ul) {
    list-style-type: circle !important;
  }

  :deep(ul ul ul) {
    list-style-type: square !important;
  }
}

:global(.dark) .nuist-md-preview {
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

    tr:nth-child(2n) {
      background: var(--nuist-gray-800);
    }
  }

  :deep(hr) {
    border-top-color: var(--nuist-gray-700);
  }
}
</style>
