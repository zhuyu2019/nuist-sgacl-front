import type { Ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import Image from '@tiptap/extension-image'

export interface EditImageInfo {
  url: string
  alt: string
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
  rawText: string
}

interface UseImageEditingOptions {
  editorPanelViewRef: Ref<HTMLElement | undefined>
  editable: () => boolean
  getEditor: () => Editor | null
  setActiveRichPane: () => void
  emitEditImage: (info: EditImageInfo) => void
}

const escapeMarkdownText = (value: string): string => {
  return value.replace(/\\/g, '\\\\').replace(/\]/g, '\\]')
}

const escapeHtmlAttribute = (value: string): string => {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

const mergeImageAttributes = (...attributes: Array<Record<string, any> | undefined>) => {
  return attributes.reduce<Record<string, any>>((merged, current) => {
    if (!current) return merged
    return {
      ...merged,
      ...Object.fromEntries(
        Object.entries(current).filter(([, value]) => value !== null && value !== undefined)
      )
    }
  }, {})
}

const renderImageMarkdownFromAttrs = (attrs: Record<string, any>): string => {
  const src = attrs.src ?? ''
  const alt = attrs.alt ?? ''
  const title = attrs.title ?? ''
  const style = attrs.style ?? ''
  const width = attrs.width ?? ''
  const height = attrs.height ?? ''

  if (style || width || height) {
    const titleAttribute = title ? ` title="${escapeHtmlAttribute(title)}"` : ''
    const styleAttribute = style ? ` style="${escapeHtmlAttribute(style)}"` : ''
    const widthAttribute =
      width && !style.includes('width:') ? ` width="${escapeHtmlAttribute(String(width))}"` : ''
    const heightAttribute = height ? ` height="${escapeHtmlAttribute(String(height))}"` : ''
    return `<img src="${escapeHtmlAttribute(src)}" alt="${escapeHtmlAttribute(alt)}"${titleAttribute}${styleAttribute}${widthAttribute}${heightAttribute}>`
  }

  return title
    ? `![${escapeMarkdownText(alt)}](${src} "${escapeMarkdownText(title)}")`
    : `![${escapeMarkdownText(alt)}](${src})`
}

export const NuistImage = Image.extend({
  addAttributes() {
    return {
      ...(this.parent?.() ?? {}),
      style: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('style'),
        renderHTML: (attributes: Record<string, any>) => {
          return attributes.style ? { style: attributes.style } : {}
        }
      }
    }
  },
  renderHTML({ HTMLAttributes }) {
    return ['img', mergeImageAttributes(this.options.HTMLAttributes, HTMLAttributes)]
  },
  renderMarkdown: (node: { attrs?: Record<string, any> }) => {
    return renderImageMarkdownFromAttrs(node.attrs ?? {})
  }
})

