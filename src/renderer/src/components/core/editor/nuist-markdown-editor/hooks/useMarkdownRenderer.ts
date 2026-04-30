import { ref, watch, type Ref } from 'vue'
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import { useDebounceFn } from '@vueuse/core'
import 'katex/dist/katex.min.css'
import markdownItKatex from '@traptitech/markdown-it-katex'

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
  highlight: (str: string, lang: string) => {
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
      '<pre class="code-block-wrapper">' +
      '<div class="code-block-header">' +
      (langLabel ? '<span class="lang-label">' + langLabel + '</span>' : '') +
      '<button class="copy-btn" data-code="' +
      encodedCode +
      '">复制</button>' +
      '</div>' +
      '<code class="hljs">' +
      codeHtml +
      '</code>' +
      '</pre>'
    )
  }
}).use(markdownItKatex, { throwOnError: false })

export function useMarkdownRenderer(content: Ref<string>) {
  const renderedContent = ref('')

  const renderMd = useDebounceFn((val: string) => {
    renderedContent.value = val ? md.render(val) : ''
  }, 150)

  watch(() => content.value, (val) => {
    renderMd(val)
  }, { immediate: true })

  return { renderedContent }
}
