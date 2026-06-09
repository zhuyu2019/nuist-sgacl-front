import { Node, type JSONContent } from '@tiptap/vue-3'
import katex from 'katex'

interface MathToken {
  type?: string
  raw?: string
  content?: string
}

const renderKatex = (content: string, displayMode: boolean): HTMLElement => {
  const tag = displayMode ? 'div' : 'span'
  const dom = document.createElement(tag)
  dom.className = displayMode ? 'nuist-math-block' : 'nuist-math-inline'
  dom.dataset.latex = content

  try {
    katex.render(content, dom, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false
    })
  } catch {
    dom.textContent = displayMode ? `$$${content}$$` : `$${content}$`
    dom.classList.add('is-error')
  }

  return dom
}

const createMathNodeView = (displayMode: boolean) => {
  return ({ node }: { node: { attrs: { content?: string } } }) => {
    const dom = renderKatex(node.attrs.content ?? '', displayMode)
    dom.contentEditable = 'false'
    return { dom }
  }
}

const parseMathToken = (token: MathToken, nodeName: string): JSONContent => ({
  type: nodeName,
  attrs: {
    content: token.content ?? ''
  }
})

const renderInlineMathMarkdown = (node: JSONContent): string => {
  return `$${node.attrs?.content ?? ''}$`
}

const renderBlockMathMarkdown = (node: JSONContent): string => {
  return `$$\n${node.attrs?.content ?? ''}\n$$`
}

export const NuistMathInline = Node.create({
  name: 'mathInline',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      content: {
        default: ''
      }
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="math-inline"]',
        getAttrs: (element) => ({
          content: (element as HTMLElement).dataset.latex ?? ''
        })
      }
    ]
  },

  renderHTML({ node }) {
    return [
      'span',
      {
        'data-type': 'math-inline',
        'data-latex': node.attrs.content,
        class: 'nuist-math-inline'
      },
      node.attrs.content
    ]
  },

  addNodeView() {
    return createMathNodeView(false)
  },

  parseMarkdown: (token: MathToken) => parseMathToken(token, 'mathInline'),

  markdownTokenizer: {
    name: 'mathInline',
    level: 'inline' as const,
    start(src: string) {
      const match = src.match(/(^|[^\\])\$(?!\$)/)
      return match?.index === undefined ? -1 : match.index + (match[1] ? 1 : 0)
    },
    tokenize(src: string) {
      if (!src.startsWith('$') || src.startsWith('$$')) return undefined

      let escaped = false
      for (let index = 1; index < src.length; index += 1) {
        const char = src[index]

        if (char === '\n') return undefined
        if (escaped) {
          escaped = false
          continue
        }
        if (char === '\\') {
          escaped = true
          continue
        }
        if (char === '$') {
          const raw = src.slice(0, index + 1)
          const content = raw.slice(1, -1)
          if (!content.trim() || /^\s|\s$/.test(content)) return undefined
          return {
            type: 'mathInline',
            raw,
            content
          }
        }
      }

      return undefined
    }
  },

  renderMarkdown: renderInlineMathMarkdown
})

export const NuistMathBlock = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  selectable: true,
  defining: true,

  addAttributes() {
    return {
      content: {
        default: ''
      }
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="math-block"]',
        getAttrs: (element) => ({
          content: (element as HTMLElement).dataset.latex ?? ''
        })
      }
    ]
  },

  renderHTML({ node }) {
    return [
      'div',
      {
        'data-type': 'math-block',
        'data-latex': node.attrs.content,
        class: 'nuist-math-block'
      },
      node.attrs.content
    ]
  },

  addNodeView() {
    return createMathNodeView(true)
  },

  parseMarkdown: (token: MathToken) => parseMathToken(token, 'mathBlock'),

  markdownTokenizer: {
    name: 'mathBlock',
    level: 'block' as const,
    start(src: string) {
      return src.match(/^\s*\$\$/m)?.index ?? -1
    },
    tokenize(src: string) {
      const match = src.match(
        /^[ \t]*\$\$[ \t]*(?:\r?\n)?([\s\S]*?)(?:\r?\n)?\$\$(?=\s*(?:\r?\n|$))/
      )
      if (!match) return undefined

      const raw = match[0]
      const content = match[1].trim()
      if (!content) return undefined

      return {
        type: 'mathBlock',
        raw,
        content
      }
    }
  },

  renderMarkdown: renderBlockMathMarkdown
})