export function useImageEditing(options: UseImageEditingOptions) {
  let selectedImagePos: number | null = null

  const parseImageStyle = (style: string): Pick<
    EditImageInfo,
    'width' | 'widthUnit' | 'align' | 'border'
  > => {
    const widthMatch = style.match(/width:\s*(\d+(?:\.\d+)?)(px|%)/i)
    const width = widthMatch ? Number(widthMatch[1]) : undefined
    const widthUnit = widthMatch ? (widthMatch[2] as 'px' | '%') : undefined
    let align: EditImageInfo['align'] = 'left'

    if (/margin\s*:\s*0\s+auto/i.test(style)) {
      align = 'center'
    } else if (/margin-left\s*:\s*auto/i.test(style)) {
      align = 'right'
    }

    return {
      width,
      widthUnit,
      align,
      border: /outline\s*:/i.test(style)
    }
  }

  const findImageNodePos = (img: HTMLImageElement): number | null => {
    const instance = options.getEditor()
    if (!instance) return null

    const docSize = instance.state.doc.content.size
    const domPos = instance.view.posAtDOM(img, 0)
    let matchedPos: number | null = null

    instance.state.doc.nodesBetween(
      Math.max(0, domPos - 2),
      Math.min(docSize, domPos + 2),
      (node, pos) => {
        if (node.type.name === 'image') {
          matchedPos = pos
          return false
        }
        return true
      }
    )

    if (matchedPos !== null) return matchedPos

    const src = img.getAttribute('src') ?? ''
    const alt = img.getAttribute('alt') ?? ''
    const style = img.getAttribute('style') ?? ''

    instance.state.doc.descendants((node, pos) => {
      if (
        matchedPos === null &&
        node.type.name === 'image' &&
        node.attrs.src === src &&
        (node.attrs.alt ?? '') === alt &&
        (node.attrs.style ?? '') === style
      ) {
        matchedPos = pos
        return false
      }
      return true
    })

    return matchedPos
  }

  const buildImageEditInfo = (img: HTMLImageElement, pos: number | null): EditImageInfo => {
    const instance = options.getEditor()
    const nodeAttrs =
      typeof pos === 'number' && instance?.state.doc.nodeAt(pos)?.type.name === 'image'
        ? instance.state.doc.nodeAt(pos)?.attrs
        : undefined
    const attrs = nodeAttrs ?? {
      src: img.getAttribute('src') ?? '',
      alt: img.getAttribute('alt') ?? '',
      title: img.getAttribute('title') ?? '',
      style: img.getAttribute('style') ?? ''
    }
    const style = attrs.style ?? ''
    const styleInfo = parseImageStyle(style)

    return {
      url: attrs.src ?? '',
      alt: attrs.alt ?? '',
      width: styleInfo.width ?? (attrs.width ? Number(attrs.width) : undefined),
      widthUnit: styleInfo.widthUnit ?? (attrs.width ? 'px' : undefined),
      align: styleInfo.align,
      border: styleInfo.border,
      rawText: renderImageMarkdownFromAttrs(attrs)
    }
  }

  const handleEditorPanelClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null
    const img = target?.closest<HTMLImageElement>('.ProseMirror img')
    const proseMirror = options.editorPanelViewRef.value?.querySelector<HTMLElement>('.ProseMirror')

    if (options.editable() && img && options.editorPanelViewRef.value?.contains(img)) {
      const pos = findImageNodePos(img)
      selectedImagePos = pos
      options.setActiveRichPane()

      if (typeof pos === 'number') {
        options.getEditor()?.chain().focus().setNodeSelection(pos).run()
      }

      options.emitEditImage(buildImageEditInfo(img, pos))
      event.preventDefault()
      event.stopPropagation()
      return
    }

    if (target && proseMirror?.contains(target)) {
      options.setActiveRichPane()
    }
  }

  const parseImageAttrsFromText = (value: string): Record<string, any> | null => {
    const markdownMatch = value.match(/^!\[(.*)]\((\S+?)(?:\s+["'](.+)["'])?\)$/)
    if (markdownMatch) {
      return {
        src: markdownMatch[2],
        alt: markdownMatch[1],
        title: markdownMatch[3] ?? null,
        style: null,
        width: null,
        height: null
      }
    }

    const doc = new DOMParser().parseFromString(value, 'text/html')
    const img = doc.querySelector('img')
    if (!img) return null

    return {
      src: img.getAttribute('src') ?? '',
      alt: img.getAttribute('alt') ?? '',
      title: img.getAttribute('title'),
      style: img.getAttribute('style'),
      width: img.getAttribute('width'),
      height: img.getAttribute('height')
    }
  }

  const updateCurrentImage = (value: string): boolean => {
    const instance = options.getEditor()
    const attrs = parseImageAttrsFromText(value)

    if (!instance || typeof selectedImagePos !== 'number' || !attrs) return false

    const node = instance.state.doc.nodeAt(selectedImagePos)
    if (!node || node.type.name !== 'image') {
      selectedImagePos = null
      return false
    }

    instance.chain().focus().setNodeSelection(selectedImagePos).updateAttributes('image', attrs).run()
    selectedImagePos = null
    return true
  }

  return {
    handleEditorPanelClick,
    updateCurrentImage
  }
}
