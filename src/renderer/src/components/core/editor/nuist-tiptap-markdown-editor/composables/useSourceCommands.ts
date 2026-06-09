import type { Ref } from 'vue'
import type * as monaco from 'monaco-editor'
import { isMarkdownTable, normalizeBlockMarkdown } from '../utils/source-markdown'

interface ApplySourceOptions {
  refreshEditor?: boolean
}

interface UseSourceCommandsOptions {
  sourceDraft: Ref<string>
  getSourceEditor: () => monaco.editor.IStandaloneCodeEditor | null
  applySourceToEditor: (options?: ApplySourceOptions) => void
  openMathInsertDialog: (displayMode: boolean) => void
}

export { isMarkdownTable, normalizeBlockMarkdown }

export function useSourceCommands(options: UseSourceCommandsOptions) {
  const createRange = (
    startLineNumber: number,
    startColumn: number,
    endLineNumber: number,
    endColumn: number
  ): monaco.IRange => ({
    startLineNumber,
    startColumn,
    endLineNumber,
    endColumn
  })

  const getSourceSelectionText = (): string => {
    const sourceEditor = options.getSourceEditor()
    const selection = sourceEditor?.getSelection()
    const model = sourceEditor?.getModel()
    if (!selection || !model) return ''
    return model.getValueInRange(selection)
  }

  const syncSourceDraftAfterEdit = (): void => {
    const sourceEditor = options.getSourceEditor()
    options.sourceDraft.value = sourceEditor?.getValue() ?? options.sourceDraft.value
    options.applySourceToEditor({ refreshEditor: false })
    sourceEditor?.focus()
  }

  const insertSourceText = (value: string): void => {
    const sourceEditor = options.getSourceEditor()
    const selection = sourceEditor?.getSelection()
    const model = sourceEditor?.getModel()
    if (!sourceEditor || !selection || !model) return

    sourceEditor.executeEdits('toolbar', [
      {
        range: selection,
        text: value,
        forceMoveMarkers: true
      }
    ])
    syncSourceDraftAfterEdit()
  }

  const getSourceAroundSelection = () => {
    const sourceEditor = options.getSourceEditor()
    const selection = sourceEditor?.getSelection()
    const model = sourceEditor?.getModel()
    if (!sourceEditor || !selection || !model) return null

    const before = model.getValueInRange(
      createRange(1, 1, selection.startLineNumber, selection.startColumn)
    )
    const after = model.getValueInRange(
      createRange(
        selection.endLineNumber,
        selection.endColumn,
        model.getLineCount(),
        model.getLineMaxColumn(model.getLineCount())
      )
    )

    return { before, after }
  }

  const insertSourceWithBlankLines = (value: string): void => {
    const around = getSourceAroundSelection()
    if (!around) return

    const prefix =
      around.before.trim() && !around.before.endsWith('\n\n')
        ? around.before.endsWith('\n')
          ? '\n'
          : '\n\n'
        : ''
    const suffix =
      around.after.trim() && !around.after.startsWith('\n\n')
        ? around.after.startsWith('\n')
          ? '\n'
          : '\n\n'
        : ''

    insertSourceText(`${prefix}${value.trim()}${suffix}`)
  }

  const insertSourceMarkdown = (value: string): void => {
    if (!isMarkdownTable(value)) {
      insertSourceText(value)
      return
    }

    insertSourceWithBlankLines(value)
  }

  const insertSourceBlockMarkdown = (value: string): void => {
    insertSourceWithBlankLines(value)
  }

  const wrapSourceSelection = (before: string, after: string): void => {
    const selectionText = getSourceSelectionText()
    insertSourceText(`${before}${selectionText}${after}`)
  }

  const prefixSourceLines = (prefix: string): void => {
    const sourceEditor = options.getSourceEditor()
    const selection = sourceEditor?.getSelection()
    const model = sourceEditor?.getModel()
    if (!sourceEditor || !selection || !model) return

    const lines: string[] = []
    for (let line = selection.startLineNumber; line <= selection.endLineNumber; line += 1) {
      lines.push(prefix + model.getLineContent(line))
    }

    sourceEditor.executeEdits('toolbar', [
      {
        range: createRange(
          selection.startLineNumber,
          1,
          selection.endLineNumber,
          model.getLineMaxColumn(selection.endLineNumber)
        ),
        text: lines.join('\n'),
        forceMoveMarkers: true
      }
    ])
    syncSourceDraftAfterEdit()
  }

  const runSourceCommand = (command: string): void => {
    const sourceEditor = options.getSourceEditor()

    switch (command) {
      case 'undo':
        sourceEditor?.trigger('keyboard', 'undo', null)
        options.sourceDraft.value = sourceEditor?.getValue() ?? options.sourceDraft.value
        options.applySourceToEditor({ refreshEditor: false })
        break
      case 'redo':
        sourceEditor?.trigger('keyboard', 'redo', null)
        options.sourceDraft.value = sourceEditor?.getValue() ?? options.sourceDraft.value
        options.applySourceToEditor({ refreshEditor: false })
        break
      case 'bold':
        wrapSourceSelection('**', '**')
        break
      case 'italic':
        wrapSourceSelection('*', '*')
        break
      case 'strike':
      case 'strikethrough':
        wrapSourceSelection('~~', '~~')
        break
      case 'inlineCode':
        wrapSourceSelection('`', '`')
        break
      case 'paragraph':
        break
      case 'bulletList':
      case 'ul':
        prefixSourceLines('- ')
        break
      case 'orderedList':
      case 'ol':
        prefixSourceLines('1. ')
        break
      case 'taskList':
      case 'tasklist':
        prefixSourceLines('- [ ] ')
        break
      case 'blockquote':
      case 'quote':
        prefixSourceLines('> ')
        break
      case 'codeBlock':
      case 'code':
      case 'code-plain':
        wrapSourceSelection('```\n', '\n```')
        break
      case 'horizontalRule':
      case 'hr':
        insertSourceText('\n---\n')
        break
      case 'link':
        insertSourceText(`[${getSourceSelectionText() || '链接文本'}](url)`)
        break
      case 'image':
        insertSourceText('![图片描述](url)')
        break
      case 'table':
        insertSourceMarkdown('| 内容 | 内容 | 内容 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |')
        break
      default:
        if (command === 'mathInline' || command === 'math-inline') {
          options.openMathInsertDialog(false)
          break
        }
        if (command === 'mathBlock' || command === 'math-block') {
          options.openMathInsertDialog(true)
          break
        }
        if (command.startsWith('heading')) {
          const level = Number(command.replace('heading', ''))
          prefixSourceLines(`${'#'.repeat(level)} `)
        } else if (command.startsWith('code-')) {
          const language = command.replace('code-', '')
          wrapSourceSelection(`\`\`\`${language}\n`, '\n```')
        }
        break
    }
  }

  return {
    getSourceSelectionText,
    insertSourceText,
    insertSourceMarkdown,
    insertSourceBlockMarkdown,
    runSourceCommand
  }
}
