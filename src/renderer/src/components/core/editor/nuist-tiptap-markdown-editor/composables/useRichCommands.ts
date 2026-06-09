import type { Editor } from '@tiptap/vue-3'

interface UseRichCommandsOptions {
  getEditor: () => Editor | null
  openMathInsertDialog: (displayMode: boolean) => void
}

const headingLevels = [1, 2, 3, 4, 5, 6] as const

export function useRichCommands(options: UseRichCommandsOptions) {
  const setLink = (): void => {
    const instance = options.getEditor()
    if (!instance) return
    const previousUrl = instance.getAttributes('link').href as string | undefined
    const url = window.prompt('请输入链接地址', previousUrl ?? 'https://')

    if (url === null) return
    if (url.trim() === '') {
      instance.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }

    instance.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const insertImage = (): void => {
    const src = window.prompt('请输入图片地址')
    if (!src?.trim()) return
    options.getEditor()?.chain().focus().setImage({ src: src.trim() }).run()
  }

  const insertTable = (): void => {
    options.getEditor()?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
  }

  const runRichCommand = (command: string): void => {
    const instance = options.getEditor()
    if (!instance) return

    switch (command) {
      case 'undo':
        instance.chain().focus().undo().run()
        break
      case 'redo':
        instance.chain().focus().redo().run()
        break
      case 'bold':
        instance.chain().focus().toggleBold().run()
        break
      case 'italic':
        instance.chain().focus().toggleItalic().run()
        break
      case 'strike':
      case 'strikethrough':
        instance.chain().focus().toggleStrike().run()
        break
      case 'inlineCode':
        instance.chain().focus().toggleCode().run()
        break
      case 'paragraph':
        instance.chain().focus().setParagraph().run()
        break
      case 'bulletList':
      case 'ul':
        instance.chain().focus().toggleBulletList().run()
        break
      case 'orderedList':
      case 'ol':
        instance.chain().focus().toggleOrderedList().run()
        break
      case 'taskList':
      case 'tasklist':
        instance.chain().focus().toggleTaskList().run()
        break
      case 'blockquote':
      case 'quote':
        instance.chain().focus().toggleBlockquote().run()
        break
      case 'codeBlock':
      case 'code':
      case 'code-plain':
        instance.chain().focus().toggleCodeBlock().run()
        break
      case 'horizontalRule':
      case 'hr':
        instance.chain().focus().setHorizontalRule().run()
        break
      case 'link':
        setLink()
        break
      case 'image':
        insertImage()
        break
      case 'table':
        insertTable()
        break
      case 'mathInline':
      case 'math-inline':
        options.openMathInsertDialog(false)
        break
      case 'mathBlock':
      case 'math-block':
        options.openMathInsertDialog(true)
        break
      default:
        if (command.startsWith('heading')) {
          const level = Number(command.replace('heading', '')) as (typeof headingLevels)[number]
          if (headingLevels.includes(level)) {
            instance.chain().focus().toggleHeading({ level }).run()
          }
        } else if (command.startsWith('code-')) {
          const language = command.replace('code-', '')
          instance.chain().focus().setCodeBlock({ language }).run()
        }
        break
    }
  }

  return {
    runRichCommand
  }
}
